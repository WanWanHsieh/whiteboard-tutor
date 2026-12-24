from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import Request
from fastapi.testclient import TestClient

from app.api.client_ip import client_key
from app.config import Settings
from app.errors import AIUnavailableError, RateLimitedError
from app.main import create_app
from app.services.generators.base import LessonDraft
from app.services.generators.demo import load_demo_lessons
from app.services.rate_limit import RateLimiter

QUESTION = {"question": "三角形面積怎麼算？", "locale": "zh-TW"}


class Clock:
    def __init__(self) -> None:
        self.seconds = 1000.0
        # 台北時間 2026-03-01 23:59:00
        self.utc = datetime(2026, 3, 1, 15, 59, tzinfo=UTC)

    def advance(self, seconds: float) -> None:
        self.seconds += seconds
        self.utc += timedelta(seconds=seconds)


def make_limiter(clock: Clock, **overrides: int) -> RateLimiter:
    options = {"per_client": 2, "window_seconds": 600, "daily_limit": 100, "max_clients": 100} | overrides
    return RateLimiter(**options, monotonic=lambda: clock.seconds, now=lambda: clock.utc)


def retry_after(limiter: RateLimiter, key: str) -> int:
    with pytest.raises(RateLimitedError) as info:
        limiter.acquire(key)
    assert info.value.status_code == 429
    assert info.value.headers is not None
    return int(info.value.headers["Retry-After"])


def test_window_limit_and_expiry() -> None:
    clock = Clock()
    limiter = make_limiter(clock)
    limiter.acquire("a")
    clock.advance(100)
    limiter.acquire("a")
    assert retry_after(limiter, "a") == 500
    limiter.acquire("b")  # 不同訪客各自計算
    clock.advance(499.5)
    assert retry_after(limiter, "a") == 1
    clock.advance(0.5)
    limiter.acquire("a")
    assert retry_after(limiter, "a") == 100


def test_daily_limit_resets_at_taipei_midnight() -> None:
    clock = Clock()
    limiter = make_limiter(clock, daily_limit=2)
    limiter.acquire("a")
    limiter.acquire("b")
    assert retry_after(limiter, "c") == 60
    clock.advance(59)
    assert retry_after(limiter, "c") == 1
    clock.advance(1)  # 台北 00:00（UTC 仍是同一天）
    limiter.acquire("c")


def test_rejected_requests_consume_nothing() -> None:
    clock = Clock()
    limiter = make_limiter(clock, per_client=1, daily_limit=2)
    limiter.acquire("a")
    for _ in range(5):
        retry_after(limiter, "a")
    limiter.acquire("b")


def test_zero_daily_limit_blocks_everything() -> None:
    limiter = make_limiter(Clock(), daily_limit=0)
    retry_after(limiter, "a")
    assert limiter.tracked_clients == 0


def test_expired_clients_are_dropped_and_capacity_is_bounded() -> None:
    clock = Clock()
    limiter = make_limiter(clock, max_clients=2)
    limiter.acquire("a")
    clock.advance(10)
    limiter.acquire("b")
    assert retry_after(limiter, "c") == 590
    limiter.acquire("a")  # 已在追蹤中的訪客不受容量影響
    clock.advance(600)
    limiter.acquire("c")
    assert limiter.tracked_clients == 1


def test_concurrent_requests_cannot_exceed_the_limit() -> None:
    limiter = make_limiter(Clock(), per_client=1000, daily_limit=50)

    def attempt(index: int) -> bool:
        try:
            limiter.acquire(f"client-{index % 7}")
        except RateLimitedError:
            return False
        return True

    with ThreadPoolExecutor(max_workers=16) as pool:
        assert sum(pool.map(attempt, range(400))) == 50


def make_request(forwarded: list[str], peer: str = "10.0.0.1") -> Request:
    headers = [(b"x-forwarded-for", value.encode()) for value in forwarded]
    return Request({"type": "http", "headers": headers, "client": (peer, 1234)})


@pytest.mark.parametrize(
    ("forwarded", "hops", "expected"),
    [
        (["1.1.1.1"], 0, "10.0.0.1"),
        (["6.6.6.6, 2.2.2.2"], 1, "2.2.2.2"),
        (["6.6.6.6", "2.2.2.2"], 1, "2.2.2.2"),
        (["6.6.6.6, 2.2.2.2, 3.3.3.3"], 2, "2.2.2.2"),
        (["2.2.2.2"], 2, "10.0.0.1"),
        (["not-an-ip"], 1, "10.0.0.1"),
        ([], 1, "10.0.0.1"),
        (["2001:db8:1:2:aaaa::1"], 1, "2001:db8:1:2::/64"),
        (["::ffff:2.2.2.2"], 1, "2.2.2.2"),
    ],
)
def test_client_key(forwarded: list[str], hops: int, expected: str) -> None:
    assert client_key(make_request(forwarded), hops) == expected


class FakeClaudeGenerator:
    mode = "claude"

    def __init__(self, error: Exception | None = None) -> None:
        self.calls = 0
        self.error = error

    async def generate(self, question, locale, feedback=None) -> LessonDraft:
        return self._draft()

    async def generate_follow_up(self, context, feedback=None) -> LessonDraft:
        return self._draft()

    def _draft(self) -> LessonDraft:
        self.calls += 1
        if self.error:
            raise self.error
        return load_demo_lessons()[0].draft


def make_client(generator: FakeClaudeGenerator | None = None, **overrides: object) -> TestClient:
    settings = Settings(_env_file=None, demo_delay_seconds=0, **overrides)  # type: ignore[call-arg]
    return TestClient(create_app(settings, generator))


def follow_up_body() -> dict:
    lesson = make_client().post("/api/lessons/generate", json=QUESTION).json()
    return {"lesson": lesson, "step_id": lesson["steps"][0]["id"], "question": "why?", "locale": "zh-TW"}


def test_api_returns_429_and_does_not_call_the_generator() -> None:
    generator = FakeClaudeGenerator()
    client = make_client(generator, rate_limit_per_ip=2)
    assert client.post("/api/lessons/generate", json=QUESTION).status_code == 200
    # 產生與追問共用額度
    assert client.post("/api/lessons/follow-up", json=follow_up_body()).status_code == 200
    for path, body in (("generate", QUESTION), ("follow-up", follow_up_body())):
        res = client.post(f"/api/lessons/{path}", json=body)
        assert res.status_code == 429
        assert res.json() == {"error": {"code": "RATE_LIMITED", "message": "提問太頻繁，請稍後再試。"}}
        assert 1 <= int(res.headers["Retry-After"]) <= 600
    assert generator.calls == 2


def test_spoofed_header_does_not_bypass_the_limit() -> None:
    client = make_client(FakeClaudeGenerator(), rate_limit_per_ip=1, trusted_proxy_hops=1)

    def post(forwarded: str) -> int:
        headers = {"X-Forwarded-For": forwarded}
        return client.post("/api/lessons/generate", json=QUESTION, headers=headers).status_code

    assert post("6.6.6.1, 2.2.2.2") == 200
    assert post("6.6.6.2, 2.2.2.2") == 429
    assert post("6.6.6.2, 3.3.3.3") == 200


def test_api_daily_limit_message() -> None:
    client = make_client(FakeClaudeGenerator(), daily_generation_limit=0)
    res = client.post("/api/lessons/generate", json=QUESTION)
    assert res.status_code == 429
    assert res.json()["error"]["message"] == "今天的 AI 產生次數已用完，請明天再試。"


def test_failed_generation_still_counts() -> None:
    generator = FakeClaudeGenerator(AIUnavailableError())
    client = make_client(generator, rate_limit_per_ip=1)
    assert client.post("/api/lessons/generate", json=QUESTION).status_code == 503
    assert client.post("/api/lessons/generate", json=QUESTION).status_code == 429
    assert generator.calls == 1


def test_invalid_input_does_not_count() -> None:
    client = make_client(FakeClaudeGenerator(), rate_limit_per_ip=1)
    assert client.post("/api/lessons/generate", json={"locale": "en"}).status_code == 422
    bad = follow_up_body() | {"step_id": "nope"}
    assert client.post("/api/lessons/follow-up", json=bad).status_code == 422
    assert client.post("/api/lessons/generate", json=QUESTION).status_code == 200


def test_demo_mode_is_not_limited() -> None:
    client = make_client(rate_limit_per_ip=1, daily_generation_limit=0)
    for _ in range(3):
        assert client.post("/api/lessons/generate", json=QUESTION).status_code == 200


def test_default_limits() -> None:
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert (settings.rate_limit_per_ip, settings.rate_limit_window_seconds) == (5, 600)
    assert (settings.daily_generation_limit, settings.trusted_proxy_hops) == (50, 0)

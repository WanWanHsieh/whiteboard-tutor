"""會花錢的產生請求的次數限制：每個訪客的滑動時間窗，加上全站每日上限。

計數只存在記憶體：重啟歸零，而且只適用單一程序（見 docs/adr/0005-in-memory-rate-limit.md）。
"""

import logging
import math
import threading
import time
from collections import OrderedDict, deque
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta, timezone

from app.errors import RateLimitedError

logger = logging.getLogger(__name__)

# 台灣沒有日光節約時間，固定 +8；不用 zoneinfo，避免 Windows 需要另裝 tzdata
TAIPEI = timezone(timedelta(hours=8))


def _utc_now() -> datetime:
    return datetime.now(UTC)


class RateLimiter:
    """acquire 在同一把鎖內完成檢查與扣額；通過就扣，之後產生失敗也不退還。"""

    def __init__(
        self,
        *,
        per_client: int,
        window_seconds: int,
        daily_limit: int,
        max_clients: int,
        monotonic: Callable[[], float] = time.monotonic,
        now: Callable[[], datetime] = _utc_now,
    ) -> None:
        self._per_client = per_client
        self._window = window_seconds
        self._daily_limit = daily_limit
        self._max_clients = max_clients
        self._monotonic = monotonic
        self._now = now
        self._lock = threading.Lock()
        # 依最後一次扣額時間排序（最舊的在前），清過期資料只需要看前面
        self._clients: OrderedDict[str, deque[float]] = OrderedDict()
        self._day: date | None = None
        self._day_count = 0

    @property
    def tracked_clients(self) -> int:
        return len(self._clients)

    def acquire(self, client_key: str) -> None:
        """扣一次額度；超限時丟 RateLimitedError，且不扣任何額度。"""
        with self._lock:
            now = self._monotonic()
            expired_before = now - self._window
            self._drop_expired_clients(expired_before)

            hits = self._clients.get(client_key)
            if hits is None:
                if len(self._clients) >= self._max_clients:
                    # 寧可暫時拒絕新訪客，也不淘汰仍在時間窗內的紀錄（否則可藉此洗掉限制）
                    oldest = next(iter(self._clients.values()))
                    self._reject("capacity", oldest[-1] - expired_before)
            else:
                while hits and hits[0] <= expired_before:
                    hits.popleft()
                if len(hits) >= self._per_client:
                    self._reject("client", hits[0] - expired_before)

            local_now = self._now().astimezone(TAIPEI)
            if local_now.date() != self._day:
                self._day = local_now.date()
                self._day_count = 0
            if self._day_count >= self._daily_limit:
                midnight = datetime.combine(local_now.date() + timedelta(days=1), datetime.min.time(), TAIPEI)
                self._reject("daily", (midnight - local_now).total_seconds())

            if hits is None:
                hits = self._clients[client_key] = deque()
            hits.append(now)
            self._clients.move_to_end(client_key)
            self._day_count += 1

    def _drop_expired_clients(self, expired_before: float) -> None:
        while self._clients:
            key, hits = next(iter(self._clients.items()))
            if hits[-1] > expired_before:
                return
            del self._clients[key]

    def _reject(self, reason: str, retry_after_seconds: float) -> None:
        retry_after = max(1, math.ceil(retry_after_seconds))
        # 不記錄 IP（個資）
        logger.warning("rate_limited", extra={"reason": reason, "retry_after": retry_after})
        message = (
            "今天的 AI 產生次數已用完，請明天再試。" if reason == "daily" else "提問太頻繁，請稍後再試。"
        )
        raise RateLimitedError(message, retry_after)

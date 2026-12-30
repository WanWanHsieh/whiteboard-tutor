import pytest
from fastapi.testclient import TestClient


def test_health(client: TestClient) -> None:
    assert client.get("/api/health").json() == {"status": "ok"}


def test_meta_lists_demo_questions(client: TestClient) -> None:
    body = client.get("/api/meta").json()
    assert body["mode"] == "demo"
    assert {"question": "三角形面積怎麼算？", "locale": "zh-TW", "subject": "math"} in body["demo_questions"]
    assert {q["subject"] for q in body["demo_questions"]} == {"math", "english"}
    # 每一題都有對應的追問，示範模式才能完整體驗
    questions = {q["question"] for q in body["demo_questions"]}
    assert questions <= {f["lesson_question"] for f in body["demo_follow_ups"]}


def test_generate_demo_lesson(client: TestClient) -> None:
    res = client.post(
        "/api/lessons/generate", json={"question": " what's the difference between a and an ", "locale": "en"}
    )
    assert res.status_code == 200
    lesson = res.json()
    assert lesson["id"].startswith("lesson-")
    assert lesson["question"] == "what's the difference between a and an"
    assert lesson["locale"] == "en"
    assert lesson["subject"] == "english"
    arrows = [el for step in lesson["steps"] for el in step["elements"] if el["kind"] == "arrow"]
    # 箭頭欄位用前端格式 "from"，且不輸出 null 欄位
    assert arrows and all("from" in a and "from_" not in a for a in arrows)
    assert "null" not in res.text


def test_unknown_demo_question(client: TestClient) -> None:
    res = client.post("/api/lessons/generate", json={"question": "Why is the sky blue?", "locale": "en"})
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "DEMO_QUESTION_NOT_FOUND"


@pytest.mark.parametrize(
    "payload",
    [
        {"question": "   ", "locale": "en"},
        {"question": "x" * 301, "locale": "en"},
        {"question": "hi", "locale": "fr"},
        {"question": "hi", "locale": "en", "extra": 1},
        {"locale": "en"},
    ],
)
def test_invalid_requests(client: TestClient, payload: dict) -> None:
    res = client.post("/api/lessons/generate", json=payload)
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "INVALID_REQUEST"


def test_unknown_route_uses_error_format(client: TestClient) -> None:
    res = client.get("/api/nope")
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "NOT_FOUND"


def test_non_object_body_is_reported(client: TestClient) -> None:
    res = client.post("/api/lessons/generate", json=["not", "an", "object"])
    assert res.status_code == 422
    assert res.json()["error"]["message"].endswith("body")

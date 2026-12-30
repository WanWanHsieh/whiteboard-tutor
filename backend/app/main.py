import json
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api import lessons
from app.api.lessons import MAX_BODY_BYTES, POST_PATHS
from app.config import Settings, get_settings
from app.errors import AppError, ErrorCode
from app.logging_config import configure_logging
from app.middleware import BodySizeLimitMiddleware
from app.schemas.api import DemoFollowUp, DemoQuestion
from app.services.generators.base import LessonGenerator
from app.services.generators.claude import create_claude_generator
from app.services.generators.demo import (
    DEMO_DIR,
    DemoLessonGenerator,
    load_demo_follow_ups,
    load_demo_lessons,
)
from app.services.lesson_service import LessonService
from app.services.rate_limit import RateLimiter

logger = logging.getLogger(__name__)

# Claude 模式提示詞中的範例腳本
PROMPT_EXAMPLE_FILE = DEMO_DIR / "triangle-area.json"


def _error_response(
    status_code: int, code: str, message: str, headers: dict[str, str] | None = None
) -> JSONResponse:
    content = {"error": {"code": code, "message": message}}
    return JSONResponse(status_code=status_code, content=content, headers=headers)


def _build_generator(settings: Settings, demo: DemoLessonGenerator) -> LessonGenerator:
    if settings.generator_mode == "demo":
        return demo
    example = json.loads(PROMPT_EXAMPLE_FILE.read_text(encoding="utf-8"))
    example.pop("question", None)
    api_key = settings.anthropic_api_key.get_secret_value() if settings.anthropic_api_key else None
    return create_claude_generator(
        api_key=api_key,
        model=settings.claude_model,
        effort=settings.claude_effort,
        max_tokens=settings.claude_max_tokens,
        timeout_seconds=settings.claude_timeout_seconds,
        example_lesson_json=json.dumps(example, ensure_ascii=False),
    )


def create_app(settings: Settings | None = None, generator: LessonGenerator | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level)

    demo_lessons = load_demo_lessons()
    demo_follow_ups = load_demo_follow_ups()
    demo = DemoLessonGenerator(demo_lessons, demo_follow_ups, delay_seconds=settings.demo_delay_seconds)

    app = FastAPI(
        title="Whiteboard Tutor API",
        version="0.3.0",
        description="依學生的問題產生白板講解腳本。示範模式不呼叫 AI；Claude 模式依 token 計費。",
    )
    # 必須在 FastAPI 讀取 body 之前檢查，dependency 做不到
    app.add_middleware(
        BodySizeLimitMiddleware,
        paths=POST_PATHS,
        max_bytes=MAX_BODY_BYTES,
    )
    app.state.lesson_service = LessonService(
        generator or _build_generator(settings, demo),
        deadline_seconds=settings.generation_deadline_seconds,
        rate_limiter=RateLimiter(
            per_client=settings.rate_limit_per_ip,
            window_seconds=settings.rate_limit_window_seconds,
            daily_limit=settings.daily_generation_limit,
            max_clients=settings.rate_limit_max_clients,
        ),
    )
    app.state.trusted_proxy_hops = settings.trusted_proxy_hops
    app.state.demo_questions = [
        DemoQuestion(question=lesson.question, locale=lesson.locale, subject=lesson.draft.subject)
        for lesson in demo_lessons
    ]
    app.state.demo_follow_ups = [
        DemoFollowUp(lesson_question=f.lesson_question, step_id=f.step_id, question=f.question)
        for f in demo_follow_ups
    ]
    logger.info("app_started", extra={"mode": app.state.lesson_service.mode})

    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return _error_response(exc.status_code, exc.code, exc.message, exc.headers)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        fields = sorted({".".join(str(p) for p in err["loc"][1:]) or "body" for err in exc.errors()})
        return _error_response(422, ErrorCode.INVALID_REQUEST, f"Invalid request fields: {', '.join(fields)}")

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = ErrorCode.NOT_FOUND if exc.status_code == 404 else ErrorCode.INVALID_REQUEST
        response = _error_response(exc.status_code, code, str(exc.detail))
        # 保留原本的標頭，例如 405 的 Allow
        response.headers.update(exc.headers or {})
        return response

    @app.exception_handler(Exception)
    async def handle_unexpected(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("unhandled_error")
        return _error_response(500, ErrorCode.INTERNAL_ERROR, "Unexpected server error.")

    @app.get("/api/health", tags=["system"], summary="健康檢查")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(lessons.router)
    return app

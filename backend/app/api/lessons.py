from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.api.client_ip import client_key
from app.schemas.api import (
    DemoFollowUp,
    DemoQuestion,
    ErrorResponse,
    FollowUpRequest,
    GenerateLessonRequest,
    MetaResponse,
)
from app.schemas.lesson import Lesson
from app.services.lesson_service import LessonService

router = APIRouter(prefix="/api", tags=["lessons"])

# 會讀取 body 的路徑：在 FastAPI 讀 body 前由 BodySizeLimitMiddleware 限制大小
POST_PATHS = frozenset({"/api/lessons/generate", "/api/lessons/follow-up"})
# 追問會附上整份原課程；合格課程（最多 12 步）遠小於這個上限
MAX_BODY_BYTES = 64 * 1024


def get_lesson_service(request: Request) -> LessonService:
    return request.app.state.lesson_service


def get_demo_questions(request: Request) -> list[DemoQuestion]:
    return request.app.state.demo_questions


def get_demo_follow_ups(request: Request) -> list[DemoFollowUp]:
    return request.app.state.demo_follow_ups


def get_client_key(request: Request) -> str:
    return client_key(request, request.app.state.trusted_proxy_hops)


ERROR_RESPONSES: dict[int | str, dict[str, object]] = {
    422: {"model": ErrorResponse, "description": "輸入不合法、問題不支援，或示範模式沒有這題"},
    502: {"model": ErrorResponse, "description": "AI 產生的腳本無法通過檢查"},
    503: {"model": ErrorResponse, "description": "AI 服務暫時無法使用或尚未設定金鑰"},
    429: {"model": ErrorResponse, "description": "Claude 模式超過次數限制，Retry-After 為建議等待秒數"},
}


@router.get("/meta", response_model=MetaResponse, summary="目前模式、示範問題與示範追問")
async def get_meta(
    service: Annotated[LessonService, Depends(get_lesson_service)],
    demo_questions: Annotated[list[DemoQuestion], Depends(get_demo_questions)],
    demo_follow_ups: Annotated[list[DemoFollowUp], Depends(get_demo_follow_ups)],
) -> MetaResponse:
    return MetaResponse(mode=service.mode, demo_questions=demo_questions, demo_follow_ups=demo_follow_ups)


@router.post(
    "/lessons/generate",
    response_model=Lesson,
    response_model_exclude_none=True,
    responses={**ERROR_RESPONSES, 413: {"model": ErrorResponse, "description": "請求內容過大"}},
    summary="依問題產生白板腳本",
)
async def generate_lesson(
    body: GenerateLessonRequest,
    service: Annotated[LessonService, Depends(get_lesson_service)],
    visitor: Annotated[str, Depends(get_client_key)],
) -> Lesson:
    return await service.generate(body.question, body.locale, visitor)


@router.post(
    "/lessons/follow-up",
    response_model=Lesson,
    response_model_exclude_none=True,
    responses={**ERROR_RESPONSES, 413: {"model": ErrorResponse, "description": "請求內容過大"}},
    summary="針對原課程的某一步追問，產生新的短白板",
)
async def follow_up(
    body: FollowUpRequest,
    service: Annotated[LessonService, Depends(get_lesson_service)],
    visitor: Annotated[str, Depends(get_client_key)],
) -> Lesson:
    return await service.generate_follow_up(body.lesson, body.step_id, body.question, body.locale, visitor)

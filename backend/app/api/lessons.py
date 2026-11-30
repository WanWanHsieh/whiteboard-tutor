from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.schemas.api import DemoQuestion, ErrorResponse, GenerateLessonRequest, MetaResponse
from app.schemas.lesson import Lesson
from app.services.lesson_service import LessonService

router = APIRouter(prefix="/api", tags=["lessons"])


def get_lesson_service(request: Request) -> LessonService:
    return request.app.state.lesson_service


def get_demo_questions(request: Request) -> list[DemoQuestion]:
    return request.app.state.demo_questions


ERROR_RESPONSES: dict[int | str, dict[str, object]] = {
    422: {"model": ErrorResponse, "description": "輸入不合法、問題不支援，或示範模式沒有這題"},
    502: {"model": ErrorResponse, "description": "AI 產生的腳本無法通過檢查"},
    503: {"model": ErrorResponse, "description": "AI 服務暫時無法使用或尚未設定金鑰"},
}


@router.get("/meta", response_model=MetaResponse, summary="目前模式與示範問題")
async def get_meta(
    service: Annotated[LessonService, Depends(get_lesson_service)],
    demo_questions: Annotated[list[DemoQuestion], Depends(get_demo_questions)],
) -> MetaResponse:
    return MetaResponse(mode=service.mode, demo_questions=demo_questions)


@router.post(
    "/lessons/generate",
    response_model=Lesson,
    response_model_exclude_none=True,
    responses=ERROR_RESPONSES,
    summary="依問題產生白板腳本",
)
async def generate_lesson(
    body: GenerateLessonRequest,
    service: Annotated[LessonService, Depends(get_lesson_service)],
) -> Lesson:
    return await service.generate(body.question, body.locale)

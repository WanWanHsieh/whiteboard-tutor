import asyncio
import logging
from collections.abc import Awaitable, Callable
from typing import Literal
from uuid import uuid4

from app.errors import AIUnavailableError, GenerationFailedError, InvalidRequestError
from app.schemas.lesson import Lesson, LessonLocale
from app.services.generators.base import FollowUpContext, LessonDraft, LessonGenerator, RetryFeedback
from app.services.generators.claude import draft_to_json
from app.services.rate_limit import RateLimiter
from app.services.validation import validate_lesson

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 2
# 原課程的問題會放進提示詞；與 API 的問題長度上限一致
MAX_QUESTION_LENGTH = 300

Produce = Callable[[RetryFeedback | None], Awaitable[LessonDraft]]


def _to_lesson(draft: LessonDraft, question: str, id_prefix: str) -> Lesson:
    return Lesson(
        id=f"{id_prefix}-{uuid4().hex}",
        title=draft.title,
        locale=draft.locale,
        subject=draft.subject,
        question=question,
        steps=draft.steps,
    )


class LessonService:
    """產生課程：呼叫產生器 → 檢查腳本 → 不合格時把錯誤回饋給產生器重試一次。"""

    def __init__(
        self,
        generator: LessonGenerator,
        deadline_seconds: float | None = None,
        rate_limiter: RateLimiter | None = None,
    ) -> None:
        self._generator = generator
        self._rate_limiter = rate_limiter
        self._deadline_seconds = deadline_seconds

    @property
    def mode(self) -> Literal["demo", "claude"]:
        return self._generator.mode

    def _charge(self, client_key: str) -> None:
        """呼叫產生器前扣額度。示範模式不花錢，不限次數。"""
        if self._rate_limiter and self.mode == "claude":
            self._rate_limiter.acquire(client_key)

    async def generate(self, question: str, locale: LessonLocale, client_key: str = "unknown") -> Lesson:
        self._charge(client_key)
        return await self._run(
            lambda feedback: self._generator.generate(question, locale, feedback),
            question,
            id_prefix="lesson",
        )

    async def generate_follow_up(
        self,
        lesson: Lesson,
        step_id: str,
        question: str,
        locale: LessonLocale,
        client_key: str = "unknown",
    ) -> Lesson:
        # 原課程來自前端，屬於不可信輸入：先用與 AI 輸出相同的規則（含長度上限）檢查
        if validate_lesson(lesson) or len(lesson.question) > MAX_QUESTION_LENGTH:
            raise InvalidRequestError("The lesson is not a valid whiteboard script.")
        step_index = next((i for i, step in enumerate(lesson.steps) if step.id == step_id), None)
        if step_index is None:
            raise InvalidRequestError("step_id is not a step of the lesson.")

        context = FollowUpContext(lesson=lesson, step_index=step_index, question=question, locale=locale)
        # 不合法的追問在上面就擋掉（沒花錢，不扣額度）
        self._charge(client_key)
        return await self._run(
            lambda feedback: self._generator.generate_follow_up(context, feedback),
            question,
            id_prefix="followup",
        )

    async def _run(self, produce: Produce, question: str, id_prefix: str) -> Lesson:
        try:
            async with asyncio.timeout(self._deadline_seconds):
                return await self._generate_with_retry(produce, question, id_prefix)
        except TimeoutError as exc:
            logger.warning("lesson_generation_timeout", extra={"deadline": self._deadline_seconds})
            raise AIUnavailableError("Generating the lesson took too long.") from exc

    async def _generate_with_retry(self, produce: Produce, question: str, id_prefix: str) -> Lesson:
        feedback: RetryFeedback | None = None
        for attempt in range(1, MAX_ATTEMPTS + 1):
            draft = await produce(feedback)
            lesson = _to_lesson(draft, question, id_prefix)
            errors = validate_lesson(lesson)
            if not errors:
                return lesson
            logger.warning(
                "lesson_validation_failed",
                extra={"attempt": attempt, "error_count": len(errors), "errors": errors[:5]},
            )
            feedback = RetryFeedback(previous_output=draft_to_json(draft), errors=errors)
        raise GenerationFailedError()

import asyncio
import logging
from typing import Literal
from uuid import uuid4

from app.errors import AIUnavailableError, GenerationFailedError
from app.schemas.lesson import Lesson, LessonLocale
from app.services.generators.base import LessonDraft, LessonGenerator, RetryFeedback
from app.services.generators.claude import draft_to_json
from app.services.validation import validate_lesson

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 2


def _to_lesson(draft: LessonDraft, question: str) -> Lesson:
    return Lesson(
        id=f"lesson-{uuid4().hex}",
        title=draft.title,
        locale=draft.locale,
        subject=draft.subject,
        question=question,
        steps=draft.steps,
    )


class LessonService:
    """產生課程：呼叫產生器 → 檢查腳本 → 不合格時把錯誤回饋給產生器重試一次。"""

    def __init__(self, generator: LessonGenerator, deadline_seconds: float | None = None) -> None:
        self._generator = generator
        self._deadline_seconds = deadline_seconds

    @property
    def mode(self) -> Literal["demo", "claude"]:
        return self._generator.mode

    async def generate(self, question: str, locale: LessonLocale) -> Lesson:
        try:
            async with asyncio.timeout(self._deadline_seconds):
                return await self._generate_with_retry(question, locale)
        except TimeoutError as exc:
            logger.warning("lesson_generation_timeout", extra={"deadline": self._deadline_seconds})
            raise AIUnavailableError("Generating the lesson took too long.") from exc

    async def _generate_with_retry(self, question: str, locale: LessonLocale) -> Lesson:
        feedback: RetryFeedback | None = None
        for attempt in range(1, MAX_ATTEMPTS + 1):
            draft = await self._generator.generate(question, locale, feedback)
            lesson = _to_lesson(draft, question)
            errors = validate_lesson(lesson)
            if not errors:
                return lesson
            logger.warning(
                "lesson_validation_failed",
                extra={"attempt": attempt, "error_count": len(errors), "errors": errors[:5]},
            )
            feedback = RetryFeedback(previous_output=draft_to_json(draft), errors=errors)
        raise GenerationFailedError()

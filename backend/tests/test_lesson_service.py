import asyncio
from typing import Literal

import pytest

from app.errors import AIUnavailableError, GenerationFailedError
from app.schemas.lesson import LessonLocale, LessonStep
from app.services.generators.base import LessonDraft, RetryFeedback
from app.services.lesson_service import LessonService


def draft_with_row(row: int) -> LessonDraft:
    step = LessonStep.model_validate(
        {"id": "s1", "narration": "n", "elements": [{"id": "a", "kind": "text", "content": "x", "row": row}]}
    )
    return LessonDraft(title="t", subject="math", locale="en", steps=[step])


class ScriptedGenerator:
    mode: Literal["demo", "claude"] = "claude"

    def __init__(self, drafts: list[LessonDraft]) -> None:
        self._drafts = drafts
        self.feedbacks: list[RetryFeedback | None] = []

    async def generate(
        self, question: str, locale: LessonLocale, feedback: RetryFeedback | None = None
    ) -> LessonDraft:
        self.feedbacks.append(feedback)
        return self._drafts[len(self.feedbacks) - 1]


def test_returns_lesson_with_server_fields() -> None:
    service = LessonService(ScriptedGenerator([draft_with_row(0)]))
    lesson = asyncio.run(service.generate("my question", "en"))
    assert lesson.question == "my question"
    assert lesson.id.startswith("lesson-")


def test_retries_once_with_validation_feedback() -> None:
    generator = ScriptedGenerator([draft_with_row(99), draft_with_row(0)])
    lesson = asyncio.run(LessonService(generator).generate("q", "en"))

    assert lesson.steps[0].elements[0].row == 0  # type: ignore[union-attr]
    assert generator.feedbacks[0] is None
    retry = generator.feedbacks[1]
    assert retry is not None
    assert retry.errors == ['step 1: element "a" has invalid row']
    assert '"row": 99' in retry.previous_output


def test_fails_after_two_invalid_attempts() -> None:
    generator = ScriptedGenerator([draft_with_row(99), draft_with_row(99)])
    with pytest.raises(GenerationFailedError):
        asyncio.run(LessonService(generator).generate("q", "en"))
    assert len(generator.feedbacks) == 2


class SlowGenerator(ScriptedGenerator):
    async def generate(
        self, question: str, locale: LessonLocale, feedback: RetryFeedback | None = None
    ) -> LessonDraft:
        await asyncio.sleep(1)
        return await super().generate(question, locale, feedback)


def test_times_out_after_the_deadline() -> None:
    service = LessonService(SlowGenerator([draft_with_row(0)]), deadline_seconds=0.05)
    with pytest.raises(AIUnavailableError):
        asyncio.run(service.generate("q", "en"))

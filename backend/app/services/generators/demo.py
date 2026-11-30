"""示範模式：回傳事先寫好的課程，不呼叫 AI、不花錢。"""

import asyncio
import json
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from pydantic import TypeAdapter

from app.errors import DemoQuestionNotFoundError
from app.schemas.lesson import LessonLocale, LessonStep, LessonSubject

from .base import LessonDraft, RetryFeedback

DEMO_DIR = Path(__file__).resolve().parents[2] / "demo_lessons"
_steps_adapter = TypeAdapter(list[LessonStep])


@dataclass(frozen=True)
class DemoLesson:
    question: str
    locale: LessonLocale
    draft: LessonDraft


def normalize_question(text: str) -> str:
    """忽略大小寫、全半形、空白與標點，讓「三角形面積怎麼算?」也能對到。"""
    folded = unicodedata.normalize("NFKC", text).casefold()
    return re.sub(r"[\s\W_]+", "", folded)


def load_demo_lessons(directory: Path = DEMO_DIR) -> list[DemoLesson]:
    lessons: list[DemoLesson] = []
    for path in sorted(directory.glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        locale: LessonLocale = raw["locale"]
        subject: LessonSubject = raw["subject"]
        draft = LessonDraft(
            title=raw["title"],
            subject=subject,
            locale=locale,
            steps=_steps_adapter.validate_python(raw["steps"]),
        )
        lessons.append(DemoLesson(question=raw["question"], locale=locale, draft=draft))
    return lessons


class DemoLessonGenerator:
    mode: Literal["demo", "claude"] = "demo"

    def __init__(self, lessons: list[DemoLesson], delay_seconds: float = 0.0) -> None:
        self._lessons = lessons
        self._by_question = {normalize_question(lesson.question): lesson for lesson in lessons}
        self._delay_seconds = delay_seconds

    @property
    def questions(self) -> list[DemoLesson]:
        return list(self._lessons)

    async def generate(
        self,
        question: str,
        locale: LessonLocale,
        feedback: RetryFeedback | None = None,
    ) -> LessonDraft:
        lesson = self._by_question.get(normalize_question(question))
        if lesson is None:
            raise DemoQuestionNotFoundError()
        if self._delay_seconds > 0:
            await asyncio.sleep(self._delay_seconds)
        return lesson.draft

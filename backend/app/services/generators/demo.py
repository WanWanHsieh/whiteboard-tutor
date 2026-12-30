"""示範模式：回傳事先寫好的課程與追問，不呼叫 AI、不花錢。"""

import asyncio
import json
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

from pydantic import TypeAdapter

from app.errors import DemoQuestionNotFoundError
from app.schemas.lesson import LessonLocale, LessonStep, LessonSubject

from .base import FollowUpContext, LessonDraft, RetryFeedback

DEMO_DIR = Path(__file__).resolve().parents[2] / "demo_lessons"
FOLLOW_UP_DIR = DEMO_DIR / "follow_ups"
_steps_adapter = TypeAdapter(list[LessonStep])


@dataclass(frozen=True)
class DemoLesson:
    question: str
    locale: LessonLocale
    draft: LessonDraft


@dataclass(frozen=True)
class DemoFollowUp:
    """原課程的問題 + 哪一步 + 追問 → 預先寫好的短白板。"""

    lesson_question: str
    step_id: str
    question: str
    draft: LessonDraft


_UNIFY = str.maketrans({"−": "-", "–": "-", "—": "-", "⁄": "/"})
_LOOKS_LIKE_MATH = re.compile(r"[+×÷*=<>]|[0-9][-/]|[-/][0-9]")
# 算式只去掉這些標點，其他符號（括號、負號、根號…）一律保留：
# 寧可回「找不到題目」，也不能把不同的算式當成同一題而給錯答案。「x^2」視同「x²」。
_MATH_PUNCTUATION = re.compile(r"""[?,;:'"‘’“”。、「」『』]|\.(?![0-9])|\^(?=[0-9])""")
_PUNCTUATION = re.compile(r"[\W_]")


def normalize_question(text: str) -> str:
    """忽略大小寫、全半形、空白與標點，讓「三角形面積怎麼算?」也能對到；算式會保留運算符號。

    前端 whiteboard/normalize.ts 用相同規則決定要顯示哪些建議追問。
    """
    folded = unicodedata.normalize("NFKC", text).casefold().translate(_UNIFY)
    compact = re.sub(r"\s+", "", folded)
    noise = _MATH_PUNCTUATION if _LOOKS_LIKE_MATH.search(compact) else _PUNCTUATION
    return noise.sub("", compact)


def _draft_from(raw: dict[str, Any]) -> LessonDraft:
    locale: LessonLocale = raw["locale"]
    subject: LessonSubject = raw["subject"]
    return LessonDraft(
        title=raw["title"],
        subject=subject,
        locale=locale,
        steps=_steps_adapter.validate_python(raw["steps"]),
    )


def _read_json_files(directory: Path) -> list[dict[str, Any]]:
    return [json.loads(path.read_text(encoding="utf-8")) for path in sorted(directory.glob("*.json"))]


def load_demo_lessons(directory: Path = DEMO_DIR) -> list[DemoLesson]:
    return [
        DemoLesson(question=raw["question"], locale=raw["locale"], draft=_draft_from(raw))
        for raw in _read_json_files(directory)
    ]


def load_demo_follow_ups(directory: Path = FOLLOW_UP_DIR) -> list[DemoFollowUp]:
    return [
        DemoFollowUp(
            lesson_question=raw["lesson_question"],
            step_id=raw["step_id"],
            question=raw["question"],
            draft=_draft_from(raw),
        )
        for raw in _read_json_files(directory)
    ]


class DemoLessonGenerator:
    mode: Literal["demo", "claude"] = "demo"

    def __init__(
        self,
        lessons: list[DemoLesson],
        follow_ups: list[DemoFollowUp] | None = None,
        delay_seconds: float = 0.0,
    ) -> None:
        self._by_question = {normalize_question(lesson.question): lesson for lesson in lessons}
        # 追問只看「原課程問題 + 追問」，不限定在哪一步問，學生在相鄰步驟問同一題也能回答
        self._follow_ups = {
            (normalize_question(f.lesson_question), normalize_question(f.question)): f
            for f in follow_ups or []
        }
        self._delay_seconds = delay_seconds

    async def _wait(self) -> None:
        if self._delay_seconds > 0:
            await asyncio.sleep(self._delay_seconds)

    async def generate(
        self,
        question: str,
        locale: LessonLocale,
        feedback: RetryFeedback | None = None,
    ) -> LessonDraft:
        lesson = self._by_question.get(normalize_question(question))
        if lesson is None:
            raise DemoQuestionNotFoundError()
        await self._wait()
        return lesson.draft

    async def generate_follow_up(
        self,
        context: FollowUpContext,
        feedback: RetryFeedback | None = None,
    ) -> LessonDraft:
        key = (normalize_question(context.lesson.question), normalize_question(context.question))
        follow_up = self._follow_ups.get(key)
        if follow_up is None:
            raise DemoQuestionNotFoundError()
        await self._wait()
        return follow_up.draft

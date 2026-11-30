from dataclasses import dataclass
from typing import Literal, Protocol

from app.schemas.lesson import LessonLocale, LessonStep, LessonSubject


@dataclass(frozen=True)
class LessonDraft:
    """產生器的輸出：還沒有 id、question 等由服務層補上的欄位。"""

    title: str
    subject: LessonSubject
    locale: LessonLocale
    steps: list[LessonStep]


class LessonGenerator(Protocol):
    """產生白板腳本。

    feedback：上一次輸出沒通過檢查時的錯誤清單與原輸出，用於重試修正。
    不支援的問題要丟 UnsupportedQuestionError。
    """

    mode: Literal["demo", "claude"]

    async def generate(
        self,
        question: str,
        locale: LessonLocale,
        feedback: RetryFeedback | None = None,
    ) -> LessonDraft: ...


@dataclass(frozen=True)
class RetryFeedback:
    previous_output: str
    errors: list[str]

"""白板腳本（Lesson Script）格式。

與前端 `frontend/src/types/lesson.ts` 一一對應；欄位名稱、選項值必須保持一致。
AI 不給座標，只給列（row）、欄（col）與標註目標 id，座標由前端排版。
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

LessonLocale = Literal["zh-TW", "en"]
LessonSubject = Literal["math", "english"]
InkColor = Literal["ink", "blue", "red", "green"]
TextSize = Literal["sm", "md", "lg"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class TextElement(_Strict):
    """一般文字：題目、說明、單字、音標。"""

    id: str
    kind: Literal["text"]
    content: str
    row: int
    col: int | None = None
    size: TextSize | None = None
    color: InkColor | None = None


class MathElement(_Strict):
    """數學式（KaTeX 語法）。"""

    id: str
    kind: Literal["math"]
    latex: str
    row: int
    col: int | None = None
    size: TextSize | None = None
    color: InkColor | None = None


class ArrowElement(_Strict):
    """從一個內容元素指向另一個內容元素的箭頭，可附短說明。"""

    id: str
    kind: Literal["arrow"]
    from_: str = Field(alias="from")
    to: str
    label: str | None = None
    color: InkColor | None = None

    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class MarkElement(_Strict):
    """標註既有內容元素：圈起來、畫底線、框起來，可加標籤。"""

    id: str
    kind: Literal["circle", "underline", "box"]
    target: str
    label: str | None = None
    color: InkColor | None = None


BoardElement = Annotated[
    TextElement | MathElement | ArrowElement | MarkElement,
    Field(discriminator="kind"),
]
ContentElement = TextElement | MathElement


class LessonStep(_Strict):
    id: str
    narration: str
    elements: list[BoardElement]


class Lesson(_Strict):
    id: str
    title: str
    locale: LessonLocale
    subject: LessonSubject
    question: str
    steps: list[LessonStep]


def is_content_element(element: object) -> bool:
    return isinstance(element, TextElement | MathElement)

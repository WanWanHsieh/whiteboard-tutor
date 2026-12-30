from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.lesson import Lesson, LessonLocale, LessonSubject


class GenerateLessonRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    question: str = Field(min_length=1, max_length=300, examples=["三角形面積怎麼算？"])
    locale: LessonLocale = Field(description="講解（旁白）使用的語言")


class FollowUpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    lesson: Lesson = Field(description="正在看的原課程（追問的上下文）")
    step_id: str = Field(min_length=1, max_length=40, description="追問的是哪一步")
    question: str = Field(min_length=1, max_length=300, examples=["為什麼要除以 2？"])
    locale: LessonLocale = Field(description="講解（旁白）使用的語言")


class DemoQuestion(BaseModel):
    question: str
    locale: LessonLocale
    subject: LessonSubject


class DemoFollowUp(BaseModel):
    """示範模式能回答的追問，前端顯示成「建議問題」。"""

    lesson_question: str
    step_id: str
    question: str


class MetaResponse(BaseModel):
    mode: Literal["demo", "claude"]
    demo_questions: list[DemoQuestion]
    demo_follow_ups: list[DemoFollowUp]


class ErrorBody(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorBody

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.lesson import LessonLocale


class GenerateLessonRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    question: str = Field(min_length=1, max_length=300, examples=["三角形面積怎麼算？"])
    locale: LessonLocale = Field(description="講解（旁白）使用的語言")


class DemoQuestion(BaseModel):
    question: str
    locale: LessonLocale


class MetaResponse(BaseModel):
    mode: Literal["demo", "claude"]
    demo_questions: list[DemoQuestion]


class ErrorBody(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorBody

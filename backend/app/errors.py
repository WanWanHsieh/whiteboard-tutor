"""API 錯誤：統一回傳 {"error": {"code": ..., "message": ...}}。

前端依 code 顯示對應語言的訊息；message 是給開發者看的英文說明。
"""

from enum import StrEnum


class ErrorCode(StrEnum):
    INVALID_REQUEST = "INVALID_REQUEST"
    NOT_FOUND = "NOT_FOUND"
    UNSUPPORTED_QUESTION = "UNSUPPORTED_QUESTION"
    DEMO_QUESTION_NOT_FOUND = "DEMO_QUESTION_NOT_FOUND"
    GENERATION_FAILED = "GENERATION_FAILED"
    AI_UNAVAILABLE = "AI_UNAVAILABLE"
    NOT_CONFIGURED = "NOT_CONFIGURED"
    INTERNAL_ERROR = "INTERNAL_ERROR"
    RATE_LIMITED = "RATE_LIMITED"


class AppError(Exception):
    def __init__(
        self, code: ErrorCode, message: str, status_code: int, headers: dict[str, str] | None = None
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.headers = headers


class InvalidRequestError(AppError):
    def __init__(self, message: str) -> None:
        super().__init__(ErrorCode.INVALID_REQUEST, message, 422)


class UnsupportedQuestionError(AppError):
    def __init__(self, message: str = "Only math and English questions are supported.") -> None:
        super().__init__(ErrorCode.UNSUPPORTED_QUESTION, message, 422)


class DemoQuestionNotFoundError(AppError):
    def __init__(self) -> None:
        super().__init__(
            ErrorCode.DEMO_QUESTION_NOT_FOUND,
            "Demo mode only answers the listed sample questions.",
            422,
        )


class GenerationFailedError(AppError):
    def __init__(self, message: str = "The AI could not produce a valid whiteboard script.") -> None:
        super().__init__(ErrorCode.GENERATION_FAILED, message, 502)


class AIUnavailableError(AppError):
    def __init__(self, message: str = "The AI service is temporarily unavailable.") -> None:
        super().__init__(ErrorCode.AI_UNAVAILABLE, message, 503)


class NotConfiguredError(AppError):
    def __init__(self, message: str) -> None:
        super().__init__(ErrorCode.NOT_CONFIGURED, message, 503)


class RateLimitedError(AppError):
    def __init__(self, message: str, retry_after_seconds: int) -> None:
        super().__init__(ErrorCode.RATE_LIMITED, message, 429, {"Retry-After": str(retry_after_seconds)})

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

# 固定讀 backend/.env，不受啟動時所在目錄影響
ENV_FILE = Path(__file__).resolve().parents[1] / ".env"


class Settings(BaseSettings):
    """環境變數設定（可放在 backend/.env，參考 .env.example）。"""

    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    # demo：回傳內建課程，不呼叫 AI、不花錢；claude：呼叫 Claude API 產生
    generator_mode: Literal["demo", "claude"] = "demo"

    anthropic_api_key: SecretStr | None = None
    claude_model: str = "claude-opus-5-5"
    claude_effort: Literal["low", "medium", "high", "xhigh", "max"] = "medium"
    claude_max_tokens: int = 16000
    claude_timeout_seconds: float = 90.0
    # 一次產生（含重試）的總時間上限；前端等待上限要比這個長
    generation_deadline_seconds: float = 150.0

    # 示範模式模擬產生時間，讓載入畫面看得到（測試設為 0）
    demo_delay_seconds: float = 1.2

    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()

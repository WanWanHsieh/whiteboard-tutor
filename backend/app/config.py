from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr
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

    # 次數限制只套用在 Claude 模式（會花錢）；計數在記憶體，重啟歸零
    rate_limit_per_ip: int = Field(default=5, ge=1)
    rate_limit_window_seconds: int = Field(default=600, ge=1, le=86400)
    # 全站每日（台北時間）產生請求上限；0 表示全部停用
    daily_generation_limit: int = Field(default=50, ge=0)
    rate_limit_max_clients: int = Field(default=10000, ge=1)
    # 後端前面有幾層可信任代理（會在 X-Forwarded-For 右邊附加來源 IP）；0 表示不看這個標頭
    trusted_proxy_hops: int = Field(default=0, ge=0, le=10)

    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()

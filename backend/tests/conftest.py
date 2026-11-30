import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def demo_settings() -> Settings:
    return Settings(_env_file=None, generator_mode="demo", demo_delay_seconds=0)  # type: ignore[call-arg]


@pytest.fixture
def client(demo_settings: Settings) -> TestClient:
    return TestClient(create_app(demo_settings))

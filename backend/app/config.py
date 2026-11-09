"""Application settings, loaded from AGENTSCOPE_* environment variables."""
from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET = "dev-insecure-secret-change-me"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="AGENTSCOPE_", env_file=".env", extra="ignore")

    environment: str = "development"  # development | test | production
    database_url: str = "sqlite:///./agentscope.db"
    redis_url: str | None = None  # None => jobs run inline
    secret_key: str = DEV_SECRET
    access_token_minutes: int = 720
    cors_origins: list[str] = ["http://localhost:3000"]
    allow_registration: bool = True
    auto_create_tables: bool = True  # dev/test convenience; production uses Alembic
    max_body_bytes: int = 10_000_000
    login_attempts_per_minute: int = 10  # per IP + email
    ip_attempts_per_minute: int = 30  # per IP, any email (credential stuffing)

    # ingest limits
    max_batch_spans: int = 500
    max_field_chars: int = 20_000

    # detection tuning
    loop_threshold: int = 3
    max_llm_calls_per_trace: int = 25
    anomaly_min_samples: int = 20
    anomaly_zscore: float = 3.0

    # replay / llm-judge provider: "mock" or "openai" (any OpenAI-compatible API)
    replay_provider: str = "mock"
    replay_base_url: str = "https://api.openai.com/v1"
    replay_api_key: str | None = None
    replay_timeout_s: float = 60.0

    # server self-instrumentation (OpenTelemetry)
    otel_enabled: bool = False

    @model_validator(mode="after")
    def _check_production(self) -> "Settings":
        if self.environment == "production" and (self.secret_key == DEV_SECRET or len(self.secret_key) < 32):
            raise ValueError("AGENTSCOPE_SECRET_KEY must be set in production (at least 32 characters)")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()

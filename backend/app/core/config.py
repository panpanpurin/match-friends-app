from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_DIR / ".env", extra="ignore")

    environment: Literal["development", "production"] = "development"

    # JSON lines in production, readable text in development, unless set.
    log_format: Literal["json", "text"] | None = None
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    postgres_user: str
    postgres_password: str
    postgres_db: str
    postgres_host: str = "127.0.0.1"
    postgres_port: int = 5433

    secret_key: str = Field(min_length=32)
    access_token_minutes: int = Field(default=60 * 24, gt=0)

    # Live updates: a comment keeps idle streams open through proxies, and streams end
    # after a while so the browser reconnects and its session is checked again.
    events_heartbeat_seconds: float = Field(default=20, gt=0)
    events_max_seconds: float = Field(default=300, gt=0)

    # Failed sign-ins allowed per window.
    login_attempts_per_account: int = Field(default=5, gt=0)
    login_attempts_per_address: int = Field(default=30, gt=0)
    login_window_minutes: int = Field(default=15, gt=0)
    # Sign-up attempts allowed per address per window.
    signup_attempts_per_address: int = Field(default=5, gt=0)
    signup_window_minutes: int = Field(default=60, gt=0)
    # Wrong two-step codes allowed per account per window (the password was already right).
    two_factor_attempts: int = Field(default=5, gt=0)
    # Time to enter the code after the password.
    two_factor_login_minutes: int = Field(default=5, gt=0)

    @field_validator("postgres_password")
    @classmethod
    def reject_placeholder(cls, value: str) -> str:
        if value == "change-me":
            raise ValueError("replace the placeholder value from .env.example")
        return value

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def json_logs(self) -> bool:
        return self.log_format == "json" if self.log_format else self.is_production

    def database_url(self, database: str | None = None) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password,
            host=self.postgres_host,
            port=self.postgres_port,
            database=database or self.postgres_db,
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()

"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import List
from urllib.parse import urlparse
from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_INSECURE_JWT_PLACEHOLDERS = {
    "fogsignal-local-dev-secret-change-in-production-2026",
    "change-this-local-development-secret-key-at-least-32-chars",
}


class Settings(BaseSettings):
    """Runtime settings for FogSignal backend (local dev & AWS Lambda)."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "FogSignal API"
    app_version: str = "1.0.0"
    app_env: str = Field(default="development")
    use_mock_data: bool = Field(default=True)
    use_aws: bool = Field(default=False)
    log_level: str = Field(default="INFO")

    backend_host: str = Field(default="127.0.0.1")
    backend_port: int = Field(default=8000)
    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173"
    )

    # Auth & JWT
    auth_provider: str = Field(default="local")  # "local" | "cognito"
    jwt_secret_key: str = Field(
        default="fogsignal-local-dev-secret-change-in-production-2026"
    )
    jwt_algorithm: str = Field(default="HS256")
    jwt_expire_minutes: int = Field(default=720)

    # AWS
    aws_region: str = Field(default="us-east-1")
    cognito_user_pool_id: str = Field(default="")
    cognito_client_id: str = Field(default="")
    cognito_region: str = Field(default="us-east-1")

    dynamodb_users_table: str = Field(default="fogsignal-users")
    dynamodb_reports_table: str = Field(default="fogsignal-reports")
    dynamodb_assessments_table: str = Field(default="fogsignal-risk-assessments")
    dynamodb_notifications_table: str = Field(default="fogsignal-notifications")

    s3_bucket_name: str = Field(default="")
    sns_topic_arn: str = Field(default="")

    # AI / Intelligence
    ai_provider: str = Field(default="deterministic")  # "deterministic" | "sagemaker" | "bedrock"
    sagemaker_endpoint_name: str = Field(default="")
    bedrock_model_id: str = Field(default="")
    enable_external_weather: bool = Field(default=False)

    # Security / Upload / Rate limit controls
    max_upload_bytes: int = Field(default=5 * 1024 * 1024)  # 5 MB
    rate_limit_reports_per_window: int = Field(default=6)
    rate_limit_window_seconds: int = Field(default=300)
    duplicate_radius_km: float = Field(default=1.0)
    duplicate_window_minutes: int = Field(default=15)

    @field_validator("app_env")
    @classmethod
    def validate_app_env(cls, v: str) -> str:
        val = v.strip().lower()
        if val not in {"development", "staging", "production", "test"}:
            return "development"
        return val

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        if (
            self.app_env == "production"
            and self.auth_provider == "local"
            and (
                not self.jwt_secret_key
                or self.jwt_secret_key in _INSECURE_JWT_PLACEHOLDERS
                or len(self.jwt_secret_key) < 32
            )
        ):
            raise ValueError(
                "JWT_SECRET_KEY must be set to a random secret (>= 32 chars) when APP_ENV=production."
            )
        return self

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]
        if self.app_env == "production":
            safe_origins: List[str] = []
            for origin in origins:
                if origin == "*":
                    continue
                host = (urlparse(origin).hostname or "").lower()
                if host in {"localhost", "127.0.0.1", "::1"}:
                    continue
                safe_origins.append(origin)
            return safe_origins
        return origins or ["http://localhost:5173"]

    @property
    def is_demo_mode(self) -> bool:
        return self.use_mock_data and not self.use_aws


@lru_cache
def get_settings() -> Settings:
    return Settings()

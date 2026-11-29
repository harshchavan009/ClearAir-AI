from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded strictly from environment variables."""

    app_name: str = "ClearAir AI"
    app_env: str = "development"
    debug: bool = False
    secret_key: str = "dev-only-insecure-secret-change-in-production-32bytes"
    cors_allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000,https://clear-air-ai-pink.vercel.app"
    frontend_url: str = "https://clear-air-ai-pink.vercel.app"

    # Database & Supabase
    database_url: str = ""
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    # Environmental Data Providers
    open_meteo_commercial_api_key: str = ""
    openaq_api_key: str = ""
    data_gov_in_api_key: str = ""
    purpleair_api_key: str = ""
    firms_map_key: str = ""
    waqi_api_token: str = ""

    # Generative AI Provider
    llm_provider: str = "openai"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"

    # Freshness, ingestion, and demo behavior
    ingestion_interval_minutes: int = 15
    stale_data_threshold_minutes: int = 90
    demo_mode_allowed: bool = True

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins_list(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.cors_allowed_origins.split(",") if o.strip()]
        fe = self.frontend_url.strip().rstrip("/")
        if fe and fe not in origins:
            origins.append(fe)
        return origins

    @property
    def resolved_database_url(self) -> str:
        raw = self.database_url.strip()
        if raw:
            if raw.startswith("postgres://"):
                return "postgresql+psycopg://" + raw[len("postgres://"):]
            if raw.startswith("postgresql://"):
                return "postgresql+psycopg://" + raw[len("postgresql://"):]
            return raw
        return "sqlite:///./clearair_local.db"

    @property
    def is_postgres(self) -> bool:
        return self.resolved_database_url.startswith("postgres")

    @property
    def cookie_secure(self) -> bool:
        return self.app_env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()

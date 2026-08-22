from pydantic_settings import BaseSettings, SettingsConfigDict
class Settings(BaseSettings):
    app_name: str = 'AP Invoice Exception Assistant'
    max_upload_mb: int = 10
    tax_tolerance: float = 0.01
    amount_tolerance: float = 0.01
    low_price_pct: float = 5.0
    medium_price_pct: float = 10.0
    high_price_pct: float = 20.0
    review_confidence_threshold: float = 0.85
    llm_base_url: str | None = None
    llm_api_key: str | None = None
    llm_model: str = 'gpt-4o-mini'
    frontend_origins: str = 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:5175,http://127.0.0.1:5175,http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001'
    model_config = SettingsConfigDict(env_file='.env', extra='ignore')

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(',') if origin.strip()]

settings = Settings()

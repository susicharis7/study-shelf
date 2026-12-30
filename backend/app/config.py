from pathlib import Path
from urllib.parse import urlsplit

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


def split(names: str) -> list[str]:
    return [name.strip() for name in names.split(",") if name.strip()]


class Settings(BaseSettings):
    # Errors name the wrong setting but never show its value.
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore", hide_input_in_errors=True)

    db_host: str
    db_port: int = 5432
    db_user: str
    db_password: SecretStr = SecretStr("")
    db_name: str
    test_db_name: str = ""
    cors_origins: str
    app_url: str
    jwt_secret: SecretStr = Field(min_length=32)
    digest_secret: SecretStr = Field(min_length=32)
    cookie_secure: bool = True
    # Without it, no link for the daily email can be sent.
    n8n_confirm_url: str = ""
    seed_password: SecretStr = SecretStr("")
    # Without these two, only Ask is off.
    groq_api_key: SecretStr = SecretStr("")
    groq_models: str = ""

    @property
    def database_url(self) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.db_user,
            password=self.db_password.get_secret_value() or None,
            host=self.db_host,
            port=self.db_port,
            database=self.db_name,
        )

    @property
    def cors_origin_list(self) -> list[str]:
        return split(self.cors_origins)

    @property
    def app_host(self) -> str:
        """The address of the app without `https://`, as a browser or an agent sends it."""
        return urlsplit(self.app_url).netloc

    @property
    def groq_model_list(self) -> list[str]:
        return split(self.groq_models)


settings = Settings()

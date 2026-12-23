from collections.abc import Iterator

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings


def make_engine(url: str) -> Engine:
    return create_engine(
        url,
        # Replaces connections that broke, for example after a database restart.
        pool_pre_ping=True,
        connect_args={"connect_timeout": 2},
    )


SessionLocal = sessionmaker(bind=make_engine(settings.database_url))


def get_db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session

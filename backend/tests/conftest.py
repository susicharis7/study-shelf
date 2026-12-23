from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, make_url

from app.config import settings
from app.database import SessionLocal, make_engine
from app.main import app


def require_test_database(url: str | None) -> str:
    """Return the URL only if it points to a database that is safe to test on."""
    if not url or not (make_url(url).database or "").endswith("_test"):
        raise RuntimeError("TEST_DATABASE_URL must point to a database whose name ends in _test")
    return url


@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    engine = make_engine(require_test_database(settings.test_database_url))
    yield engine
    engine.dispose()


@pytest.fixture(autouse=True)
def use_test_database(engine: Engine) -> None:
    """Point the app at the test database before every test."""
    SessionLocal.configure(bind=engine)


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client

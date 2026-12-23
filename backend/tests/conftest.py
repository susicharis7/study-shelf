from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.config import settings
from app.database import SessionLocal, make_engine
from app.main import app


def require_test_database(name: str) -> str:
    """Return the name only if the database is safe to test on."""
    if not name.endswith("_test"):
        raise RuntimeError("TEST_DB_NAME must end in _test")
    return name


@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    name = require_test_database(settings.test_db_name)
    engine = make_engine(settings.database_url.set(database=name))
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

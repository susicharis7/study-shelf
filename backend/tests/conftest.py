from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, make_url
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.main import app


def require_test_database(url: str | None) -> str:
    """Return the URL only if it points to a database that is safe to test on."""
    if not url or not (make_url(url).database or "").endswith("_test"):
        raise RuntimeError("TEST_DATABASE_URL must point to a database whose name ends in _test")
    return url


@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    engine = create_engine(require_test_database(settings.test_database_url))
    yield engine
    engine.dispose()


@pytest.fixture
def client(engine: Engine) -> Iterator[TestClient]:
    def get_test_db() -> Iterator[Session]:
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = get_test_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

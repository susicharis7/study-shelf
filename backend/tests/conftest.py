from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Connection, Engine, text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal, make_engine
from app.main import app

ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"


def require_test_database(name: str) -> str:
    """Return the name only if the database is safe to test on."""
    if not name.endswith("_test"):
        raise RuntimeError("TEST_DB_NAME must end in _test")
    return name


def alembic_config(connection: Connection) -> Config:
    config = Config(ALEMBIC_INI)
    config.attributes["connection"] = connection
    return config


@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    """Empty the test database, then build it with the migrations."""
    name = require_test_database(settings.test_db_name)
    engine = make_engine(settings.database_url.set(database=name))
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
        command.upgrade(alembic_config(connection), "head")
    yield engine
    engine.dispose()


@pytest.fixture(autouse=True)
def connection(engine: Engine) -> Iterator[Connection]:
    """Point the app at the test database, and undo everything each test writes."""
    with engine.connect() as connection:
        transaction = connection.begin()
        # Savepoints let the app commit as usual inside the outer transaction.
        SessionLocal.configure(bind=connection, join_transaction_mode="create_savepoint")
        yield connection
        transaction.rollback()


@pytest.fixture
def db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


@pytest.fixture
def new_client() -> Callable[[], TestClient]:
    """Create browsers that don't share cookies."""
    # Cookies marked as secure are sent only over HTTPS.
    return lambda: TestClient(app, base_url="https://testserver")


@pytest.fixture
def client(new_client: Callable[[], TestClient]) -> Iterator[TestClient]:
    with new_client() as test_client:
        yield test_client


def register(client: TestClient, email: str) -> TestClient:
    body = {"email": email, "password": "correct horse battery"}
    assert client.post("/api/auth/register", json=body).status_code == 201
    return client


@pytest.fixture
def student(new_client: Callable[[], TestClient]) -> TestClient:
    """A browser with a logged-in student."""
    return register(new_client(), "amina@example.com")


@pytest.fixture
def other_student(new_client: Callable[[], TestClient]) -> TestClient:
    """A second student, who must never reach the first one's data."""
    return register(new_client(), "tarik@example.com")

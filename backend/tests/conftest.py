import asyncio
from collections import Counter
from collections.abc import Callable, Iterator, Sequence
from pathlib import Path
from typing import Any
from zlib import crc32

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import Connection, Engine, text
from sqlalchemy.orm import Session

from app import database
from app.config import settings
from app.database import SessionLocal, make_engine
from app.main import app
from app.services import ask_limits, daily_email, embeddings, groq, note_search, parts, reranker

REAL_EMBED_TEXTS = embeddings.embed_texts
REAL_SCORE = reranker.score
REAL_WRITE_ANSWER = groq.write_answer
ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"


def require_test_database(name: str) -> str:
    """Return the name only if the database is safe to test on."""
    if not name.endswith("_test"):
        raise RuntimeError("TEST_DB_NAME must end in _test")
    return name


def alembic_config(connection: Connection | None) -> Config:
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


def check_thread() -> None:
    """A model that works in the thread of the server would stop all other requests."""
    with pytest.raises(RuntimeError, match="no running event loop"):
        asyncio.get_running_loop()


@pytest.fixture
def real_embed_texts() -> Callable:
    return REAL_EMBED_TEXTS


@pytest.fixture(autouse=True)
def embedded(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Replace the embedding model, and return the texts it was asked for.

    In this imitation, each number counts some words, so texts that share words are similar.
    """
    asked: list[str] = []

    def embed_texts(texts: Sequence[str]) -> list[list[float]]:
        check_thread()
        asked.extend(texts)
        result = []
        for one in texts:
            numbers = [0.0] * 383 + [0.01]
            for word in one.lower().split():
                numbers[crc32(word.encode()) % 383] += 1
            result.append(numbers)
        return result

    monkeypatch.setattr(embeddings, "embed_texts", embed_texts)
    return asked


@pytest.fixture
def real_score() -> Callable:
    return REAL_SCORE


@pytest.fixture(autouse=True)
def no_reranker(monkeypatch: pytest.MonkeyPatch) -> None:
    """Replace the reranker with an imitation that counts the words both texts share."""

    def score(question: str, texts: Sequence[str]) -> list[float]:
        check_thread()
        words = set(question.lower().split())
        return [float(len(words & set(text.lower().split()))) for text in texts]

    monkeypatch.setattr(reranker, "score", score)


@pytest.fixture
def real_write_answer() -> Callable:
    return REAL_WRITE_ANSWER


@pytest.fixture(autouse=True)
def no_groq(monkeypatch: pytest.MonkeyPatch) -> None:
    """No test may send a real question, even with a key in `.env`."""

    async def refuse(_: object) -> str:
        pytest.fail("This test must replace Groq")

    monkeypatch.setattr(groq, "write_answer", refuse)


@pytest.fixture(autouse=True)
def new_locks(monkeypatch: pytest.MonkeyPatch) -> None:
    """A lock works only for the server that used it first, and each test starts its own."""
    for module in (note_search, parts):
        monkeypatch.setattr(module, "one_at_a_time", asyncio.Lock())
    places = asyncio.Semaphore(database.MAX_CONNECTIONS)
    monkeypatch.setattr(database, "free_connections", places)


@pytest.fixture(autouse=True)
def new_limits(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(ask_limits, "asked", Counter())
    monkeypatch.setattr(ask_limits, "running", set())
    monkeypatch.setattr(daily_email, "links", Counter())


@pytest.fixture(autouse=True)
def no_n8n(monkeypatch: pytest.MonkeyPatch) -> None:
    """No test may ask a real n8n for an email, even if one is running."""
    monkeypatch.setattr(settings, "n8n_confirm_url", "")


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


class Agent:
    """An AI agent that knows one access key."""

    def __init__(self, server: TestClient, key: str) -> None:
        self.server = server
        self.headers = {"Authorization": f"Bearer {key}"}

    def send(self, method: str, params: dict | None = None, **headers: str) -> Response:
        body = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}}
        return self.server.post("/mcp", json=body, headers=self.headers | headers)

    def call(self, tool: str, **arguments: object) -> dict:
        """Use a tool, and return its result. `isError` says if it failed."""
        response = self.send("tools/call", {"name": tool, "arguments": arguments})
        assert response.status_code == 200
        return response.json()["result"]

    def use(self, tool: str, **arguments: object) -> Any:
        """Use a tool that must work, and return only its answer."""
        result = self.call(tool, **arguments)
        assert not result["isError"], result
        answer = result["structuredContent"]
        # The SDK puts a list in an object.
        return answer["result"] if answer.keys() == {"result"} else answer


@pytest.fixture
def mcp_server() -> Iterator[TestClient]:
    with TestClient(app, base_url="http://localhost:8000") as server:
        yield server


def connect(server: TestClient, student: TestClient) -> Agent:
    return Agent(server, student.post("/api/keys", json={"name": "Laptop"}).json()["key"])


@pytest.fixture
def agent(mcp_server: TestClient, student: TestClient) -> Agent:
    return connect(mcp_server, student)


@pytest.fixture
def other_agent(mcp_server: TestClient, other_student: TestClient) -> Agent:
    return connect(mcp_server, other_student)

from collections.abc import Iterator

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app


def test_health_is_ok_when_the_database_answers(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_is_503_when_the_database_is_unreachable(client: TestClient) -> None:
    # Nothing listens on port 1, so this connection really fails.
    unreachable = create_engine("postgresql+psycopg://nobody@127.0.0.1:1/missing")

    def get_unreachable_db() -> Iterator[Session]:
        with Session(unreachable) as session:
            yield session

    app.dependency_overrides[get_db] = get_unreachable_db
    response = client.get("/api/health")

    assert response.status_code == 503
    # The exact body also proves that no connection details leak.
    assert response.json() == {"status": "error", "database": "unavailable"}

import socket
import threading
import time

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.database import SessionLocal, make_engine

UNAVAILABLE = {"status": "error", "database": "unavailable"}


def test_health_is_ok_when_the_database_answers(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_is_503_when_the_database_is_stopped(client: TestClient) -> None:
    # Nothing listens on port 1, so this connection really fails.
    SessionLocal.configure(bind=make_engine("postgresql+psycopg://nobody@127.0.0.1:1/missing"))

    response = client.get("/api/health")

    assert response.status_code == 503
    # The exact body also proves that no connection details leak.
    assert response.json() == UNAVAILABLE


def test_health_does_not_wait_long_for_a_silent_database(client: TestClient) -> None:
    # This server accepts connections but never replies. It closes after 6 seconds,
    # so the test fails instead of hanging if the app has no time limit.
    with socket.create_server(("127.0.0.1", 0)) as server:
        closer = threading.Timer(6, server.close)
        closer.start()
        port = server.getsockname()[1]
        url = f"postgresql+psycopg://nobody@127.0.0.1:{port}/missing"
        SessionLocal.configure(bind=make_engine(url))

        started = time.monotonic()
        response = client.get("/api/health")
        seconds = time.monotonic() - started
        closer.cancel()

    assert response.status_code == 503
    assert response.json() == UNAVAILABLE
    assert seconds < 3.5


def test_health_recovers_when_the_database_drops_the_connection(
    client: TestClient, engine: Engine
) -> None:
    assert client.get("/api/health").status_code == 200

    # A separate engine ends every other connection, as a database restart does.
    admin = make_engine(engine.url.render_as_string(hide_password=False))
    with admin.connect() as connection:
        connection.execute(
            text(
                "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                "WHERE datname = current_database() AND pid <> pg_backend_pid()"
            )
        )
    admin.dispose()

    assert client.get("/api/health").status_code == 200

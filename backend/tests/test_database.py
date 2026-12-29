from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.database import SessionLocal, make_engine
from app.dependencies import Database
from app.services.errors import TooSlowError


def test_many_requests_at_once_all_get_an_answer(engine: Engine) -> None:
    # The tests normally share one connection. This one needs the real set of connections.
    SessionLocal.configure(bind=engine)
    app = FastAPI()

    @app.get("/slow")
    def slow(db: Database) -> str:
        db.execute(text("SELECT pg_sleep(0.02)"))
        return "done"

    with TestClient(app, raise_server_exceptions=False) as client:
        with ThreadPoolExecutor(100) as browsers:
            answers = list(browsers.map(lambda _: client.get("/slow"), range(100)))

    assert [answer.status_code for answer in answers] == [200] * 100


@pytest.mark.parametrize(("seconds", "limit"), [({}, "5s"), ({"max_query_seconds": 0}, "0")])
def test_a_query_of_the_app_has_a_time_limit_and_a_migration_can_have_none(
    engine: Engine, seconds: dict[str, int], limit: str
) -> None:
    own_engine = make_engine(engine.url, **seconds)
    with own_engine.connect() as connection:
        assert connection.scalar(text("SHOW statement_timeout")) == limit
    own_engine.dispose()


def test_a_query_that_takes_too_long_is_stopped(engine: Engine) -> None:
    own_engine = make_engine(engine.url, max_query_seconds=1)
    with own_engine.connect() as connection, pytest.raises(TooSlowError):
        connection.execute(text("SELECT pg_sleep(3)"))
    own_engine.dispose()


def test_a_stopped_query_gives_503(student: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    def stop(*_: object, **__: object) -> None:
        raise TooSlowError

    monkeypatch.setattr("app.services.notes.list_notes", stop)

    answer = student.get("/api/notes")

    assert (answer.status_code, answer.json()) == (503, {"detail": "This took too long"})

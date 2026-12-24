from concurrent.futures import ThreadPoolExecutor

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.database import SessionLocal
from app.dependencies import Database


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

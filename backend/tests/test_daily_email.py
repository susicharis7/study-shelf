"""The switch for the daily email and its link. n8n is replaced by an imitation."""

import asyncio
import json
import logging
from collections.abc import Callable
from datetime import UTC, date, datetime

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app import database
from app.config import settings
from app.dependencies import COOKIE_NAME
from app.models import User
from app.services import daily_email, digest
from app.services.tokens import create_token

AMINA = "amina@example.com"
SENT = httpx2.Response(200, json={"sent": True})
Reply = httpx2.Response | Exception


class N8n:
    """Keeps the requests it gets, and answers all of them in the same way."""

    def __init__(self) -> None:
        self.requests: list[httpx2.Request] = []
        self.reply: Reply = SENT

    def answer(self, request: httpx2.Request) -> httpx2.Response:
        self.requests.append(request)
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply

    @property
    def link(self) -> str:
        return json.loads(self.requests[-1].content)["link"]

    @property
    def token(self) -> str:
        return self.link.partition("#")[2]


@pytest.fixture(autouse=True)
def n8n(monkeypatch: pytest.MonkeyPatch) -> N8n:
    n8n = N8n()
    client = httpx2.AsyncClient
    monkeypatch.setattr(settings, "n8n_confirm_url", "http://n8n.test/webhook/confirm-email")
    monkeypatch.setattr(settings, "app_url", "https://shelf.test/")
    monkeypatch.setattr(
        daily_email.httpx2,
        "AsyncClient",
        lambda **options: client(transport=httpx2.MockTransport(n8n.answer), **options),
    )
    return n8n


def turn(student: TestClient, on: bool) -> dict[str, bool]:
    response = student.put("/api/daily-email", json={"on": on})
    assert response.status_code == 200
    return response.json()


def get_link(student: TestClient) -> int:
    return student.post("/api/daily-email/link").status_code


def confirm(client: TestClient, token: str) -> int:
    return client.post("/api/daily-email/confirm", json={"token": token}).status_code


def test_it_is_off_at_first_and_each_student_has_their_own_switch(
    student: TestClient, other_student: TestClient
) -> None:
    off = {"on": False, "confirmed": False}
    assert student.get("/api/daily-email").json() == off

    assert turn(student, True) == {"on": True, "confirmed": False}

    assert student.get("/api/daily-email").json() == {"on": True, "confirmed": False}
    assert other_student.get("/api/daily-email").json() == off
    assert turn(student, False) == off


@pytest.mark.parametrize("body", [{}, {"on": None}, {"on": "true"}, {"on": 1}])
def test_the_switch_is_only_on_or_off(student: TestClient, body: dict) -> None:
    assert student.put("/api/daily-email", json=body).status_code == 422


def test_the_switch_and_the_link_need_a_login(client: TestClient, n8n: N8n) -> None:
    assert client.get("/api/daily-email").status_code == 401
    assert client.put("/api/daily-email", json={"on": True}).status_code == 401
    assert get_link(client) == 401
    assert n8n.requests == []


def test_the_link_confirms_the_address_without_a_login(
    student: TestClient, other_student: TestClient, client: TestClient, n8n: N8n
) -> None:
    turn(student, True)
    turn(other_student, True)

    assert get_link(student) == 204

    [request] = n8n.requests
    # The web app waits 30 seconds, so it hears about every link.
    assert request.extensions["timeout"]["read"] == 20
    assert (request.method, str(request.url)) == ("POST", settings.n8n_confirm_url)
    assert request.headers["X-Digest-Secret"] == settings.digest_secret.get_secret_value()
    assert json.loads(request.content) == {"email": AMINA, "link": n8n.link}
    assert n8n.link.startswith("https://shelf.test/confirm-email#")

    assert confirm(client, n8n.token) == 204
    assert student.get("/api/daily-email").json() == {"on": True, "confirmed": True}
    assert other_student.get("/api/daily-email").json() == {"on": True, "confirmed": False}
    # It is not a login.
    assert client.get("/api/daily-email").status_code == 401


def test_a_confirmed_address_stays_confirmed(
    student: TestClient, client: TestClient, n8n: N8n, db: Session
) -> None:
    turn(student, True)
    get_link(student)
    confirm(client, n8n.token)
    assert db.scalar(select(User.email_confirmed_at)) is not None
    # The database has one time for the whole test, so only an older one shows a change.
    confirmed_at = datetime(2027, 1, 1, tzinfo=UTC)
    db.execute(update(User).values(email_confirmed_at=confirmed_at))
    db.commit()

    assert confirm(client, n8n.token) == 204
    assert turn(student, False) == {"on": False, "confirmed": True}
    assert turn(student, True) == {"on": True, "confirmed": True}

    db.expire_all()
    assert db.scalar(select(User.email_confirmed_at)) == confirmed_at


def test_confirming_does_not_turn_the_email_on_again(
    student: TestClient, client: TestClient, n8n: N8n
) -> None:
    turn(student, True)
    get_link(student)
    turn(student, False)

    assert confirm(client, n8n.token) == 204
    assert student.get("/api/daily-email").json() == {"on": False, "confirmed": True}


def test_no_link_is_sent_when_none_is_needed(
    student: TestClient, client: TestClient, n8n: N8n
) -> None:
    refused = student.post("/api/daily-email/link")
    assert (refused.status_code, refused.json()) == (
        409,
        {"detail": "Turn the daily email on first"},
    )
    assert n8n.requests == []

    turn(student, True)
    get_link(student)
    confirm(client, n8n.token)

    refused = student.post("/api/daily-email/link")
    assert (refused.status_code, refused.json()) == (
        409,
        {"detail": "Your address is already confirmed"},
    )
    assert len(n8n.requests) == 1


def test_a_student_gets_three_links_a_day(
    student: TestClient, other_student: TestClient, n8n: N8n, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(digest, "today", lambda: date(2027, 1, 1))
    for one in (student, other_student):
        turn(one, True)

    assert [get_link(student) for _ in range(4)] == [204, 204, 204, 429]
    # Turning it off and on doesn't help.
    turn(student, False)
    turn(student, True)
    assert get_link(student) == 429
    assert len(n8n.requests) == 3
    assert get_link(other_student) == 204

    monkeypatch.setattr(digest, "today", lambda: date(2027, 1, 2))
    assert get_link(student) == 204
    assert [day for day, _ in daily_email.links] == [date(2027, 1, 2)]


def test_many_requests_at_once_get_no_more_links(
    student: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    turn(student, True)
    user_id = db.scalar(select(User.id))
    sent = []

    async def send_slowly(_: str, link: str) -> None:
        sent.append(link)
        await asyncio.sleep(0.05)

    async def ask_at_once() -> list[None | BaseException]:
        # All tests share one connection, so they read the database one after the other.
        monkeypatch.setattr(database, "free_connections", asyncio.Semaphore(1))
        asks = [daily_email.send_link(user_id) for _ in range(10)]
        return await asyncio.gather(*asks, return_exceptions=True)

    monkeypatch.setattr(daily_email, "_ask_n8n", send_slowly)
    answers = asyncio.run(ask_at_once())

    assert len(sent) == answers.count(None) == 3
    assert sum(isinstance(one, daily_email.NoLinksLeftError) for one in answers) == 7


@pytest.mark.parametrize(
    "reply",
    [
        httpx2.ConnectError("refused"),
        httpx2.Response(404, json={"message": "The webhook is not registered"}),
        httpx2.Response(500, json={"message": "Error in workflow"}),
        # n8n started the workflow, but nobody knows if the email was sent.
        httpx2.Response(200, json={"message": "Workflow was started"}),
        httpx2.Response(200, text="not JSON"),
    ],
)
def test_a_link_that_could_not_be_sent_does_not_count(
    student: TestClient, n8n: N8n, reply: Reply, caplog: pytest.LogCaptureFixture
) -> None:
    turn(student, True)
    n8n.reply = reply

    with caplog.at_level(logging.INFO):
        assert {get_link(student) for _ in range(4)} == {503}

    assert "n8n" in caplog.text
    assert AMINA not in caplog.text
    assert n8n.token not in caplog.text
    n8n.reply = SENT
    assert [get_link(student) for _ in range(4)] == [204, 204, 204, 429]


@pytest.mark.parametrize(
    "error", [httpx2.ReadTimeout, httpx2.ReadError, httpx2.RemoteProtocolError]
)
def test_a_link_that_may_still_arrive_counts(
    student: TestClient,
    n8n: N8n,
    error: type[httpx2.TransportError],
    caplog: pytest.LogCaptureFixture,
) -> None:
    turn(student, True)
    n8n.reply = error("no answer")

    with caplog.at_level(logging.INFO):
        assert [get_link(student) for _ in range(4)] == [503, 503, 503, 429]

    assert "n8n did not say" in caplog.text
    assert AMINA not in caplog.text
    assert n8n.token not in caplog.text


def test_without_the_address_of_n8n_only_the_link_is_missing(
    student: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "n8n_confirm_url", "")
    turn(student, True)

    refused = student.post("/api/daily-email/link")

    assert (refused.status_code, refused.json()) == (503, {"detail": "The email couldn't be sent"})


def test_a_wrong_link_confirms_nothing(
    student: TestClient, client: TestClient, n8n: N8n, db: Session
) -> None:
    turn(student, True)
    get_link(student)
    user_id = db.scalar(select(User.id))

    for token in ("", "nonsense", n8n.token[:-2], create_token(user_id)):
        response = client.post("/api/daily-email/confirm", json={"token": token})
        assert response.status_code == 422
        assert response.json() == {"detail": "This link doesn't work any more"}

    assert student.get("/api/daily-email").json()["confirmed"] is False


def test_a_link_works_only_for_its_own_account_and_address(
    student: TestClient, client: TestClient, n8n: N8n, db: Session
) -> None:
    turn(student, True)
    get_link(student)

    db.scalars(select(User)).one().email = "new@example.com"
    db.commit()
    assert confirm(client, n8n.token) == 422

    db.execute(delete(User))
    db.commit()
    assert confirm(client, n8n.token) == 422


def test_a_link_does_not_work_as_a_login(
    student: TestClient, new_client: Callable[[], TestClient], n8n: N8n
) -> None:
    turn(student, True)
    get_link(student)
    stranger = new_client()
    stranger.cookies.set(COOKIE_NAME, n8n.token)

    assert stranger.get("/api/auth/me").status_code == 401

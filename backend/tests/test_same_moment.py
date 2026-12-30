"""Requests that arrive at the same moment, on separate database connections."""

import asyncio
import time
from collections.abc import Callable, Iterator
from concurrent.futures import Future, ThreadPoolExecutor
from contextlib import nullcontext

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response
from pydantic import SecretStr
from sqlalchemy import Engine, event, text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal
from app.main import app
from app.services import ask_limits, groq, note_search, parts, reranker
from tests.conftest import Agent

# Every change of a student starts by locking the student's row.
TAKE_THE_TURN = text("SELECT id FROM users WHERE email = 'amina@example.com' FOR NO KEY UPDATE")
WAITING = text(
    "SELECT count(*) FROM pg_stat_activity"
    " WHERE datname = current_database() AND wait_event_type = 'Lock'"
)


@pytest.fixture(autouse=True)
def connection(engine: Engine) -> Iterator[None]:
    """Save for real instead of in one shared transaction, and clean up afterwards."""
    SessionLocal.configure(bind=engine, join_transaction_mode="conditional_savepoint")
    yield
    with engine.begin() as cleanup:
        cleanup.execute(text("TRUNCATE users, revoked_tokens CASCADE"))


@pytest.fixture
def during(engine: Engine) -> Iterator[Callable[[str, Callable[[], Response]], Response]]:
    """Send a request while another change is halfway, then let that change finish."""

    def run(sql: str, send: Callable[[], Response]) -> Response:
        with engine.connect() as other, engine.connect() as watcher:
            other.execute(TAKE_THE_TURN)
            other.execute(text(sql))
            answer: Future[Response] = pool.submit(send)
            deadline = time.monotonic() + 5
            while not watcher.scalar(WAITING):
                watcher.rollback()
                assert not answer.done(), "The request did not wait for the other change"
                assert time.monotonic() < deadline
                time.sleep(0.01)
            other.commit()
            return answer.result(timeout=5)

    with ThreadPoolExecutor() as pool:
        yield run


@pytest.fixture
def shelf(student: TestClient) -> dict[str, int]:
    """A course and a tag, and a note that uses both."""
    course = student.post("/api/courses", json={"name": "Databases"}).json()["id"]
    tag = student.post("/api/tags", json={"name": "Exam"}).json()["id"]
    body = {"course_id": course, "title": "Joins", "tag_ids": [tag]}
    note = student.post("/api/notes", json=body).json()["id"]
    return {"courses": course, "tags": tag, "notes": note}


@pytest.mark.parametrize("table", ["courses", "tags", "notes"])
@pytest.mark.parametrize("method", ["POST", "PATCH", "DELETE"])
def test_every_change_waits_for_the_one_before_it(
    student: TestClient, shelf: dict[str, int], during: Callable, method: str, table: str
) -> None:
    path = f"/api/{table}" if method == "POST" else f"/api/{table}/{shelf[table]}"
    body = {"course_id": shelf["courses"], "title": "New"} if table == "notes" else {"name": "New"}

    response = during(
        "SELECT 1", lambda: student.request(method, path, json=None if method == "DELETE" else body)
    )

    assert response.status_code == {"POST": 201, "PATCH": 200, "DELETE": 204}[method]


@pytest.mark.parametrize("method", ["POST", "DELETE"])
def test_a_change_of_the_keys_waits_too(student: TestClient, during: Callable, method: str) -> None:
    path, body = "/api/keys", {"name": "Laptop"}
    if method == "DELETE":
        path, body = f"{path}/{student.post(path, json=body).json()['id']}", None

    response = during("SELECT 1", lambda: student.request(method, path, json=body))

    assert response.status_code == {"POST": 201, "DELETE": 204}[method]


def test_reading_and_other_students_never_wait(
    student: TestClient, other_student: TestClient, shelf: dict[str, int], engine: Engine
) -> None:
    paths = [f"/api/{table}{end}" for table in shelf for end in ("", f"/{shelf[table]}")]
    paths.remove(f"/api/tags/{shelf['tags']}")  # Reading one tag has no address.

    with ThreadPoolExecutor() as pool, engine.connect() as other:
        other.execute(TAKE_THE_TURN)
        requests = [pool.submit(student.get, path) for path in paths]
        requests.append(pool.submit(other_student.post, "/api/tags", json={"name": "Exam"}))
        answers = [request.result(timeout=5).status_code for request in requests]

    assert answers == [200] * len(paths) + [201]


@pytest.mark.parametrize("table", ["courses", "tags", "notes"])
@pytest.mark.parametrize("method", ["POST", "PATCH"])
def test_an_item_is_deleted_right_after_it_is_saved(
    student: TestClient, shelf: dict[str, int], engine: Engine, method: str, table: str
) -> None:
    path = f"/api/{table}" if method == "POST" else f"/api/{table}/{shelf[table]}"
    name = "title" if table == "notes" else "name"
    body = {name: "New"} | ({"tag_ids": [shelf["tags"]]} if table == "notes" else {})
    if (method, table) == ("POST", "notes"):
        body["course_id"] = shelf["courses"]

    def delete_everything(_: Session) -> None:
        with engine.begin() as other:
            other.execute(text("DELETE FROM courses"))
            other.execute(text("DELETE FROM tags"))

    event.listen(SessionLocal, "after_commit", delete_everything)
    try:
        response = student.request(method, path, json=body)
    finally:
        event.remove(SessionLocal, "after_commit", delete_everything)

    assert response.status_code == (201 if method == "POST" else 200)
    assert response.json()[name] == "New"
    assert student.get(f"/api/{table}").json() in ([], {"items": [], "total": 0})


def test_a_course_and_a_tag_with_many_shared_notes_are_deleted_at_once(
    student: TestClient, shelf: dict[str, int], engine: Engine
) -> None:
    with engine.begin() as other:
        other.execute(
            text(
                "WITH added AS (INSERT INTO notes (user_id, course_id, title, body)"
                " SELECT user_id, id, 'Joins', '' FROM courses, generate_series(1, 2000)"
                " RETURNING id, user_id)"
                " INSERT INTO note_tags (note_id, tag_id, user_id)"
                " SELECT added.id, tags.id, added.user_id FROM added, tags"
            )
        )

    with ThreadPoolExecutor() as pool:
        paths = [f"/api/{table}/{shelf[table]}" for table in ("courses", "tags")]
        answers = list(pool.map(student.delete, paths))

    assert [answer.status_code for answer in answers] == [204, 204]


@pytest.mark.parametrize(("table", "field"), [("courses", "course_id"), ("tags", "tag_ids")])
def test_a_course_or_tag_is_deleted_while_a_note_is_saved_with_it(
    student: TestClient, shelf: dict[str, int], during: Callable, table: str, field: str
) -> None:
    body = {"course_id": shelf["courses"], "title": "New", "tag_ids": [shelf["tags"]]}

    response = during(f"DELETE FROM {table}", lambda: student.post("/api/notes", json=body))

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]


@pytest.mark.parametrize(("table", "field"), [("courses", "course_id"), ("tags", "tag_ids")])
def test_a_course_or_tag_is_deleted_while_a_note_moves_to_it(
    student: TestClient, shelf: dict[str, int], during: Callable, table: str, field: str
) -> None:
    new = student.post(f"/api/{table}", json={"name": "New"}).json()["id"]
    body = {field: new if table == "courses" else [new]}

    response = during(
        f"DELETE FROM {table} WHERE name = 'New'",
        lambda: student.patch(f"/api/notes/{shelf['notes']}", json=body),
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]


def test_a_tag_is_deleted_while_it_is_removed_from_a_note(
    student: TestClient, shelf: dict[str, int], during: Callable
) -> None:
    response = during(
        "DELETE FROM tags",
        lambda: student.patch(f"/api/notes/{shelf['notes']}", json={"tag_ids": []}),
    )

    assert (response.status_code, response.json()["tags"]) == (200, [])


@pytest.mark.parametrize(
    ("table", "body"),
    [("courses", {"name": "New"}), ("tags", {"name": "New"}), ("notes", {"title": "New"})],
)
def test_an_item_is_deleted_while_it_is_changed(
    student: TestClient, shelf: dict[str, int], during: Callable, table: str, body: dict
) -> None:
    response = during(
        f"DELETE FROM {table}", lambda: student.patch(f"/api/{table}/{shelf[table]}", json=body)
    )

    assert response.status_code == 404


@pytest.mark.parametrize("table", ["courses", "tags", "notes"])
def test_an_item_is_deleted_twice(
    student: TestClient, shelf: dict[str, int], during: Callable, table: str
) -> None:
    response = during(
        f"DELETE FROM {table}", lambda: student.delete(f"/api/{table}/{shelf[table]}")
    )

    assert response.status_code == 404


def test_the_last_of_two_changes_wins_and_keeps_the_other_fields(
    student: TestClient, shelf: dict[str, int], during: Callable
) -> None:
    response = during(
        "UPDATE notes SET status = 'done', title = 'First'",
        lambda: student.patch(f"/api/notes/{shelf['notes']}", json={"title": "Joins"}),
    )

    assert response.status_code == 200
    assert (response.json()["title"], response.json()["status"]) == ("Joins", "done")


@pytest.mark.parametrize("path", ["/api/courses", "/api/tags"])
def test_the_same_name_is_created_many_times_at_once(student: TestClient, path: str) -> None:
    with ThreadPoolExecutor(8) as pool:
        requests = [pool.submit(student.post, path, json={"name": "Same"}) for _ in range(8)]

    assert sorted(request.result().status_code for request in requests) == [201] + [409] * 7


def test_many_changes_to_the_same_note_at_once(student: TestClient, shelf: dict[str, int]) -> None:
    changes = [{"tag_ids": []}, {"tag_ids": [shelf["tags"]]}, {"course_id": shelf["courses"]}] * 5
    path = f"/api/notes/{shelf['notes']}"

    with ThreadPoolExecutor(8) as pool:
        requests = [pool.submit(student.patch, path, json=change) for change in changes]

    assert {request.result().status_code for request in requests} == {200}


def test_agents_of_two_students_at_once_never_mix_their_data(
    student: TestClient, other_student: TestClient, agent: Agent, other_agent: Agent
) -> None:
    courses = {
        one: browser.post("/api/courses", json={"name": name}).json()["id"]
        for one, browser, name in ((agent, student, "Mine"), (other_agent, other_student, "Theirs"))
    }

    def add_and_look(one: Agent) -> set[str]:
        one.use("add_note", course_id=courses[one], title="Same title")
        return {note["course"] for note in one.use("search_notes", limit=50)["notes"]}

    with ThreadPoolExecutor(12) as pool:
        answers = list(pool.map(add_and_look, [agent, other_agent] * 25))

    assert answers == [{"Mine"}, {"Theirs"}] * 25
    assert [one.use("search_notes")["total"] for one in (agent, other_agent)] == [25, 25]


def test_other_requests_work_while_many_answers_are_waiting(
    student: TestClient, shelf: dict[str, int], monkeypatch: pytest.MonkeyPatch
) -> None:
    """More answers than the 15 places in the database, so a waiting one must not keep its place."""
    monkeypatch.setattr(settings, "groq_api_key", SecretStr("key"))
    monkeypatch.setattr(settings, "groq_models", "first")
    waiting = 0
    everyone_waits, may_answer = asyncio.Event(), asyncio.Event()
    # Here one student stands for many, who could all ask at the same time.
    monkeypatch.setattr(ask_limits, "one_question", lambda _: nullcontext())

    async def slow(_: object) -> str:
        nonlocal waiting
        waiting += 1
        if waiting == 16:
            everyone_waits.set()
        await may_answer.wait()
        return "Rows [1]."

    async def wait_for_everyone() -> None:
        await asyncio.wait_for(everyone_waits.wait(), 10)

    monkeypatch.setattr(groq, "write_answer", slow)
    # One server for all requests, so they share the places.
    cookies = {"study_shelf_login": student.cookies["study_shelf_login"]}
    with (
        TestClient(app, base_url="https://testserver", cookies=cookies) as server,
        ThreadPoolExecutor(17) as pool,
    ):
        body = {"question": "What do joins do?"}
        questions = [pool.submit(server.post, "/api/ask", json=body) for _ in range(16)]
        try:
            server.portal.call(wait_for_everyone)
            assert pool.submit(server.get, "/api/notes").result(timeout=5).status_code == 200
        finally:
            server.portal.call(may_answer.set)
        answers = [one.result(timeout=5).json()["answer"] for one in questions]
    assert answers == ["Rows [1]."] * 16


def test_a_second_question_waits_for_the_answer_to_the_first(
    student: TestClient,
    other_student: TestClient,
    shelf: dict[str, int],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "groq_api_key", SecretStr("key"))
    monkeypatch.setattr(settings, "groq_models", "first")
    asked, may_answer = asyncio.Event(), asyncio.Event()

    async def slow(_: object) -> str:
        asked.set()
        await may_answer.wait()
        return "Rows [1]."

    monkeypatch.setattr(groq, "write_answer", slow)
    mine, theirs = (
        {"Cookie": f"study_shelf_login={one.cookies['study_shelf_login']}"}
        for one in (student, other_student)
    )
    with TestClient(app, base_url="https://testserver") as server, ThreadPoolExecutor() as pool:

        def ask(cookie: dict[str, str]) -> Response:
            return server.post("/api/ask", json={"question": "Joins?"}, headers=cookie)

        first = pool.submit(ask, mine)
        try:
            server.portal.call(lambda: asyncio.wait_for(asked.wait(), 5))
            second = pool.submit(ask, mine).result(timeout=5)
            other = pool.submit(ask, theirs).result(timeout=5)
        finally:
            server.portal.call(may_answer.set)

        assert first.result(timeout=5).json()["answer"] == "Rows [1]."
        assert second.status_code == 409
        assert second.json() == {"detail": "Your last question is still being answered"}
        assert other.status_code == 200
        assert ask(mine).status_code == 200


def test_a_note_is_deleted_while_a_question_prepares_it(
    student: TestClient,
    shelf: dict[str, int],
    during: Callable,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "groq_api_key", SecretStr("key"))
    monkeypatch.setattr(settings, "groq_models", "first")

    response = during(
        "DELETE FROM notes", lambda: student.post("/api/ask", json={"question": "Joins?"})
    )

    assert response.status_code == 200
    assert response.json() == {"answer": None, "sources": [], "notes_left": 0}


def test_only_one_question_uses_the_reranker_at_a_time(
    student: TestClient,
    shelf: dict[str, int],
    engine: Engine,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with engine.connect() as connection:
        user_id = connection.scalar(text("SELECT id FROM users"))
    now, most = 0, 0

    def score(_: str, texts: list[str]) -> list[float]:
        nonlocal now, most
        now += 1
        most = max(most, now)
        time.sleep(0.05)
        now -= 1
        return [0.0] * len(texts)

    async def search_many_times() -> list[list[note_search.FoundPart]]:
        await parts.prepare_notes(user_id)
        return await asyncio.gather(*(note_search.search(user_id, "Joins?") for _ in range(5)))

    monkeypatch.setattr(reranker, "score", score)

    assert [len(found) for found in asyncio.run(search_many_times())] == [1] * 5
    assert most == 1

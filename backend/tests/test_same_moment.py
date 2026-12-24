"""Requests that arrive at the same moment, on separate database connections."""

import time
from collections.abc import Callable, Iterator
from concurrent.futures import Future, ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import Engine, text

from app.database import SessionLocal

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


@pytest.mark.parametrize(("table", "field"), [("courses", "course_id"), ("tags", "tag_ids")])
def test_a_course_or_tag_is_deleted_while_a_note_is_saved_with_it(
    student: TestClient, shelf: dict[str, int], during: Callable, table: str, field: str
) -> None:
    body = {"course_id": shelf["courses"], "title": "New", "tag_ids": [shelf["tags"]]}

    response = during(f"DELETE FROM {table}", lambda: student.post("/api/notes", json=body))

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]


@pytest.mark.parametrize(("table", "field"), [("courses", "course_id"), ("tags", "tag_ids")])
def test_a_course_or_tag_is_deleted_while_its_note_is_changed(
    student: TestClient, shelf: dict[str, int], during: Callable, table: str, field: str
) -> None:
    body = {"course_id": shelf["courses"], "title": "New", "tag_ids": [shelf["tags"]]}

    response = during(
        f"DELETE FROM {table}", lambda: student.patch(f"/api/notes/{shelf['notes']}", json=body)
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

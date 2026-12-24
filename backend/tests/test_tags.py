from collections.abc import Callable
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, func, select, text
from sqlalchemy.orm import Session

from app.models import Course, Note, NoteTag, Tag

LONG_AGO = datetime(2026, 1, 1, tzinfo=UTC)


def create(client: TestClient, name: str = "Exam") -> dict:
    response = client.post("/api/tags", json={"name": name})
    assert response.status_code == 201
    return response.json()


def names(client: TestClient) -> list[str]:
    return [tag["name"] for tag in client.get("/api/tags").json()]


def add_notes(db: Session, *tags_of_each_note: list[dict]) -> None:
    """Add one note for each list of tags, in a new course."""
    user_id = db.scalar(select(Tag.user_id))
    course = Course(user_id=user_id, name="Databases")
    db.add(course)
    db.flush()
    for tags in tags_of_each_note:
        note = Note(user_id=user_id, course_id=course.id, title="Joins", body="")
        db.add(note)
        db.flush()
        db.add_all(NoteTag(note_id=note.id, tag_id=tag["id"], user_id=user_id) for tag in tags)
    db.commit()


# Create and read


def test_creating_a_tag(student: TestClient) -> None:
    tag = create(student)

    assert set(tag) == {"id", "name", "note_count", "created_at"}
    assert (tag["name"], tag["note_count"]) == ("Exam", 0)
    assert student.get(f"/api/tags/{tag['id']}").json() == tag


def test_tags_are_sorted_by_name_and_count_their_notes(student: TestClient, db: Session) -> None:
    reading, exam = create(student, "reading"), create(student, "Exam")
    create(student, "Practice")
    add_notes(db, [exam, reading], [exam], [])

    tags = student.get("/api/tags").json()

    assert [(tag["name"], tag["note_count"]) for tag in tags] == [
        ("Exam", 2),
        ("Practice", 0),
        ("reading", 1),
    ]


# Names. The cleaning itself is tested with the courses, which use the same rule.


def test_a_name_is_cleaned_and_can_have_50_characters(student: TestClient) -> None:
    assert create(student, f"  {'n' * 25}\n{'n' * 24} ")["name"] == f"{'n' * 25} {'n' * 24}"


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"name": None},
        {"name": " "},
        {"name": "n" * 51},
        {"name": "Ex\x00am"},
        {"name": "Exam", "color": "red"},
    ],
)
def test_wrong_input_is_refused(student: TestClient, body: dict) -> None:
    tag = create(student, "Practice")

    assert student.post("/api/tags", json=body).status_code == 422
    assert student.patch(f"/api/tags/{tag['id']}", json=body).status_code == 422
    assert names(student) == ["Practice"]


def test_a_name_can_be_used_once_by_each_student(
    student: TestClient, other_student: TestClient
) -> None:
    create(student, "Exam")

    response = student.post("/api/tags", json={"name": " EXAM"})

    assert response.status_code == 409
    assert response.json() == {"detail": "You already have a tag with this name"}
    assert names(student) == ["Exam"]
    assert create(other_student, "Exam")["name"] == "Exam"


# Rename and delete


def test_renaming_a_tag_is_not_an_edit_of_its_notes(
    student: TestClient, db: Session, connection: Connection
) -> None:
    tag = create(student, "exam")
    add_notes(db, [tag])
    connection.execute(text("UPDATE notes SET updated_at = :time"), {"time": LONG_AGO})

    # First only the capital letters change, then the whole name.
    for name in ("Exam", "Final exam"):
        response = student.patch(f"/api/tags/{tag['id']}", json={"name": name})
        assert response.status_code == 200
        assert response.json() == tag | {"name": name, "note_count": 1}

    assert db.scalar(select(Note.updated_at)) == LONG_AGO


def test_a_tag_cannot_take_the_name_of_another(student: TestClient) -> None:
    create(student, "Exam")
    tag = create(student, "Practice")

    assert student.patch(f"/api/tags/{tag['id']}", json={"name": "exam"}).status_code == 409
    assert names(student) == ["Exam", "Practice"]


def test_deleting_a_tag_keeps_its_notes(
    student: TestClient, db: Session, connection: Connection
) -> None:
    exam, practice = create(student, "Exam"), create(student, "Practice")
    add_notes(db, [exam, practice], [exam])
    connection.execute(text("UPDATE notes SET updated_at = :time"), {"time": LONG_AGO})

    assert student.delete(f"/api/tags/{exam['id']}").status_code == 204

    assert names(student) == ["Practice"]
    assert db.scalars(select(Note.updated_at)).all() == [LONG_AGO, LONG_AGO]
    assert db.scalars(select(NoteTag.tag_id)).all() == [practice["id"]]
    assert student.delete(f"/api/tags/{exam['id']}").status_code == 404


# Privacy and wrong IDs

REQUESTS = [("GET", None), ("PATCH", {"name": "Mine now"}), ("DELETE", None)]


@pytest.mark.parametrize(("method", "body"), REQUESTS)
def test_a_second_student_gets_404(
    student: TestClient, other_student: TestClient, method: str, body: dict | None
) -> None:
    tag = create(student)

    response = other_student.request(method, f"/api/tags/{tag['id']}", json=body)

    # The same answer as for a tag that never existed.
    missing = other_student.request(method, "/api/tags/2147483647", json=body)
    assert (response.status_code, missing.status_code) == (404, 404)
    assert response.json() == missing.json() == {"detail": "Tag not found"}
    assert names(other_student) == []
    assert student.get(f"/api/tags/{tag['id']}").json() == tag


@pytest.mark.parametrize(("method", "body"), REQUESTS)
@pytest.mark.parametrize("tag_id", ["0", "abc", "2147483648"])
def test_an_impossible_id_is_refused(
    student: TestClient, tag_id: str, method: str, body: dict | None
) -> None:
    assert student.request(method, f"/api/tags/{tag_id}", json=body).status_code == 422


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/tags"),
        ("POST", "/api/tags"),
        ("GET", "/api/tags/1"),
        ("PATCH", "/api/tags/1"),
        ("DELETE", "/api/tags/1"),
    ],
)
def test_every_endpoint_needs_a_login(
    new_client: Callable[[], TestClient], db: Session, method: str, path: str
) -> None:
    body = {"name": "Exam"} if method in ("POST", "PATCH") else None

    assert new_client().request(method, path, json=body).status_code == 401
    assert db.scalar(select(func.count()).select_from(Tag)) == 0

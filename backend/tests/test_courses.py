from collections.abc import Callable
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, func, select, text
from sqlalchemy.orm import Session

from app.models import Course, Note, User

LONG_AGO = datetime(2026, 1, 1, tzinfo=UTC)


def create(client: TestClient, name: str = "Databases") -> dict:
    response = client.post("/api/courses", json={"name": name})
    assert response.status_code == 201
    return response.json()


def names(client: TestClient) -> list[str]:
    return [course["name"] for course in client.get("/api/courses").json()]


def add_notes(db: Session, course: dict, count: int) -> None:
    user_id = db.scalar(select(Course.user_id).where(Course.id == course["id"]))
    db.add_all(
        Note(user_id=user_id, course_id=course["id"], title="Joins", body="") for _ in range(count)
    )
    db.commit()


# Create and read


def test_creating_a_course(student: TestClient) -> None:
    course = create(student)

    assert set(course) == {"id", "name", "note_count", "created_at", "updated_at"}
    assert (course["name"], course["note_count"]) == ("Databases", 0)
    assert student.get(f"/api/courses/{course['id']}").json() == course


def test_courses_are_sorted_by_name_and_count_their_notes(student: TestClient, db: Session) -> None:
    create(student, "networks")
    add_notes(db, create(student, "Databases"), 2)
    add_notes(db, create(student, "Algorithms"), 1)

    courses = student.get("/api/courses").json()

    assert [(course["name"], course["note_count"]) for course in courses] == [
        ("Algorithms", 1),
        ("Databases", 2),
        ("networks", 0),
    ]


# Names


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("  Databases\n", "Databases"),
        ("Software\r\n \tArchitecture", "Software Architecture"),
        ("n" * 100, "n" * 100),
        (f"  {'n' * 100}  ", "n" * 100),
        ("Matematička analiza 📚", "Matematička analiza 📚"),
    ],
)
def test_a_name_becomes_one_clean_line(student: TestClient, typed: str, saved: str) -> None:
    assert create(student, typed)["name"] == saved


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"name": None},
        {"name": 5},
        {"name": ""},
        {"name": " \t\n"},
        {"name": "\u200b \u2060"},
        {"name": "n" * 101},
        {"name": "Data\x00bases"},
        {"name": "Databases", "user_id": "6f1c1f0e-0000-4000-8000-000000000001"},
    ],
)
def test_wrong_input_is_refused(student: TestClient, body: dict) -> None:
    course = create(student, "Algorithms")

    for response in (
        student.post("/api/courses", json=body),
        student.patch(f"/api/courses/{course['id']}", json=body),
    ):
        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"][0] == "body"
    assert names(student) == ["Algorithms"]


def test_a_name_can_be_used_once_by_each_student(
    student: TestClient, other_student: TestClient
) -> None:
    create(student, "Databases")

    response = student.post("/api/courses", json={"name": "  DATABASES "})

    assert response.status_code == 409
    assert response.json() == {"detail": "You already have a course with this name"}
    assert names(student) == ["Databases"]
    assert create(other_student, "Databases")["name"] == "Databases"


# Rename


def test_renaming_a_course(student: TestClient, db: Session, connection: Connection) -> None:
    course = create(student)
    add_notes(db, course, 1)
    for table in ("courses", "notes"):
        connection.execute(text(f"UPDATE {table} SET updated_at = :time"), {"time": LONG_AGO})

    renamed = student.patch(f"/api/courses/{course['id']}", json={"name": "SQL"})

    assert renamed.status_code == 200
    # The test runs in one transaction, so the database clock stands still.
    assert renamed.json() == course | {"name": "SQL", "note_count": 1}
    assert student.get(f"/api/courses/{course['id']}").json() == renamed.json()
    # A new course name is not an edit of its notes.
    assert db.scalar(select(Note.updated_at)) == LONG_AGO


def test_only_the_capital_letters_of_a_name_can_change(student: TestClient) -> None:
    course = create(student, "databases")

    response = student.patch(f"/api/courses/{course['id']}", json={"name": "Databases"})

    assert (response.status_code, names(student)) == (200, ["Databases"])


def test_a_course_cannot_take_the_name_of_another(student: TestClient) -> None:
    create(student, "Databases")
    course = create(student, "Networks")

    response = student.patch(f"/api/courses/{course['id']}", json={"name": "databases"})

    assert response.status_code == 409
    assert names(student) == ["Databases", "Networks"]


# Delete


def test_deleting_a_course_deletes_only_its_notes(student: TestClient, db: Session) -> None:
    course, kept = create(student, "Databases"), create(student, "Networks")
    add_notes(db, course, 2)
    add_notes(db, kept, 1)

    assert student.delete(f"/api/courses/{course['id']}").status_code == 204

    assert names(student) == ["Networks"]
    assert db.scalars(select(Note.course_id)).all() == [kept["id"]]
    assert student.delete(f"/api/courses/{course['id']}").status_code == 404


# Privacy and wrong IDs

REQUESTS = [("GET", None), ("PATCH", {"name": "Mine now"}), ("DELETE", None)]


@pytest.mark.parametrize(("method", "body"), REQUESTS)
def test_a_second_student_gets_404(
    student: TestClient, other_student: TestClient, method: str, body: dict | None
) -> None:
    course = create(student)

    response = other_student.request(method, f"/api/courses/{course['id']}", json=body)

    # The same answer as for a course that never existed.
    missing = other_student.request(method, "/api/courses/2147483647", json=body)
    assert (response.status_code, missing.status_code) == (404, 404)
    assert response.json() == missing.json() == {"detail": "Course not found"}
    assert names(other_student) == []
    assert student.get(f"/api/courses/{course['id']}").json() == course


@pytest.mark.parametrize(("method", "body"), REQUESTS)
@pytest.mark.parametrize("course_id", ["0", "-1", "abc", "2147483648"])
def test_an_impossible_id_is_refused(
    student: TestClient, course_id: str, method: str, body: dict | None
) -> None:
    assert student.request(method, f"/api/courses/{course_id}", json=body).status_code == 422


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/courses"),
        ("POST", "/api/courses"),
        ("GET", "/api/courses/1"),
        ("PATCH", "/api/courses/1"),
        ("DELETE", "/api/courses/1"),
    ],
)
def test_every_endpoint_needs_a_login(
    new_client: Callable[[], TestClient], db: Session, method: str, path: str
) -> None:
    body = {"name": "Databases"} if method in ("POST", "PATCH") else None

    assert new_client().request(method, path, json=body).status_code == 401
    assert db.scalar(select(func.count()).select_from(Course)) == 0
    assert db.scalar(select(func.count()).select_from(User)) == 0

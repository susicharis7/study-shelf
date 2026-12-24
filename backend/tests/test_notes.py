from collections.abc import Callable
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, func, select, text
from sqlalchemy.orm import Session

from app.models import Course, Note, NoteTag, Tag

LONG_AGO = "2026-01-01T00:00:00Z"


def add(client: TestClient, kind: str, name: str) -> int:
    """Create a course or tag and return its ID."""
    response = client.post(f"/api/{kind}", json={"name": name})
    assert response.status_code == 201
    return response.json()["id"]


def create(client: TestClient, course_id: int, **fields) -> dict:
    response = client.post("/api/notes", json={"course_id": course_id, "title": "Joins"} | fields)
    assert response.status_code == 201
    return response.json()


def change(client: TestClient, note: dict, **fields):
    return client.patch(f"/api/notes/{note['id']}", json=fields)


def read(client: TestClient, note: dict) -> dict:
    return client.get(f"/api/notes/{note['id']}").json()


def tag_names(note: dict) -> list[str]:
    return [tag["name"] for tag in note["tags"]]


@pytest.fixture
def course(student: TestClient) -> int:
    return add(student, "courses", "Databases")


@pytest.fixture
def make_old(connection: Connection) -> Callable[[], None]:
    """Move every note's last edit into the past.

    A test runs in one transaction, where the database clock stands still. A change is
    visible only if the time was different before.
    """
    return lambda: connection.execute(
        text("UPDATE notes SET updated_at = :time"), {"time": datetime(2026, 1, 1, tzinfo=UTC)}
    )


# Create and read


def test_a_note_with_every_field(student: TestClient, course: int) -> None:
    reading, exam = add(student, "tags", "reading"), add(student, "tags", "Exam")
    fields = {
        "body": "  First line\r\n\n\tSecond line 📚 \n",
        "status": "in_progress",
        "review_due_date": "2020-02-29",
    }

    note = create(student, course, title=" Left\n  join ", tag_ids=[reading, exam, exam], **fields)

    assert note == fields | {
        "id": note["id"],
        "course_id": course,
        "title": "Left join",
        "tags": [{"id": exam, "name": "Exam"}, {"id": reading, "name": "reading"}],
        "created_at": note["created_at"],
        "updated_at": note["created_at"],
    }
    assert note["created_at"].endswith("Z")
    assert read(student, note) == note


def test_only_the_course_and_title_are_required(student: TestClient, course: int) -> None:
    note = create(student, course)

    assert (note["body"], note["status"]) == ("", "to_study")
    assert (note["review_due_date"], note["tags"]) == (None, [])


def test_input_at_its_limits(student: TestClient, course: int) -> None:
    tags = [add(student, "tags", f"Tag {number}") for number in range(20)]

    note = create(student, course, title="t" * 200, body="📚" * 50_000, tag_ids=tags + tags)

    assert (len(note["title"]), len(note["body"]), len(note["tags"])) == (200, 50_000, 20)


# Wrong input

WRONG_FIELDS = [
    ("course_id", None),
    ("course_id", "1"),
    ("course_id", True),
    ("course_id", 0),
    ("course_id", 2**31),
    ("course_id", 2**31 - 1),
    ("title", None),
    ("title", " \n "),
    ("title", "t" * 201),
    ("title", "a\x00b"),
    ("body", None),
    ("body", 5),
    ("body", "b" * 50_001),
    ("body", "a\x00b"),
    ("status", None),
    ("status", "Done"),
    ("review_due_date", ""),
    ("review_due_date", "2026-02-30"),
    ("review_due_date", "31.12.2026"),
    ("review_due_date", "2026-12-31T00:00:00"),
    ("review_due_date", 1),
    ("tag_ids", None),
    ("tag_ids", 1),
    ("tag_ids", ["1"]),
    ("tag_ids", [2**31]),
    ("tag_ids", [2**31 - 1]),
    ("tag_ids", list(range(1, 22))),
    ("user_id", "6f1c1f0e-0000-4000-8000-000000000001"),
    ("updated_at", LONG_AGO),
]


@pytest.mark.parametrize(("field", "value"), WRONG_FIELDS)
def test_wrong_input_is_refused_and_names_the_field(
    student: TestClient, db: Session, course: int, field: str, value: object
) -> None:
    note = create(student, course)
    body = {"course_id": course, "title": "Another note"} | {field: value}

    for response in (
        student.post("/api/notes", json=body),
        change(student, note, **{field: value}),
    ):
        assert response.status_code == 422
        problem = response.json()["detail"][0]
        assert problem["loc"][:2] == ["body", field]
        assert set(problem) == {"type", "loc", "msg"}
    assert read(student, note) == note
    assert db.scalar(select(func.count()).select_from(Note)) == 1


@pytest.mark.parametrize("missing", ["course_id", "title"])
def test_a_missing_field_is_refused(student: TestClient, course: int, missing: str) -> None:
    body = {"course_id": course, "title": "Joins"}
    del body[missing]

    response = student.post("/api/notes", json=body)

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", missing]


# Change


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("title", "Outer joins"),
        ("body", ""),
        ("status", "done"),
        ("review_due_date", "2027-01-10"),
        ("review_due_date", None),
    ],
)
def test_only_the_sent_field_changes(
    student: TestClient,
    course: int,
    make_old: Callable[[], None],
    field: str,
    value: object,
) -> None:
    exam = add(student, "tags", "Exam")
    note = create(student, course, body="Text", review_due_date="2026-12-31", tag_ids=[exam])
    other = create(student, course, title="Another note")
    make_old()

    response = change(student, note, **{field: value})

    assert response.status_code == 200
    assert response.json() == note | {field: value}
    assert read(student, note) == response.json()
    assert read(student, other) == other | {"updated_at": LONG_AGO}


def test_a_note_can_move_to_another_course(student: TestClient, course: int) -> None:
    note = create(student, course)
    networks = add(student, "courses", "Networks")

    assert change(student, note, course_id=networks).json()["course_id"] == networks

    counts = {row["name"]: row["note_count"] for row in student.get("/api/courses").json()}
    assert counts == {"Databases": 0, "Networks": 1}


def test_tags_are_replaced_and_count_as_an_edit(
    student: TestClient, course: int, make_old: Callable[[], None]
) -> None:
    exam, practice, reading = (add(student, "tags", name) for name in ("Exam", "Practice", "Read"))
    note = create(student, course, tag_ids=[exam, practice])

    for tag_ids, names in [
        ([practice, reading], ["Practice", "Read"]),
        ([practice], ["Practice"]),
        ([practice, exam], ["Exam", "Practice"]),
        ([], []),
    ]:
        make_old()
        changed = change(student, note, tag_ids=tag_ids).json()
        assert tag_names(changed) == names
        assert changed["updated_at"] == note["updated_at"]


def test_sending_the_same_values_is_not_an_edit(
    student: TestClient, course: int, make_old: Callable[[], None]
) -> None:
    exam = add(student, "tags", "Exam")
    fields = {"title": "Joins", "body": "Text", "status": "done", "review_due_date": "2026-12-31"}
    note = create(student, course, tag_ids=[exam], **fields)
    make_old()

    for changes in ({}, fields | {"course_id": course, "tag_ids": [exam, exam]}):
        response = change(student, note, **changes)
        assert response.status_code == 200
        assert response.json() == note | {"updated_at": LONG_AGO}


def test_a_refused_change_changes_nothing(student: TestClient, course: int) -> None:
    exam = add(student, "tags", "Exam")
    note = create(student, course, tag_ids=[exam])

    response = change(student, note, title="New title", tag_ids=[2**31 - 1])

    assert response.status_code == 422
    assert read(student, note) == note


# Delete


def test_deleting_a_note_keeps_its_course_and_tags(
    student: TestClient, db: Session, course: int
) -> None:
    exam = add(student, "tags", "Exam")
    note, kept = create(student, course, tag_ids=[exam]), create(student, course)

    assert student.delete(f"/api/notes/{note['id']}").status_code == 204

    assert student.get(f"/api/notes/{note['id']}").status_code == 404
    assert student.delete(f"/api/notes/{note['id']}").status_code == 404
    assert db.scalars(select(Note.id)).all() == [kept["id"]]
    assert db.scalars(select(NoteTag.note_id)).all() == []
    assert db.scalars(select(Course.name)).all() == ["Databases"]
    assert db.scalars(select(Tag.name)).all() == ["Exam"]


# Privacy and wrong IDs

REQUESTS = [("GET", None), ("PATCH", {"title": "Mine now"}), ("DELETE", None)]


@pytest.mark.parametrize(("method", "body"), [*REQUESTS, ("PATCH", {"course_id": 2**31 - 1})])
def test_a_second_student_gets_404(
    student: TestClient, other_student: TestClient, course: int, method: str, body: dict | None
) -> None:
    note = create(student, course)

    response = other_student.request(method, f"/api/notes/{note['id']}", json=body)

    # The same answer as for a note that never existed.
    missing = other_student.request(method, "/api/notes/2147483647", json=body)
    assert (response.status_code, missing.status_code) == (404, 404)
    assert response.json() == missing.json() == {"detail": "Note not found"}
    assert read(student, note) == note


@pytest.mark.parametrize(
    ("field", "message"), [("course_id", "Course not found"), ("tag_ids", "Tag not found")]
)
def test_a_note_cannot_use_a_course_or_tag_of_someone_else(
    student: TestClient, other_student: TestClient, course: int, field: str, message: str
) -> None:
    exam = add(student, "tags", "Exam")
    own_course = add(other_student, "courses", "Databases")
    own_tag = add(other_student, "tags", "Exam")
    note = create(other_student, own_course, tag_ids=[own_tag])
    stolen = {"course_id": course} if field == "course_id" else {"tag_ids": [own_tag, exam]}

    for response in (
        other_student.post("/api/notes", json={"course_id": own_course, "title": "Joins"} | stolen),
        change(other_student, note, **stolen),
    ):
        assert response.status_code == 422
        assert response.json()["detail"] == [
            {"type": "not_found", "loc": ["body", field], "msg": message}
        ]
    assert read(other_student, note) == note


@pytest.mark.parametrize(("method", "body"), REQUESTS)
@pytest.mark.parametrize("note_id", ["0", "abc", "2147483648"])
def test_an_impossible_id_is_refused(
    student: TestClient, note_id: str, method: str, body: dict | None
) -> None:
    assert student.request(method, f"/api/notes/{note_id}", json=body).status_code == 422


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("POST", "/api/notes", {"course_id": 1, "title": "Joins"}),
        *((method, "/api/notes/1", body) for method, body in REQUESTS),
    ],
)
def test_every_endpoint_needs_a_login(
    new_client: Callable[[], TestClient], method: str, path: str, body: dict | None
) -> None:
    assert new_client().request(method, path, json=body).status_code == 401

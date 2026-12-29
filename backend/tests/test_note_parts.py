from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError, StatementError
from sqlalchemy.orm import Session

from app.models import Note, NotePart, User


@pytest.fixture
def note(student: TestClient) -> dict:
    course = student.post("/api/courses", json={"name": "Databases"}).json()
    body = {"course_id": course["id"], "title": "Joins", "body": "Keeps matching rows."}
    return student.post("/api/notes", json=body).json()


def add_part(db: Session, note_id: int, **values: Any) -> NotePart:
    defaults = {
        "user_id": db.scalar(select(Note.user_id).where(Note.id == note_id)),
        "note_id": note_id,
        "position": 0,
        "title": "Joins",
        "text": "Keeps matching rows.",
        "embedding": [1.0] + [0.0] * 383,
    }
    part = NotePart(**{**defaults, **values})
    db.add(part)
    db.commit()
    return part


def count_parts(db: Session) -> int:
    return db.scalar(select(func.count()).select_from(NotePart))


# The table


def test_the_database_finds_the_words_of_the_title_and_the_text(db: Session, note: dict) -> None:
    add_part(db, note["id"])

    def finds(word: str) -> bool:
        query = func.plainto_tsquery("english", word)
        return db.scalar(select(NotePart.words.op("@@")(query)))

    # Other English forms of "Joins" and "matching"
    assert finds("joined")
    assert finds("match")
    assert not finds("index")


def test_the_database_compares_meanings(db: Session, note: dict) -> None:
    add_part(db, note["id"])
    same, other = [2.0] + [0.0] * 383, [0.0] * 383 + [1.0]

    distance = NotePart.embedding.cosine_distance

    assert db.scalar(select(distance(same))) == pytest.approx(0)
    assert db.scalar(select(distance(other))) == pytest.approx(1)


def test_a_position_is_used_only_once_in_a_note(db: Session, note: dict) -> None:
    add_part(db, note["id"])
    add_part(db, note["id"], position=1)

    with pytest.raises(IntegrityError, match="uq_note_parts_note_id_position"):
        add_part(db, note["id"], position=1)


@pytest.mark.parametrize(
    "values", [{"title": "a" * 201}, {"text": "a" * 1001}, {"embedding": [1.0] * 383}]
)
def test_a_part_that_is_too_long_or_has_a_wrong_size_is_refused(
    db: Session, note: dict, values: dict[str, Any]
) -> None:
    # SQLAlchemy wraps the errors of the database and of pgvector for Python.
    with pytest.raises(StatementError, match="too long|384 dimensions"):
        add_part(db, note["id"], **values)


def test_a_part_cannot_belong_to_another_student(
    db: Session, note: dict, other_student: TestClient
) -> None:
    other = db.scalar(select(User.id).where(User.email == "tarik@example.com"))

    with pytest.raises(IntegrityError, match="fk_note_parts_note_id_user_id"):
        add_part(db, note["id"], user_id=other)


# Notes that change


@pytest.mark.parametrize("change", [{"title": "Left joins"}, {"body": "New text"}, {"body": ""}])
def test_a_changed_title_or_text_deletes_the_parts_of_only_this_note(
    student: TestClient, db: Session, note: dict, change: dict[str, str]
) -> None:
    second = student.post(
        "/api/notes", json={"course_id": note["course_id"], "title": "Keys"}
    ).json()
    add_part(db, note["id"])
    add_part(db, note["id"], position=1)
    add_part(db, second["id"])

    assert student.patch(f"/api/notes/{note['id']}", json=change).status_code == 200

    assert db.scalars(select(NotePart.note_id)).all() == [second["id"]]


@pytest.mark.parametrize(
    "change",
    [
        {"status": "done"},
        {"review_due_date": "2027-01-05"},
        {"tag_ids": []},
        # The form always sends every field, also the ones that stay the same.
        {"title": "Joins", "body": "Keeps matching rows.", "status": "done"},
    ],
)
def test_other_changes_keep_the_parts(
    student: TestClient, db: Session, note: dict, change: dict[str, Any]
) -> None:
    add_part(db, note["id"])

    assert student.patch(f"/api/notes/{note['id']}", json=change).status_code == 200

    assert count_parts(db) == 1


def test_a_second_student_cannot_delete_the_parts(
    other_student: TestClient, db: Session, note: dict
) -> None:
    add_part(db, note["id"])

    answer = other_student.patch(f"/api/notes/{note['id']}", json={"title": "Mine"})

    assert answer.status_code == 404
    assert count_parts(db) == 1


@pytest.mark.parametrize("what", ["note", "course", "student"])
def test_deleting_a_note_its_course_or_its_student_deletes_the_parts(
    student: TestClient, db: Session, note: dict, what: str
) -> None:
    add_part(db, note["id"])

    if what == "note":
        student.delete(f"/api/notes/{note['id']}")
    elif what == "course":
        student.delete(f"/api/courses/{note['course_id']}")
    else:
        db.execute(text("DELETE FROM users WHERE email = 'amina@example.com'"))
        db.commit()

    assert count_parts(db) == 0

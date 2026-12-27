import hashlib
import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import AccessKey, User


def add_key(student: TestClient, name: str = "Laptop") -> dict:
    response = student.post("/api/keys", json={"name": name})
    assert response.status_code == 201
    return response.json()


def names(student: TestClient) -> list[str]:
    return [key["name"] for key in student.get("/api/keys").json()]


def test_a_new_key_is_long_random_and_never_the_same(student: TestClient) -> None:
    first, second = add_key(student), add_key(student)

    assert re.fullmatch(r"shelf_[\w-]{43}", first["key"])
    assert first["key"] != second["key"]


def test_the_key_is_sent_only_once(student: TestClient) -> None:
    response = student.post("/api/keys", json={"name": "  Claude   Code "})
    created = response.json()

    assert response.headers["Cache-Control"] == "no-store"
    assert created.keys() == {"id", "name", "created_at", "key"}
    assert created["name"] == "Claude Code"

    del created["key"]
    assert student.get("/api/keys").json() == [created]


def test_the_database_holds_only_the_hash(student: TestClient, db: Session) -> None:
    key = add_key(student)["key"]

    [row] = db.execute(select(AccessKey.__table__)).all()

    assert row.key_hash == hashlib.sha256(key.encode()).hexdigest()
    assert key not in str(row)


def test_the_newest_key_is_first(student: TestClient) -> None:
    for name in ("One", "Two", "Three"):
        add_key(student, name)

    assert names(student) == ["Three", "Two", "One"]


def test_a_removed_key_is_gone(student: TestClient) -> None:
    keep, remove = add_key(student, "Keep"), add_key(student, "Remove")

    assert student.delete(f"/api/keys/{remove['id']}").status_code == 204

    assert [key["id"] for key in student.get("/api/keys").json()] == [keep["id"]]
    again = student.delete(f"/api/keys/{remove['id']}")
    assert (again.status_code, again.json()) == (404, {"detail": "Key not found"})


def test_a_second_student_cannot_see_or_remove_a_key(
    student: TestClient, other_student: TestClient
) -> None:
    key = add_key(student)

    assert names(other_student) == []
    assert other_student.delete(f"/api/keys/{key['id']}").status_code == 404
    assert names(student) == ["Laptop"]


@pytest.mark.parametrize("name", ["", "   ", "\u200b", "x" * 51, None, 5])
def test_a_name_that_is_empty_or_too_long_is_refused(student: TestClient, name: object) -> None:
    response = student.post("/api/keys", json={"name": name})

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "name"]


def test_an_unknown_field_is_refused(student: TestClient) -> None:
    body = {"name": "x" * 50, "key": "shelf_my-own"}

    assert student.post("/api/keys", json=body).status_code == 422
    assert student.post("/api/keys", json={"name": "x" * 50}).status_code == 201


def test_every_endpoint_needs_a_login(client: TestClient) -> None:
    answers = (
        client.get("/api/keys"),
        client.post("/api/keys", json={"name": "Laptop"}),
        client.delete("/api/keys/1"),
    )

    assert [answer.status_code for answer in answers] == [401, 401, 401]


def test_the_keys_of_a_deleted_student_are_deleted(student: TestClient, db: Session) -> None:
    add_key(student)

    db.execute(delete(User))

    assert db.scalars(select(AccessKey)).all() == []


@pytest.mark.parametrize(
    ("changes", "rule"),
    [({"name": " "}, "ck_access_keys_name_not_blank"), ({}, "uq_access_keys_key_hash")],
)
def test_the_database_refuses_a_blank_name_and_a_repeated_hash(
    db: Session, changes: dict[str, str], rule: str
) -> None:
    user = User(email="amina@example.com", password_hash="hash")
    db.add(user)
    db.flush()
    values = {"user_id": user.id, "name": "Laptop", "key_hash": "a" * 64}
    db.add(AccessKey(**values))
    db.flush()

    db.add(AccessKey(**values | changes))
    with pytest.raises(IntegrityError, match=rule):
        db.flush()

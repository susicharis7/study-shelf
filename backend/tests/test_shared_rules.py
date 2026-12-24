"""Rules that are the same for courses, tags and notes."""

import json

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import Connection, text


@pytest.fixture
def course(student: TestClient) -> int:
    return student.post("/api/courses", json={"name": "Databases"}).json()["id"]


@pytest.fixture
def paths(student: TestClient, course: int) -> dict[str, str]:
    """The address of one course, one tag and one note."""
    tag = student.post("/api/tags", json={"name": "Exam"}).json()["id"]
    note = student.post("/api/notes", json={"course_id": course, "title": "Joins"}).json()["id"]
    return {"courses": f"/{course}", "tags": f"/{tag}", "notes": f"/{note}"}


def send(client: TestClient, method: str, path: str, body: dict) -> Response:
    """Send the text as `\\ud83d` codes, because half an emoji can't be sent as it is."""
    headers = {"Content-Type": "application/json"}
    return client.request(method, path, content=json.dumps(body), headers=headers)


NAMES = [("courses", "name"), ("tags", "name"), ("notes", "title")]


@pytest.mark.parametrize(("table", "field"), [*NAMES, ("notes", "body")])
def test_half_an_emoji_is_refused(
    student: TestClient, course: int, paths: dict[str, str], table: str, field: str
) -> None:
    others = {"course_id": course, "title": "New"} if table == "notes" else {}

    for method, path in (("POST", f"/api/{table}"), ("PATCH", f"/api/{table}{paths[table]}")):
        for half in ("\ud83d", "\udcda"):
            refused = send(student, method, path, others | {field: f"Data {half}"})
            assert refused.status_code == 422
            assert refused.json()["detail"][0]["loc"] == ["body", field]
        accepted = send(student, method, path, others | {field: f"{method} 📚"})
        assert accepted.json()[field] == f"{method} 📚"


@pytest.mark.parametrize(("table", "field"), NAMES)
@pytest.mark.parametrize("character", ["\u200b", "\u2800", "\u3164", "\ufe0f", "\u034f"])
def test_a_name_that_looks_empty_is_refused(
    student: TestClient, course: int, table: str, field: str, character: str
) -> None:
    others = {"course_id": course} if table == "notes" else {}

    refused = send(student, "POST", f"/api/{table}", others | {field: f"{character} {character}"})
    accepted = send(student, "POST", f"/api/{table}", others | {field: f"❤{character}"})

    assert (refused.status_code, accepted.status_code) == (422, 201)


def test_times_are_in_utc_even_if_the_database_uses_another_time_zone(
    student: TestClient, paths: dict[str, str], connection: Connection
) -> None:
    connection.execute(text("SET LOCAL TIME ZONE 'Europe/Sarajevo'"))

    items = [
        student.get("/api/courses").json()[0],
        student.get("/api/tags").json()[0],
        student.get("/api/notes").json()["items"][0],
        student.get(f"/api/notes{paths['notes']}").json(),
    ]

    times = [value for item in items for key, value in item.items() if key.endswith("_at")]
    assert len(times) == 7
    assert all(time.endswith("Z") for time in times)

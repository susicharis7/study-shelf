from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, text

# Every test note, newest edit first
ALL = ["Both done", "Both", "Network exam", "Exam only", "No tags"]


def add(client: TestClient, path: str, **fields) -> int:
    response = client.post(f"/api/{path}", json=fields)
    assert response.status_code == 201
    return response.json()["id"]


def get(client: TestClient, **filters) -> dict:
    response = client.get("/api/notes", params=filters)
    assert response.status_code == 200
    return response.json()


def titles(client: TestClient, **filters) -> list[str]:
    return [note["title"] for note in get(client, **filters)["items"]]


@pytest.fixture
def edited(connection: Connection) -> Callable[[int, int], None]:
    """Set when a note was last edited. The database clock stands still during a test."""

    def set_time(note_id: int, minutes_ago: int) -> None:
        time = datetime(2026, 12, 24, 12, tzinfo=UTC) - timedelta(minutes=minutes_ago)
        connection.execute(
            text("UPDATE notes SET updated_at = :time WHERE id = :id"),
            {"time": time, "id": note_id},
        )

    return set_time


@pytest.fixture
def shelf(student: TestClient, edited: Callable[[int, int], None]) -> SimpleNamespace:
    databases, networks = (add(student, "courses", name=n) for n in ("Databases", "Networks"))
    exam, practice, unused = (add(student, "tags", name=n) for n in ("Exam", "Practice", "Unused"))
    notes = {}
    # The order here is not the order of the list, so sorting by ID would be noticed.
    for minutes_ago, title, course, tags, status in [
        (50, "No tags", databases, [], "to_study"),
        (20, "Both", databases, [practice, exam], "to_study"),
        (40, "Exam only", databases, [exam], "done"),
        (10, "Both done", databases, [exam, practice], "done"),
        (30, "Network exam", networks, [exam], "to_study"),
    ]:
        notes[title] = add(
            student, "notes", course_id=course, title=title, tag_ids=tags, status=status
        )
        edited(notes[title], minutes_ago)
    return SimpleNamespace(
        databases=databases,
        networks=networks,
        exam=exam,
        practice=practice,
        unused=unused,
        notes=notes,
    )


# Order and content


def test_an_empty_shelf(student: TestClient) -> None:
    assert get(student) == {"items": [], "total": 0}


def test_the_last_edited_note_comes_first(
    student: TestClient, shelf: SimpleNamespace, edited: Callable[[int, int], None]
) -> None:
    assert titles(student) == ALL

    student.patch(f"/api/notes/{shelf.notes['No tags']}", json={"tag_ids": [shelf.exam]})
    assert titles(student)[0] == "No tags"

    for note_id in shelf.notes.values():
        edited(note_id, 0)
    assert titles(student) == list(reversed(shelf.notes))


@pytest.mark.parametrize(
    ("body", "preview", "has_more"),
    [
        ("", "", False),
        ("📚" * 500, "📚" * 500, False),
        ("📚" * 501, "📚" * 500, True),
        (" line\n" * 100, (" line\n" * 100)[:500], True),
    ],
)
def test_a_list_contains_only_the_start_of_a_text(
    student: TestClient, body: str, preview: str, has_more: bool
) -> None:
    course = add(student, "courses", name="Databases")
    tags = [add(student, "tags", name=name) for name in ("reading", "Exam")]
    note = student.post(
        "/api/notes", json={"course_id": course, "title": "Joins", "body": body, "tag_ids": tags}
    ).json()

    [item] = get(student)["items"]

    del note["body"]
    assert item == note | {"preview": preview, "has_more": has_more}


# Filters


@pytest.mark.parametrize(
    ("course", "tags", "status", "expected"),
    [
        ("databases", [], None, ["Both done", "Both", "Exam only", "No tags"]),
        ("networks", [], None, ["Network exam"]),
        (None, ["exam"], None, ["Both done", "Both", "Network exam", "Exam only"]),
        (None, ["exam", "practice"], None, ["Both done", "Both"]),
        (None, ["exam", "exam"], None, ["Both done", "Both", "Network exam", "Exam only"]),
        (None, ["exam", "unused"], None, []),
        (None, [], "done", ["Both done", "Exam only"]),
        (None, [], "in_progress", []),
        ("databases", ["exam", "practice"], "to_study", ["Both"]),
        ("networks", ["practice"], None, []),
    ],
)
def test_filters_work_alone_and_together(
    student: TestClient,
    shelf: SimpleNamespace,
    course: str | None,
    tags: list[str],
    status: str | None,
    expected: list[str],
) -> None:
    filters = {"tag_id": [getattr(shelf, tag) for tag in tags]}
    if course:
        filters["course_id"] = getattr(shelf, course)
    if status:
        filters["status"] = status

    answer = get(student, **filters)

    assert [note["title"] for note in answer["items"]] == expected
    assert answer["total"] == len(expected)


def test_a_filtered_note_still_shows_all_its_tags(
    student: TestClient, shelf: SimpleNamespace
) -> None:
    [both] = get(student, tag_id=shelf.practice, status="to_study")["items"]

    assert [tag["name"] for tag in both["tags"]] == ["Exam", "Practice"]


# Load more


def test_loading_the_list_in_parts(student: TestClient, shelf: SimpleNamespace) -> None:
    parts = [get(student, limit=2, offset=offset) for offset in (0, 2, 4, 6)]

    assert [[note["title"] for note in part["items"]] for part in parts] == [
        ALL[:2],
        ALL[2:4],
        ALL[4:],
        [],
    ]
    assert [part["total"] for part in parts] == [5, 5, 5, 5]
    filtered = get(student, tag_id=shelf.exam, limit=1, offset=1)
    assert ([note["title"] for note in filtered["items"]], filtered["total"]) == (["Both"], 4)


def test_a_list_sends_24_notes_unless_asked_for_more(student: TestClient) -> None:
    course = add(student, "courses", name="Databases")
    for number in range(25):
        add(student, "notes", course_id=course, title=f"Note {number}")

    assert (len(get(student)["items"]), get(student)["total"]) == (24, 25)
    assert len(get(student, limit=100)["items"]) == 25


# Wrong input


@pytest.mark.parametrize(
    ("field", "query"),
    [
        ("limit", "limit=0"),
        ("limit", "limit=101"),
        ("limit", "limit=many"),
        ("offset", "offset=-1"),
        ("offset", "offset=2147483648"),
        ("course_id", "course_id=0"),
        ("course_id", "course_id="),
        ("course_id", "course_id=2147483648"),
        ("tag_id", "tag_id=1&tag_id=exam"),
        ("tag_id", "&".join(f"tag_id={number}" for number in range(1, 22))),
        ("status", "status=Done"),
        ("tags", "tags=1"),
        ("user_id", "user_id=1"),
    ],
)
def test_a_wrong_or_unknown_filter_is_refused(student: TestClient, field: str, query: str) -> None:
    response = student.get(f"/api/notes?{query}")

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"][:2] == ["query", field]


def test_filters_at_their_limits(student: TestClient, shelf: SimpleNamespace) -> None:
    assert len(titles(student, limit=1)) == 1
    assert titles(student, offset=2**31 - 1) == []
    assert titles(student, tag_id=[shelf.exam] * 20, course_id=shelf.networks) == ["Network exam"]


# Privacy


def test_a_second_student_sees_nothing(
    student: TestClient, other_student: TestClient, shelf: SimpleNamespace
) -> None:
    nothing = {"items": [], "total": 0}

    assert get(other_student) == nothing
    # The same answer as for a course or tag that never existed.
    for filters in ({"course_id": shelf.databases}, {"tag_id": shelf.exam}):
        assert get(other_student, **filters) == nothing
    assert get(other_student, course_id=2**31 - 1) == nothing

    own_course = add(other_student, "courses", name="Databases")
    add(other_student, "notes", course_id=own_course, title="Tarik's note")
    assert titles(other_student) == ["Tarik's note"]
    assert titles(student) == ALL


def test_the_list_needs_a_login(new_client: Callable[[], TestClient]) -> None:
    assert new_client().get("/api/notes").status_code == 401

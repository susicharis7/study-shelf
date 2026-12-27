"""Searching notes through the MCP server."""

import pytest
from fastapi.testclient import TestClient

from tests.conftest import Agent


@pytest.fixture
def course(student: TestClient) -> int:
    return student.post("/api/courses", json={"name": "Databases"}).json()["id"]


def add_note(student: TestClient, course: int, title: str, body: str = "", **fields) -> int:
    note = {"course_id": course, "title": title, "body": body} | fields
    response = student.post("/api/notes", json=note)
    assert response.status_code == 201
    return response.json()["id"]


def titles(agent: Agent, **search: object) -> list[str]:
    return sorted(note["title"] for note in agent.use("search_notes", **search)["notes"])


def test_every_word_must_be_in_the_title_or_the_body(
    student: TestClient, course: int, agent: Agent
) -> None:
    add_note(student, course, "Left join", "Keeps every row of the left table")
    add_note(student, course, "Inner join", "Keeps only matching rows")
    add_note(student, course, "Indexes", "Make a search faster")

    assert titles(agent, text="join") == ["Inner join", "Left join"]
    assert titles(agent, text="  JOIN   table ") == ["Left join"]
    assert titles(agent, text="row") == ["Inner join", "Left join"]
    assert titles(agent, text="join faster") == []


def test_capital_letters_with_accents_do_not_matter(
    student: TestClient, course: int, agent: Agent
) -> None:
    add_note(student, course, "Šema baze", "ČITANJE")

    assert titles(agent, text="šEMA čitanje") == ["Šema baze"]


@pytest.mark.parametrize("text", ["100%", "a_b", "c\\d", "it's"])
def test_special_characters_are_ordinary(
    student: TestClient, course: int, agent: Agent, text: str
) -> None:
    add_note(student, course, "Exact", f"Before {text} after")
    add_note(student, course, "Other", "100 axb cd its")

    assert titles(agent, text=text) == ["Exact"]


def test_the_filters_work_together(student: TestClient, course: int, agent: Agent) -> None:
    second = student.post("/api/courses", json={"name": "Networks"}).json()["id"]
    add_note(student, course, "Joins")
    add_note(student, course, "Joins done", status="done")
    add_note(student, course, "Indexes")
    add_note(student, second, "Joins in networks")

    assert titles(agent, course_id=course) == ["Indexes", "Joins", "Joins done"]
    assert titles(agent, status="done") == ["Joins done"]
    assert titles(agent, text="joins", course_id=course, status="to_study") == ["Joins"]


def test_the_last_edited_notes_come_first_up_to_the_limit(
    student: TestClient, course: int, agent: Agent
) -> None:
    for number in range(22):
        add_note(student, course, f"Note {number}")

    everything = agent.use("search_notes")
    two = agent.use("search_notes", limit=2)

    assert (everything["total"], len(everything["notes"])) == (22, 20)
    assert (two["total"], [note["title"] for note in two["notes"]]) == (22, ["Note 21", "Note 20"])


def test_a_result_shows_only_the_start_of_the_text(
    student: TestClient, course: int, agent: Agent
) -> None:
    tag = student.post("/api/tags", json={"name": "Exam"}).json()["id"]
    note = add_note(student, course, "Joins", "x" * 501, tag_ids=[tag])

    assert agent.use("search_notes") == {
        "total": 1,
        "notes": [
            {
                "id": note,
                "title": "Joins",
                "course": "Databases",
                "status": "to_study",
                "review_due_date": None,
                "tags": ["Exam"],
                "preview": "x" * 500,
                "has_more": True,
            }
        ],
    }


def test_a_second_student_never_finds_the_note(
    student: TestClient, course: int, agent: Agent, other_agent: Agent
) -> None:
    add_note(student, course, "Joins")

    assert agent.use("search_notes", text="joins")["total"] == 1
    assert other_agent.use("search_notes", text="joins") == {"total": 0, "notes": []}

    theirs, missing = (
        other_agent.call("search_notes", course_id=one) for one in (course, 2**31 - 1)
    )
    assert theirs == missing
    assert theirs["isError"]
    assert "Course not found" in theirs["content"][0]["text"]


@pytest.mark.parametrize(
    ("field", "value"),
    [("text", "x" * 201), ("text", "\x00"), ("status", "late"), ("limit", 0), ("limit", 51)],
)
def test_input_that_is_not_allowed_is_an_error(agent: Agent, field: str, value: object) -> None:
    result = agent.call("search_notes", **{field: value})

    assert result["isError"]
    assert field in result["content"][0]["text"]

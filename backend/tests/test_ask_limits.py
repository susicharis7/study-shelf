"""How many questions a student can ask. Two questions at once are in `test_same_moment.py`."""

from datetime import date

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import settings
from app.services import ask_limits, digest, groq
from app.services.ask_limits import QUESTIONS_A_DAY
from app.services.errors import AskUnavailableError


@pytest.fixture(autouse=True)
def sent(monkeypatch: pytest.MonkeyPatch) -> list[object]:
    """Replace Groq, and return what it was sent."""
    requests: list[object] = []

    async def write_answer(messages: object) -> str:
        requests.append(messages)
        return "They join rows [1]."

    monkeypatch.setattr(groq, "write_answer", write_answer)
    monkeypatch.setattr(settings, "groq_api_key", SecretStr("key"))
    monkeypatch.setattr(settings, "groq_models", "first")
    return requests


@pytest.fixture(autouse=True)
def note(student: TestClient) -> None:
    course = student.post("/api/courses", json={"name": "Databases"}).json()["id"]
    student.post("/api/notes", json={"course_id": course, "title": "Joins"})


def ask(student: TestClient, question: str = "Joins?") -> int:
    return student.post("/api/ask", json={"question": question}).status_code


def test_one_question_too_many_is_refused_until_the_next_day(
    student: TestClient,
    other_student: TestClient,
    sent: list[object],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(digest, "today", lambda: date(2027, 1, 1))
    assert QUESTIONS_A_DAY == 20
    assert {ask(student) for _ in range(20)} == {200}

    refused = student.post("/api/ask", json={"question": "Joins?"})
    assert (refused.status_code, refused.json()) == (
        429,
        {"detail": "You can ask 20 questions a day"},
    )
    assert ask(student) == 429
    # Nothing left the app, and other students can still ask.
    assert len(sent) == 20
    assert ask(other_student) == 200

    monkeypatch.setattr(digest, "today", lambda: date(2027, 1, 2))
    assert ask(student) == 200


def test_questions_without_an_answer_from_ask_do_not_count(
    student: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fail(_: object) -> str:
        raise AskUnavailableError

    working = groq.write_answer
    monkeypatch.setattr(groq, "write_answer", fail)
    assert {ask(student) for _ in range(21)} == {503}
    assert ask(student, "") == 422

    monkeypatch.setattr(groq, "write_answer", working)
    assert {ask(student) for _ in range(20)} == {200}
    assert ask(student) == 429


def test_an_error_after_midnight_gives_back_the_question_of_the_day_before(
    student: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    days = [date(2027, 1, 1), date(2027, 1, 2)]
    monkeypatch.setattr(digest, "today", lambda: days[0])
    ask(student)

    async def fail_after_midnight(_: object) -> str:
        monkeypatch.setattr(digest, "today", lambda: days[1])
        raise AskUnavailableError

    working = groq.write_answer
    monkeypatch.setattr(groq, "write_answer", fail_after_midnight)
    assert ask(student) == 503
    assert {day: count for (day, _), count in ask_limits.asked.items()} == {days[0]: 1}

    # The next question forgets the day before.
    monkeypatch.setattr(groq, "write_answer", working)
    assert ask(student) == 200
    assert {day: count for (day, _), count in ask_limits.asked.items()} == {days[1]: 1}

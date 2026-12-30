from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, update
from sqlalchemy.orm import Session

from app.config import settings
from app.models import User
from app.services import digest

TODAY = date(2026, 12, 28)
AMINA, TARIK = "amina@example.com", "tarik@example.com"


@pytest.fixture(autouse=True)
def clock(monkeypatch: pytest.MonkeyPatch) -> None:
    """In Sarajevo it is already 28 December, half an hour after midnight. In UTC it is not."""
    monkeypatch.setattr(digest, "now", lambda: datetime(2026, 12, 27, 23, 30, tzinfo=UTC))


def choose_email(db: Session, email: str, on: bool, confirmed: bool) -> None:
    confirmed_at = func.now() if confirmed else None
    values = {"daily_email": on, "email_confirmed_at": confirmed_at}
    db.execute(update(User).where(User.email == email).values(values))
    db.commit()


@pytest.fixture(autouse=True)
def both_want_the_email(db: Session, student: TestClient, other_student: TestClient) -> None:
    for email in (AMINA, TARIK):
        choose_email(db, email, on=True, confirmed=True)


@pytest.fixture
def n8n(new_client: Callable[[], TestClient]) -> TestClient:
    """A program that knows the secret and has no login."""
    client = new_client()
    client.headers["X-Digest-Secret"] = settings.digest_secret.get_secret_value()
    return client


def add_course(student: TestClient, name: str = "Databases") -> int:
    return student.post("/api/courses", json={"name": name}).json()["id"]


def add_note(student: TestClient, course: int, title: str, days: int | None, **fields) -> int:
    due = None if days is None else str(TODAY + timedelta(days=days))
    body = {"course_id": course, "title": title, "review_due_date": due} | fields
    response = student.post("/api/notes", json=body)
    assert response.status_code == 201
    return response.json()["id"]


def get_students(n8n: TestClient) -> list[dict]:
    response = n8n.get("/api/digest")
    assert response.status_code == 200
    return response.json()["students"]


def test_only_overdue_notes_and_notes_due_within_three_days_are_listed(
    student: TestClient, n8n: TestClient
) -> None:
    course = add_course(student)
    for days in (4, 3, 0, -1, -400, None):
        add_note(student, course, f"Due in {days}", days)

    [amina] = get_students(n8n)

    assert [(note["title"], note["days_left"]) for note in amina["notes"]] == [
        ("Due in -400", -400),
        ("Due in -1", -1),
        ("Due in 0", 0),
        ("Due in 3", 3),
    ]
    assert amina["total"] == 4


@pytest.mark.parametrize(("on", "confirmed"), [(False, False), (False, True), (True, False)])
def test_only_students_who_turned_it_on_and_confirmed_their_address_are_listed(
    db: Session,
    student: TestClient,
    other_student: TestClient,
    n8n: TestClient,
    on: bool,
    confirmed: bool,
) -> None:
    for client in (student, other_student):
        add_note(client, add_course(client), "Now", 0)

    choose_email(db, AMINA, on, confirmed)

    assert [one["email"] for one in get_students(n8n)] == [TARIK]


def test_done_notes_are_never_listed(student: TestClient, n8n: TestClient) -> None:
    course = add_course(student)
    for status in ("to_study", "in_progress", "done"):
        for days in (-1, 0):
            add_note(student, course, f"{status} {days}", days, status=status)

    [amina] = get_students(n8n)

    assert {note["status"] for note in amina["notes"]} == {"to_study", "in_progress"}
    assert amina["total"] == 4


def test_a_note_leaves_the_list_when_it_is_done_or_gets_a_later_date(
    student: TestClient, n8n: TestClient
) -> None:
    course = add_course(student)
    first, second = (add_note(student, course, title, -1) for title in ("First", "Second"))

    student.patch(f"/api/notes/{first}", json={"status": "done"})
    assert [note["title"] for note in get_students(n8n)[0]["notes"]] == ["Second"]

    student.patch(f"/api/notes/{second}", json={"review_due_date": "2027-01-15"})
    assert get_students(n8n) == []


def test_each_note_is_only_under_its_owner(
    student: TestClient, other_student: TestClient, n8n: TestClient
) -> None:
    # The dates and titles take turns, so grouping by anything but the owner would be noticed.
    for client, course_name, notes in (
        (other_student, "Networks", [("B", 0), ("D", 2)]),
        (student, "Databases", [("A", 0), ("C", 1)]),
    ):
        course = add_course(client, course_name)
        for title, days in notes:
            add_note(client, course, title, days)

    found = [
        (one["email"], one["total"], [(note["title"], note["course"]) for note in one["notes"]])
        for one in get_students(n8n)
    ]

    assert found == [
        (AMINA, 2, [("A", "Databases"), ("C", "Databases")]),
        (TARIK, 2, [("B", "Networks"), ("D", "Networks")]),
    ]


def test_a_note_is_listed_once_with_its_own_course(student: TestClient, n8n: TestClient) -> None:
    for title, course in (("Joins", "Databases"), ("Routing", "Networks")):
        add_note(student, add_course(student, course), title, 0)

    [amina] = get_students(n8n)

    assert [(note["title"], note["course"]) for note in amina["notes"]] == [
        ("Joins", "Databases"),
        ("Routing", "Networks"),
    ]


def test_today_follows_summer_time_in_sarajevo(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(digest, "now", lambda: datetime(2026, 7, 1, 22, 30, tzinfo=UTC))

    assert digest.today() == date(2026, 7, 2)


def test_a_student_without_due_notes_is_left_out(
    student: TestClient, other_student: TestClient, n8n: TestClient
) -> None:
    add_note(student, add_course(student), "Later", 4)
    add_note(other_student, add_course(other_student), "Now", 0)

    assert [one["email"] for one in get_students(n8n)] == [TARIK]


def test_only_what_the_email_needs_is_sent(student: TestClient, n8n: TestClient) -> None:
    tag = student.post("/api/tags", json={"name": "Secret tag"}).json()["id"]
    course = add_course(student)
    add_note(student, course, "Joins", -1, body="Private text", tag_ids=[tag])

    response = n8n.get("/api/digest")

    assert response.json() == {
        "students": [
            {
                "email": AMINA,
                "total": 1,
                "overdue": 1,
                "notes": [
                    {
                        "title": "Joins",
                        "course": "Databases",
                        "status": "to_study",
                        "review_due_date": "2026-12-27",
                        "days_left": -1,
                    }
                ],
            }
        ]
    }


def test_notes_with_the_same_date_are_sorted_by_title(student: TestClient, n8n: TestClient) -> None:
    course = add_course(student)
    for title in ("beta", "Gamma", "Alpha"):
        add_note(student, course, title, 0)

    assert [note["title"] for note in get_students(n8n)[0]["notes"]] == ["Alpha", "beta", "Gamma"]


def test_the_twenty_most_urgent_notes_are_sent_and_all_are_counted(
    student: TestClient, n8n: TestClient
) -> None:
    course = add_course(student)
    for days in range(-21, 1):
        add_note(student, course, f"Note {days}", days)

    [amina] = get_students(n8n)

    assert (amina["total"], amina["overdue"]) == (22, 21)
    assert [note["days_left"] for note in amina["notes"]] == list(range(-21, -1))


@pytest.mark.parametrize("secret", [None, "", "wrong", "š" * 32, "x" * 64])
def test_a_missing_or_wrong_secret_is_refused(client: TestClient, secret: str | None) -> None:
    headers = {} if secret is None else {"X-Digest-Secret": secret.encode()}

    response = client.get("/api/digest", headers=headers)

    assert response.status_code == 401
    assert response.json() == {"detail": "Missing or wrong secret"}


def test_a_part_of_the_secret_is_refused(n8n: TestClient) -> None:
    n8n.headers["X-Digest-Secret"] = n8n.headers["X-Digest-Secret"][:-1]

    assert n8n.get("/api/digest").status_code == 401


def test_a_login_does_not_open_the_digest(student: TestClient) -> None:
    assert student.get("/api/digest").status_code == 401


def test_the_secret_does_not_open_a_students_notes(n8n: TestClient) -> None:
    assert n8n.get("/api/notes").status_code == 401

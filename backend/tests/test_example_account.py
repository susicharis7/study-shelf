import io
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.example_account import add_example_account, main
from app.models import Note, User

TODAY = date(2027, 1, 1)
PASSWORD = "a long password"


def test_the_account_can_log_in_and_has_the_example_notes(db: Session, client: TestClient) -> None:
    add_example_account(db, "Example@Example.com", PASSWORD, TODAY)

    login = {"email": "example@example.com", "password": PASSWORD}
    assert client.post("/api/auth/login", json=login).status_code == 200
    notes = client.get("/api/notes").json()
    assert notes["total"] == 4
    assert "Joins" in {note["title"] for note in notes["items"]}
    # Nobody has confirmed this address.
    assert client.get("/api/daily-email").json() == {"on": False, "confirmed": False}


def test_an_existing_account_is_refused_and_stays_as_it_is(
    db: Session, student: TestClient
) -> None:
    user = db.scalars(select(User)).one()
    before = (user.id, user.email, user.password_hash)

    with pytest.raises(SystemExit, match="already has an account"):
        add_example_account(db, user.email.upper(), PASSWORD, TODAY)

    user = db.scalars(select(User)).one()
    assert (user.id, user.email, user.password_hash) == before
    assert db.scalar(select(func.count()).select_from(Note)) == 0


@pytest.mark.parametrize(
    ("email", "password"), [("not an email", PASSWORD), ("a@example.com", "short-one")]
)
def test_the_rules_for_registering_apply(db: Session, email: str, password: str) -> None:
    with pytest.raises(SystemExit) as error:
        add_example_account(db, email, password, TODAY)

    assert password not in str(error.value)
    assert db.scalar(select(func.count()).select_from(User)) == 0


@pytest.mark.parametrize("text", ["", "a@example.com\n", "a@example.com\none\ntwo\n"])
def test_incomplete_input_is_refused(monkeypatch: pytest.MonkeyPatch, text: str) -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO(text))

    with pytest.raises(SystemExit, match="one in each line"):
        main()


def test_the_command_adds_the_account_and_does_not_show_the_password(
    db: Session, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO(f"example@example.com\n{PASSWORD}\n"))

    main()

    assert db.scalars(select(User.email)).all() == ["example@example.com"]
    assert db.scalar(select(func.count()).select_from(Note)) == 4
    shown = capsys.readouterr().out
    assert "example@example.com" in shown
    assert PASSWORD not in shown

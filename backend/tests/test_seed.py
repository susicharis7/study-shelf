from datetime import date, timedelta

import pytest
from argon2 import PasswordHasher
from pydantic import SecretStr
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Course, Note, NoteTag, Tag, User
from app.seed import SEED_DATA, main, require_local_database, seed

TODAY = date(2027, 1, 1)


def count(db: Session, model: type, **filters: object) -> int:
    return db.scalar(select(func.count()).select_from(model).filter_by(**filters))


def test_each_user_gets_the_described_data(db: Session) -> None:
    seed(db, "a password", TODAY)

    users = db.scalars(select(User)).all()
    assert {user.email for user in users} == set(SEED_DATA)
    for user in users:
        assert count(db, Course, user_id=user.id) == 2
        assert count(db, Tag, user_id=user.id) == 3
        assert count(db, Course, user_id=user.id, name="Databases") == 1
        assert count(db, Tag, user_id=user.id, name="Exam") == 1

        notes = db.scalars(select(Note).where(Note.user_id == user.id)).all()
        assert len(notes) == 4
        assert {note.status for note in notes} == {"to_study", "in_progress", "done"}
        dates = [note.review_due_date for note in notes]
        assert None in dates
        assert all(TODAY < day <= TODAY + timedelta(days=7) for day in dates if day)
        assert any(dates)


def test_the_password_is_stored_as_an_argon2_hash(db: Session) -> None:
    seed(db, "a password", TODAY)

    for password_hash in db.scalars(select(User.password_hash)):
        assert password_hash.startswith("$argon2id$")
        assert PasswordHasher().verify(password_hash, "a password")


def test_running_it_again_replaces_only_the_example_users(db: Session) -> None:
    other = User(email="other@example.com", password_hash="hash")
    db.add(other)
    db.flush()
    course = Course(user_id=other.id, name="Databases")
    db.add(course)
    db.flush()
    db.add(Note(user_id=other.id, course_id=course.id, title="Mine", body=""))
    seed(db, "a password", TODAY)
    models = (User, Course, Tag, Note, NoteTag)
    before = [count(db, model) for model in models]

    seed(db, "a password", TODAY)

    assert [count(db, model) for model in models] == before
    assert count(db, Note, user_id=other.id, title="Mine") == 1


@pytest.mark.parametrize("host", ["localhost", "127.0.0.1"])
def test_a_local_database_is_accepted(host: str) -> None:
    require_local_database(host)


@pytest.mark.parametrize("check_only", [True, False])
def test_another_database_is_refused_before_anything_changes(
    db: Session, monkeypatch: pytest.MonkeyPatch, check_only: bool
) -> None:
    monkeypatch.setattr(settings, "db_host", "db.example.com")

    with pytest.raises(SystemExit, match="local database"):
        main(check_only=check_only)

    assert count(db, User) == 0


def test_the_check_loads_nothing(db: Session) -> None:
    main(check_only=True)

    assert count(db, User) == 0


def test_a_random_password_is_shown_and_works(
    db: Session, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(settings, "seed_password", SecretStr(""))

    main()

    password = capsys.readouterr().out.split("Password: ")[1].strip()
    assert len(password) >= 16
    assert PasswordHasher().verify(db.scalars(select(User.password_hash)).first(), password)


def test_a_chosen_password_is_used_but_not_shown(
    db: Session, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(settings, "seed_password", SecretStr("chosen-for-test"))

    main()

    assert "chosen-for-test" not in capsys.readouterr().out
    password_hash = db.scalars(select(User.password_hash)).first()
    assert PasswordHasher().verify(password_hash, "chosen-for-test")


def test_the_example_users_get_the_daily_email(db: Session) -> None:
    seed(db, "a password", TODAY)

    users = db.scalars(select(User)).all()
    assert all(user.daily_email and user.email_confirmed_at for user in users)

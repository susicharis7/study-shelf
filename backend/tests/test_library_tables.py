from datetime import UTC, datetime
from typing import Any

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.orm import Session

from app.models import Base, Course, Note, NoteTag, Tag, User


def save(db: Session, *rows: Any) -> None:
    db.add_all(rows)
    db.flush()


def new_note(course: Course, **values: Any) -> Note:
    defaults = {"user_id": course.user_id, "course_id": course.id, "title": "Joins", "body": ""}
    return Note(**{**defaults, **values})


def count(db: Session, model: type[Base]) -> int:
    return db.scalar(select(func.count()).select_from(model))


def delete(db: Session, row: Base) -> None:
    """Delete one row directly, so only the database's own rules clean up the rest."""
    model = type(row)
    db.execute(model.__table__.delete().where(model.id == row.id))


@pytest.fixture
def amina(db: Session) -> User:
    user = User(email="amina@example.com", password_hash="hash")
    save(db, user)
    return user


@pytest.fixture
def emir(db: Session) -> User:
    user = User(email="emir@example.com", password_hash="hash")
    save(db, user)
    return user


@pytest.fixture
def course(db: Session, amina: User) -> Course:
    course = Course(user_id=amina.id, name="Databases")
    save(db, course)
    return course


@pytest.fixture
def tag(db: Session, amina: User) -> Tag:
    tag = Tag(user_id=amina.id, name="Exam")
    save(db, tag)
    return tag


@pytest.fixture
def note(db: Session, course: Course, tag: Tag) -> Note:
    note = new_note(course, tags=[tag])
    save(db, note)
    return note


# Relationships


def test_a_course_has_many_notes(db: Session, course: Course) -> None:
    save(db, new_note(course), new_note(course, title="Keys"))

    titles = db.scalars(select(Note.title).where(Note.course_id == course.id))

    assert set(titles) == {"Joins", "Keys"}


def test_notes_and_tags_are_many_to_many(db: Session, course: Course, tag: Tag) -> None:
    second_tag = Tag(user_id=course.user_id, name="Hard")
    joins = new_note(course, tags=[tag, second_tag])
    keys = new_note(course, title="Keys", tags=[tag])
    save(db, joins, keys)
    db.expire_all()

    assert {t.name for t in joins.tags} == {"Exam", "Hard"}
    assert [t.name for t in keys.tags] == ["Exam"]


def test_a_tag_is_on_a_note_only_once(db: Session, note: Note, tag: Tag) -> None:
    db.expunge_all()

    with pytest.raises(IntegrityError, match="pk_note_tags"):
        save(db, NoteTag(note_id=note.id, tag_id=tag.id, user_id=note.user_id))


# Names


@pytest.mark.parametrize("model", [Course, Tag])
@pytest.mark.parametrize("name", ["", " \t\n"])
def test_a_blank_name_is_refused(
    db: Session, amina: User, model: type[Course | Tag], name: str
) -> None:
    with pytest.raises(IntegrityError, match="name_not_blank"):
        save(db, model(user_id=amina.id, name=name))


@pytest.mark.parametrize("model", [Course, Tag])
def test_a_name_is_unique_for_one_user_ignoring_capitals(
    db: Session, amina: User, model: type[Course | Tag]
) -> None:
    save(db, model(user_id=amina.id, name="Čitanje"))

    with pytest.raises(IntegrityError, match="user_id_name"):
        save(db, model(user_id=amina.id, name="čITANJE"))


@pytest.mark.parametrize("model", [Course, Tag])
def test_two_users_can_use_the_same_name(
    db: Session, amina: User, emir: User, model: type[Course | Tag]
) -> None:
    save(db, model(user_id=amina.id, name="Databases"), model(user_id=emir.id, name="Databases"))

    assert count(db, model) == 2


@pytest.mark.parametrize(("model", "limit"), [(Course, 100), (Tag, 50)])
def test_a_name_has_a_maximum_length(
    db: Session, amina: User, model: type[Course | Tag], limit: int
) -> None:
    save(db, model(user_id=amina.id, name="a" * limit))

    with pytest.raises(DataError, match="too long"):
        save(db, model(user_id=amina.id, name="b" * (limit + 1)))


# Notes


def test_a_new_note_starts_as_to_study_without_a_review_date(db: Session, note: Note) -> None:
    assert note.status == "to_study"
    assert note.review_due_date is None


@pytest.mark.parametrize("status", ["to_study", "in_progress", "done"])
def test_every_listed_status_is_accepted(db: Session, course: Course, status: str) -> None:
    save(db, new_note(course, status=status))


@pytest.mark.parametrize(
    ("values", "rule"),
    [
        ({"status": "finished"}, "status_allowed"),
        ({"title": "  "}, "title_not_blank"),
        ({"body": "a" * 50_001}, "body_length"),
        ({"title": None}, "not-null"),
        ({"body": None}, "not-null"),
    ],
)
def test_an_invalid_note_is_refused(
    db: Session, course: Course, values: dict[str, Any], rule: str
) -> None:
    with pytest.raises(IntegrityError, match=rule):
        save(db, new_note(course, **values))


def test_a_note_can_be_exactly_as_long_as_the_limits(db: Session, course: Course) -> None:
    save(db, new_note(course, title="a" * 200, body="a" * 50_000))

    with pytest.raises(DataError, match="too long"):
        save(db, new_note(course, title="a" * 201))


@pytest.mark.parametrize("row", ["course", "note"])
def test_a_change_updates_updated_at(db: Session, row: str, request: pytest.FixtureRequest) -> None:
    item = request.getfixturevalue(row)
    old = datetime(2026, 1, 1, tzinfo=UTC)
    item.updated_at = old
    db.flush()

    if isinstance(item, Course):
        item.name = "Changed"
    else:
        item.title = "Changed"
    db.flush()

    assert item.updated_at > old


# Privacy


def test_a_note_cannot_use_another_users_course(db: Session, course: Course, emir: User) -> None:
    with pytest.raises(IntegrityError, match="fk_notes_course_id_user_id"):
        save(db, new_note(course, user_id=emir.id))


@pytest.mark.parametrize(
    ("owner", "rule"),
    [("amina", "fk_note_tags_tag_id_user_id"), ("emir", "fk_note_tags_note_id_user_id")],
)
def test_a_note_cannot_use_another_users_tag(
    db: Session, note: Note, amina: User, emir: User, owner: str, rule: str
) -> None:
    emirs_tag = Tag(user_id=emir.id, name="Exam")
    save(db, emirs_tag)
    user = {"amina": amina, "emir": emir}[owner]

    # Whichever owner the link names, one of the two sides does not match.
    with pytest.raises(IntegrityError, match=rule):
        save(db, NoteTag(note_id=note.id, tag_id=emirs_tag.id, user_id=user.id))


def test_a_note_cannot_move_to_another_users_course(db: Session, note: Note, emir: User) -> None:
    emirs_course = Course(user_id=emir.id, name="Databases")
    save(db, emirs_course)

    note.course_id = emirs_course.id

    with pytest.raises(IntegrityError, match="fk_notes_course_id_user_id"):
        db.flush()


def test_adding_another_users_tag_to_a_note_is_refused(db: Session, note: Note, emir: User) -> None:
    emirs_tag = Tag(user_id=emir.id, name="Hard")
    save(db, emirs_tag)

    note.tags.append(emirs_tag)

    with pytest.raises(IntegrityError, match="fk_note_tags"):
        db.flush()


# Deleting


def test_deleting_a_user_deletes_only_their_data(
    db: Session, note: Note, amina: User, emir: User
) -> None:
    emirs_course = Course(user_id=emir.id, name="Databases")
    emirs_tag = Tag(user_id=emir.id, name="Exam")
    save(db, emirs_course)
    save(db, new_note(emirs_course, tags=[emirs_tag]))

    delete(db, amina)

    for model in (User, Course, Tag, Note, NoteTag):
        assert count(db, model) == 1
    assert db.scalar(select(Note.user_id)) == emir.id


def test_deleting_a_course_deletes_its_notes_but_not_the_tags(
    db: Session, note: Note, course: Course
) -> None:
    delete(db, course)

    assert count(db, Note) == 0
    assert count(db, NoteTag) == 0
    assert count(db, Tag) == 1


def test_deleting_a_note_keeps_its_tags(db: Session, note: Note) -> None:
    delete(db, note)

    assert count(db, NoteTag) == 0
    assert count(db, Tag) == 1


def test_deleting_a_tag_keeps_its_notes(db: Session, note: Note, tag: Tag) -> None:
    delete(db, tag)

    assert count(db, NoteTag) == 0
    assert count(db, Note) == 1

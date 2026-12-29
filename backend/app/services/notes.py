"""Listing, creating, reading, changing and deleting notes."""

from collections.abc import Sequence
from datetime import date
from uuid import UUID

from sqlalchemy import Select, delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, defer, selectinload, with_expression

from app.models import Course, Note, NotePart, NoteTag, Tag
from app.services.errors import NotFoundError, UnusableError
from app.services.locking import wait_for_turn

PREVIEW_LENGTH = 500
COURSE_NAME = with_expression(
    Note.course_name,
    select(Course.name).where(Course.id == Note.course_id).correlate(Note).scalar_subquery(),
)


def _own_note(user_id: UUID, note_id: int) -> Select:
    return select(Note).where(Note.id == note_id, Note.user_id == user_id)


def _check_course(db: Session, user_id: UUID, course_id: int) -> None:
    course = select(Course.id).where(Course.id == course_id, Course.user_id == user_id)
    if db.scalar(course) is None:
        raise UnusableError("course_id", "course")


def _check_tags(db: Session, user_id: UUID, tag_ids: Sequence[int]) -> None:
    tags = select(Tag.id).where(Tag.id.in_(tag_ids), Tag.user_id == user_id)
    if len(db.scalars(tags).all()) < len(set(tag_ids)):
        raise UnusableError("tag_ids", "tag")


def _save(db: Session, user_id: UUID, note_id: int) -> Note:
    """Commit, and return the note as it was saved.

    It is read before the commit, because afterwards someone could delete it.
    """
    db.flush()
    db.expire_all()
    note = get_note(db, user_id, note_id)
    db.expunge_all()
    db.commit()
    return note


def _replace_tags(db: Session, note: Note, tag_ids: Sequence[int]) -> bool:
    """Return whether the note's tags are different now."""
    removed = db.execute(
        delete(NoteTag).where(NoteTag.note_id == note.id, NoteTag.tag_id.not_in(tag_ids))
    ).rowcount
    if not tag_ids:
        return removed > 0
    rows = [{"note_id": note.id, "tag_id": tag_id, "user_id": note.user_id} for tag_id in tag_ids]
    added = db.scalars(
        insert(NoteTag).values(rows).on_conflict_do_nothing().returning(NoteTag.tag_id)
    ).all()
    return removed > 0 or len(added) > 0


def list_notes(
    db: Session,
    user_id: UUID,
    *,
    course_id: int | None = None,
    tag_ids: Sequence[int] = (),
    status: str | None = None,
    text: str = "",
    limit: int,
    offset: int = 0,
) -> tuple[Sequence[Note], int]:
    """Return one part of the matching notes, last edited first, and how many match in total.

    Every word of `text` must be somewhere in the title or the body.
    """
    matching = [Note.user_id == user_id]
    if course_id is not None:
        matching.append(Note.course_id == course_id)
    if status is not None:
        matching.append(Note.status == status)
    if tag_ids:
        wanted = set(tag_ids)
        has_all_tags = (
            select(NoteTag.note_id)
            .where(NoteTag.user_id == user_id, NoteTag.tag_id.in_(wanted))
            .group_by(NoteTag.note_id)
            .having(func.count() == len(wanted))
        )
        matching.append(Note.id.in_(has_all_tags))
    # Each word once, because a repeated one only makes the search slower.
    for word in dict.fromkeys(text.split()):
        # `autoescape` makes % and _ ordinary characters.
        in_title, in_body = (
            column.icontains(word, autoescape=True) for column in (Note.title, Note.body)
        )
        matching.append(in_title | in_body)

    total = db.scalar(select(func.count()).select_from(Note).where(*matching))
    notes = db.scalars(
        select(Note)
        .where(*matching)
        .order_by(Note.updated_at.desc(), Note.id.desc())
        .limit(limit)
        .offset(offset)
        .options(
            COURSE_NAME,
            defer(Note.body),
            with_expression(Note.preview, func.left(Note.body, PREVIEW_LENGTH)),
            with_expression(Note.has_more, func.char_length(Note.body) > PREVIEW_LENGTH),
            selectinload(Note.tags),
        )
    )
    return notes.all(), total


def get_note(db: Session, user_id: UUID, note_id: int) -> Note:
    note = db.scalar(_own_note(user_id, note_id).options(COURSE_NAME, selectinload(Note.tags)))
    if note is None:
        raise NotFoundError("note")
    return note


def create_note(
    db: Session,
    user_id: UUID,
    *,
    course_id: int,
    title: str,
    body: str = "",
    status: str = "to_study",
    review_due_date: date | None = None,
    tag_ids: Sequence[int] = (),
) -> Note:
    wait_for_turn(db, user_id)
    _check_course(db, user_id, course_id)
    _check_tags(db, user_id, tag_ids)
    note = Note(
        user_id=user_id,
        course_id=course_id,
        title=title,
        body=body,
        status=status,
        review_due_date=review_due_date,
    )
    db.add(note)
    db.flush()
    _replace_tags(db, note, tag_ids)
    return _save(db, user_id, note.id)


def change_note(db: Session, user_id: UUID, note_id: int, changes: dict) -> Note:
    """Change only the given fields. `changes` uses the same names as `create_note`."""
    changes = dict(changes)
    tag_ids = changes.pop("tag_ids", None)

    wait_for_turn(db, user_id)
    note = db.scalar(_own_note(user_id, note_id))
    # Someone else's note is "not found", whatever else is wrong with the request.
    if note is None:
        raise NotFoundError("note")
    if "course_id" in changes:
        _check_course(db, user_id, changes["course_id"])
    if tag_ids:
        _check_tags(db, user_id, tag_ids)

    old = (note.title, note.body)
    for field, value in changes.items():
        setattr(note, field, value)
    if (note.title, note.body) != old:
        # Ask prepares the new text at the next question, and never uses the old one.
        db.execute(delete(NotePart).where(NotePart.note_id == note_id, NotePart.user_id == user_id))
    if tag_ids is not None and _replace_tags(db, note, tag_ids):
        # The tags are in another table, so the note doesn't notice on its own.
        note.updated_at = func.now()
    return _save(db, user_id, note_id)


def delete_note(db: Session, user_id: UUID, note_id: int) -> None:
    wait_for_turn(db, user_id)
    deleted = db.execute(delete(Note).where(Note.id == note_id, Note.user_id == user_id))
    if deleted.rowcount == 0:
        raise NotFoundError("note")
    db.commit()

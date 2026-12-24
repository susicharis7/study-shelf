from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import Row, Select, delete, func, select
from sqlalchemy.orm import Session

from app.models import NoteTag, Tag
from app.services.errors import NotFoundError, save_name
from app.services.locking import wait_for_turn

UNIQUE_NAME = "uq_tags_user_id_name"


def _with_note_count(user_id: UUID) -> Select:
    note_count = (
        select(func.count())
        .where(NoteTag.user_id == Tag.user_id, NoteTag.tag_id == Tag.id)
        .correlate(Tag)
        .scalar_subquery()
    )
    return select(Tag.id, Tag.name, Tag.created_at, note_count.label("note_count")).where(
        Tag.user_id == user_id
    )


def list_tags(db: Session, user_id: UUID) -> Sequence[Row]:
    return db.execute(_with_note_count(user_id).order_by(func.lower(Tag.name))).all()


def get_tag(db: Session, user_id: UUID, tag_id: int) -> Row:
    tag = db.execute(_with_note_count(user_id).where(Tag.id == tag_id)).one_or_none()
    if tag is None:
        raise NotFoundError("tag")
    return tag


def create_tag(db: Session, user_id: UUID, name: str) -> Row:
    wait_for_turn(db, user_id)
    tag = Tag(user_id=user_id, name=name)
    db.add(tag)
    save_name(db, "tag", UNIQUE_NAME)
    created = get_tag(db, user_id, tag.id)
    db.commit()
    return created


def rename_tag(db: Session, user_id: UUID, tag_id: int, name: str) -> Row:
    wait_for_turn(db, user_id)
    tag = db.scalar(select(Tag).where(Tag.id == tag_id, Tag.user_id == user_id))
    if tag is None:
        raise NotFoundError("tag")
    tag.name = name
    save_name(db, "tag", UNIQUE_NAME)
    renamed = get_tag(db, user_id, tag_id)
    db.commit()
    return renamed


def delete_tag(db: Session, user_id: UUID, tag_id: int) -> None:
    """The database also removes the tag from its notes. The notes stay."""
    wait_for_turn(db, user_id)
    deleted = db.execute(delete(Tag).where(Tag.id == tag_id, Tag.user_id == user_id))
    if deleted.rowcount == 0:
        raise NotFoundError("tag")
    db.commit()

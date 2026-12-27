from datetime import date, datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    ForeignKeyConstraint,
    Index,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, query_expression, relationship

from app.models.base import Base
from app.models.tag import Tag


class Note(Base):
    __tablename__ = "notes"
    __table_args__ = (
        ForeignKeyConstraint(
            ["course_id", "user_id"], ["courses.id", "courses.user_id"], ondelete="CASCADE"
        ),
        CheckConstraint(r"title ~ '\S'", name="title_not_blank"),
        CheckConstraint("char_length(body) <= 50000", name="body_length"),
        CheckConstraint("status IN ('to_study', 'in_progress', 'done')", name="status_allowed"),
        UniqueConstraint("id", "user_id"),
        Index(None, "user_id", "course_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[UUID]
    course_id: Mapped[int]
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), server_default="to_study")
    review_due_date: Mapped[date | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())

    # Not columns. The notes service fills in the course, and only the list of notes fills in the
    # other two, so it never loads the whole text.
    course_name: Mapped[str | None] = query_expression()
    preview: Mapped[str | None] = query_expression()
    has_more: Mapped[bool | None] = query_expression()

    tags: Mapped[list[Tag]] = relationship(
        secondary="note_tags", order_by=lambda: func.lower(Tag.name)
    )


class NoteTag(Base):
    """One tag on one note."""

    __tablename__ = "note_tags"
    __table_args__ = (
        ForeignKeyConstraint(
            ["note_id", "user_id"], ["notes.id", "notes.user_id"], ondelete="CASCADE"
        ),
        ForeignKeyConstraint(
            ["tag_id", "user_id"], ["tags.id", "tags.user_id"], ondelete="CASCADE"
        ),
        Index(None, "tag_id", "user_id"),
    )

    note_id: Mapped[int] = mapped_column(primary_key=True)
    tag_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[UUID]

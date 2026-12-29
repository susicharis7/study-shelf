from uuid import UUID

from pgvector.sqlalchemy import Vector
from sqlalchemy import Computed, ForeignKeyConstraint, Index, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base

TITLE_LENGTH = 200
PART_LENGTH = 1000
EMBEDDING_SIZE = 384


class NotePart(Base):
    """One part of a note, prepared for Ask. Changing the note's title or text deletes its parts."""

    __tablename__ = "note_parts"
    __table_args__ = (
        ForeignKeyConstraint(
            ["note_id", "user_id"], ["notes.id", "notes.user_id"], ondelete="CASCADE"
        ),
        UniqueConstraint("note_id", "position"),
        Index(None, "user_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[UUID]
    note_id: Mapped[int]
    position: Mapped[int]
    title: Mapped[str] = mapped_column(String(TITLE_LENGTH))
    text: Mapped[str] = mapped_column(String(PART_LENGTH))
    # The database fills this in, for the search by words.
    words: Mapped[str] = mapped_column(
        TSVECTOR, Computed("to_tsvector('english', title || ' ' || text)", persisted=True)
    )
    embedding: Mapped[list[float]] = mapped_column(Vector(EMBEDDING_SIZE))

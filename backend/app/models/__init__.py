"""All models are imported here, so Alembic can find every table."""

from app.models.access_key import AccessKey
from app.models.base import Base
from app.models.course import Course
from app.models.note import Note, NoteTag
from app.models.note_part import NotePart
from app.models.revoked_token import RevokedToken
from app.models.tag import Tag
from app.models.user import User

__all__ = [
    "AccessKey",
    "Base",
    "Course",
    "Note",
    "NotePart",
    "NoteTag",
    "RevokedToken",
    "Tag",
    "User",
]

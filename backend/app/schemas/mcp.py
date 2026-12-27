"""What the MCP tools answer. An agent gets only what it needs."""

from datetime import date
from typing import Self

from pydantic import BaseModel, ConfigDict

from app.models import Note
from app.schemas.notes import Status


class CourseResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    note_count: int


class NoteFields(BaseModel):
    id: int
    title: str
    course: str
    status: Status
    review_due_date: date | None
    tags: list[str]

    @classmethod
    def of(cls, note: Note, **more: object) -> Self:
        return cls(
            id=note.id,
            title=note.title,
            course=note.course_name,
            status=note.status,
            review_due_date=note.review_due_date,
            tags=[tag.name for tag in note.tags],
            **more,
        )


class FoundNote(NoteFields):
    preview: str
    has_more: bool


class SearchResult(BaseModel):
    total: int
    notes: list[FoundNote]


class WholeNote(NoteFields):
    body: str

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field
from pydantic_core import PydanticCustomError

from app.schemas.common import MAX_ID, BodyId, FilterId, Input, OneLine, Text

MAX_TAGS = 20
MAX_NOTES = 100


def only_a_date(value: object) -> object:
    """Pydantic would also accept a number or a time."""
    if value is None or (
        isinstance(value, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value)
    ):
        return value
    raise PydanticCustomError("date_format", "Enter a date such as 2026-12-31")


def without_repeats(tag_ids: list[int]) -> list[int]:
    unique = list(dict.fromkeys(tag_ids))
    if len(unique) > MAX_TAGS:
        raise PydanticCustomError("too_many_tags", "Use at most 20 tags")
    return unique


Title = Annotated[OneLine, Field(max_length=200)]
Body = Annotated[Text, Field(max_length=50_000)]
Status = Literal["to_study", "in_progress", "done"]
ReviewDate = Annotated[date | None, BeforeValidator(only_a_date)]
TagIds = Annotated[list[BodyId], AfterValidator(without_repeats)]


class NoteInput(Input):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "course_id": 1,
                "title": "Joins",
                "body": "An inner join keeps only the rows that match in both tables.",
                "status": "to_study",
                "review_due_date": "2026-12-31",
                "tag_ids": [],
            }
        }
    )

    course_id: BodyId
    title: Title
    body: Body = ""
    status: Status = "to_study"
    review_due_date: ReviewDate = None
    tag_ids: TagIds = []


class NoteChanges(Input):
    """Only the fields that are sent change. `None` marks a field that was left out."""

    model_config = ConfigDict(json_schema_extra={"example": {"status": "done"}})

    course_id: BodyId = None
    title: Title = None
    body: Body = None
    status: Status = None
    review_due_date: ReviewDate = None
    tag_ids: TagIds = None


class NoteTagResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class NoteBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    course_id: int
    title: str
    status: Status
    review_due_date: date | None
    tags: list[NoteTagResponse]
    created_at: datetime
    updated_at: datetime


class NoteResponse(NoteBase):
    body: str


class NoteInListResponse(NoteBase):
    preview: str
    has_more: bool


class NoteListResponse(BaseModel):
    items: list[NoteInListResponse]
    total: int


class NoteFilters(Input):
    """The part of the address after the question mark."""

    course_id: FilterId | None = None
    tag_id: Annotated[list[FilterId], Field(max_length=MAX_TAGS)] = []
    status: Status | None = None
    limit: Annotated[int, Field(ge=1, le=MAX_NOTES)] = 24
    offset: Annotated[int, Field(ge=0, le=MAX_ID)] = 0

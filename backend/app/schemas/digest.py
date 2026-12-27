from datetime import date

from pydantic import BaseModel

from app.schemas.notes import Status


class DueNoteResponse(BaseModel):
    title: str
    course: str
    status: Status
    review_due_date: date
    days_left: int


class StudentDigestResponse(BaseModel):
    email: str
    total: int
    overdue: int
    notes: list[DueNoteResponse]


class DigestResponse(BaseModel):
    students: list[StudentDigestResponse]

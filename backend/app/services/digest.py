"""Finding the notes that are due for review, for the daily email.

This is the only query that covers all students. Only an endpoint with a secret may use it.
"""

from datetime import UTC, date, datetime, timedelta
from itertools import groupby
from operator import attrgetter
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Course, Note, User

SARAJEVO = ZoneInfo("Europe/Sarajevo")
DAYS_AHEAD = 3
MAX_NOTES = 20


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    """The date in Sarajevo, whatever time zone the server uses."""
    return now().astimezone(SARAJEVO).date()


def find_due_notes(db: Session, today: date) -> list[dict[str, Any]]:
    """Return the students who get the daily email and have notes that are overdue or due soon.

    Each one has only their own notes.
    """
    rows = db.execute(
        select(
            User.email,
            Note.title,
            Course.name.label("course"),
            Note.status,
            Note.review_due_date,
        )
        .join(User, User.id == Note.user_id)
        .join(Course, Course.id == Note.course_id)
        # A note without a date is left out too, because NULL is never smaller.
        .where(User.daily_email, User.email_confirmed_at.is_not(None))
        .where(Note.status != "done", Note.review_due_date <= today + timedelta(days=DAYS_AHEAD))
        .order_by(User.email, Note.review_due_date, func.lower(Note.title), Note.id)
    )
    students = []
    for email, group in groupby(rows, key=attrgetter("email")):
        notes = [
            {
                "title": row.title,
                "course": row.course,
                "status": row.status,
                "review_due_date": row.review_due_date,
                "days_left": (row.review_due_date - today).days,
            }
            for row in group
        ]
        students.append(
            {
                "email": email,
                "total": len(notes),
                "overdue": sum(note["days_left"] < 0 for note in notes),
                "notes": notes[:MAX_NOTES],
            }
        )
    return students

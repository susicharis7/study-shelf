from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import Row, Select, delete, func, select
from sqlalchemy.orm import Session

from app.models import Course, Note
from app.services.errors import NotFoundError, commit_name

UNIQUE_NAME = "uq_courses_user_id_name"


def _with_note_count(user_id: UUID) -> Select:
    note_count = (
        select(func.count()).where(Note.course_id == Course.id).correlate(Course).scalar_subquery()
    )
    return select(
        Course.id,
        Course.name,
        Course.created_at,
        Course.updated_at,
        note_count.label("note_count"),
    ).where(Course.user_id == user_id)


def list_courses(db: Session, user_id: UUID) -> Sequence[Row]:
    return db.execute(_with_note_count(user_id).order_by(func.lower(Course.name))).all()


def get_course(db: Session, user_id: UUID, course_id: int) -> Row:
    course = db.execute(_with_note_count(user_id).where(Course.id == course_id)).one_or_none()
    if course is None:
        raise NotFoundError("course")
    return course


def create_course(db: Session, user_id: UUID, name: str) -> Row:
    course = Course(user_id=user_id, name=name)
    db.add(course)
    commit_name(db, "course", UNIQUE_NAME)
    return get_course(db, user_id, course.id)


def rename_course(db: Session, user_id: UUID, course_id: int, name: str) -> Row:
    # The lock makes a delete at the same moment wait, so the course can't disappear halfway.
    course = db.scalar(
        select(Course).where(Course.id == course_id, Course.user_id == user_id).with_for_update()
    )
    if course is None:
        raise NotFoundError("course")
    course.name = name
    commit_name(db, "course", UNIQUE_NAME)
    return get_course(db, user_id, course_id)


def delete_course(db: Session, user_id: UUID, course_id: int) -> None:
    """The database deletes the notes of the course too."""
    deleted = db.execute(delete(Course).where(Course.id == course_id, Course.user_id == user_id))
    if deleted.rowcount == 0:
        raise NotFoundError("course")
    db.commit()

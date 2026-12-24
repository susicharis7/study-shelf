from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import Row, Select, delete, func, select
from sqlalchemy.orm import Session

from app.models import Course, Note
from app.services.errors import NotFoundError, save_name
from app.services.locking import wait_for_turn

UNIQUE_NAME = "uq_courses_user_id_name"


def _with_note_count(user_id: UUID) -> Select:
    note_count = (
        select(func.count())
        .where(Note.user_id == Course.user_id, Note.course_id == Course.id)
        .correlate(Course)
        .scalar_subquery()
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
    wait_for_turn(db, user_id)
    course = Course(user_id=user_id, name=name)
    db.add(course)
    save_name(db, "course", UNIQUE_NAME)
    created = get_course(db, user_id, course.id)
    db.commit()
    return created


def rename_course(db: Session, user_id: UUID, course_id: int, name: str) -> Row:
    wait_for_turn(db, user_id)
    course = db.scalar(select(Course).where(Course.id == course_id, Course.user_id == user_id))
    if course is None:
        raise NotFoundError("course")
    course.name = name
    save_name(db, "course", UNIQUE_NAME)
    renamed = get_course(db, user_id, course_id)
    db.commit()
    return renamed


def delete_course(db: Session, user_id: UUID, course_id: int) -> None:
    """The database deletes the notes of the course too."""
    wait_for_turn(db, user_id)
    deleted = db.execute(delete(Course).where(Course.id == course_id, Course.user_id == user_id))
    if deleted.rowcount == 0:
        raise NotFoundError("course")
    db.commit()

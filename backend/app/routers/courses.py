from collections.abc import Sequence

from fastapi import APIRouter, status
from sqlalchemy import Row

from app.dependencies import CurrentUser, Database
from app.schemas.common import PathId
from app.schemas.courses import CourseInput, CourseResponse
from app.services import courses

router = APIRouter(
    prefix="/courses", tags=["courses"], responses={401: {"description": "Not logged in"}}
)

NOT_FOUND = {404: {"description": "Course not found"}}
NAME_TAKEN = {409: {"description": "You already have a course with this name"}}


@router.get("", response_model=list[CourseResponse])
def list_courses(user: CurrentUser, db: Database) -> Sequence[Row]:
    return courses.list_courses(db, user.id)


@router.post(
    "", status_code=status.HTTP_201_CREATED, response_model=CourseResponse, responses=NAME_TAKEN
)
def create_course(body: CourseInput, user: CurrentUser, db: Database) -> Row:
    return courses.create_course(db, user.id, body.name)


@router.get("/{course_id}", response_model=CourseResponse, responses=NOT_FOUND)
def get_course(course_id: PathId, user: CurrentUser, db: Database) -> Row:
    return courses.get_course(db, user.id, course_id)


@router.patch("/{course_id}", response_model=CourseResponse, responses=NOT_FOUND | NAME_TAKEN)
def rename_course(course_id: PathId, body: CourseInput, user: CurrentUser, db: Database) -> Row:
    return courses.rename_course(db, user.id, course_id, body.name)


@router.delete("/{course_id}", status_code=status.HTTP_204_NO_CONTENT, responses=NOT_FOUND)
def delete_course(course_id: PathId, user: CurrentUser, db: Database) -> None:
    """Delete a course **and all its notes**."""
    courses.delete_course(db, user.id, course_id)

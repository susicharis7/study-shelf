from collections.abc import Sequence

from fastapi import APIRouter, status
from sqlalchemy import Row

from app.dependencies import CurrentUser, Database
from app.schemas.common import PathId
from app.schemas.tags import TagInput, TagResponse
from app.services import tags

router = APIRouter(prefix="/tags", tags=["tags"], responses={401: {"description": "Not logged in"}})

NOT_FOUND = {404: {"description": "Tag not found"}}
NAME_TAKEN = {409: {"description": "You already have a tag with this name"}}


@router.get("", response_model=list[TagResponse])
def list_tags(user: CurrentUser, db: Database) -> Sequence[Row]:
    return tags.list_tags(db, user.id)


@router.post(
    "", status_code=status.HTTP_201_CREATED, response_model=TagResponse, responses=NAME_TAKEN
)
def create_tag(body: TagInput, user: CurrentUser, db: Database) -> Row:
    return tags.create_tag(db, user.id, body.name)


@router.get("/{tag_id}", response_model=TagResponse, responses=NOT_FOUND)
def get_tag(tag_id: PathId, user: CurrentUser, db: Database) -> Row:
    return tags.get_tag(db, user.id, tag_id)


@router.patch("/{tag_id}", response_model=TagResponse, responses=NOT_FOUND | NAME_TAKEN)
def rename_tag(tag_id: PathId, body: TagInput, user: CurrentUser, db: Database) -> Row:
    return tags.rename_tag(db, user.id, tag_id, body.name)


@router.delete("/{tag_id}", status_code=status.HTTP_204_NO_CONTENT, responses=NOT_FOUND)
def delete_tag(tag_id: PathId, user: CurrentUser, db: Database) -> None:
    """Delete a tag. Its notes stay and only lose the tag."""
    tags.delete_tag(db, user.id, tag_id)

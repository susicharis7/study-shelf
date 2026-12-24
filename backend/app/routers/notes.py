from typing import Annotated, Any

from fastapi import APIRouter, Query, status

from app.dependencies import CurrentUser, Database
from app.models import Note
from app.schemas.common import PathId
from app.schemas.notes import (
    NoteChanges,
    NoteFilters,
    NoteInput,
    NoteListResponse,
    NoteResponse,
)
from app.services import notes

router = APIRouter(
    prefix="/notes", tags=["notes"], responses={401: {"description": "Not logged in"}}
)

NOT_FOUND = {404: {"description": "Note not found"}}


@router.get("", response_model=NoteListResponse)
def list_notes(
    filters: Annotated[NoteFilters, Query()], user: CurrentUser, db: Database
) -> dict[str, Any]:
    """List notes, last edited first. With several tags, a note must have **all** of them."""
    items, total = notes.list_notes(
        db,
        user.id,
        course_id=filters.course_id,
        tag_ids=filters.tag_id,
        status=filters.status,
        limit=filters.limit,
        offset=filters.offset,
    )
    return {"items": items, "total": total}


@router.post("", status_code=status.HTTP_201_CREATED, response_model=NoteResponse)
def create_note(body: NoteInput, user: CurrentUser, db: Database) -> Note:
    return notes.create_note(db, user.id, **body.model_dump())


@router.get("/{note_id}", response_model=NoteResponse, responses=NOT_FOUND)
def get_note(note_id: PathId, user: CurrentUser, db: Database) -> Note:
    return notes.get_note(db, user.id, note_id)


@router.patch("/{note_id}", response_model=NoteResponse, responses=NOT_FOUND)
def change_note(note_id: PathId, body: NoteChanges, user: CurrentUser, db: Database) -> Note:
    """Change only the fields you send. `tag_ids` replaces all tags of the note."""
    return notes.change_note(db, user.id, note_id, body.model_dump(exclude_unset=True))


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT, responses=NOT_FOUND)
def delete_note(note_id: PathId, user: CurrentUser, db: Database) -> None:
    notes.delete_note(db, user.id, note_id)

from collections.abc import Sequence

from fastapi import APIRouter, Response, status
from sqlalchemy import Row

from app.dependencies import CurrentUser, Database
from app.schemas.common import PathId
from app.schemas.keys import KeyInput, KeyResponse, NewKeyResponse
from app.services import keys

router = APIRouter(
    prefix="/keys", tags=["access keys"], responses={401: {"description": "Not logged in"}}
)


@router.get("", response_model=list[KeyResponse])
def list_keys(user: CurrentUser, db: Database) -> Sequence[Row]:
    return keys.list_keys(db, user.id)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=NewKeyResponse)
def create_key(
    body: KeyInput, response: Response, user: CurrentUser, db: Database
) -> dict[str, object]:
    """Create a key for an AI agent. Copy it from the answer, because it is shown only once."""
    created, key = keys.create_key(db, user.id, body.name)
    response.headers["Cache-Control"] = "no-store"
    return {**created._mapping, "key": key}


@router.delete(
    "/{key_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"description": "Key not found"}},
)
def delete_key(key_id: PathId, user: CurrentUser, db: Database) -> None:
    """Remove a key. The agent that uses it loses access at once."""
    keys.delete_key(db, user.id, key_id)

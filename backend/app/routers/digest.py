from typing import Any

from fastapi import APIRouter, Depends

from app.dependencies import Database, require_digest_secret
from app.schemas.digest import DigestResponse
from app.services import digest

router = APIRouter(
    prefix="/digest",
    tags=["digest"],
    dependencies=[Depends(require_digest_secret)],
    responses={401: {"description": "Missing or wrong secret"}},
)


@router.get("", response_model=DigestResponse)
def get_digest(db: Database) -> dict[str, Any]:
    """The notes that are overdue or due in the next 3 days, of **all** students who get the email.

    For n8n only.
    """
    return {"students": digest.find_due_notes(db, digest.today())}

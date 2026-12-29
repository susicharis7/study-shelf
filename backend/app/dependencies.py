import secrets
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import APIKeyHeader
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db, use_database
from app.models import User
from app.services import auth

COOKIE_NAME = "study_shelf_login"

Database = Annotated[Session, Depends(get_db)]


def get_current_user(request: Request, db: Database) -> User:
    """Every endpoint behind the login uses this check."""
    user = auth.find_by_token(db, request.cookies.get(COOKIE_NAME, ""))
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not logged in")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


async def get_current_user_id(request: Request) -> UUID:
    """The same check for slow endpoints. It gives the database connection back at once."""
    return await use_database(lambda db: get_current_user(request, db).id)


CurrentUserId = Annotated[UUID, Depends(get_current_user_id)]

digest_secret_header = APIKeyHeader(
    name="X-Digest-Secret", auto_error=False, description="DIGEST_SECRET from backend/.env"
)


def require_digest_secret(sent: Annotated[str | None, Depends(digest_secret_header)]) -> None:
    """Let in only n8n, which knows the secret. A student's login is not enough."""
    expected = settings.digest_secret.get_secret_value()
    # As bytes, because comparing text fails on letters outside ASCII.
    if not secrets.compare_digest((sent or "").encode(), expected.encode()):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing or wrong secret")

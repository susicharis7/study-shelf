from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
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

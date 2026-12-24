from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import User
from app.services.passwords import hash_password, password_is_correct
from app.services.tokens import read_token


class EmailTakenError(Exception):
    pass


def register(db: Session, email: str, password: str) -> User:
    user = User(email=email, password_hash=hash_password(password))
    db.add(user)
    try:
        # The database decides, so two requests at the same moment can't both succeed.
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if error.orig.diag.constraint_name == "uq_users_email":
            raise EmailTakenError from error
        raise
    return user


def find_by_login(db: Session, email: str, password: str) -> User | None:
    user = db.scalar(select(User).where(User.email == email))
    if password_is_correct(password, user.password_hash if user else None):
        return user
    return None


def find_by_token(db: Session, raw_token: str) -> User | None:
    token = read_token(raw_token)
    if token is None:
        return None
    return db.get(User, token.user_id)

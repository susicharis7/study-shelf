from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import RevokedToken, User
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
    if token is None or db.get(RevokedToken, token.jti) is not None:
        return None
    return db.get(User, token.user_id)


def log_out(db: Session, raw_token: str) -> None:
    """Make a token stop working at once. Other logins of the same user keep working."""
    # Expired tokens are refused anyway, so their rows are no longer needed.
    db.execute(delete(RevokedToken).where(RevokedToken.expires_at < func.now()))
    token = read_token(raw_token)
    if token is not None:
        row = insert(RevokedToken).values(jti=token.jti, expires_at=token.expires_at)
        # Logging out twice with the same token is not an error.
        db.execute(row.on_conflict_do_nothing())
    db.commit()

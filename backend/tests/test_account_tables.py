from datetime import UTC, datetime
from uuid import UUID, uuid4

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import RevokedToken, User


def test_the_database_fills_in_the_user_id_and_time(db: Session) -> None:
    user = User(email="amina@example.com", password_hash="hash")
    db.add(user)
    db.flush()

    assert isinstance(user.id, UUID)
    assert user.created_at.tzinfo is not None


def test_two_users_cannot_share_an_email(db: Session) -> None:
    db.add(User(email="amina@example.com", password_hash="hash"))
    db.flush()
    db.add(User(email="amina@example.com", password_hash="hash"))

    with pytest.raises(IntegrityError, match="uq_users_email"):
        db.flush()


def test_an_email_with_capital_letters_is_refused(db: Session) -> None:
    db.add(User(email="Amina@example.com", password_hash="hash"))

    with pytest.raises(IntegrityError, match="ck_users_email_lowercase"):
        db.flush()


def test_a_token_can_be_revoked_only_once(db: Session) -> None:
    jti = uuid4()
    expires_at = datetime(2027, 1, 1, tzinfo=UTC)
    db.add(RevokedToken(jti=jti, expires_at=expires_at))
    db.flush()
    db.expunge_all()
    db.add(RevokedToken(jti=jti, expires_at=expires_at))

    with pytest.raises(IntegrityError, match="pk_revoked_tokens"):
        db.flush()

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import jwt

from app.config import settings

ALGORITHM = "HS256"
LIFETIME = timedelta(hours=8)
CONFIRM_LIFETIME = timedelta(hours=24)
# A login has no purpose in it, and is refused with one. So neither works as the other.
CONFIRM_PURPOSE = "confirm-email"


@dataclass(frozen=True)
class LoginToken:
    user_id: UUID
    jti: UUID
    expires_at: datetime


@dataclass(frozen=True)
class ConfirmToken:
    user_id: UUID
    email: str


def create_token(user_id: UUID, created_at: datetime | None = None) -> str:
    created_at = created_at or datetime.now(UTC)
    claims = {
        "sub": str(user_id),
        "jti": str(uuid4()),
        "iat": created_at,
        "exp": created_at + LIFETIME,
    }
    return jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm=ALGORITHM)


def read_token(token: str) -> LoginToken | None:
    """Return what the token holds, or None if it is changed, expired or not ours."""
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret.get_secret_value(),
            algorithms=[ALGORITHM],
            options={"require": ["sub", "jti", "iat", "exp"]},
        )
        return LoginToken(
            user_id=UUID(claims["sub"]),
            jti=UUID(claims["jti"]),
            expires_at=datetime.fromtimestamp(claims["exp"], UTC),
        )
    except (jwt.InvalidTokenError, ValueError):
        return None


def create_confirm_token(user_id: UUID, email: str, created_at: datetime | None = None) -> str:
    """For the link that confirms an address."""
    created_at = created_at or datetime.now(UTC)
    claims = {
        "sub": str(user_id),
        "email": email,
        "aud": CONFIRM_PURPOSE,
        "exp": created_at + CONFIRM_LIFETIME,
    }
    return jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm=ALGORITHM)


def read_confirm_token(token: str) -> ConfirmToken | None:
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret.get_secret_value(),
            algorithms=[ALGORITHM],
            audience=CONFIRM_PURPOSE,
            options={"require": ["sub", "email", "aud", "exp"]},
        )
        return ConfirmToken(user_id=UUID(claims["sub"]), email=claims["email"])
    except (jwt.InvalidTokenError, ValueError):
        return None

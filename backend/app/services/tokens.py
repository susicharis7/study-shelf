from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import jwt

from app.config import settings

ALGORITHM = "HS256"
LIFETIME = timedelta(hours=8)


@dataclass(frozen=True)
class LoginToken:
    user_id: UUID
    jti: UUID
    expires_at: datetime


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

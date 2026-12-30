from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import jwt
import pytest

from app.config import settings
from app.services.tokens import (
    ConfirmToken,
    create_confirm_token,
    create_token,
    read_confirm_token,
    read_token,
)

USER_ID = uuid4()
SECRET = settings.jwt_secret.get_secret_value()


def sign(secret: str = SECRET, algorithm: str = "HS256", **changes: Any) -> str:
    """Build a token by hand. A claim set to None is left out."""
    now = datetime.now(UTC)
    claims = {"sub": str(USER_ID), "jti": str(uuid4()), "iat": now, "exp": now + timedelta(hours=1)}
    claims = {name: value for name, value in {**claims, **changes}.items() if value is not None}
    return jwt.encode(claims, secret, algorithm=algorithm)


def test_a_new_token_holds_the_user_and_lasts_8_hours() -> None:
    before = datetime.now(UTC)

    token = read_token(create_token(USER_ID))

    assert token is not None
    assert token.user_id == USER_ID
    assert isinstance(token.jti, UUID)
    # A token stores whole seconds.
    assert abs(token.expires_at - before - timedelta(hours=8)) < timedelta(seconds=2)


def test_every_token_has_its_own_id() -> None:
    first, second = read_token(create_token(USER_ID)), read_token(create_token(USER_ID))

    assert first is not None and second is not None
    assert first.jti != second.jti


def test_a_token_stops_working_after_8_hours() -> None:
    now = datetime.now(UTC)

    assert read_token(create_token(USER_ID, now - timedelta(hours=7, minutes=59))) is not None
    assert read_token(create_token(USER_ID, now - timedelta(hours=8, seconds=1))) is None


def test_a_correctly_signed_token_is_accepted() -> None:
    # Proves that the refused tokens below fail only because of what each one changes.
    assert read_token(sign()) is not None


@pytest.mark.parametrize(
    "token",
    [
        "",
        "not a token",
        sign(secret="another secret that is long enough"),
        sign(algorithm="HS384"),
        sign(sub="not a user id"),
        sign(jti="not a token id"),
        sign(sub=None),
        sign(jti=None),
        sign(iat=None),
        sign(exp=None),
    ],
)
def test_any_other_token_is_refused(token: str) -> None:
    assert read_token(token) is None


def test_a_token_without_a_signature_is_refused() -> None:
    claims = jwt.decode(sign(), options={"verify_signature": False})

    assert read_token(jwt.encode(claims, None, algorithm="none")) is None


def test_a_changed_token_is_refused() -> None:
    mine, other = create_token(USER_ID).split("."), create_token(uuid4()).split(".")

    # The content of one token with the signature of another.
    assert read_token(".".join([mine[0], other[1], mine[2]])) is None


def test_a_confirm_token_works_for_24_hours() -> None:
    now = datetime.now(UTC)
    almost, over = timedelta(hours=23, minutes=59), timedelta(hours=24, seconds=1)

    fresh = create_confirm_token(USER_ID, "amina@example.com", now - almost)
    assert read_confirm_token(fresh) == ConfirmToken(USER_ID, "amina@example.com")
    assert read_confirm_token(create_confirm_token(USER_ID, "a@example.com", now - over)) is None


def test_a_login_and_a_confirm_token_do_not_work_as_each_other() -> None:
    assert read_confirm_token(create_token(USER_ID)) is None
    assert read_token(create_confirm_token(USER_ID, "amina@example.com")) is None
    # Not even with everything that a login needs
    assert read_token(sign(aud="confirm-email")) is None


@pytest.mark.parametrize(
    "changes",
    [
        {"secret": "x" * 32},
        {"algorithm": "HS512"},
        {"aud": "something-else"},
        {"aud": None},
        {"email": None},
        {"exp": None},
        {"sub": "not an id"},
    ],
)
def test_a_wrong_confirm_token_is_refused(changes: dict[str, Any]) -> None:
    right = {"email": "amina@example.com", "aud": "confirm-email"}
    assert read_confirm_token(sign(**right)) is not None

    assert read_confirm_token(sign(**{**right, **changes})) is None

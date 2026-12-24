from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from unittest.mock import patch
from uuid import uuid4

import pytest
from argon2 import extract_parameters
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.dependencies import COOKIE_NAME
from app.models import RevokedToken, User
from app.services import passwords
from app.services.auth import register as create_user
from app.services.tokens import create_token, read_token

EMAIL = "amina@example.com"
PASSWORD = "correct horse battery"


def register(client: TestClient, email: str = EMAIL, password: str = PASSWORD):
    return client.post("/api/auth/register", json={"email": email, "password": password})


def log_in(client: TestClient, email: str = EMAIL, password: str = PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def me(client: TestClient):
    return client.get("/api/auth/me")


def log_out(client: TestClient):
    return client.post("/api/auth/logout")


def send_token(client: TestClient, method: str, path: str, token: str):
    """Send a token by hand, as someone who copied it could."""
    client.cookies.clear()
    return client.request(method, path, headers={"cookie": f"{COOKIE_NAME}={token}"})


# Register


def test_registering_creates_the_user_and_logs_them_in(client: TestClient, db: Session) -> None:
    response = register(client)

    user = db.scalar(select(User))
    assert response.status_code == 201
    assert response.json() == {"id": str(user.id), "email": EMAIL}
    assert user.password_hash.startswith("$argon2id$")
    assert me(client).json() == response.json()


def test_the_email_is_cleaned(client: TestClient) -> None:
    assert register(client, email="  Amina@Example.COM ").json()["email"] == EMAIL


def test_an_email_can_be_registered_only_once(client: TestClient, db: Session) -> None:
    register(client)
    client.cookies.clear()

    response = register(client, email="AMINA@example.com", password="another long password")

    assert response.status_code == 409
    assert response.json() == {"detail": "This email is already registered"}
    assert "set-cookie" not in response.headers
    assert len(db.scalars(select(User)).all()) == 1
    # The first password still works, so nothing was replaced.
    assert log_in(client).status_code == 200


def test_the_database_decides_when_two_people_register_at_once(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    register(client)
    # The second request looks for the email before the first one is saved, and finds nothing.
    monkeypatch.setattr(Session, "scalar", lambda *args, **kwargs: None)

    assert register(client).status_code == 409


def test_another_database_error_is_not_called_a_taken_email(db: Session) -> None:
    # The database refuses capital letters. The API removes them before this point.
    with pytest.raises(IntegrityError, match="ck_users_email_lowercase") as error:
        create_user(db, "Amina@example.com", PASSWORD)

    assert "[SQL parameters hidden" in str(error.value)


@pytest.mark.parametrize("length", [12, 128])
def test_a_password_can_be_exactly_as_long_as_the_limits(client: TestClient, length: int) -> None:
    assert register(client, password="ž" * length).status_code == 201


@pytest.mark.parametrize("password", ["z" * 11, "z" * 129])
def test_a_password_of_the_wrong_length_is_refused(client: TestClient, password: str) -> None:
    response = register(client, password=password)

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "password"]
    assert password not in response.text


def test_spaces_in_a_password_count(client: TestClient) -> None:
    register(client, password="  a b c d e  ")

    assert log_in(client, password="a b c d e").status_code == 401
    assert log_in(client, password="  a b c d e  ").status_code == 200


@pytest.mark.parametrize(
    "email", ["", "secret-text", "secret-text@", "Secret <secret-text@example.com>", "é\x00@x.com"]
)
def test_an_invalid_email_is_refused_without_repeating_it(client: TestClient, email: str) -> None:
    response = register(client, email=email)

    assert response.status_code == 422
    assert response.json()["detail"] == [
        {"type": "invalid_email", "loc": ["body", "email"], "msg": "Enter a valid email address"}
    ]


@pytest.mark.parametrize("path", ["register", "login"])
@pytest.mark.parametrize(
    "content",
    [
        "{}",
        "[]",
        '{"email": "amina@example.com", "password": secret-text',
        '{"email": "amina@example.com", "password": ["secret-text"]}',
        '{"email": "amina@example.com", "password": "secret-text\\ud800"}',
    ],
)
def test_a_broken_request_is_refused_without_repeating_it(
    client: TestClient, path: str, content: str
) -> None:
    response = client.post(
        f"/api/auth/{path}", content=content, headers={"content-type": "application/json"}
    )

    assert response.status_code == 422
    assert "secret-text" not in response.text


# Log in


def test_logging_in_ignores_capital_letters_in_the_email(client: TestClient) -> None:
    created = register(client).json()
    client.cookies.clear()

    response = log_in(client, email="AMINA@example.com")

    assert response.status_code == 200
    assert response.json() == created
    assert me(client).json() == created


def test_a_wrong_password_and_an_unknown_email_get_the_same_answer(client: TestClient) -> None:
    register(client)
    client.cookies.clear()

    wrong = log_in(client, password="wrong horse battery")
    unknown = log_in(client, email="nobody@example.com")

    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json() == {"detail": "Wrong email or password"}
    assert "set-cookie" not in wrong.headers
    assert me(client).status_code == 401


def test_an_unknown_email_takes_as_much_work_as_a_wrong_password(client: TestClient) -> None:
    with patch.object(passwords, "hasher", wraps=passwords.hasher) as hasher:
        assert log_in(client, email="nobody@example.com").status_code == 401

    hasher.verify.assert_called_once()
    checked_hash = hasher.verify.call_args.args[0]
    real_hash = passwords.hash_password(PASSWORD)
    assert extract_parameters(checked_hash) == extract_parameters(real_hash)


@pytest.mark.parametrize(
    ("email", "password", "field"),
    [
        ("not an email", PASSWORD, "email"),
        (EMAIL, "", "password"),
        (EMAIL, "z" * 129, "password"),
    ],
)
def test_an_invalid_login_is_refused(
    client: TestClient, email: str, password: str, field: str
) -> None:
    response = log_in(client, email=email, password=password)

    assert response.status_code == 422
    assert [problem["loc"] for problem in response.json()["detail"]] == [["body", field]]


# The cookie


@pytest.mark.parametrize("action", [register, log_in])
@pytest.mark.parametrize("secure", [True, False])
def test_the_cookie_settings(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, action: Callable, secure: bool
) -> None:
    if action is log_in:
        register(client)
    monkeypatch.setattr(settings, "cookie_secure", secure)

    name_and_token, *flags = action(client).headers["set-cookie"].split("; ")

    assert name_and_token.startswith("study_shelf_login=")
    expected = {"HttpOnly", "Max-Age=28800", "Path=/api", "SameSite=lax"}
    assert set(flags) == expected | ({"Secure"} if secure else set())


def test_no_answer_contains_a_password_hash_or_token(client: TestClient, db: Session) -> None:
    answers = [register(client), log_in(client), me(client)]

    password_hash = db.scalar(select(User.password_hash))
    token = client.cookies[COOKIE_NAME]
    for answer in answers:
        assert answer.is_success
        assert set(answer.json()) == {"id", "email"}
        for secret in (PASSWORD, password_hash, token):
            assert secret not in answer.text


def test_nothing_secret_is_logged(
    client: TestClient, db: Session, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("DEBUG")

    register(client)
    token = client.cookies[COOKIE_NAME]
    log_in(client)
    log_in(client, password="wrong horse battery")
    log_out(client)

    password_hash = db.scalar(select(User.password_hash))
    for secret in (PASSWORD, "wrong horse battery", password_hash, token):
        assert secret not in caplog.text


# Protected endpoints


def test_two_users_each_see_only_their_own_account(new_client: Callable[[], TestClient]) -> None:
    amina, emir = new_client(), new_client()
    register(amina)
    register(emir, email="emir@example.com")

    assert me(amina).json()["email"] == EMAIL
    assert me(emir).json()["email"] == "emir@example.com"


def test_a_missing_or_wrong_token_is_refused(client: TestClient, db: Session) -> None:
    register(client)
    user_id = db.scalar(select(User.id))
    good = client.cookies[COOKIE_NAME]
    expired = create_token(user_id, datetime.now(UTC) - timedelta(hours=9))
    header, _, signature = good.split(".")
    other_content = create_token(uuid4()).split(".")[1]
    changed = f"{header}.{other_content}.{signature}"
    client.cookies.clear()

    for cookie in (None, "", "not a token", expired, changed):
        headers = {} if cookie is None else {"cookie": f"{COOKIE_NAME}={cookie}"}
        response = client.get("/api/auth/me", headers=headers)
        assert response.status_code == 401
        assert response.json() == {"detail": "Not logged in"}

    # The same request with the good token works.
    response = client.get("/api/auth/me", headers={"cookie": f"{COOKIE_NAME}={good}"})
    assert response.status_code == 200


def test_the_token_of_a_deleted_user_is_refused(client: TestClient, db: Session) -> None:
    register(client)
    db.delete(db.scalar(select(User)))
    db.commit()

    assert me(client).status_code == 401


# Log out


def test_the_same_token_is_refused_right_after_logout(client: TestClient) -> None:
    register(client)
    token = client.cookies[COOKIE_NAME]
    assert send_token(client, "GET", "/api/auth/me", token).status_code == 200

    response = send_token(client, "POST", "/api/auth/logout", token)

    assert response.status_code == 204
    assert response.content == b""
    assert send_token(client, "GET", "/api/auth/me", token).status_code == 401


def test_logging_out_removes_the_cookie(client: TestClient) -> None:
    register(client)

    response = log_out(client)

    assert "Max-Age=0" in response.headers["set-cookie"]
    assert COOKIE_NAME not in client.cookies
    assert me(client).status_code == 401


def test_another_website_cannot_log_a_user_out(client: TestClient) -> None:
    # The browser leaves the cookie out of a form sent by another website.
    response = log_out(client)

    # Removing the cookie here would log the user out anyway.
    assert response.status_code == 204
    assert "set-cookie" not in response.headers


def test_logging_out_saves_the_token_id_until_it_expires(client: TestClient, db: Session) -> None:
    register(client)
    token = read_token(client.cookies[COOKIE_NAME])

    log_out(client)

    row = db.scalars(select(RevokedToken)).one()
    assert (row.jti, row.expires_at) == (token.jti, token.expires_at)


def test_logging_out_ends_only_this_login(new_client: Callable[[], TestClient]) -> None:
    laptop, phone, emir = new_client(), new_client(), new_client()
    register(laptop)
    log_in(phone)
    register(emir, email="emir@example.com")

    log_out(laptop)

    assert me(laptop).status_code == 401
    assert me(phone).status_code == 200
    assert me(emir).status_code == 200
    assert log_in(laptop).status_code == 200
    assert me(laptop).status_code == 200


def test_logging_out_without_a_working_login_is_fine(client: TestClient, db: Session) -> None:
    register(client)
    token = client.cookies[COOKIE_NAME]
    expired = create_token(db.scalar(select(User.id)), datetime.now(UTC) - timedelta(hours=9))
    client.cookies.clear()

    assert log_out(client).status_code == 204
    assert send_token(client, "POST", "/api/auth/logout", expired).status_code == 204
    assert db.scalars(select(RevokedToken)).all() == []

    for _ in range(2):
        assert send_token(client, "POST", "/api/auth/logout", token).status_code == 204
    assert len(db.scalars(select(RevokedToken)).all()) == 1


def test_each_logout_deletes_only_expired_rows(client: TestClient, db: Session) -> None:
    now = datetime.now(UTC)
    old, current = uuid4(), uuid4()
    db.add(RevokedToken(jti=old, expires_at=now - timedelta(minutes=1)))
    db.add(RevokedToken(jti=current, expires_at=now + timedelta(hours=1)))
    db.commit()

    log_out(client)

    assert db.scalars(select(RevokedToken.jti)).all() == [current]

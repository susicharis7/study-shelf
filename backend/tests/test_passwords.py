from unittest.mock import patch

from app.services import passwords
from app.services.passwords import hash_password, password_is_correct


def test_only_the_right_password_is_accepted() -> None:
    password_hash = hash_password("correct horse battery")

    assert password_is_correct("correct horse battery", password_hash)
    assert not password_is_correct("Correct horse battery", password_hash)
    assert not password_is_correct("", password_hash)


def test_the_hash_is_argon2_and_different_every_time() -> None:
    first, second = hash_password("correct horse battery"), hash_password("correct horse battery")

    assert first.startswith("$argon2id$")
    assert "correct horse battery" not in first
    assert first != second


def test_a_missing_account_is_refused_after_the_same_work() -> None:
    with patch.object(passwords, "hasher", wraps=passwords.hasher) as hasher:
        assert not password_is_correct("no account has this password", None)

    # Argon2 really ran, so the answer is not faster than for a wrong password.
    hasher.verify.assert_called_once()


def test_a_damaged_hash_is_refused() -> None:
    assert not password_is_correct("correct horse battery", "not a hash")

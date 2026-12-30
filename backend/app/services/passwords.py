from threading import BoundedSemaphore

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

hasher = PasswordHasher()
# Each one needs 64 MB of memory, so many logins at once could stop a small server.
few_at_a_time = BoundedSemaphore(2)


def hash_password(password: str) -> str:
    with few_at_a_time:
        return hasher.hash(password)


UNUSED_HASH = hash_password("no account has this password")


def password_is_correct(password: str, password_hash: str | None) -> bool:
    """Check a password. Pass None as the hash when the account does not exist.

    An unknown account is still checked against an unused hash, so it takes as long as a
    wrong password and does not give away who has an account.
    """
    try:
        with few_at_a_time:
            hasher.verify(password_hash or UNUSED_HASH, password)
    except (VerificationError, InvalidHashError):
        return False
    return password_hash is not None

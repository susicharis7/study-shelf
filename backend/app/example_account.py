"""Adds one account with the example notes to the live app. Run it with: make live-example

It reads the email and the password from its input, one in each line, and only ever adds.
"""

import sys
from datetime import date

from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.schemas.auth import RegisterRequest
from app.seed import SEED_DATA, add_user

EXAMPLE_COURSES = SEED_DATA["haris.susic@stu.ibu.edu.ba"]


def add_example_account(db: Session, email: str, password: str, today: date) -> str:
    try:
        account = RegisterRequest(email=email, password=password)
    except ValidationError:
        # Without the original error, because it could show the password.
        raise SystemExit("Use a real email, and a password of 12 to 128 characters.") from None
    try:
        add_user(db, account.email, account.password, EXAMPLE_COURSES, today)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise SystemExit("This email already has an account. Nothing was changed.") from None
    return account.email


def main() -> None:
    lines = sys.stdin.read().splitlines()
    if len(lines) != 2:
        raise SystemExit("Send the email and the password, one in each line.")
    with SessionLocal() as db:
        email = add_example_account(db, *lines, date.today())
    print(f"Added {email} with the example notes")


if __name__ == "__main__":
    main()

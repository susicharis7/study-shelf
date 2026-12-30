"""Loads example data into the local database. Run it with: make seed"""

import secrets
import sys
from datetime import date, timedelta

from sqlalchemy import delete, func
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal
from app.models import Course, Note, Tag, User
from app.services.passwords import hash_password

LOCAL_HOSTS = {"localhost", "127.0.0.1"}

# Each note: title, body, status, days until its review (or None), tags
SEED_DATA = {
    "haris.susic@stu.ibu.edu.ba": {
        "Databases": [
            (
                "Joins",
                "An inner join keeps only matching rows. A left join keeps every row from the "
                "left table and fills the gaps with NULL.",
                "to_study",
                2,
                ["Exam", "Practice"],
            ),
            (
                "Normal forms",
                "First normal form: one value per cell. Second: every column depends on the whole "
                "key. Third: columns depend on nothing but the key.",
                "in_progress",
                5,
                ["Exam"],
            ),
        ],
        "AI-Driven Software Engineering": [
            (
                "Spec-driven development",
                "Write the requirements, plan and validation first. Build only after the spec is "
                "approved.",
                "done",
                None,
                ["Important"],
            ),
            (
                "MCP servers",
                "An MCP server gives an AI agent tools it can call, such as reading or adding "
                "notes.",
                "to_study",
                None,
                [],
            ),
        ],
    },
    "amina.student@example.com": {
        "Databases": [
            (
                "Indexes",
                "An index makes searching faster, but every insert and update has to keep it up "
                "to date.",
                "in_progress",
                1,
                ["Exam", "Examples"],
            ),
            (
                "Transactions",
                "A transaction either finishes completely or changes nothing.",
                "done",
                None,
                ["Exam"],
            ),
        ],
        "Software Architecture": [
            (
                "Layered architecture",
                "Each layer talks only to the one below it, for example router, service, database.",
                "to_study",
                4,
                ["Reading"],
            ),
            (
                "Microservices",
                "Small services that are deployed on their own. They add network calls and more "
                "work to run.",
                "to_study",
                None,
                [],
            ),
        ],
    },
}


def require_local_database(host: str) -> None:
    if host not in LOCAL_HOSTS:
        raise SystemExit("Example data can be loaded only into a local database.")


def add_user(db: Session, email: str, password: str, courses: dict, today: date) -> User:
    user = User(email=email, password_hash=hash_password(password))
    db.add(user)
    db.flush()

    tags: dict[str, Tag] = {}
    for course_name, notes in courses.items():
        course = Course(user_id=user.id, name=course_name)
        db.add(course)
        db.flush()
        for title, body, status, days, tag_names in notes:
            for name in tag_names:
                tags.setdefault(name, Tag(user_id=user.id, name=name))
            db.add(
                Note(
                    user_id=user.id,
                    course_id=course.id,
                    title=title,
                    body=body,
                    status=status,
                    review_due_date=None if days is None else today + timedelta(days=days),
                    tags=[tags[name] for name in tag_names],
                )
            )
    return user


def seed(db: Session, password: str, today: date) -> None:
    """Replace the example users and all their data."""
    # The database deletes their courses, notes and tags too.
    db.execute(delete(User).where(User.email.in_(SEED_DATA)))

    for email, courses in SEED_DATA.items():
        user = add_user(db, email, password, courses, today)
        # So the review reminder can be tried without a link.
        user.daily_email = True
        user.email_confirmed_at = func.now()
    db.commit()


def main(check_only: bool = False) -> None:
    require_local_database(settings.db_host)
    if check_only:
        return

    chosen = settings.seed_password.get_secret_value()
    password = chosen or secrets.token_urlsafe(12)

    with SessionLocal() as db:
        seed(db, password, date.today())

    print("Example users:")
    for email in SEED_DATA:
        print(f"  {email}")
    print("Password: the SEED_PASSWORD you set" if chosen else f"Password: {password}")


if __name__ == "__main__":
    # "make seed" uses --check to stop before it migrates a database that is not local.
    main(check_only="--check" in sys.argv)

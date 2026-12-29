"""Problems that the services report. `app/main.py` turns them into answers."""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session


class NotFoundError(Exception):
    """The item does not exist or belongs to someone else. Nobody can tell which."""

    def __init__(self, item: str) -> None:
        super().__init__(f"{item.capitalize()} not found")


class NameTakenError(Exception):
    def __init__(self, item: str) -> None:
        super().__init__(f"You already have a {item} with this name")


class UnusableError(Exception):
    """A field points to a course or tag that does not exist or belongs to someone else."""

    def __init__(self, field: str, item: str) -> None:
        super().__init__(f"{item.capitalize()} not found")
        self.field = field


class AskUnavailableError(Exception):
    """Ask can't answer now. The log says why."""

    def __init__(self) -> None:
        super().__init__("Ask can't answer right now")


class TooSlowError(Exception):
    """The database stopped a query that took too long."""

    def __init__(self) -> None:
        super().__init__("This took too long")


def save_name(db: Session, item: str, unique_rule: str) -> None:
    """Write a new or changed name, without a commit. The database decides if it is free."""
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        if error.orig.diag.constraint_name == unique_rule:
            raise NameTakenError(item) from error
        raise

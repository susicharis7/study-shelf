"""Keeps one student from using up Ask for everyone.

The counters are in memory, because there is only one API. They start again with it.
"""

from collections import Counter
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date
from uuid import UUID

from app.services import digest

QUESTIONS_A_DAY = 20

asked: Counter[tuple[date, UUID]] = Counter()
running: set[UUID] = set()


class StillAnsweringError(Exception):
    def __init__(self) -> None:
        super().__init__("Your last question is still being answered")


class NoQuestionsLeftError(Exception):
    def __init__(self) -> None:
        super().__init__(f"You can ask {QUESTIONS_A_DAY} questions a day")


@contextmanager
def one_question(user_id: UUID) -> Iterator[None]:
    """Use it around the whole answer. A question that ends with an error doesn't count."""
    if user_id in running:
        raise StillAnsweringError
    today = digest.today()
    for old in [key for key in asked if key[0] != today]:
        del asked[old]
    if asked[today, user_id] >= QUESTIONS_A_DAY:
        raise NoQuestionsLeftError

    running.add(user_id)
    # Before the answer and not after it, so a question around midnight counts for its own day.
    asked[today, user_id] += 1
    try:
        yield
    except BaseException:
        asked[today, user_id] -= 1
        raise
    finally:
        running.remove(user_id)

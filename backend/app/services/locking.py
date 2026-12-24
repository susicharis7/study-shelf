from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import User


def wait_for_turn(db: Session, user_id: UUID) -> None:
    """Run a student's changes one after the other. Every change calls this first.

    The turn ends with the commit. Without it, two changes could lock the same rows in a
    different order and block each other, or one could delete what the other one is using.
    """
    db.execute(select(User.id).where(User.id == user_id).with_for_update(key_share=True))

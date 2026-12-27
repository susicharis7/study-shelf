"""Access keys, which let an AI agent work for one student."""

import hashlib
import secrets
from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import Row, delete, insert, select
from sqlalchemy.orm import Session

from app.models import AccessKey
from app.services.errors import NotFoundError
from app.services.locking import wait_for_turn

# Makes a key easy to recognize, for example when it was pasted in the wrong place.
PREFIX = "shelf_"
SHOWN = (AccessKey.id, AccessKey.name, AccessKey.created_at)


def _hash(key: str) -> str:
    """A key is random and long, so it can't be guessed and needs no slow hash like a password."""
    return hashlib.sha256(key.encode()).hexdigest()


def list_keys(db: Session, user_id: UUID) -> Sequence[Row]:
    newest_first = (AccessKey.created_at.desc(), AccessKey.id.desc())
    return db.execute(
        select(*SHOWN).where(AccessKey.user_id == user_id).order_by(*newest_first)
    ).all()


def create_key(db: Session, user_id: UUID, name: str) -> tuple[Row, str]:
    """Return the new row and the key itself, which can't be read again later."""
    wait_for_turn(db, user_id)
    key = PREFIX + secrets.token_urlsafe(32)
    values = {"user_id": user_id, "name": name, "key_hash": _hash(key)}
    created = db.execute(insert(AccessKey).values(values).returning(*SHOWN)).one()
    db.commit()
    return created, key


def find_owner(db: Session, key: str) -> UUID | None:
    return db.scalar(select(AccessKey.user_id).where(AccessKey.key_hash == _hash(key)))


def delete_key(db: Session, user_id: UUID, key_id: int) -> None:
    wait_for_turn(db, user_id)
    deleted = db.execute(
        delete(AccessKey).where(AccessKey.id == key_id, AccessKey.user_id == user_id)
    )
    if deleted.rowcount == 0:
        raise NotFoundError("key")
    db.commit()

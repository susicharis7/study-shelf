"""Cuts notes into parts and prepares them for the search of Ask."""

import asyncio
import re
from dataclasses import dataclass
from uuid import UUID

from fastapi.concurrency import run_in_threadpool
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.database import use_database
from app.models import Note, NotePart
from app.models.note_part import PART_LENGTH
from app.services import embeddings
from app.services.locking import wait_for_turn

OVERLAP = 150
# About 12 seconds of work on a laptop
MAX_PARTS_AT_ONCE = 200

# Where a part may end, best first: after a paragraph, a line, a sentence or a word
ENDS = [re.compile(end) for end in (r"\n\s*\n", r"\n", r"(?<=[.!?])\s", r"\s")]

one_at_a_time = asyncio.Lock()


@dataclass
class CutNote:
    id: int
    title: str
    body: str
    parts: list[str]


def _find_end(text: str, start: int) -> int:
    """Look in the second half of the longest possible part, so no part gets very short."""
    limit = start + PART_LENGTH
    for end in ENDS:
        found = [match.start() for match in end.finditer(text, start + PART_LENGTH // 2, limit + 1)]
        if found:
            return found[-1]
    return limit


def cut(text: str) -> list[str]:
    """Cut a text into parts that overlap a little. An empty text has one empty part."""
    text = text.strip()
    parts = []
    start = 0
    while len(text) - start > PART_LENGTH:
        end = _find_end(text, start)
        parts.append(text[start:end].strip())
        # The next part repeats the last words of this one.
        space = re.compile(r"\s+").search(text, end - OVERLAP, end)
        start = space.end() if space else end - OVERLAP
    parts.append(text[start:].strip())
    # A long gap in the text would give an empty part.
    return [part for part in parts if part] or [""]


def _find_unprepared(db: Session, user_id: UUID) -> tuple[list[CutNote], int]:
    """Return the notes to prepare now, last edited first, and how many need it in total."""
    has_parts = select(NotePart.id).where(NotePart.note_id == Note.id, NotePart.user_id == user_id)
    unprepared = [Note.user_id == user_id, ~has_parts.exists()]
    total = db.scalar(select(func.count()).select_from(Note).where(*unprepared))
    if total == 0:
        return [], 0

    # Read a few at a time, so not all notes of a student are in memory.
    rows = db.execute(
        select(Note.id, Note.title, Note.body)
        .where(*unprepared)
        .order_by(Note.updated_at.desc(), Note.id.desc())
        .execution_options(yield_per=20)
    )
    chosen: list[CutNote] = []
    count = 0
    for note_id, title, body in rows:
        parts = cut(body)
        count += len(parts)
        if chosen and count > MAX_PARTS_AT_ONCE:
            break
        chosen.append(CutNote(note_id, title, body, parts))
    rows.close()
    return chosen, total


def _save(db: Session, user_id: UUID, notes: list[CutNote], numbers: list[list[float]]) -> int:
    """Save the parts, except those of notes that were changed or deleted in the meantime.

    Return how many were changed, because they still have to be prepared.
    """
    wait_for_turn(db, user_id)
    ids = [note.id for note in notes]
    now = {
        note_id: (title, body)
        for note_id, title, body in db.execute(
            select(Note.id, Note.title, Note.body).where(Note.user_id == user_id, Note.id.in_(ids))
        )
    }
    remaining = iter(numbers)
    rows = []
    for note in notes:
        for position, part in enumerate(note.parts):
            embedding = next(remaining)
            if now.get(note.id) == (note.title, note.body):
                rows.append(
                    {
                        "user_id": user_id,
                        "note_id": note.id,
                        "position": position,
                        "title": note.title,
                        "text": part,
                        "embedding": embedding,
                    }
                )
    if rows:
        # Another copy of the API can have saved the same parts.
        db.execute(insert(NotePart).on_conflict_do_nothing(), rows)
    db.commit()
    return sum(
        now.get(note.id, (note.title, note.body)) != (note.title, note.body) for note in notes
    )


async def prepare_notes(user_id: UUID) -> int:
    """Prepare the student's new and changed notes. Return how many are left for next time.

    No database connection is held while the model works.
    """
    _, total = await use_database(lambda db: _find_unprepared(db, user_id))
    if total == 0:
        return 0

    async with one_at_a_time:
        # Again, because the question before this one may have prepared them.
        notes, total = await use_database(lambda db: _find_unprepared(db, user_id))
        if total == 0:
            return 0
        texts = [f"{note.title}\n{part}" for note in notes for part in note.parts]
        numbers = await run_in_threadpool(embeddings.embed_texts, texts)
        changed = await use_database(lambda db: _save(db, user_id, notes, numbers))
    return total - len(notes) + changed

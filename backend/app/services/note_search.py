"""Finds the parts of a student's notes that match a question, for Ask."""

import asyncio
from collections.abc import Sequence
from dataclasses import dataclass
from uuid import UUID

from fastapi.concurrency import run_in_threadpool
from sqlalchemy import Select, String, cast, func, select
from sqlalchemy.dialects.postgresql import TSQUERY
from sqlalchemy.orm import Session

from app.database import use_database
from app.models import Course, Note, NotePart
from app.services import embeddings, reranker

# How many parts each search returns, and how many the reranker reads
CANDIDATES = 20
BEST = 5
# The usual number for joining results by place. It keeps one first place from deciding alone.
PLACE_OFFSET = 60

# The reranker needs much memory, so only one question uses it at a time.
one_at_a_time = asyncio.Lock()


@dataclass(frozen=True)
class FoundPart:
    id: int
    note_id: int
    position: int
    title: str
    text: str
    course_name: str


def _own_parts(user_id: UUID) -> Select:
    """Both searches start here, so they never see the notes of another student."""
    return (
        select(
            NotePart.id,
            NotePart.note_id,
            NotePart.position,
            NotePart.title,
            NotePart.text,
            Course.name.label("course_name"),
        )
        .join(Note, Note.id == NotePart.note_id)
        .join(Course, Course.id == Note.course_id)
        .where(NotePart.user_id == user_id, Note.user_id == user_id)
        .limit(CANDIDATES)
    )


def find_by_meaning(db: Session, user_id: UUID, embedding: list[float]) -> list[FoundPart]:
    """Return the most similar parts. There are always some, even if none is really similar."""
    distance = NotePart.embedding.cosine_distance(embedding)
    rows = db.execute(_own_parts(user_id).order_by(distance, NotePart.id))
    return [FoundPart(**row) for row in rows.mappings()]


def find_by_words(db: Session, user_id: UUID, question: str) -> list[FoundPart]:
    """Return the parts with at least one word of the question. Words like "the" don't count."""
    all_words = cast(func.plainto_tsquery("english", question), String)
    # Few notes contain every word of a whole question, so one is enough.
    any_word = cast(func.replace(all_words, "&", "|"), TSQUERY)
    rank = func.ts_rank_cd(NotePart.words, any_word)
    rows = db.execute(
        _own_parts(user_id)
        .where(NotePart.words.op("@@")(any_word))
        .order_by(rank.desc(), NotePart.id)
    )
    return [FoundPart(**row) for row in rows.mappings()]


def join_by_place(*results: Sequence[FoundPart]) -> list[FoundPart]:
    """Join several orders into one. The scores can't be compared, but the places can."""
    points: dict[FoundPart, float] = {}
    for result in results:
        for place, part in enumerate(result, start=1):
            points[part] = points.get(part, 0) + 1 / (PLACE_OFFSET + place)
    return sorted(points, key=points.__getitem__, reverse=True)


async def search(user_id: UUID, question: str, previous: str = "") -> list[FoundPart]:
    """Return the best parts for a question, best first.

    `previous` is the question before it, because "And how is it different?" means nothing alone.
    No database connection is held while a model works.
    """
    text = f"{previous} {question}".strip()
    embedding = await run_in_threadpool(embeddings.embed_question, text)

    def search_both(db: Session) -> list[FoundPart]:
        return join_by_place(
            find_by_meaning(db, user_id, embedding), find_by_words(db, user_id, text)
        )

    found = (await use_database(search_both))[:CANDIDATES]
    if not found:
        return []

    async with one_at_a_time:
        texts = [f"{part.title}\n{part.text}" for part in found]
        scores = await run_in_threadpool(reranker.score, text, texts)
    order = sorted(range(len(found)), key=scores.__getitem__, reverse=True)
    # The reranker alone sometimes moves the right part far down, so the search still counts.
    return join_by_place(found, [found[index] for index in order])[:BEST]

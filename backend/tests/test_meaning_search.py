"""The search of Ask: by meaning, by words, and the reranker."""

import asyncio
from collections.abc import Callable, Sequence
from uuid import UUID

import numpy
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import database
from app.models import User
from app.services import embeddings, note_search, parts, reranker
from app.services.note_search import FoundPart, find_by_meaning, find_by_words, join_by_place


def user_id(db: Session, email: str = "amina@example.com") -> UUID:
    return db.scalar(select(User.id).where(User.email == email))


def add_notes(student: TestClient, notes: dict[str, str], course: str = "Databases") -> None:
    course_id = student.post("/api/courses", json={"name": course}).json()["id"]
    for title, body in notes.items():
        note = {"course_id": course_id, "title": title, "body": body}
        assert student.post("/api/notes", json=note).status_code == 201


def search(
    db: Session, question: str, previous: str = "", email: str = "amina@example.com"
) -> list[FoundPart]:
    owner = user_id(db, email)
    asyncio.run(parts.prepare_notes(owner))
    return asyncio.run(note_search.search(owner, question, previous))


def titles(found: Sequence[FoundPart]) -> list[str]:
    return [part.title for part in found]


def part(number: int) -> FoundPart:
    return FoundPart(number, number, 0, f"Note {number}", "", "Databases")


@pytest.fixture
def shelf(student: TestClient, db: Session) -> UUID:
    add_notes(
        student,
        {
            "Joins": "An inner join keeps matching rows.",
            "Cookies": "httpOnly keeps JavaScript away.",
            "Keys": "A foreign key points to a row.",
        },
    )
    owner = user_id(db)
    asyncio.run(parts.prepare_notes(owner))
    return owner


# By meaning


def test_the_most_similar_part_is_first(db: Session, shelf: UUID) -> None:
    embedding = embeddings.embed_texts(["foreign key points"])[0]

    found = find_by_meaning(db, shelf, embedding)

    assert titles(found)[0] == "Keys"
    assert len(found) == 3


# By words


@pytest.mark.parametrize(
    ("question", "expected"),
    [
        ("What does HTTPONLY do?", ["Cookies"]),
        # Other forms of a word, and a word that is only in the title
        ("joining and matched", ["Joins"]),
        ("cookie", ["Cookies"]),
        # One word of the question is enough.
        ("Where does an elephant keep its cookie?", ["Cookies", "Joins"]),
        # Only common words, only signs, or no match
        ("what is it", []),
        ("?!", []),
        ("elephant", []),
        # These have a meaning in the query language of PostgreSQL or in SQL.
        ("cookie' | !(foreign:* & ) <-> \\", ["Cookies", "Keys"]),
        ("'; DROP TABLE notes; --", []),
        ("http://example.com/a?b=1&c='2' cookie", ["Cookies"]),
    ],
)
def test_words_are_found(db: Session, shelf: UUID, question: str, expected: list[str]) -> None:
    assert sorted(titles(find_by_words(db, shelf, question))) == expected


def test_a_part_with_more_of_the_words_is_first(db: Session, shelf: UUID) -> None:
    assert titles(find_by_words(db, shelf, "matching rows of a foreign join"))[0] == "Joins"


# Joining the results


def test_a_part_that_both_searches_found_is_before_one_that_only_one_found() -> None:
    by_meaning, by_words = [part(1), part(2), part(3)], [part(4), part(2)]

    joined = join_by_place(by_meaning, by_words)

    assert [one.id for one in joined] == [2, 1, 4, 3]


def test_the_result_has_parts_found_only_by_meaning_and_only_by_words(
    db: Session, shelf: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    owner, (joins, cookies, _) = shelf, find_by_meaning(db, shelf, [1.0] * 384)
    monkeypatch.setattr(note_search, "find_by_meaning", lambda *_: [joins])
    monkeypatch.setattr(note_search, "find_by_words", lambda *_: [cookies])

    found = asyncio.run(note_search.search(owner, "anything"))

    assert set(found) == {joins, cookies}


# The reranker


def test_the_reranker_moves_a_better_part_up(
    db: Session, shelf: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    by_search = titles(find_by_meaning(db, shelf, [1.0] * 384))
    monkeypatch.setattr(
        note_search, "find_by_words", lambda *_: find_by_meaning(db, shelf, [1.0] * 384)
    )
    monkeypatch.setattr(embeddings, "embed_question", lambda _: [1.0] * 384)
    last = by_search[2]
    monkeypatch.setattr(
        reranker, "score", lambda _, texts: [float(one.startswith(last)) for one in texts]
    )

    # Places before 1, 2, 3 and after 2, 3, 1
    assert titles(asyncio.run(note_search.search(shelf, "anything"))) == [
        by_search[0],
        last,
        by_search[1],
    ]


def test_the_reranker_reads_20_parts_and_5_go_on(
    student: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    add_notes(student, {f"Join {number}": "Keeps rows." for number in range(25)})
    read: list[str] = []

    def score(question: str, texts: Sequence[str]) -> list[float]:
        read.extend(texts)
        return [0.0] * len(texts)

    monkeypatch.setattr(reranker, "score", score)

    assert len(search(db, "join rows")) == 5
    assert len(read) == 20
    assert all(one.endswith("\nKeeps rows.") for one in read)


# The whole search


def test_a_part_knows_its_note_and_course(student: TestClient, db: Session) -> None:
    add_notes(student, {"Joins": "Keeps rows."}, course="SQL")

    [found] = search(db, "join")

    assert found.note_id == student.get("/api/notes").json()["items"][0]["id"]
    assert (found.title, found.text, found.position) == ("Joins", "Keeps rows.", 0)
    assert found.course_name == "SQL"


def test_without_notes_no_model_is_used_for_the_order(
    student: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(reranker, "score", lambda *_: pytest.fail("Nothing to order"))

    assert search(db, "join") == []


def test_a_follow_up_is_searched_with_the_question_before_it(
    student: TestClient, db: Session, shelf: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked = []
    embed = embeddings.embed_question
    monkeypatch.setattr(
        embeddings, "embed_question", lambda text: asked.append(text) or embed(text)
    )
    score = reranker.score
    monkeypatch.setattr(reranker, "score", lambda text, all: asked.append(text) or score(text, all))

    found = search(db, "And what does it do?", previous="What is httpOnly?")

    assert titles(found)[0] == "Cookies"
    assert asked == ["What is httpOnly? And what does it do?"] * 2


def test_a_second_student_never_finds_the_notes(
    student: TestClient,
    other_student: TestClient,
    db: Session,
    shelf: UUID,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    add_notes(other_student, {"Views": "A saved query."})
    other = user_id(db, "tarik@example.com")
    read: list[str] = []
    monkeypatch.setattr(
        reranker, "score", lambda _, texts: read.extend(texts) or [0.0] * len(texts)
    )
    question = "inner join keeps matching rows httpOnly foreign key"

    assert titles(search(db, question, email="tarik@example.com")) == ["Views"]
    assert read == ["Views\nA saved query."]
    assert find_by_words(db, other, question) == []
    assert titles(find_by_meaning(db, other, [1.0] * 384)) == ["Views"]


def test_no_connection_is_held_while_a_model_works(
    db: Session, shelf: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    free = asyncio.Semaphore(1)
    monkeypatch.setattr(database, "free_connections", free)
    was_locked = []
    embed, score = embeddings.embed_texts, reranker.score
    monkeypatch.setattr(
        embeddings, "embed_texts", lambda texts: was_locked.append(free.locked()) or embed(texts)
    )
    monkeypatch.setattr(
        reranker, "score", lambda *given: was_locked.append(free.locked()) or score(*given)
    )

    assert asyncio.run(note_search.search(shelf, "join"))

    assert was_locked == [False, False]


def test_the_model_gets_the_question_with_every_text(
    monkeypatch: pytest.MonkeyPatch, real_score: Callable
) -> None:
    class FakeModel:
        def __init__(self, name: str, **settings: object) -> None:
            assert settings["local_files_only"] is True

        def rerank(self, question: str, texts: list[str], batch_size: int) -> list[numpy.float32]:
            assert question == "Which one?"
            return [numpy.float32(len(text)) for text in texts]

    monkeypatch.setattr("fastembed.rerank.cross_encoder.TextCrossEncoder", FakeModel)
    reranker.load_model.cache_clear()
    try:
        assert real_score("Which one?", ["a", "abc"]) == [1.0, 3.0]
    finally:
        reranker.load_model.cache_clear()

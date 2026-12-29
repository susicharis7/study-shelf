"""Cutting notes into parts and preparing them for the search of Ask."""

import asyncio
import time
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from uuid import UUID

import numpy
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import database, download_models
from app.models import NotePart, User
from app.services import embeddings, parts, reranker
from app.services.errors import AskUnavailableError
from app.services.parts import cut


def user_id(db: Session, email: str = "amina@example.com") -> UUID:
    return db.scalar(select(User.id).where(User.email == email))


def prepare(db: Session, email: str = "amina@example.com") -> int:
    return asyncio.run(parts.prepare_notes(user_id(db, email)))


@pytest.fixture
def course(student: TestClient) -> int:
    return student.post("/api/courses", json={"name": "Databases"}).json()["id"]


@pytest.fixture
def add_note(student: TestClient, course: int) -> Callable[..., int]:
    def add(title: str = "Joins", body: str = "Keeps matching rows.") -> int:
        note = {"course_id": course, "title": title, "body": body}
        return student.post("/api/notes", json=note).json()["id"]

    return add


def saved(db: Session, note_id: int) -> list[str]:
    query = select(NotePart.text).where(NotePart.note_id == note_id).order_by(NotePart.position)
    return list(db.scalars(query))


# Cutting


@pytest.mark.parametrize("body", ["", " \n\t "])
def test_a_note_without_text_has_one_empty_part(body: str) -> None:
    assert cut(body) == [""]


def test_a_text_up_to_the_limit_stays_whole() -> None:
    assert cut("a " * 499 + "bc") == ["a " * 499 + "bc"]
    assert len(cut("a " * 499 + "bcd")) == 2


def test_parts_repeat_the_last_words_of_the_one_before() -> None:
    words = [f"word{number}" for number in range(1000)]

    cut_parts = cut(" ".join(words))

    assert all(500 <= len(part) <= 1000 for part in cut_parts[:-1])
    for one, following in zip(cut_parts, cut_parts[1:], strict=False):
        shared = set(one.split()) & set(following.split())
        assert 100 <= len(" ".join(shared)) <= 150
    # No word is lost or cut in half.
    assert {word for part in cut_parts for word in part.split()} == set(words)


@pytest.mark.parametrize(
    ("end", "text"),
    [
        ("paragraph", "b" * 600 + "\n\n" + "One. Two words\n" * 100),
        ("line", "b" * 600 + "\n" + "One. Two words " * 100),
        ("sentence", "b" * 599 + ". " + "words " * 200),
        ("word", "b" * 600 + " " + "c" * 2000),
    ],
)
def test_a_part_ends_at_the_best_place(end: str, text: str) -> None:
    assert len(cut(text)[0]) == 600, end


def test_a_text_without_spaces_is_cut_at_the_limit() -> None:
    assert [len(part) for part in cut("a" * 2000)] == [1000, 1000, 300]


def test_a_long_gap_gives_no_empty_part() -> None:
    assert cut("start" + " " * 5000 + "end") == ["start", "end"]


# Preparing


def test_every_note_gets_its_parts(db: Session, add_note: Callable[..., int]) -> None:
    short, empty = add_note(), add_note("Keys", "")
    long = add_note("Long", " ".join(f"word{number}" for number in range(300)))

    assert prepare(db) == 0

    assert saved(db, short) == ["Keeps matching rows."]
    assert saved(db, empty) == [""]
    assert len(saved(db, long)) == 3
    titles = db.scalars(select(NotePart.title).where(NotePart.note_id == long))
    assert set(titles) == {"Long"}


def test_the_model_reads_the_title_and_the_text(
    db: Session, add_note: Callable[..., int], embedded: list[str]
) -> None:
    add_note()
    add_note("Keys", "")

    prepare(db)

    assert sorted(embedded) == ["Joins\nKeeps matching rows.", "Keys\n"]


def test_a_note_is_prepared_again_only_after_a_new_title_or_text(
    student: TestClient, db: Session, add_note: Callable[..., int], embedded: list[str]
) -> None:
    note, _ = add_note(), add_note("Keys", "")
    prepare(db)
    embedded.clear()

    prepare(db)
    student.patch(f"/api/notes/{note}", json={"status": "done"})
    prepare(db)
    assert embedded == []

    student.patch(f"/api/notes/{note}", json={"body": "New text"})
    prepare(db)
    assert embedded == ["Joins\nNew text"]
    assert saved(db, note) == ["New text"]


def test_only_the_notes_of_this_student_are_prepared(
    other_student: TestClient, db: Session, add_note: Callable[..., int], embedded: list[str]
) -> None:
    note = add_note()

    assert prepare(db, "tarik@example.com") == 0

    assert embedded == []
    assert saved(db, note) == []


def test_one_question_prepares_a_limited_number_and_the_next_one_continues(
    db: Session, add_note: Callable[..., int], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(parts, "MAX_PARTS_AT_ONCE", 2)
    three_parts = "a" * 2000
    old, second, last = add_note("Old", three_parts), add_note("Second"), add_note("Last")

    assert prepare(db) == 1
    assert saved(db, second)
    assert saved(db, last)
    assert not saved(db, old)

    # A note that is above the limit on its own is still prepared.
    assert prepare(db) == 0
    assert len(saved(db, old)) == 3


@pytest.mark.parametrize("change", ["text", "title", "delete"])
def test_a_note_that_changes_while_it_is_prepared_keeps_no_old_parts(
    student: TestClient,
    db: Session,
    add_note: Callable[..., int],
    monkeypatch: pytest.MonkeyPatch,
    change: str,
) -> None:
    note, other = add_note(), add_note("Keys", "Point to a row.")
    embed = embeddings.embed_texts

    def change_then_embed(texts: list[str]) -> list[list[float]]:
        if change == "delete":
            student.delete(f"/api/notes/{note}")
        else:
            field = {"text": "body", "title": "title"}[change]
            student.patch(f"/api/notes/{note}", json={field: "Changed"})
        return embed(texts)

    monkeypatch.setattr(embeddings, "embed_texts", change_then_embed)
    # A changed note is left for the next question, and a deleted one is gone.
    assert prepare(db) == (0 if change == "delete" else 1)

    assert saved(db, note) == []
    assert saved(db, other) == ["Point to a row."]


def test_parts_that_another_copy_of_the_api_saved_are_kept(
    db: Session, add_note: Callable[..., int], monkeypatch: pytest.MonkeyPatch
) -> None:
    note = add_note()
    embed = embeddings.embed_texts

    def prepare_twice(texts: list[str]) -> list[list[float]]:
        numbers = embed(texts)
        found, _ = parts._find_unprepared(db, user_id(db))
        parts._save(db, user_id(db), found, numbers)
        return numbers

    monkeypatch.setattr(embeddings, "embed_texts", prepare_twice)
    prepare(db)

    assert saved(db, note) == ["Keeps matching rows."]


def test_two_questions_at_once_prepare_a_note_once(
    db: Session,
    add_note: Callable[..., int],
    embedded: list[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    add_note()
    owner = user_id(db)

    async def ask_twice() -> list[int]:
        # One at a time, because the tests share a single database connection.
        monkeypatch.setattr(database, "free_connections", asyncio.Semaphore(1))
        return await asyncio.gather(parts.prepare_notes(owner), parts.prepare_notes(owner))

    assert asyncio.run(ask_twice()) == [0, 0]
    assert len(embedded) == 1


def test_no_connection_is_held_while_the_model_works(
    db: Session, add_note: Callable[..., int], monkeypatch: pytest.MonkeyPatch
) -> None:
    add_note()
    owner = user_id(db)
    free = asyncio.Semaphore(1)
    monkeypatch.setattr(database, "free_connections", free)
    embed = embeddings.embed_texts
    was_locked = []

    def look(texts: list[str]) -> list[list[float]]:
        was_locked.append(free.locked())
        return embed(texts)

    monkeypatch.setattr(embeddings, "embed_texts", look)
    asyncio.run(parts.prepare_notes(owner))

    assert was_locked == [False]


# The model


class FakeModel:
    def __init__(self, name: str, **settings: object) -> None:
        self.settings = settings
        self.texts: list[str] = []

    def embed(self, texts: list[str], batch_size: int) -> list[numpy.ndarray]:
        self.texts += texts
        return [numpy.zeros(384, dtype=numpy.float32) for _ in texts]


@pytest.fixture
def real_code(monkeypatch: pytest.MonkeyPatch, real_embed_texts: Callable) -> Iterator[None]:
    """The real functions, with an imitation of only the library."""
    monkeypatch.setattr(embeddings, "embed_texts", real_embed_texts)
    monkeypatch.setattr("fastembed.TextEmbedding", FakeModel)
    monkeypatch.setattr("fastembed.rerank.cross_encoder.TextCrossEncoder", FakeModel)
    embeddings._load_once.cache_clear()
    reranker.load_model.cache_clear()
    yield
    embeddings._load_once.cache_clear()
    reranker.load_model.cache_clear()


def test_a_question_gets_the_line_that_the_model_needs(real_code: None) -> None:
    assert embeddings.embed_question("What is a join?") == [0.0] * 384

    assert embeddings.load_model().texts == [embeddings.QUESTION_START + "What is a join?"]


def test_many_first_questions_at_once_load_the_model_once(
    real_code: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    loaded = []

    def load_slowly(name: str, **_: object) -> FakeModel:
        loaded.append(name)
        time.sleep(0.1)
        return FakeModel(name)

    monkeypatch.setattr("fastembed.TextEmbedding", load_slowly)
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(embeddings.embed_question, ["What?"] * 8))

    assert loaded == [embeddings.MODEL]


def test_missing_models_mean_not_available(
    real_code: None, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def fail(name: str, **_: object) -> None:
        raise ValueError(f"Could not load {name}")

    monkeypatch.setattr("fastembed.TextEmbedding", fail)
    monkeypatch.setattr("fastembed.rerank.cross_encoder.TextCrossEncoder", fail)

    for model in (embeddings, reranker):
        with pytest.raises(AskUnavailableError):
            model.load_model()
        assert f"Can't load {model.MODEL}, run make setup" in caplog.text
    # `make setup` shows the real problem.
    with pytest.raises(ValueError):
        download_models.main()


def test_only_make_setup_downloads_the_models(
    real_code: None, capsys: pytest.CaptureFixture
) -> None:
    for model in (embeddings, reranker):
        assert model.load_model().settings["local_files_only"] is True

    download_models.main()

    for model in (embeddings, reranker):
        assert model.load_model(download=True).settings["local_files_only"] is False
    assert "ready" in capsys.readouterr().out

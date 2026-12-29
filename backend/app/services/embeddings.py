"""Turns texts into lists of numbers that stand for their meaning.

The model runs inside the API, so no text leaves it here.
"""

import logging
from collections.abc import Callable, Sequence
from functools import cache
from pathlib import Path
from threading import Lock
from typing import TYPE_CHECKING, Any

from app.services.errors import AskUnavailableError

if TYPE_CHECKING:
    from fastembed import TextEmbedding

MODEL = "BAAI/bge-small-en-v1.5"
MODELS_FOLDER = Path(__file__).resolve().parents[2] / ".models"
# The model was trained to find texts with this line in front of a question.
QUESTION_START = "Represent this sentence for searching relevant passages: "
THREADS = 2
# How many texts are in memory at once
BATCH_SIZE = 8

logger = logging.getLogger(__name__)
loading = Lock()


def load(model: Callable[..., Any], name: str, download: bool) -> Any:
    """Load a model from the folder. Only `make setup` downloads it first."""
    try:
        return model(
            name, cache_dir=str(MODELS_FOLDER), threads=THREADS, local_files_only=not download
        )
    except Exception as error:
        if download:
            raise
        logger.warning("Can't load %s, run make setup: %s", name, type(error).__name__)
        raise AskUnavailableError from None


@cache
def _load_once(download: bool) -> "TextEmbedding":
    # Imported here, because it needs much memory and only Ask uses it.
    from fastembed import TextEmbedding

    return load(TextEmbedding, MODEL, download)


def load_model(download: bool = False) -> "TextEmbedding":
    # With only the cache, several first questions at once would each load the model.
    with loading:
        return _load_once(download)


def embed_texts(texts: Sequence[str]) -> list[list[float]]:
    embeddings = load_model().embed(texts, batch_size=BATCH_SIZE)
    return [embedding.tolist() for embedding in embeddings]


def embed_question(question: str) -> list[float]:
    return embed_texts([QUESTION_START + question])[0]

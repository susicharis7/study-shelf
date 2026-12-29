"""Turns texts into lists of numbers that stand for their meaning.

The model runs inside the API, so no text leaves it here.
"""

from collections.abc import Sequence
from functools import cache
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from fastembed import TextEmbedding

MODEL = "BAAI/bge-small-en-v1.5"
MODELS_FOLDER = Path(__file__).resolve().parents[2] / ".models"
# The model was trained to find texts with this line in front of a question.
QUESTION_START = "Represent this sentence for searching relevant passages: "
THREADS = 2
# How many texts are in memory at once
BATCH_SIZE = 8


@cache
def load_model(download: bool = False) -> "TextEmbedding":
    # Imported here, because it needs much memory and only Ask uses it.
    from fastembed import TextEmbedding

    return TextEmbedding(
        MODEL, cache_dir=str(MODELS_FOLDER), threads=THREADS, local_files_only=not download
    )


def embed_texts(texts: Sequence[str]) -> list[list[float]]:
    embeddings = load_model().embed(texts, batch_size=BATCH_SIZE)
    return [embedding.tolist() for embedding in embeddings]


def embed_question(question: str) -> list[float]:
    return embed_texts([QUESTION_START + question])[0]

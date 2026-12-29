"""Reads a question together with each text and says how well the text answers it.

This is slower than a search but more exact. The model runs inside the API, so no text leaves it.
"""

from collections.abc import Sequence
from functools import cache
from typing import TYPE_CHECKING

from app.services.embeddings import BATCH_SIZE, MODELS_FOLDER, THREADS

if TYPE_CHECKING:
    from fastembed.rerank.cross_encoder import TextCrossEncoder

MODEL = "Xenova/ms-marco-MiniLM-L-6-v2"


@cache
def load_model(download: bool = False) -> "TextCrossEncoder":
    # Imported here, because it needs much memory and only Ask uses it.
    from fastembed.rerank.cross_encoder import TextCrossEncoder

    return TextCrossEncoder(
        MODEL, cache_dir=str(MODELS_FOLDER), threads=THREADS, local_files_only=not download
    )


def score(question: str, texts: Sequence[str]) -> list[float]:
    """Return one number for each text. A higher one is a better match."""
    return [float(one) for one in load_model().rerank(question, texts, batch_size=BATCH_SIZE)]

"""Asks an AI model at Groq to write an answer.

Everything in `messages` leaves the app. The key goes in a header, so no model ever sees it.
"""

import asyncio
import logging
import random
import re
import time

import httpx2

from app.config import settings
from app.services.errors import AskUnavailableError

ADDRESS = "https://api.groq.com/openai/v1/chat/completions"
# For all models and waiting together
SECONDS = 45
# For one model, so a slow one leaves time for the next
MODEL_SECONDS = 15
# Enough for a short answer and the thinking before it
MAX_TOKENS = 1500
# Too many questions, or a problem that is often over after a moment
BUSY = {429, 502, 503}
WAIT_SECONDS = 2

logger = logging.getLogger(__name__)


def is_set_up() -> bool:
    return bool(settings.groq_api_key.get_secret_value() and settings.groq_model_list)


def _get_wait(response: httpx2.Response) -> float:
    """Return how many seconds to wait before asking a busy model again."""
    value = response.headers.get("Retry-After", "")
    # A very long number would be too big to calculate with.
    seconds = int(value) if re.fullmatch("[0-9]{1,15}", value) else 0
    # A useless time must not start a flood of requests.
    return max(WAIT_SECONDS, seconds)


def _read(response: httpx2.Response) -> str:
    """Return the text of the answer, or an empty one if something is wrong with it."""
    try:
        choice = response.json()["choices"][0]
        # Otherwise the answer stopped in the middle.
        if choice["finish_reason"] != "stop":
            return ""
        # Characters that can't be sent to the browser, or back to us in the history
        return re.sub("[\x00\ud800-\udfff]", "", choice["message"]["content"]).strip()
    except (ValueError, LookupError, TypeError, AttributeError, RecursionError):
        return ""


async def _ask_model(
    client: httpx2.AsyncClient, model: str, messages: list[dict[str, str]]
) -> tuple[str, float | None]:
    """Return the answer, or an empty one and the seconds until it makes sense to ask again.

    The log says only what kind of problem there was, because the details can repeat a note.
    """
    request = {
        "model": model,
        "messages": messages,
        "max_completion_tokens": MAX_TOKENS,
        "temperature": 0.2,
        "reasoning_effort": "low",
        # The model thinks first, but only the answer comes back.
        "include_reasoning": False,
    }
    try:
        # For the whole request. The limit of the library is for each step.
        async with asyncio.timeout(MODEL_SECONDS):
            response = await client.post(ADDRESS, json=request)
    except (TimeoutError, httpx2.HTTPError) as error:
        logger.warning("Groq did not answer: %s", type(error).__name__)
        return "", None

    if response.status_code != 200:
        logger.warning("Groq refused the request: %s", response.status_code)
        return "", _get_wait(response) if response.status_code in BUSY else None
    answer = _read(response)
    if not answer:
        logger.warning("Groq sent an answer that can't be used")
    return answer, None


async def _ask_models(messages: list[dict[str, str]]) -> str:
    """Ask one model after the other, and a busy one again as soon as Groq allows it."""
    end = time.monotonic() + SECONDS
    # When each model can be asked. Without a time, it is not asked again.
    free_at = dict.fromkeys(settings.groq_model_list, 0.0)
    headers = {"Authorization": f"Bearer {settings.groq_api_key.get_secret_value()}"}
    async with httpx2.AsyncClient(headers=headers, timeout=MODEL_SECONDS) as client:
        while free_at:
            for model in [one for one, start in free_at.items() if start <= time.monotonic()]:
                answer, wait = await _ask_model(client, model, messages)
                if answer:
                    return answer
                del free_at[model]
                # A model without questions left today is not worth asking again.
                if wait is not None and time.monotonic() + wait < end:
                    free_at[model] = time.monotonic() + wait
            if free_at:
                # Not exactly the same for everyone, so they don't all come back at once.
                pause = max(0, min(free_at.values()) - time.monotonic()) + random.random()
                await asyncio.sleep(pause)
    raise AskUnavailableError


async def write_answer(messages: list[dict[str, str]]) -> str:
    """Return the answer of the first model that works."""
    try:
        async with asyncio.timeout(SECONDS):
            return await _ask_models(messages)
    except (TimeoutError, UnicodeEncodeError) as error:
        # The second one means a key with a character that can't be in a header.
        logger.warning("Groq did not answer: %s", type(error).__name__)
        raise AskUnavailableError from None

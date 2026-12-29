"""Asks an AI model at OpenRouter to write an answer.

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

ADDRESS = "https://openrouter.ai/api/v1/chat/completions"
SECONDS = 45
# Enough for a short answer, and for the models that think first
MAX_TOKENS = 3000
# The free models are often busy for a moment.
BUSY = {429, 502, 503}
WAIT_SECONDS = 4

logger = logging.getLogger(__name__)


def is_set_up() -> bool:
    return bool(settings.openrouter_api_key.get_secret_value() and settings.ask_model_list)


def _read_number(response: httpx2.Response, header: str) -> int:
    """Return 0 without a usable number. A very long one would be too big to calculate with."""
    value = response.headers.get(header, "")
    return int(value) if re.fullmatch("[0-9]{1,15}", value) else 0


def _get_wait(response: httpx2.Response) -> float:
    """Return how many seconds OpenRouter wants us to wait before trying again."""
    # When the limit of our own account ends, in milliseconds: the one of a minute or of a day
    limit_ends = _read_number(response, "X-RateLimit-Reset")
    if limit_ends:
        seconds = limit_ends / 1000 - time.time()
    else:
        seconds = _read_number(response, "Retry-After")
    # A time in the past must not start a flood of requests.
    return max(WAIT_SECONDS, seconds)


async def _send(request: dict, headers: dict[str, str]) -> httpx2.Response:
    """Send the request, and again while the models are busy and there is time left."""
    end = time.monotonic() + SECONDS
    async with httpx2.AsyncClient(timeout=SECONDS) as client:
        while True:
            response = await client.post(ADDRESS, json=request, headers=headers)
            if response.status_code not in BUSY:
                return response
            # Not exactly the same for everyone, so they don't all come back at once.
            wait = _get_wait(response) + random.random()
            if time.monotonic() + wait > end:
                return response
            await asyncio.sleep(wait)


def _read(response: httpx2.Response) -> str:
    """Return the text of the answer, or an empty one if something is wrong with it."""
    try:
        body = response.json()
        choice = body["choices"][0]
        # A problem in the middle of an answer still has the status 200.
        if body.get("error") or choice.get("error") or choice["finish_reason"] != "stop":
            return ""
        # Characters that can't be sent to the browser, or back to us in the history
        return re.sub("[\x00\ud800-\udfff]", "", choice["message"]["content"]).strip()
    except (ValueError, LookupError, TypeError, AttributeError, RecursionError):
        return ""


async def write_answer(messages: list[dict[str, str]]) -> str:
    """Return the answer of the first model that works.

    The log says only what kind of problem there was, because the details can repeat a note.
    """
    request = {
        # If one model fails, OpenRouter tries the next one.
        "models": settings.ask_model_list,
        "messages": messages,
        "max_tokens": MAX_TOKENS,
        "temperature": 0.2,
        "reasoning": {"effort": "low"},
    }
    headers = {"Authorization": f"Bearer {settings.openrouter_api_key.get_secret_value()}"}
    try:
        # For everything together. The limit of the library is for each step.
        async with asyncio.timeout(SECONDS):
            response = await _send(request, headers)
    except (TimeoutError, httpx2.HTTPError, UnicodeEncodeError) as error:
        # The last one means a key with a character that can't be in a header.
        logger.warning("OpenRouter did not answer: %s", type(error).__name__)
        raise AskUnavailableError from None

    if response.status_code != 200:
        logger.warning("OpenRouter refused the request: %s", response.status_code)
        raise AskUnavailableError
    answer = _read(response)
    if not answer:
        logger.warning("OpenRouter sent an answer that can't be used")
        raise AskUnavailableError
    return answer

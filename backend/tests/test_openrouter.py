"""Requests to OpenRouter, which is replaced by an imitation. No test uses the internet."""

import asyncio
import json
import logging
import time
from collections.abc import Callable

import httpx2
import pytest
from pydantic import SecretStr

from app.config import settings
from app.services import openrouter
from app.services.errors import AskUnavailableError

KEY = "sk-or-secret"
MESSAGES = [{"role": "user", "content": "What is my private note?"}]
Reply = httpx2.Response | Exception


def answer(text: object = "It is [1].", **choice: object) -> httpx2.Response:
    body = {"choices": [{"finish_reason": "stop", "message": {"content": text}, **choice}]}
    return httpx2.Response(200, json=body)


@pytest.fixture
def openrouter_sends(
    monkeypatch: pytest.MonkeyPatch, real_write_answer: Callable
) -> Callable[..., list[httpx2.Request]]:
    """Choose the replies of OpenRouter. Returns the requests it gets."""
    monkeypatch.setattr(openrouter, "write_answer", real_write_answer)
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr(KEY))
    monkeypatch.setattr(settings, "ask_models", "first:free, second:free")
    client = httpx2.AsyncClient

    def choose(*replies: Reply) -> list[httpx2.Request]:
        requests: list[httpx2.Request] = []
        remaining = iter(replies)

        def reply(request: httpx2.Request) -> httpx2.Response:
            requests.append(request)
            result = next(remaining)
            if isinstance(result, Exception):
                raise result
            return result

        monkeypatch.setattr(
            openrouter.httpx2,
            "AsyncClient",
            lambda timeout: client(transport=httpx2.MockTransport(reply), timeout=timeout),
        )
        return requests

    return choose


@pytest.fixture
def waits(monkeypatch: pytest.MonkeyPatch) -> list[float]:
    """Don't really wait, and return how long it would have been."""
    seconds: list[float] = []

    async def sleep(wait: float) -> None:
        seconds.append(wait)

    monkeypatch.setattr(openrouter.asyncio, "sleep", sleep)
    monkeypatch.setattr(openrouter.random, "random", lambda: 0.5)
    return seconds


def write() -> str:
    return asyncio.run(openrouter.write_answer(MESSAGES))


def test_the_request_has_the_models_and_the_key_only_in_a_header(
    openrouter_sends: Callable,
) -> None:
    requests = openrouter_sends(answer("  It is [1].\n"))

    assert write() == "It is [1]."

    [request] = requests
    body = json.loads(request.content)
    assert request.url == "https://openrouter.ai/api/v1/chat/completions"
    assert body["models"] == ["first:free", "second:free"]
    assert body["messages"] == MESSAGES
    assert request.headers["Authorization"] == f"Bearer {KEY}"
    assert KEY not in request.content.decode()


@pytest.mark.parametrize("status", [429, 502, 503])
def test_it_tries_again_while_the_models_are_busy(
    openrouter_sends: Callable, waits: list[float], status: int
) -> None:
    busy = httpx2.Response(status)
    requests = openrouter_sends(busy, httpx2.Response(429, headers={"Retry-After": "7"}), answer())

    assert write() == "It is [1]."

    assert len(requests) == 3
    assert waits == [openrouter.WAIT_SECONDS + 0.5, 7.5]


@pytest.mark.parametrize("header", ["Retry-After", "X-RateLimit-Reset"])
@pytest.mark.parametrize("value", ["0", "1", "9" * 400, "9" * 5000, "-5", "soon"])
def test_a_useless_time_does_not_send_a_flood_of_requests(
    openrouter_sends: Callable, waits: list[float], header: str, value: str
) -> None:
    openrouter_sends(httpx2.Response(429, headers={header: value}), answer())

    write()

    assert waits == [openrouter.WAIT_SECONDS + 0.5]


def test_it_waits_for_the_limit_of_a_minute_but_not_for_the_limit_of_a_day(
    openrouter_sends: Callable, waits: list[float]
) -> None:
    def limit_ends_in(seconds: int) -> httpx2.Response:
        end = str(int((time.time() + seconds) * 1000))
        return httpx2.Response(429, headers={"X-RateLimit-Reset": end})

    openrouter_sends(limit_ends_in(20), answer())
    assert write() == "It is [1]."
    assert waits == [pytest.approx(20.5, abs=0.5)]

    requests = openrouter_sends(limit_ends_in(3600))
    with pytest.raises(AskUnavailableError):
        write()
    assert len(requests) == 1
    assert len(waits) == 1


@pytest.mark.parametrize(
    "reply",
    [
        httpx2.Response(401),
        httpx2.Response(402),
        httpx2.Response(200, json={"error": {"code": 502}, "choices": []}),
        httpx2.Response(200, json=answer().json() | {"error": {"code": 502}}),
        answer(error={"code": 502}),
        answer(finish_reason="length"),
        answer(None),
        answer("  "),
        httpx2.Response(200, json={}),
        httpx2.Response(200, json=[]),
        httpx2.Response(200, text="<html>"),
        httpx2.Response(200, text="[" * 200_000),
        httpx2.ConnectError("no internet"),
        httpx2.ReadTimeout("too slow"),
    ],
)
def test_anything_but_a_complete_answer_means_not_available(
    openrouter_sends: Callable, reply: Reply
) -> None:
    openrouter_sends(reply)

    with pytest.raises(AskUnavailableError):
        write()


def test_half_an_emoji_is_removed(openrouter_sends: Callable) -> None:
    # As text, because the library can't send half an emoji.
    reply = json.dumps(answer("Rows HALF[1].").json()).replace("HALF", r"\ud83d\u0000")
    openrouter_sends(httpx2.Response(200, text=reply))

    assert write() == "Rows [1]."


def test_a_key_with_a_wrong_character_means_not_available(
    openrouter_sends: Callable, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    openrouter_sends(answer())
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr(f"“{KEY}”"))

    with pytest.raises(AskUnavailableError):
        write()
    assert "UnicodeEncodeError" in caplog.text
    assert KEY not in caplog.text


def test_all_attempts_together_have_a_time_limit(
    openrouter_sends: Callable, monkeypatch: pytest.MonkeyPatch
) -> None:
    openrouter_sends(answer())
    monkeypatch.setattr(openrouter, "SECONDS", 0.05)

    async def never(*_: object) -> None:
        await asyncio.sleep(5)

    monkeypatch.setattr(openrouter, "_send", never)
    start = time.monotonic()

    with pytest.raises(AskUnavailableError):
        write()

    assert time.monotonic() - start < 1


@pytest.mark.parametrize(
    "reply",
    [
        answer(),
        answer("What is my private note?", finish_reason="length"),
        httpx2.Response(400, text="What is my private note? sk-or-secret"),
        httpx2.ConnectError("What is my private note? sk-or-secret"),
    ],
)
def test_no_key_question_or_answer_is_in_the_log(
    openrouter_sends: Callable, caplog: pytest.LogCaptureFixture, reply: Reply
) -> None:
    caplog.set_level(logging.DEBUG)
    openrouter_sends(reply)

    try:
        write()
    except AskUnavailableError:
        assert "OpenRouter" in caplog.text

    for secret in (KEY, "private note", "It is"):
        assert secret not in caplog.text


@pytest.mark.parametrize(
    ("key", "models", "expected"), [("", "a", False), ("k", " , ", False), ("k", "a", True)]
)
def test_it_needs_a_key_and_a_model(
    monkeypatch: pytest.MonkeyPatch, key: str, models: str, expected: bool
) -> None:
    monkeypatch.setattr(settings, "openrouter_api_key", SecretStr(key))
    monkeypatch.setattr(settings, "ask_models", models)

    assert openrouter.is_set_up() is expected

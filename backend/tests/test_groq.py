"""Requests to Groq, which is replaced by an imitation. No test uses the internet."""

import asyncio
import json
import logging
import time
from collections.abc import Callable
from types import SimpleNamespace

import httpx2
import pytest
from pydantic import SecretStr

from app.config import settings
from app.services import groq
from app.services.errors import AskUnavailableError

KEY = "gsk_secret"
MESSAGES = [{"role": "user", "content": "What is my private note?"}]
Reply = httpx2.Response | Exception


def answer(text: object = "It is [1].", **choice: object) -> httpx2.Response:
    body = {"choices": [{"finish_reason": "stop", "message": {"content": text}, **choice}]}
    return httpx2.Response(200, json=body)


def busy(seconds: object = 7) -> httpx2.Response:
    return httpx2.Response(429, headers={"Retry-After": str(seconds)})


@pytest.fixture
def groq_sends(
    monkeypatch: pytest.MonkeyPatch, real_write_answer: Callable
) -> Callable[..., list[httpx2.Request]]:
    """Choose the replies of Groq. Returns the requests it gets."""
    monkeypatch.setattr(groq, "write_answer", real_write_answer)
    monkeypatch.setattr(settings, "groq_api_key", SecretStr(KEY))
    monkeypatch.setattr(settings, "groq_models", "first, second")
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
            groq.httpx2,
            "AsyncClient",
            lambda **options: client(transport=httpx2.MockTransport(reply), **options),
        )
        return requests

    return choose


@pytest.fixture
def waits(monkeypatch: pytest.MonkeyPatch) -> list[float]:
    """Don't really wait, and return how long it would have been. The clock moves only then."""
    seconds: list[float] = []

    async def sleep(wait: float) -> None:
        seconds.append(wait)

    monkeypatch.setattr(groq.asyncio, "sleep", sleep)
    monkeypatch.setattr(groq, "time", SimpleNamespace(monotonic=lambda: 1000 + sum(seconds)))
    monkeypatch.setattr(groq.random, "random", lambda: 0.5)
    return seconds


def write() -> str:
    return asyncio.run(groq.write_answer(MESSAGES))


def models(requests: list[httpx2.Request]) -> list[str]:
    return [json.loads(request.content)["model"] for request in requests]


def test_the_request_goes_to_the_first_model_with_the_key_only_in_a_header(
    groq_sends: Callable,
) -> None:
    requests = groq_sends(answer("  It is [1].\n"))

    assert write() == "It is [1]."

    [request] = requests
    body = json.loads(request.content)
    assert request.url == "https://api.groq.com/openai/v1/chat/completions"
    assert (body["model"], body["messages"]) == ("first", MESSAGES)
    # Otherwise the thoughts of a model could be in the answer.
    assert body["include_reasoning"] is False
    # Room for an answer of 120 words and the thinking before it
    assert body["max_completion_tokens"] == 1500
    assert request.headers["Authorization"] == f"Bearer {KEY}"
    assert KEY not in request.content.decode()


# Problems of one model

PROBLEMS = [
    busy(),
    busy(3600),
    httpx2.Response(400),
    httpx2.Response(401),
    httpx2.Response(404),
    httpx2.Response(413),
    httpx2.Response(500),
    httpx2.Response(503),
    answer(finish_reason="length"),
    answer(None),
    answer("  "),
    httpx2.Response(200, json={}),
    httpx2.Response(200, json=[]),
    httpx2.Response(200, json={"error": {"code": 502}, "choices": []}),
    httpx2.Response(200, text="<html>"),
    httpx2.Response(200, text="[" * 200_000),
    httpx2.ConnectError("no internet"),
    httpx2.ReadTimeout("too slow"),
]


@pytest.mark.parametrize("problem", PROBLEMS)
def test_the_second_model_answers_when_the_first_one_cannot(
    groq_sends: Callable, waits: list[float], problem: Reply
) -> None:
    requests = groq_sends(problem, answer())

    assert write() == "It is [1]."

    assert models(requests) == ["first", "second"]
    assert waits == []


def test_a_slow_model_leaves_time_for_the_second_one(
    groq_sends: Callable, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert 2 * groq.MODEL_SECONDS < groq.SECONDS
    monkeypatch.setattr(groq, "MODEL_SECONDS", 0.05)

    async def post(_: object, __: str, json: dict) -> httpx2.Response:
        if json["model"] == "first":
            await asyncio.sleep(5)
        return answer()

    monkeypatch.setattr(httpx2.AsyncClient, "post", post)
    start = time.monotonic()

    assert write() == "It is [1]."
    assert time.monotonic() - start < 1


# Problems of both models


@pytest.mark.parametrize("status", [429, 502, 503])
def test_when_both_are_busy_it_waits_and_asks_again(
    groq_sends: Callable, waits: list[float], status: int
) -> None:
    requests = groq_sends(httpx2.Response(status), httpx2.Response(status), answer())

    assert write() == "It is [1]."

    assert models(requests) == ["first", "second", "first"]
    assert waits == [groq.WAIT_SECONDS + 0.5]


def test_no_model_is_asked_before_groq_allows_it(groq_sends: Callable, waits: list[float]) -> None:
    requests = groq_sends(busy(20), busy(7), busy(7), answer())

    assert write() == "It is [1]."

    # After 7.5 and 15 seconds, the first model is still busy.
    assert models(requests) == ["first", "second", "second", "second"]
    assert waits == [7.5, 7.5]

    waits.clear()
    requests = groq_sends(busy(9), busy(20), answer())
    assert write() == "It is [1]."
    assert models(requests) == ["first", "second", "first"]
    assert waits == [9.5]


def test_other_problems_are_not_tried_again(groq_sends: Callable, waits: list[float]) -> None:
    requests = groq_sends(httpx2.Response(500), httpx2.Response(500))

    with pytest.raises(AskUnavailableError):
        write()

    assert len(requests) == 2
    assert waits == []


def test_only_a_model_that_is_free_again_soon_is_asked_again(
    groq_sends: Callable, waits: list[float]
) -> None:
    requests = groq_sends(busy(3600), busy(7), answer())
    assert write() == "It is [1]."
    assert models(requests) == ["first", "second", "second"]

    requests = groq_sends(busy(7), httpx2.Response(404), answer())
    assert write() == "It is [1]."
    assert models(requests) == ["first", "second", "first"]

    waits.clear()
    requests = groq_sends(busy(3600), busy(3600))
    with pytest.raises(AskUnavailableError):
        write()
    assert models(requests) == ["first", "second"]
    assert waits == []


@pytest.mark.parametrize("value", ["", "0", "1", "9" * 5000, "-5", "soon"])
def test_a_useless_time_does_not_send_a_flood_of_requests(
    groq_sends: Callable, waits: list[float], value: str
) -> None:
    groq_sends(busy(value), busy(value), answer())

    write()

    assert waits == [groq.WAIT_SECONDS + 0.5]


@pytest.mark.parametrize("problem", [one for one in PROBLEMS if one is not PROBLEMS[0]])
def test_without_an_answer_from_any_model_ask_is_not_available(
    groq_sends: Callable, monkeypatch: pytest.MonkeyPatch, problem: Reply
) -> None:
    monkeypatch.setattr(groq, "SECONDS", 1)
    groq_sends(problem, problem)

    with pytest.raises(AskUnavailableError):
        write()


def test_everything_together_has_a_time_limit(
    groq_sends: Callable, monkeypatch: pytest.MonkeyPatch
) -> None:
    groq_sends()
    monkeypatch.setattr(groq, "SECONDS", 0.05)

    async def never(*_: object) -> None:
        await asyncio.sleep(5)

    monkeypatch.setattr(groq, "_ask_model", never)
    start = time.monotonic()

    with pytest.raises(AskUnavailableError):
        write()

    assert time.monotonic() - start < 1


# The answer, the key and the log


def test_half_an_emoji_is_removed(groq_sends: Callable) -> None:
    # As text, because the library can't send half an emoji.
    reply = json.dumps(answer("Rows HALF[1].").json()).replace("HALF", r"\ud83d\u0000")
    groq_sends(httpx2.Response(200, text=reply))

    assert write() == "Rows [1]."


def test_a_key_with_a_wrong_character_means_not_available(
    groq_sends: Callable, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    groq_sends(answer())
    monkeypatch.setattr(settings, "groq_api_key", SecretStr(f"“{KEY}”"))

    with pytest.raises(AskUnavailableError):
        write()
    assert "UnicodeEncodeError" in caplog.text
    assert KEY not in caplog.text


@pytest.mark.parametrize(
    "reply",
    [
        answer(),
        answer("What is my private note?", finish_reason="length"),
        httpx2.Response(400, text="What is my private note? gsk_secret"),
        httpx2.ConnectError("What is my private note? gsk_secret"),
    ],
)
def test_no_key_question_or_answer_is_in_the_log(
    groq_sends: Callable, caplog: pytest.LogCaptureFixture, reply: Reply
) -> None:
    caplog.set_level(logging.DEBUG)
    groq_sends(reply, reply)

    try:
        write()
    except AskUnavailableError:
        assert "Groq" in caplog.text

    for secret in (KEY, "private note", "It is"):
        assert secret not in caplog.text


@pytest.mark.parametrize(
    ("key", "names", "expected"), [("", "a", False), ("k", " , ", False), ("k", "a", True)]
)
def test_it_needs_a_key_and_a_model(
    monkeypatch: pytest.MonkeyPatch, key: str, names: str, expected: bool
) -> None:
    monkeypatch.setattr(settings, "groq_api_key", SecretStr(key))
    monkeypatch.setattr(settings, "groq_models", names)

    assert groq.is_set_up() is expected

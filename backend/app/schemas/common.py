import re
import unicodedata
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Path
from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field
from pydantic_core import PydanticCustomError

# The largest number an ID column can hold. PostgreSQL answers with an error above it.
MAX_ID = 2**31 - 1

# Unicode calls these letters and symbols, but nobody can see them.
LOOKS_EMPTY = "\u115f\u1160\u2800\u3164\uffa0"

PathId = Annotated[int, Path(ge=1, le=MAX_ID)]
# An address contains only text, so "5" counts as a number there.
FilterId = Annotated[int, Field(ge=1, le=MAX_ID)]
BodyId = Annotated[int, Field(strict=True, ge=1, le=MAX_ID)]


def storable(value: object) -> object:
    """PostgreSQL can't store a NUL character or half of an emoji."""
    if isinstance(value, str) and re.search("[\x00\ud800-\udfff]", value):
        raise PydanticCustomError("not_storable", "The text has a character that is not valid")
    return value


def is_visible(character: str) -> bool:
    """Letters, numbers, punctuation and symbols are visible. An accent alone is not."""
    return unicodedata.category(character)[0] in "LNPS" and character not in LOOKS_EMPTY


def clean_line(value: object) -> object:
    """Turn a name or title into one line that people can see."""
    if not isinstance(value, str):
        return value  # Pydantic reports the wrong type.
    line = " ".join(value.split())
    if not any(is_visible(character) for character in line):
        raise PydanticCustomError("blank", "Enter at least one visible character")
    return line


Text = Annotated[str, BeforeValidator(storable)]
# Whatever time zone the database uses, answers are in UTC.
Time = Annotated[datetime, AfterValidator(lambda time: time.astimezone(UTC))]
OneLine = Annotated[Text, BeforeValidator(clean_line)]


class Input(BaseModel):
    """A request body. Unknown fields are refused, so a typing mistake is never ignored."""

    model_config = ConfigDict(extra="forbid")

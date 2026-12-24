from typing import Annotated

from fastapi import Path
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field
from pydantic_core import PydanticCustomError

# The largest number an ID column can hold. PostgreSQL answers with an error above it.
MAX_ID = 2**31 - 1

PathId = Annotated[int, Path(ge=1, le=MAX_ID)]
# An address contains only text, so "5" counts as a number there.
FilterId = Annotated[int, Field(ge=1, le=MAX_ID)]
BodyId = Annotated[int, Field(strict=True, ge=1, le=MAX_ID)]


def storable(value: object) -> object:
    """PostgreSQL can't store a NUL character."""
    if isinstance(value, str) and "\x00" in value:
        raise PydanticCustomError("nul_character", "The text has a character that is not valid")
    return value


def clean_line(value: object) -> object:
    """Turn a name or title into one line that people can see."""
    if not isinstance(value, str):
        return value  # Pydantic reports the wrong type.
    line = " ".join(value.split())
    if not any(character.isprintable() for character in line.replace(" ", "")):
        raise PydanticCustomError("blank", "Enter at least one visible character")
    return line


Text = Annotated[str, BeforeValidator(storable)]
OneLine = Annotated[Text, BeforeValidator(clean_line)]


class Input(BaseModel):
    """A request body. Unknown fields are refused, so a typing mistake is never ignored."""

    model_config = ConfigDict(extra="forbid")

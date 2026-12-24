from typing import Annotated

from fastapi import Path
from pydantic import BaseModel, BeforeValidator, ConfigDict
from pydantic_core import PydanticCustomError

# The largest number an ID column can hold. PostgreSQL answers with an error above it.
MAX_ID = 2**31 - 1

PathId = Annotated[int, Path(ge=1, le=MAX_ID)]


def clean_line(value: object) -> object:
    """Turn a name or title into one line that PostgreSQL can store and people can see."""
    if not isinstance(value, str):
        return value  # Pydantic reports the wrong type.
    if "\x00" in value:
        raise PydanticCustomError(
            "nul_character", "The text contains a character that is not valid"
        )
    line = " ".join(value.split())
    if not any(character.isprintable() for character in line.replace(" ", "")):
        raise PydanticCustomError("blank", "Enter at least one visible character")
    return line


OneLine = Annotated[str, BeforeValidator(clean_line)]


class Input(BaseModel):
    """A request body. Unknown fields are refused, so a typing mistake is never ignored."""

    model_config = ConfigDict(extra="forbid")

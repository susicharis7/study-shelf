from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import Input, OneLine, Text
from app.services.ask import MAX_ANSWER

MAX_TURNS = 4
Question = Annotated[OneLine, Field(max_length=500)]


class TurnInput(Input):
    question: Question
    # Nothing, if the notes didn't contain the answer
    answer: Annotated[Text, Field(max_length=MAX_ANSWER)] | None


class AskInput(Input):
    model_config = ConfigDict(
        json_schema_extra={"example": {"question": "How do I combine two tables?", "history": []}}
    )

    question: Question
    history: Annotated[
        list[TurnInput],
        Field(max_length=MAX_TURNS, description="The questions before this one, oldest first."),
    ] = []


class SourceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    number: int
    note_id: int
    title: str
    course_name: str


class AskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    answer: str | None = Field(description="Nothing, if the notes don't contain the answer.")
    sources: list[SourceResponse]
    notes_left: int = Field(description="Notes that were not searched yet. Ask again for more.")

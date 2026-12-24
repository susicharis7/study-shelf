from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import Input, OneLine


class CourseInput(Input):
    name: Annotated[OneLine, Field(max_length=100)]


class CourseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    note_count: int
    created_at: datetime
    updated_at: datetime

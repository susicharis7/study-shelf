from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import Input, OneLine


class TagInput(Input):
    name: Annotated[OneLine, Field(max_length=50)]


class TagResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    note_count: int
    created_at: datetime

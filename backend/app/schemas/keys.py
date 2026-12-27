from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import Input, OneLine, Time


class KeyInput(Input):
    model_config = ConfigDict(json_schema_extra={"example": {"name": "Claude Code on my laptop"}})

    name: Annotated[OneLine, Field(max_length=50)]


class KeyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    created_at: Time


class NewKeyResponse(KeyResponse):
    key: str

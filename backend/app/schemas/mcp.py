"""What the MCP tools answer. An agent gets only what it needs."""

from pydantic import BaseModel, ConfigDict


class CourseResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    note_count: int

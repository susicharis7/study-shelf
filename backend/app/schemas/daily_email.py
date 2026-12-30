from pydantic import BaseModel, Field


class DailyEmailInput(BaseModel):
    on: bool = Field(strict=True)


class DailyEmailResponse(BaseModel):
    on: bool
    confirmed: bool


class ConfirmInput(BaseModel):
    token: str = Field(max_length=2000, description="The text after the # in the link")

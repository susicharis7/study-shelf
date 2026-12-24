from typing import Annotated
from uuid import UUID

from email_validator import EmailNotValidError, validate_email
from pydantic import AfterValidator, BaseModel, ConfigDict, Field
from pydantic_core import PydanticCustomError


def clean_email(value: str) -> str:
    try:
        return validate_email(value.strip(), check_deliverability=False).normalized.lower()
    except EmailNotValidError as error:
        # The library's own message can repeat parts of what was typed.
        raise PydanticCustomError("invalid_email", "Enter a valid email address") from error


Email = Annotated[str, AfterValidator(clean_email), Field(json_schema_extra={"format": "email"})]


class RegisterRequest(BaseModel):
    email: Email
    password: str = Field(min_length=12, max_length=128)


class LoginRequest(BaseModel):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str

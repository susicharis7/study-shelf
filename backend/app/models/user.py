from datetime import datetime
from uuid import UUID

from sqlalchemy import CheckConstraint, String, false, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("email = lower(email)", name="email_lowercase"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    email: Mapped[str] = mapped_column(String(320), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    daily_email: Mapped[bool] = mapped_column(server_default=false())
    # The daily email is sent only to an address that its owner has confirmed.
    email_confirmed_at: Mapped[datetime | None]

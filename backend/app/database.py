import asyncio
from collections.abc import AsyncIterator, Iterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import URL, Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings

MAX_CONNECTIONS = 15


def make_engine(url: URL) -> Engine:
    return create_engine(
        url,
        pool_size=MAX_CONNECTIONS,
        max_overflow=0,
        # Replaces connections that broke, for example after a database restart.
        pool_pre_ping=True,
        # Keeps emails and password hashes out of error messages and logs.
        hide_parameters=True,
        # Times leave the database in UTC, on every computer.
        connect_args={"connect_timeout": 2, "options": "-c timezone=utc"},
    )


SessionLocal = sessionmaker(bind=make_engine(settings.database_url))
free_connections = asyncio.Semaphore(MAX_CONNECTIONS)


async def wait_for_connection() -> AsyncIterator[None]:
    """Wait here without using a thread.

    FastAPI has 40 threads. If all of them waited for a connection, no thread would be left
    to finish the requests that hold one, and the API would freeze.
    """
    async with free_connections:
        yield


def get_db(_: Annotated[None, Depends(wait_for_connection)]) -> Iterator[Session]:
    with SessionLocal() as session:
        yield session

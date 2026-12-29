import asyncio
from collections.abc import AsyncIterator, Callable, Iterator
from typing import Annotated

from fastapi import Depends
from fastapi.concurrency import run_in_threadpool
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
        connect_args={"connect_timeout": 2},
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


async def use_database[Result](work: Callable[[Session], Result]) -> Result:
    """For work outside `get_db`. It runs in a thread and counts towards the same limit."""

    def run() -> Result:
        with SessionLocal() as db:
            return work(db)

    async with free_connections:
        return await run_in_threadpool(run)

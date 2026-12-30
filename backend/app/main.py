from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.routing import Route

from app import mcp_server
from app.config import settings
from app.routers import ask, auth, courses, daily_email, digest, health, keys, notes, tags
from app.services.ask_limits import NoQuestionsLeftError, StillAnsweringError
from app.services.daily_email import LinkNotSentError, NoLinkNeededError, NoLinksLeftError
from app.services.errors import (
    AskUnavailableError,
    NameTakenError,
    NotFoundError,
    TooSlowError,
    UnusableError,
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.mcp = mcp_server.create_app()
    async with mcp_server.mcp.session_manager.run():
        yield


app = FastAPI(title="Study Shelf API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    # Lets the web app send the login cookie.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
def invalid_input(request: Request, error: RequestValidationError) -> JSONResponse:
    """Say what is wrong without repeating what was typed, which can be a password."""
    problems = [{key: item[key] for key in ("type", "loc", "msg")} for item in error.errors()]
    return JSONResponse({"detail": problems}, status_code=422)


@app.exception_handler(NotFoundError)
def not_found(request: Request, error: NotFoundError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=404)


@app.exception_handler(NameTakenError)
def name_taken(request: Request, error: NameTakenError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=409)


@app.exception_handler(UnusableError)
def unusable(request: Request, error: UnusableError) -> JSONResponse:
    """Look like any other wrong field, so a form can mark it."""
    problem = {"type": "not_found", "loc": ["body", error.field], "msg": str(error)}
    return JSONResponse({"detail": [problem]}, status_code=422)


@app.exception_handler(AskUnavailableError)
def ask_unavailable(request: Request, error: AskUnavailableError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=503)


@app.exception_handler(NoLinkNeededError)
def no_link_needed(request: Request, error: NoLinkNeededError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=409)


@app.exception_handler(NoLinksLeftError)
def no_links_left(request: Request, error: NoLinksLeftError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=429)


@app.exception_handler(LinkNotSentError)
def link_not_sent(request: Request, error: LinkNotSentError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=503)


@app.exception_handler(StillAnsweringError)
def still_answering(request: Request, error: StillAnsweringError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=409)


@app.exception_handler(NoQuestionsLeftError)
def no_questions_left(request: Request, error: NoQuestionsLeftError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=429)


@app.exception_handler(TooSlowError)
def too_slow(request: Request, error: TooSlowError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=503)


app.include_router(health.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(courses.router, prefix="/api")
app.include_router(tags.router, prefix="/api")
app.include_router(notes.router, prefix="/api")
app.include_router(keys.router, prefix="/api")
app.include_router(ask.router, prefix="/api")
app.include_router(digest.router, prefix="/api")
app.include_router(daily_email.router, prefix="/api")
# One exact address. `app.mount` would answer it with a redirect to `/mcp/`.
app.router.routes.append(Route("/mcp", mcp_server.Endpoint()))

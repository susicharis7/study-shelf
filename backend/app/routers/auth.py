from fastapi import APIRouter, HTTPException, Request, Response, status

from app.config import settings
from app.dependencies import COOKIE_NAME, CurrentUser, Database
from app.models import User
from app.schemas.auth import LoginRequest, RegisterRequest, UserResponse
from app.services import auth
from app.services.tokens import LIFETIME, create_token

router = APIRouter(prefix="/auth", tags=["auth"])


def set_login_cookie(response: Response, user: User) -> None:
    response.set_cookie(
        COOKIE_NAME,
        create_token(user.id),
        max_age=int(LIFETIME.total_seconds()),
        path="/api",
        secure=settings.cookie_secure,
        httponly=True,
        samesite="lax",
    )


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    response_model=UserResponse,
    responses={409: {"description": "This email is already registered"}},
)
def register(body: RegisterRequest, response: Response, db: Database) -> User:
    try:
        user = auth.register(db, body.email, body.password)
    except auth.EmailTakenError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, "This email is already registered") from error
    set_login_cookie(response, user)
    return user


@router.post(
    "/login",
    response_model=UserResponse,
    responses={401: {"description": "Wrong email or password"}},
)
def log_in(body: LoginRequest, response: Response, db: Database) -> User:
    user = auth.find_by_login(db, body.email, body.password)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password")
    set_login_cookie(response, user)
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def log_out(request: Request, response: Response, db: Database) -> None:
    auth.log_out(db, request.cookies.get(COOKIE_NAME, ""))
    # Another website can send this request, but without the cookie. Then the login stays.
    if COOKIE_NAME in request.cookies:
        response.delete_cookie(
            COOKIE_NAME, path="/api", secure=settings.cookie_secure, httponly=True, samesite="lax"
        )


@router.get("/me", response_model=UserResponse, responses={401: {"description": "Not logged in"}})
def get_me(user: CurrentUser) -> User:
    return user

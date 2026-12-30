from fastapi import APIRouter, HTTPException, status

from app.dependencies import CurrentUser, CurrentUserId, Database
from app.schemas.daily_email import ConfirmInput, DailyEmailInput, DailyEmailResponse
from app.services import daily_email

router = APIRouter(prefix="/daily-email", tags=["daily email"])
NOT_LOGGED_IN = {401: {"description": "Not logged in"}}


@router.get("", response_model=DailyEmailResponse, responses=NOT_LOGGED_IN)
def get_daily_email(user: CurrentUser) -> dict[str, bool]:
    return daily_email.get_state(user)


@router.put("", response_model=DailyEmailResponse, responses=NOT_LOGGED_IN)
def set_daily_email(body: DailyEmailInput, user: CurrentUser, db: Database) -> dict[str, bool]:
    """Turn the email on or off. It starts only after the address is confirmed."""
    return daily_email.turn(db, user, body.on)


@router.post(
    "/link",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=NOT_LOGGED_IN
    | {
        409: {"description": "The email is off, or the address is already confirmed"},
        429: {"description": "No links left today"},
        503: {"description": "The email couldn't be sent"},
    },
)
async def send_link(user_id: CurrentUserId) -> None:
    """Send the student a link that confirms the address. It works for 24 hours."""
    await daily_email.send_link(user_id)


@router.post(
    "/confirm",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={422: {"description": "The link is wrong or too old"}},
)
def confirm(body: ConfirmInput, db: Database) -> None:
    """Confirm the address with the text from the link. This needs no login."""
    if not daily_email.confirm(db, body.token):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "This link doesn't work any more"
        )

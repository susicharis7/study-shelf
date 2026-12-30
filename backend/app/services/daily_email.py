"""The switch for the daily email, and the link that confirms the address before the first one."""

import logging
from collections import Counter
from datetime import date
from uuid import UUID

import httpx2
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.database import use_database
from app.models import User
from app.services import digest
from app.services.tokens import create_confirm_token, read_confirm_token

LINKS_A_DAY = 3
# The web app waits longer than this, so it always hears what happened.
SECONDS = 20
# n8n has the request, but its answer never came.
NO_ANSWER = (httpx2.ReadTimeout, httpx2.ReadError, httpx2.RemoteProtocolError)

# In memory, like the limits of Ask
links: Counter[tuple[date, UUID]] = Counter()

logger = logging.getLogger(__name__)


class NoLinkNeededError(Exception):
    pass


class NoLinksLeftError(Exception):
    def __init__(self) -> None:
        super().__init__(f"You can get {LINKS_A_DAY} links a day")


class LinkNotSentError(Exception):
    def __init__(self) -> None:
        super().__init__("The email couldn't be sent")


def get_state(user: User) -> dict[str, bool]:
    return {"on": user.daily_email, "confirmed": user.email_confirmed_at is not None}


def turn(db: Session, user: User, on: bool) -> dict[str, bool]:
    user.daily_email = on
    db.commit()
    return get_state(user)


def _find_address(db: Session, user_id: UUID) -> str:
    """Return where to send a link, only if the student is waiting for one."""
    user = db.get_one(User, user_id)
    if not user.daily_email:
        raise NoLinkNeededError("Turn the daily email on first")
    if user.email_confirmed_at is not None:
        raise NoLinkNeededError("Your address is already confirmed")
    return user.email


async def _ask_n8n(email: str, link: str) -> None:
    """Let n8n send the email. The log never has the address or the link."""
    try:
        async with httpx2.AsyncClient(timeout=SECONDS) as client:
            response = await client.post(
                settings.n8n_confirm_url,
                json={"email": email, "link": link},
                headers={"X-Digest-Secret": settings.digest_secret.get_secret_value()},
            )
        # Only the last step of the workflow answers with this.
        sent = response.status_code == 200 and response.json() == {"sent": True}
    except NO_ANSWER as error:
        # The email may still arrive, so the link counts.
        logger.warning("n8n did not say if the link was sent: %s", type(error).__name__)
        raise
    except (httpx2.HTTPError, httpx2.InvalidURL, ValueError) as error:
        logger.warning("n8n could not be asked for the link: %s", type(error).__name__)
        raise LinkNotSentError from None
    if not sent:
        logger.warning("n8n did not send the link: %s", response.status_code)
        raise LinkNotSentError


async def send_link(user_id: UUID) -> None:
    email = await use_database(lambda db: _find_address(db, user_id))
    if not settings.n8n_confirm_url:
        raise LinkNotSentError

    today = digest.today()
    for old in [key for key in links if key[0] != today]:
        del links[old]
    if links[today, user_id] >= LINKS_A_DAY:
        raise NoLinksLeftError
    # Before sending, so many requests at once can't get more.
    links[today, user_id] += 1

    # After the #, a browser never sends it to a server.
    link = f"{settings.app_url.rstrip('/')}/confirm-email#{create_confirm_token(user_id, email)}"
    try:
        await _ask_n8n(email, link)
    except NO_ANSWER:
        raise LinkNotSentError from None
    except LinkNotSentError:
        links[today, user_id] -= 1
        raise


def confirm(db: Session, token: str) -> bool:
    """Confirm the address in the link. Opening it twice is not an error."""
    found = read_confirm_token(token)
    user = db.get(User, found.user_id) if found else None
    if user is None or user.email != found.email:
        return False
    if user.email_confirmed_at is None:
        user.email_confirmed_at = func.now()
        db.commit()
    return True

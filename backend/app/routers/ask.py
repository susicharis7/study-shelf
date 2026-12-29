from fastapi import APIRouter

from app.dependencies import CurrentUserId
from app.schemas.ask import AskInput, AskResponse
from app.services import ask

router = APIRouter(prefix="/ask", tags=["ask"])


@router.post(
    "",
    response_model=AskResponse,
    responses={
        401: {"description": "Not logged in"},
        503: {"description": "No key or small models, no free questions left, or no answer"},
    },
)
async def ask_question(body: AskInput, user_id: CurrentUserId) -> ask.Answer:
    """Answer a question from the student's own notes.

    The question, the history and the matching parts of notes go to OpenRouter.
    """
    history = [ask.Turn(turn.question, turn.answer) for turn in body.history]
    return await ask.ask(user_id, body.question, history)

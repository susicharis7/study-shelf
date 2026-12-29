from fastapi import APIRouter

from app.dependencies import CurrentUserId
from app.schemas.ask import AskInput, AskResponse
from app.services import ask, ask_limits

router = APIRouter(prefix="/ask", tags=["ask"])


@router.post(
    "",
    response_model=AskResponse,
    responses={
        401: {"description": "Not logged in"},
        409: {"description": "The last question is still being answered"},
        429: {"description": "No questions left today"},
        503: {"description": "No key or small models, no free questions left, or no answer"},
    },
)
async def ask_question(body: AskInput, user_id: CurrentUserId) -> ask.Answer:
    """Answer a question from the student's own notes.

    The question, the history and the matching parts of notes go to Groq.
    """
    history = [ask.Turn(turn.question, turn.answer) for turn in body.history]
    with ask_limits.one_question(user_id):
        return await ask.ask(user_id, body.question, history)

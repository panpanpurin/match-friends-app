from collections.abc import Sequence

from fastapi import APIRouter, status

from app.api.deps import CurrentUser, MessageQuery, MessageServiceDep, PathId
from app.models import DirectMessage, User
from app.schemas.message import DirectMessageOut, MessageIn
from app.schemas.user import UserOut

router = APIRouter(prefix="/messages", tags=["messages"])


@router.get("/contacts", response_model=list[UserOut])
def list_contacts(user: CurrentUser, messages: MessageServiceDep) -> Sequence[User]:
    return messages.contacts(user)


@router.get("/direct/{user_id}", response_model=list[DirectMessageOut])
def list_direct_messages(
    user_id: PathId, params: MessageQuery, user: CurrentUser, messages: MessageServiceDep
) -> list[DirectMessage]:
    return messages.list_direct(user, user_id, params.limit, params.before_id)


@router.post(
    "/direct/{user_id}", status_code=status.HTTP_201_CREATED, response_model=DirectMessageOut
)
def send_direct_message(
    user_id: PathId, data: MessageIn, user: CurrentUser, messages: MessageServiceDep
) -> DirectMessage:
    return messages.send_direct(user, user_id, data.body)

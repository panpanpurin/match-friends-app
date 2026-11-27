from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, StringConstraints

from app.schemas.common import ORMModel
from app.schemas.user import UserOut


class MessageIn(BaseModel):
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class DirectMessageOut(ORMModel):
    id: int
    sender_id: int
    recipient_id: int
    body: str
    created_at: datetime


class GroupMessageOut(ORMModel):
    id: int
    sender: UserOut
    body: str
    created_at: datetime

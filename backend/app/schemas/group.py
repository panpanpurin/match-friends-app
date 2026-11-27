from typing import Annotated

from pydantic import BaseModel, StringConstraints

from app.schemas.preference import PreferenceIds, PreferenceOut
from app.schemas.user import UserOut


class GroupIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    preference_ids: PreferenceIds = []


class GroupOut(BaseModel):
    id: int
    name: str
    preferences: list[PreferenceOut]
    member_count: int
    is_member: bool


class GroupDetailOut(GroupOut):
    members: list[UserOut]

from pydantic import BaseModel, Field


class UserMatchOut(BaseModel):
    id: int
    username: str
    score: float = Field(ge=0, le=1)
    is_friend: bool


class GroupMatchOut(BaseModel):
    id: int
    name: str
    score: float = Field(ge=0, le=1)
    is_member: bool

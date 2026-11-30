from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.common import ORMModel
from app.schemas.preference import PreferenceOut

Username = Annotated[
    str, StringConstraints(min_length=3, max_length=30, pattern=r"^[A-Za-z0-9_]+$")
]
Password = Annotated[str, StringConstraints(min_length=8, max_length=128)]


class RegisterIn(BaseModel):
    username: Username
    password: Password


class LoginIn(BaseModel):
    username: str = Field(max_length=30)
    password: str = Field(max_length=128)


class PasswordChangeIn(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: Password


class UserOut(ORMModel):
    """What any signed-in user may see about another user."""

    id: int
    username: str


class AdminUserOut(UserOut):
    """What administrators see in the user list."""

    is_admin: bool


class GroupRefOut(ORMModel):
    id: int
    name: str


class MeOut(BaseModel):
    id: int
    username: str
    is_admin: bool
    two_factor_enabled: bool
    recovery_codes_left: int
    preferences: list[PreferenceOut]
    friends: list[UserOut]
    blocked: list[UserOut]
    groups: list[GroupRefOut]

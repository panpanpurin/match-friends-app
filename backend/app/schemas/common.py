from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

# The upper bound keeps ids inside the PostgreSQL integer range.
Id = Annotated[int, Field(ge=1, le=2_147_483_647)]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page[T](BaseModel):
    items: list[T]
    total: int


class PageParams(BaseModel):
    search: str = Field(default="", max_length=60)
    limit: int = Field(default=20, ge=1, le=100)
    offset: int = Field(default=0, ge=0)


class MatchParams(BaseModel):
    limit: int = Field(default=12, ge=1, le=100)
    offset: int = Field(default=0, ge=0)


class GroupPageParams(PageParams):
    preference_id: Id | None = None


class MessageParams(BaseModel):
    limit: int = Field(default=100, ge=1, le=200)
    before_id: Id | None = None

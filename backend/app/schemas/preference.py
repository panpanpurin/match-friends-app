from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.common import Id, ORMModel

PreferenceName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)
]
PreferenceIds = Annotated[list[Id], Field(max_length=200)]


class PreferenceOut(ORMModel):
    id: int
    name: str


class PreferencesReplaceIn(BaseModel):
    names: list[PreferenceName] = Field(max_length=200)


class PreferenceSelectionIn(BaseModel):
    preference_ids: PreferenceIds

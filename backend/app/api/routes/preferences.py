from collections.abc import Sequence

from fastapi import APIRouter

from app.api.deps import AdminUser, CurrentUser, PreferenceServiceDep
from app.models import Preference
from app.schemas.preference import PreferenceOut, PreferencesReplaceIn

router = APIRouter(prefix="/preferences", tags=["preferences"])


@router.get("", response_model=list[PreferenceOut])
def list_preferences(_: CurrentUser, preferences: PreferenceServiceDep) -> Sequence[Preference]:
    return preferences.list_all()


@router.put("", response_model=list[PreferenceOut])
def replace_preferences(
    data: PreferencesReplaceIn, _: AdminUser, preferences: PreferenceServiceDep
) -> Sequence[Preference]:
    return preferences.replace_all(data.names)

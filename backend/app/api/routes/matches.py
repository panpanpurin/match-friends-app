from fastapi import APIRouter

from app.api.deps import CurrentUser, MatchQuery, MatchServiceDep
from app.schemas.common import Page
from app.schemas.match import GroupMatchOut, UserMatchOut

router = APIRouter(prefix="/matches", tags=["matches"])


@router.get("/users")
def match_users(
    params: MatchQuery, user: CurrentUser, matches: MatchServiceDep
) -> Page[UserMatchOut]:
    return matches.users_for(user, params.limit, params.offset)


@router.get("/groups")
def match_groups(
    params: MatchQuery, user: CurrentUser, matches: MatchServiceDep
) -> Page[GroupMatchOut]:
    return matches.groups_for(user, params.limit, params.offset)

from typing import Annotated

from fastapi import Depends, Path, Query, Request
from sqlalchemy.orm import Session

from app.core.database import get_session
from app.core.errors import ForbiddenError
from app.models import User
from app.schemas.common import GroupPageParams, MatchParams, MessageParams, PageParams
from app.services.auth_service import AuthService
from app.services.group_service import GroupService
from app.services.match_service import MatchService
from app.services.message_service import MessageService
from app.services.preference_service import PreferenceService
from app.services.report_service import ReportService
from app.services.two_factor_service import TwoFactorService
from app.services.user_service import UserService

SESSION_COOKIE = "atlax_session"
TWO_FACTOR_COOKIE = "atlax_two_factor"

SessionDep = Annotated[Session, Depends(get_session)]


def _provide[T](service: type[T]):
    def build(session: SessionDep) -> T:
        return service(session)  # type: ignore[call-arg]

    return Depends(build)


AuthServiceDep = Annotated[AuthService, _provide(AuthService)]
UserServiceDep = Annotated[UserService, _provide(UserService)]
PreferenceServiceDep = Annotated[PreferenceService, _provide(PreferenceService)]
GroupServiceDep = Annotated[GroupService, _provide(GroupService)]
MatchServiceDep = Annotated[MatchService, _provide(MatchService)]
MessageServiceDep = Annotated[MessageService, _provide(MessageService)]
ReportServiceDep = Annotated[ReportService, _provide(ReportService)]
TwoFactorServiceDep = Annotated[TwoFactorService, _provide(TwoFactorService)]


def get_current_user(request: Request, auth: AuthServiceDep) -> User:
    return auth.user_from_token(request.cookies.get(SESSION_COOKIE))


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_admin(user: CurrentUser) -> User:
    if not user.is_admin:
        raise ForbiddenError("admin_only", "Only administrators can do this.")
    return user


AdminUser = Annotated[User, Depends(get_admin)]

PathId = Annotated[int, Path(ge=1, le=2_147_483_647)]
PageQuery = Annotated[PageParams, Query()]
GroupPageQuery = Annotated[GroupPageParams, Query()]
MessageQuery = Annotated[MessageParams, Query()]
MatchQuery = Annotated[MatchParams, Query()]

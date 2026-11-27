from fastapi import APIRouter, Response, status

from app.api.deps import (
    AuthServiceDep,
    CurrentUser,
    PathId,
    TwoFactorServiceDep,
    UserServiceDep,
)
from app.api.routes.auth import set_session_cookie
from app.schemas.preference import PreferenceSelectionIn
from app.schemas.two_factor import (
    RecoveryCodesOut,
    TwoFactorCodeIn,
    TwoFactorDisableIn,
    TwoFactorSetupIn,
    TwoFactorSetupOut,
)
from app.schemas.user import MeOut, PasswordChangeIn

router = APIRouter(prefix="/me", tags=["me"])


@router.get("")
def get_me(user: CurrentUser, users: UserServiceDep) -> MeOut:
    return users.profile(user)


@router.put("/preferences", status_code=status.HTTP_204_NO_CONTENT)
def set_preferences(data: PreferenceSelectionIn, user: CurrentUser, users: UserServiceDep) -> None:
    users.set_preferences(user, data.preference_ids)


@router.put("/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    data: PasswordChangeIn,
    response: Response,
    user: CurrentUser,
    users: UserServiceDep,
    auth: AuthServiceDep,
) -> None:
    """Signs out every other session; this one gets a fresh cookie."""
    users.change_password(user, data.current_password, data.new_password)
    set_session_cookie(response, auth.issue_token(user))


@router.post("/two-factor/setup")
def start_two_factor_setup(
    data: TwoFactorSetupIn, user: CurrentUser, two_factor: TwoFactorServiceDep
) -> TwoFactorSetupOut:
    """Returns a new secret for the authenticator app; `enable` turns it on."""
    return two_factor.start_setup(user, data.password)


@router.post("/two-factor/enable")
def enable_two_factor(
    data: TwoFactorCodeIn,
    response: Response,
    user: CurrentUser,
    two_factor: TwoFactorServiceDep,
    auth: AuthServiceDep,
) -> RecoveryCodesOut:
    """Signs out every other session; this one gets a fresh cookie."""
    codes = two_factor.enable(user, data.code)
    set_session_cookie(response, auth.issue_token(user))
    return RecoveryCodesOut(recovery_codes=codes)


@router.post("/two-factor/disable", status_code=status.HTTP_204_NO_CONTENT)
def disable_two_factor(
    data: TwoFactorDisableIn, user: CurrentUser, two_factor: TwoFactorServiceDep
) -> None:
    two_factor.disable(user, data.password, data.code)


@router.post("/two-factor/recovery-codes")
def regenerate_recovery_codes(
    data: TwoFactorCodeIn, user: CurrentUser, two_factor: TwoFactorServiceDep
) -> RecoveryCodesOut:
    """Replaces every recovery code."""
    return RecoveryCodesOut(recovery_codes=two_factor.regenerate_recovery_codes(user, data.code))


@router.put("/friends/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def add_friend(user_id: PathId, user: CurrentUser, users: UserServiceDep) -> None:
    users.add_friend(user, user_id)


@router.delete("/friends/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_friend(user_id: PathId, user: CurrentUser, users: UserServiceDep) -> None:
    users.remove_friend(user, user_id)


@router.put("/blocked/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def block_user(user_id: PathId, user: CurrentUser, users: UserServiceDep) -> None:
    users.block(user, user_id)


@router.delete("/blocked/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def unblock_user(user_id: PathId, user: CurrentUser, users: UserServiceDep) -> None:
    users.unblock(user, user_id)

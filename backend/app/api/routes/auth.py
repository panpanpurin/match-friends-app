from fastapi import APIRouter, Request, Response, status

from app.api.deps import (
    SESSION_COOKIE,
    TWO_FACTOR_COOKIE,
    AuthServiceDep,
    CurrentUser,
    TwoFactorServiceDep,
)
from app.core.config import get_settings
from app.models import User
from app.schemas.two_factor import LoginOut, TwoFactorCodeIn
from app.schemas.user import LoginIn, RegisterIn, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_cookie(response: Response, name: str, token: str, minutes: int, path: str) -> None:
    """HttpOnly keeps the token away from scripts; SameSite=Lax blocks cross-site writes."""
    response.set_cookie(
        name,
        token,
        max_age=minutes * 60,
        httponly=True,
        samesite="lax",
        secure=get_settings().is_production,
        path=path,
    )


def _address(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def set_session_cookie(response: Response, token: str) -> None:
    _set_cookie(response, SESSION_COOKIE, token, get_settings().access_token_minutes, "/")


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=UserOut)
def register(data: RegisterIn, request: Request, response: Response, auth: AuthServiceDep) -> User:
    user = auth.sign_up(data.username, data.password, _address(request))
    set_session_cookie(response, auth.issue_token(user))
    return user


@router.post("/login")
def login(data: LoginIn, request: Request, response: Response, auth: AuthServiceDep) -> LoginOut:
    """With two-step login on, this only proves the password: send the code next."""
    user = auth.login(data.username, data.password, _address(request))
    if user.totp_enabled:
        minutes = get_settings().two_factor_login_minutes
        token = auth.issue_two_factor_token(user)
        _set_cookie(response, TWO_FACTOR_COOKIE, token, minutes, "/api/auth")
        return LoginOut(two_factor_required=True, user=None)
    set_session_cookie(response, auth.issue_token(user))
    return LoginOut(two_factor_required=False, user=UserOut.model_validate(user))


@router.post("/login/two-factor", response_model=UserOut)
def login_two_factor(
    data: TwoFactorCodeIn,
    request: Request,
    response: Response,
    auth: AuthServiceDep,
    two_factor: TwoFactorServiceDep,
) -> User:
    user = auth.user_from_two_factor_token(request.cookies.get(TWO_FACTOR_COOKIE))
    user = two_factor.sign_in(user, data.code)
    response.delete_cookie(TWO_FACTOR_COOKIE, path="/api/auth")
    set_session_cookie(response, auth.issue_token(user))
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, auth: AuthServiceDep) -> None:
    """Ends this browser's session on the server, not only its cookie."""
    auth.logout(request.cookies.get(SESSION_COOKIE))
    response.delete_cookie(SESSION_COOKIE, path="/")
    response.delete_cookie(TWO_FACTOR_COOKIE, path="/api/auth")


@router.post("/logout-others", status_code=status.HTTP_204_NO_CONTENT)
def logout_others(user: CurrentUser, response: Response, auth: AuthServiceDep) -> None:
    """Signs out every other device; this browser gets a fresh session."""
    auth.sign_out_everywhere(user)
    set_session_cookie(response, auth.issue_token(user))

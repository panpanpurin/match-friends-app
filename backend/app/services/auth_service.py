from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import ConflictError, UnauthorizedError
from app.core.security import (
    SESSION_TOKEN,
    TWO_FACTOR_TOKEN,
    create_access_token,
    decode_access_token,
    expiry_in,
    hash_password,
    verify_password,
)
from app.models import User
from app.repositories.login_session_repository import LoginSessionRepository
from app.repositories.user_repository import UserRepository
from app.services.login_limiter import LoginLimiter, SignUpLimiter


class AuthService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.login_sessions = LoginSessionRepository(session)

    def sign_up(self, username: str, password: str, address: str) -> User:
        """Self-service sign-up, limited per address; `register` is for admins and the CLI."""
        SignUpLimiter(self.session, address).register_attempt()
        return self.register(username, password)

    def register(self, username: str, password: str, *, is_admin: bool = False) -> User:
        taken = ConflictError("username_taken", "That username is already taken.")
        if self.users.get_by_username(username):
            raise taken
        user = User(username=username, password_hash=hash_password(password), is_admin=is_admin)
        self.users.add(user)
        try:
            self.session.commit()
        except IntegrityError as error:  # two sign-ups raced for the same name
            self.session.rollback()
            raise taken from error
        return user

    def login(self, username: str, password: str, address: str) -> User:
        limiter = LoginLimiter(self.session, username, address)
        limiter.register_attempt()
        user = self.users.get_by_username(username)
        if not verify_password(password, user.password_hash if user else None) or user is None:
            raise UnauthorizedError("invalid_credentials", "Wrong username or password.")
        limiter.register_success()
        return user

    def issue_token(self, user: User) -> str:
        """Starts a new session for this browser and returns its cookie token."""
        expires_at = expiry_in(get_settings().access_token_minutes)
        self.login_sessions.delete_expired()
        login_session = self.login_sessions.create(user.id, expires_at)
        self.session.commit()
        return create_access_token(
            user.id, user.token_version, expires_at=expires_at, session_id=login_session.id
        )

    def issue_two_factor_token(self, user: User) -> str:
        """Proves the password was right; only the code step accepts it."""
        expires_at = expiry_in(get_settings().two_factor_login_minutes)
        return create_access_token(
            user.id, user.token_version, TWO_FACTOR_TOKEN, expires_at=expires_at
        )

    def logout(self, token: str | None) -> None:
        """Ends this browser's session, so a copy of the cookie stops working too."""
        data = decode_access_token(token) if token else None
        if data is not None and data.session_id is not None:
            self.login_sessions.delete(data.session_id)
            self.session.commit()

    def sign_out_everywhere(self, user: User) -> None:
        """Ends every session of the user, including ones started before the change."""
        user.token_version += 1
        self.login_sessions.delete_for_user(user.id)
        self.session.commit()

    def user_from_token(self, token: str | None) -> User:
        user = self._user_from(token)
        if user is None:
            raise UnauthorizedError("not_authenticated", "Sign in to continue.")
        return user

    def user_from_two_factor_token(self, token: str | None) -> User:
        user = self._user_from(token, TWO_FACTOR_TOKEN)
        if user is None:
            raise UnauthorizedError(
                "two_factor_expired", "The sign-in took too long, enter your password again."
            )
        return user

    def _user_from(self, token: str | None, kind: str = SESSION_TOKEN) -> User | None:
        data = decode_access_token(token, kind) if token else None
        if data is None:
            return None
        if data.session_id is not None:
            user = self.login_sessions.user_for(data.session_id, data.user_id)
        else:
            user = self.users.get(data.user_id)
        if user is None or user.token_version != data.version:
            return None
        return user

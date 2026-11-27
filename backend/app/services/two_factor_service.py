"""Two-step login with an authenticator app (TOTP, RFC 6238) and one-time recovery codes."""

import hashlib
import hmac
import io
import re
import secrets
import time
from datetime import timedelta

import pyotp
import segno
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError, ConflictError, ForbiddenError, TooManyRequestsError
from app.core.security import verify_password
from app.models import User
from app.repositories.login_throttle_repository import LoginThrottleRepository
from app.schemas.two_factor import TwoFactorSetupOut

ISSUER = "Atlax"
RECOVERY_CODE_COUNT = 10
# No 0/O or 1/I, so codes read back from paper are not ambiguous.
_RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_STEP_SECONDS = 30
_TOTP_CODE = re.compile(r"^\d{6}$")


def normalize_code(code: str) -> str:
    """Accepts codes typed with spaces or dashes, in any case."""
    return re.sub(r"[\s-]", "", code).upper()


def hash_recovery_code(code: str) -> str:
    # Recovery codes are random (about 50 bits), so a fast hash is enough.
    return hashlib.sha256(normalize_code(code).encode()).hexdigest()


def new_recovery_codes() -> list[str]:
    def one() -> str:
        chars = "".join(secrets.choice(_RECOVERY_ALPHABET) for _ in range(10))
        return f"{chars[:5]}-{chars[5:]}"

    return [one() for _ in range(RECOVERY_CODE_COUNT)]


def matching_step(
    secret: str, code: str, after: int | None, now: float | None = None
) -> int | None:
    """The time step the code belongs to, allowing one step of clock drift either way.

    Steps at or before `after` were already used, so their codes are refused.
    """
    totp = pyotp.TOTP(secret)
    current = int((time.time() if now is None else now) // _STEP_SECONDS)
    for step in (current - 1, current, current + 1):
        if after is not None and step <= after:
            continue
        if hmac.compare_digest(totp.generate_otp(step), code):
            return step
    return None


class TwoFactorService:
    def __init__(self, session: Session) -> None:
        self.session = session
        settings = get_settings()
        self.throttles = LoginThrottleRepository(
            session, timedelta(minutes=settings.login_window_minutes)
        )
        self.attempt_limit = settings.two_factor_attempts

    def start_setup(self, user: User, password: str) -> TwoFactorSetupOut:
        """Creates a new secret. It only takes effect once `enable` confirms a code."""
        if user.totp_enabled:
            raise ConflictError("two_factor_already_enabled", "Two-step login is already on.")
        if not verify_password(password, user.password_hash):
            raise ForbiddenError("wrong_password", "The current password is wrong.")
        user.totp_secret = pyotp.random_base32()
        self.session.commit()
        uri = pyotp.TOTP(user.totp_secret).provisioning_uri(name=user.username, issuer_name=ISSUER)
        return TwoFactorSetupOut(secret=user.totp_secret, otpauth_uri=uri, qr_svg=_qr_svg(uri))

    def enable(self, user: User, code: str) -> list[str]:
        """Confirms the app works and returns the recovery codes, shown only this once."""
        user = self._count_and_lock(user)
        if user.totp_enabled:
            raise ConflictError("two_factor_already_enabled", "Two-step login is already on.")
        if not user.totp_secret:
            raise AppError("two_factor_setup_required", "Start the setup first.")
        self._accept(user, code, allow_recovery=False)
        user.totp_enabled = True
        user.token_version += 1  # signs out every other session
        codes = new_recovery_codes()
        user.recovery_code_hashes = [hash_recovery_code(c) for c in codes]
        self.session.commit()
        return codes

    def disable(self, user: User, password: str, code: str) -> None:
        user = self._count_and_lock(user)
        self._require_enabled(user)
        if not verify_password(password, user.password_hash):
            raise ForbiddenError("wrong_password", "The current password is wrong.")
        self._accept(user, code)
        user.totp_enabled = False
        user.totp_secret = None
        user.totp_last_step = None
        user.recovery_code_hashes = []
        self.session.commit()

    def regenerate_recovery_codes(self, user: User, code: str) -> list[str]:
        user = self._count_and_lock(user)
        self._require_enabled(user)
        self._accept(user, code)
        codes = new_recovery_codes()
        user.recovery_code_hashes = [hash_recovery_code(c) for c in codes]
        self.session.commit()
        return codes

    def sign_in(self, user: User, code: str) -> User:
        user = self._count_and_lock(user)
        self._require_enabled(user)
        self._accept(user, code)
        self.session.commit()
        return user

    def _accept(self, user: User, code: str, *, allow_recovery: bool = True) -> None:
        """Uses up an app code or an unused recovery code, or raises. Does not commit."""
        normalized = normalize_code(code)
        if _TOTP_CODE.match(normalized):
            step = matching_step(user.totp_secret or "", normalized, user.totp_last_step)
            if step is None:
                raise _invalid_code()
            user.totp_last_step = step
        elif allow_recovery and (hashed := hash_recovery_code(normalized)) in (
            user.recovery_code_hashes
        ):
            user.recovery_code_hashes = [h for h in user.recovery_code_hashes if h != hashed]
        else:
            raise _invalid_code()
        self.throttles.reset(self._throttle_key(user))

    def _count_and_lock(self, user: User) -> User:
        """Counts the attempt first (committed, so a wrong code still counts), then locks
        the user row until the next commit, so two requests cannot use the same code.
        """
        self._count_attempt(user)
        return self.session.scalars(
            select(User)
            .where(User.id == user.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        ).one()

    def _count_attempt(self, user: User) -> None:
        """Counted and committed before checking, so a wrong code still counts.

        Per account, not per address: only someone who knows the password gets here.
        """
        attempts, seconds_left = self.throttles.count_attempt(self._throttle_key(user))
        self.session.commit()
        if attempts > self.attempt_limit:
            raise TooManyRequestsError(
                "too_many_attempts", "Too many sign-in attempts, try again later.", seconds_left
            )

    @staticmethod
    def _require_enabled(user: User) -> None:
        if not user.totp_enabled:
            raise ConflictError("two_factor_not_enabled", "Two-step login is off.")

    @staticmethod
    def _throttle_key(user: User) -> str:
        return f"two_factor:{user.id}"


def _invalid_code() -> AppError:
    return AppError("invalid_two_factor_code", "That code is not valid.")


def _qr_svg(uri: str) -> str:
    buffer = io.BytesIO()
    segno.make(uri, error="m").save(buffer, kind="svg", scale=5, border=2, xmldecl=False)
    return buffer.getvalue().decode()

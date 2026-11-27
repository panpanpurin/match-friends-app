from datetime import timedelta
from ipaddress import IPv6Address, ip_address

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import TooManyRequestsError
from app.repositories.login_throttle_repository import LoginThrottleRepository


def network_of(address: str) -> str:
    """One IPv6 customer owns a whole /64, so it counts as a single address."""
    try:
        parsed = ip_address(address)
    except ValueError:
        return address[:64]
    if not isinstance(parsed, IPv6Address):
        return str(parsed)
    if parsed.ipv4_mapped:
        return str(parsed.ipv4_mapped)
    return f"{parsed.exploded[:19]}::/64"


class LoginLimiter:
    """Limits failed sign-ins per account and address, and per address overall.

    The account limit includes the address so that nobody can lock out someone else.
    """

    def __init__(self, session: Session, username: str, address: str) -> None:
        settings = get_settings()
        self.session = session
        self.throttles = LoginThrottleRepository(
            session, timedelta(minutes=settings.login_window_minutes)
        )
        network = network_of(address)
        self.address_key = f"address:{network}"
        self.account_key = f"account:{network}:{username.lower()}"
        self.address_limit = settings.login_attempts_per_address
        self.account_limit = settings.login_attempts_per_account

    def register_attempt(self) -> None:
        """Counted before checking the password, and committed even if that fails."""
        attempts = self._count(self.address_key, self.address_limit)
        self._count(self.account_key, self.account_limit)
        if attempts == 1:
            self.throttles.delete_expired()
            self.session.commit()

    def register_success(self) -> None:
        self.throttles.reset(self.account_key)
        self.throttles.forgive_attempt(self.address_key)
        self.session.commit()

    def _count(self, key: str, limit: int) -> int:
        attempts, seconds_left = self.throttles.count_attempt(key)
        self.session.commit()
        if attempts > limit:
            raise TooManyRequestsError(
                "too_many_attempts", "Too many sign-in attempts, try again later.", seconds_left
            )
        return attempts


class SignUpLimiter:
    """Limits new accounts per address, so one client cannot fill the database with users."""

    def __init__(self, session: Session, address: str) -> None:
        settings = get_settings()
        self.session = session
        self.throttles = LoginThrottleRepository(
            session, timedelta(minutes=settings.signup_window_minutes)
        )
        self.key = f"signup:{network_of(address)}"
        self.limit = settings.signup_attempts_per_address

    def register_attempt(self) -> None:
        """Counted (and committed) before the account is created, even if creating it fails."""
        attempts, seconds_left = self.throttles.count_attempt(self.key)
        self.session.commit()
        if attempts > self.limit:
            raise TooManyRequestsError(
                "too_many_signups", "Too many accounts created, try again later.", seconds_left
            )

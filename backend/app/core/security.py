import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

from app.core.config import get_settings

ALGORITHM = "HS256"
_hasher = PasswordHash.recommended()

# Verified when the username does not exist, so both cases take the same time.
_DUMMY_HASH = _hasher.hash("not-a-real-password")


# A token of one kind is never accepted as the other.
SESSION_TOKEN = "session"  # noqa: S105 - a token type, not a secret
TWO_FACTOR_TOKEN = "two_factor"  # noqa: S105 - password checked, code still needed


@dataclass(frozen=True)
class TokenData:
    user_id: int
    version: int
    # The LoginSession row behind a session token; two-step tokens have none.
    session_id: uuid.UUID | None = None


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    matches = _hasher.verify(password, password_hash or _DUMMY_HASH)
    return matches and password_hash is not None


def create_access_token(
    user_id: int,
    version: int,
    kind: str = SESSION_TOKEN,
    *,
    expires_at: datetime,
    session_id: uuid.UUID | None = None,
) -> str:
    payload: dict[str, object] = {
        "sub": str(user_id),
        "ver": version,
        "typ": kind,
        "iat": datetime.now(UTC),
        "exp": expires_at,
    }
    if session_id is not None:
        payload["sid"] = str(session_id)
    return jwt.encode(payload, get_settings().secret_key, algorithm=ALGORITHM)


def expiry_in(minutes: int) -> datetime:
    return datetime.now(UTC) + timedelta(minutes=minutes)


def decode_access_token(token: str, kind: str = SESSION_TOKEN) -> TokenData | None:
    try:
        payload = jwt.decode(
            token,
            get_settings().secret_key,
            algorithms=[ALGORITHM],
            options={"require": ["sub", "ver", "typ", "exp"]},
        )
        if payload["typ"] != kind:
            return None
        if kind == SESSION_TOKEN and "sid" not in payload:
            return None
        session_id = uuid.UUID(str(payload["sid"])) if "sid" in payload else None
        return TokenData(
            user_id=int(payload["sub"]), version=int(payload["ver"]), session_id=session_id
        )
    except (jwt.InvalidTokenError, ValueError):
        return None

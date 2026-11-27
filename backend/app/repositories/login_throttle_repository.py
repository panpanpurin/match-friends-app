from datetime import timedelta

from sqlalchemy import case, delete, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import LoginThrottle


class LoginThrottleRepository:
    def __init__(self, session: Session, window: timedelta) -> None:
        self.session = session
        self.window = window

    def count_attempt(self, key: str) -> tuple[int, int]:
        """Adds one attempt in a single atomic statement, so parallel requests cannot slip by.

        Returns the attempts in the current window and the seconds until it ends.
        """
        now = func.now()
        expired = LoginThrottle.window_started_at <= now - self.window
        statement = (
            insert(LoginThrottle)
            .values(key=key, attempts=1, window_started_at=now)
            .on_conflict_do_update(
                index_elements=[LoginThrottle.key],
                set_={
                    "attempts": case((expired, 1), else_=LoginThrottle.attempts + 1),
                    "window_started_at": case(
                        (expired, now), else_=LoginThrottle.window_started_at
                    ),
                },
            )
            .returning(
                LoginThrottle.attempts,
                func.extract("epoch", LoginThrottle.window_started_at + self.window - now),
            )
        )
        attempts, seconds_left = self.session.execute(statement).one()
        return attempts, max(1, int(seconds_left))

    def forgive_attempt(self, key: str) -> None:
        self.session.execute(
            update(LoginThrottle)
            .where(LoginThrottle.key == key, LoginThrottle.attempts > 0)
            .values(attempts=LoginThrottle.attempts - 1)
        )

    def reset(self, key: str) -> None:
        self.session.execute(delete(LoginThrottle).where(LoginThrottle.key == key))

    def delete_expired(self) -> None:
        # Skipping locked rows avoids deadlocks with attempts being counted right now.
        expired = (
            select(LoginThrottle.key)
            .where(LoginThrottle.window_started_at <= func.now() - self.window)
            .with_for_update(skip_locked=True)
        )
        self.session.execute(
            delete(LoginThrottle)
            .where(LoginThrottle.key.in_(expired))
            .execution_options(synchronize_session=False)
        )

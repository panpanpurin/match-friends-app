import uuid
from datetime import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models import LoginSession, User


class LoginSessionRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def create(self, user_id: int, expires_at: datetime) -> LoginSession:
        login_session = LoginSession(user_id=user_id, expires_at=expires_at)
        self.session.add(login_session)
        self.session.flush()
        return login_session

    def user_for(self, session_id: uuid.UUID, user_id: int) -> User | None:
        """The session's user, if the session exists, has not expired and belongs to them."""
        return self.session.scalar(
            select(User)
            .join(LoginSession, LoginSession.user_id == User.id)
            .where(
                LoginSession.id == session_id,
                LoginSession.user_id == user_id,
                LoginSession.expires_at > func.now(),
            )
        )

    def delete(self, session_id: uuid.UUID) -> None:
        self.session.execute(delete(LoginSession).where(LoginSession.id == session_id))

    def delete_for_user(self, user_id: int) -> None:
        self.session.execute(delete(LoginSession).where(LoginSession.user_id == user_id))

    def delete_expired(self) -> None:
        self.session.execute(delete(LoginSession).where(LoginSession.expires_at <= func.now()))

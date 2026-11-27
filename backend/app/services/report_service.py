from sqlalchemy.orm import Session

from app.repositories.group_repository import GroupRepository
from app.repositories.message_repository import MessageRepository
from app.repositories.preference_repository import PreferenceRepository
from app.repositories.user_repository import UserRepository
from app.schemas.report import ReportOut


class ReportService:
    def __init__(self, session: Session) -> None:
        self.session = session

    def generate(self) -> ReportOut:
        return ReportOut(
            users=UserRepository(self.session).count(),
            preferences=PreferenceRepository(self.session).count(),
            groups=GroupRepository(self.session).count(),
            direct_messages=MessageRepository(self.session).count_direct(),
        )

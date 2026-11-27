from sqlalchemy.orm import Session

from app.models import User
from app.repositories.group_repository import GroupRepository
from app.repositories.user_repository import UserRepository
from app.schemas.common import Page
from app.schemas.match import GroupMatchOut, UserMatchOut


class MatchService:
    """Ranks people and groups by Jaccard similarity of preferences (see
    app/repositories/similarity.py). Scoring, sorting and paging all happen in SQL."""

    def __init__(self, session: Session) -> None:
        self.users = UserRepository(session)
        self.groups = GroupRepository(session)

    def users_for(self, user: User, limit: int, offset: int) -> Page[UserMatchOut]:
        rows, total = self.users.ranked_matches(user.id, limit, offset)
        items = [
            UserMatchOut(id=id_, username=username, score=score, is_friend=is_friend)
            for id_, username, score, is_friend in rows
        ]
        return Page(items=items, total=total)

    def groups_for(self, user: User, limit: int, offset: int) -> Page[GroupMatchOut]:
        rows, total = self.groups.ranked_matches(user.id, limit, offset)
        items = [
            GroupMatchOut(id=id_, name=name, score=score, is_member=is_member)
            for id_, name, score, is_member in rows
        ]
        return Page(items=items, total=total)

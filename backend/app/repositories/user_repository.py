from collections.abc import Sequence

from sqlalchemy import Row, Table, delete, exists, func, or_, select, union
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import DirectMessage, User, blocks, friendships, user_preferences
from app.repositories.similarity import jaccard, preference_overlap


def _hidden_from(user_id: int):
    """Ids the user blocked plus ids that blocked the user."""
    return union(
        select(blocks.c.blocked_id).where(blocks.c.user_id == user_id),
        select(blocks.c.user_id).where(blocks.c.blocked_id == user_id),
    )


class UserRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get(self, user_id: int) -> User | None:
        return self.session.get(User, user_id)

    def get_by_username(self, username: str) -> User | None:
        return self.session.scalar(
            select(User).where(func.lower(User.username) == username.lower())
        )

    def search(
        self, viewer_id: int, search: str, limit: int, offset: int
    ) -> tuple[Sequence[User], int]:
        query = select(User).where(User.id != viewer_id, User.id.not_in(_hidden_from(viewer_id)))
        if search:
            query = query.where(User.username.icontains(search, autoescape=True))
        total = self.session.scalar(select(func.count()).select_from(query.subquery())) or 0
        page = query.order_by(func.lower(User.username)).limit(limit).offset(offset)
        return self.session.scalars(page).all(), total

    def search_all(self, search: str, limit: int, offset: int) -> tuple[Sequence[User], int]:
        """Every account, blocks ignored: the administrators' view."""
        query = select(User)
        if search:
            query = query.where(User.username.icontains(search, autoescape=True))
        total = self.session.scalar(select(func.count()).select_from(query.subquery())) or 0
        page = query.order_by(func.lower(User.username), User.id).limit(limit).offset(offset)
        return self.session.scalars(page).all(), total

    def ranked_matches(
        self, viewer_id: int, limit: int, offset: int
    ) -> tuple[Sequence[Row[tuple[int, str, float, bool]]], int]:
        """Other users, best match first: (id, username, score, is_friend) plus the total."""
        candidates = (
            User.id != viewer_id,
            User.is_admin.is_(False),
            User.id.not_in(_hidden_from(viewer_id)),
        )
        total = self.session.scalar(select(func.count()).select_from(User).where(*candidates)) or 0

        overlap = preference_overlap(user_preferences, user_preferences.c.user_id, viewer_id)
        score = jaccard(overlap, viewer_id).label("score")
        is_friend = (
            exists()
            .where(friendships.c.user_id == viewer_id, friendships.c.friend_id == User.id)
            .label("is_friend")
        )
        rows = self.session.execute(
            select(User.id, User.username, score, is_friend)
            .outerjoin(overlap, overlap.c.owner_id == User.id)
            .where(*candidates)
            .order_by(score.desc(), func.lower(User.username), User.id)
            .limit(limit)
            .offset(offset)
        ).all()
        return rows, total

    def add(self, user: User) -> None:
        self.session.add(user)

    def delete(self, user: User) -> None:
        self.session.delete(user)

    def count(self) -> int:
        return self.session.scalar(select(func.count()).select_from(User)) or 0

    # Friends and blocks

    def list_friends(self, user_id: int) -> Sequence[User]:
        return self.session.scalars(
            select(User)
            .join(friendships, friendships.c.friend_id == User.id)
            .where(friendships.c.user_id == user_id)
            .order_by(func.lower(User.username))
        ).all()

    def list_blocked(self, user_id: int) -> Sequence[User]:
        return self.session.scalars(
            select(User)
            .join(blocks, blocks.c.blocked_id == User.id)
            .where(blocks.c.user_id == user_id)
            .order_by(func.lower(User.username))
        ).all()

    def add_friend(self, user_id: int, friend_id: int) -> None:
        self._insert_if_missing(friendships, user_id=user_id, friend_id=friend_id)

    def remove_friend(self, user_id: int, friend_id: int) -> None:
        self.session.execute(
            delete(friendships).where(
                friendships.c.user_id == user_id, friendships.c.friend_id == friend_id
            )
        )

    def block(self, user_id: int, blocked_id: int) -> None:
        self._insert_if_missing(blocks, user_id=user_id, blocked_id=blocked_id)

    def unblock(self, user_id: int, blocked_id: int) -> None:
        self.session.execute(
            delete(blocks).where(blocks.c.user_id == user_id, blocks.c.blocked_id == blocked_id)
        )

    def is_blocked_between(self, first_id: int, second_id: int) -> bool:
        return bool(
            self.session.scalar(
                select(
                    exists().where(
                        or_(
                            (blocks.c.user_id == first_id) & (blocks.c.blocked_id == second_id),
                            (blocks.c.user_id == second_id) & (blocks.c.blocked_id == first_id),
                        )
                    )
                )
            )
        )

    def list_contacts(self, user_id: int) -> Sequence[User]:
        """Friends plus everyone the user already exchanged messages with."""
        contact_ids = union(
            select(friendships.c.friend_id).where(friendships.c.user_id == user_id),
            select(DirectMessage.sender_id).where(DirectMessage.recipient_id == user_id),
            select(DirectMessage.recipient_id).where(DirectMessage.sender_id == user_id),
        )
        return self.session.scalars(
            select(User)
            .where(User.id.in_(contact_ids), User.id.not_in(_hidden_from(user_id)))
            .order_by(func.lower(User.username))
        ).all()

    def _insert_if_missing(self, table: Table, **values: int) -> None:
        self.session.execute(insert(table).values(**values).on_conflict_do_nothing())

from collections.abc import Collection, Sequence

from sqlalchemy import Row, delete, exists, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, selectinload

from app.models import Group, group_members, group_preferences
from app.repositories.similarity import jaccard, preference_overlap


class GroupRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get(self, group_id: int) -> Group | None:
        return self.session.get(Group, group_id)

    def get_by_name(self, name: str) -> Group | None:
        return self.session.scalar(select(Group).where(func.lower(Group.name) == name.lower()))

    def search(
        self, search: str, preference_id: int | None, limit: int, offset: int
    ) -> tuple[Sequence[Group], int]:
        query = select(Group)
        if search:
            query = query.where(Group.name.icontains(search, autoescape=True))
        if preference_id is not None:
            query = query.where(
                exists().where(
                    group_preferences.c.group_id == Group.id,
                    group_preferences.c.preference_id == preference_id,
                )
            )
        total = self.session.scalar(select(func.count()).select_from(query.subquery())) or 0
        page = (
            query.options(selectinload(Group.preferences))
            .order_by(func.lower(Group.name))
            .limit(limit)
            .offset(offset)
        )
        return self.session.scalars(page).all(), total

    def ranked_matches(
        self, viewer_id: int, limit: int, offset: int
    ) -> tuple[Sequence[Row[tuple[int, str, float, bool]]], int]:
        """All groups, best match first: (id, name, score, is_member) plus the total."""
        total = self.session.scalar(select(func.count()).select_from(Group)) or 0

        overlap = preference_overlap(group_preferences, group_preferences.c.group_id, viewer_id)
        score = jaccard(overlap, viewer_id).label("score")
        is_member = (
            exists()
            .where(group_members.c.group_id == Group.id, group_members.c.user_id == viewer_id)
            .label("is_member")
        )
        rows = self.session.execute(
            select(Group.id, Group.name, score, is_member)
            .outerjoin(overlap, overlap.c.owner_id == Group.id)
            .order_by(score.desc(), func.lower(Group.name), Group.id)
            .limit(limit)
            .offset(offset)
        ).all()
        return rows, total

    def list_for_user(self, user_id: int) -> Sequence[Group]:
        return self.session.scalars(
            select(Group)
            .join(group_members, group_members.c.group_id == Group.id)
            .where(group_members.c.user_id == user_id)
            .order_by(func.lower(Group.name))
        ).all()

    def member_counts(self, group_ids: Collection[int]) -> dict[int, int]:
        if not group_ids:
            return {}
        rows = self.session.execute(
            select(group_members.c.group_id, func.count())
            .where(group_members.c.group_id.in_(group_ids))
            .group_by(group_members.c.group_id)
        )
        return {group_id: count for group_id, count in rows}

    def joined_ids(self, user_id: int) -> set[int]:
        return set(
            self.session.scalars(
                select(group_members.c.group_id).where(group_members.c.user_id == user_id)
            )
        )

    def add(self, group: Group) -> None:
        self.session.add(group)

    def delete(self, group: Group) -> None:
        self.session.delete(group)

    def add_member(self, group_id: int, user_id: int) -> None:
        self.session.execute(
            insert(group_members)
            .values(group_id=group_id, user_id=user_id)
            .on_conflict_do_nothing()
        )

    def remove_member(self, group_id: int, user_id: int) -> None:
        self.session.execute(
            delete(group_members).where(
                group_members.c.group_id == group_id, group_members.c.user_id == user_id
            )
        )

    def count(self) -> int:
        return self.session.scalar(select(func.count()).select_from(Group)) or 0

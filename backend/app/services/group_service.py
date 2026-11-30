from collections.abc import Sequence

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.models import Group, User
from app.repositories.group_repository import GroupRepository
from app.schemas.group import GroupDetailOut, GroupOut
from app.schemas.preference import PreferenceOut
from app.schemas.user import UserOut
from app.services.preference_service import PreferenceService


def _name_taken() -> ConflictError:
    return ConflictError("group_name_taken", "A group with that name already exists.")


class GroupService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.groups = GroupRepository(session)
        self.preferences = PreferenceService(session)

    def search(
        self, viewer: User, search: str, preference_id: int | None, limit: int, offset: int
    ) -> tuple[list[GroupOut], int]:
        groups, total = self.groups.search(search, preference_id, limit, offset)
        return self._present(viewer, groups), total

    def detail(self, viewer: User, group_id: int) -> GroupDetailOut:
        group = self.require(group_id)
        summary = self._present(viewer, [group])[0]
        return GroupDetailOut(
            **dict(summary), members=[UserOut.model_validate(m) for m in group.members]
        )

    def create(self, viewer: User, name: str, preference_ids: list[int]) -> GroupOut:
        if self.groups.get_by_name(name):
            raise _name_taken()
        group = Group(name=name, preferences=self.preferences.resolve(preference_ids))
        self.groups.add(group)
        self._commit_name_change()
        return self._present(viewer, [group])[0]

    def update(self, viewer: User, group_id: int, name: str, preference_ids: list[int]) -> GroupOut:
        group = self.require(group_id)
        same_name = self.groups.get_by_name(name)
        if same_name is not None and same_name.id != group.id:
            raise _name_taken()
        group.name = name
        group.preferences = self.preferences.resolve(preference_ids)
        self._commit_name_change()
        return self._present(viewer, [group])[0]

    def delete(self, group_id: int) -> None:
        self.groups.delete(self.require(group_id))
        self.session.commit()

    def join(self, user: User, group_id: int) -> None:
        self.require(group_id)
        self.groups.add_member(group_id, user.id)
        self.session.commit()

    def leave(self, user: User, group_id: int) -> None:
        self.require(group_id)
        self.groups.remove_member(group_id, user.id)
        self.session.commit()

    def require(self, group_id: int) -> Group:
        group = self.groups.get(group_id)
        if group is None:
            raise NotFoundError("group_not_found", "Group not found.")
        return group

    def _commit_name_change(self) -> None:
        try:
            self.session.commit()
        except IntegrityError as error:  # two requests raced for the same name
            self.session.rollback()
            raise _name_taken() from error

    def _present(self, viewer: User, groups: Sequence[Group]) -> list[GroupOut]:
        counts = self.groups.member_counts([group.id for group in groups])
        joined = self.groups.joined_ids(viewer.id)
        return [
            GroupOut(
                id=group.id,
                name=group.name,
                preferences=[PreferenceOut.model_validate(p) for p in group.preferences],
                member_count=counts.get(group.id, 0),
                is_member=group.id in joined,
            )
            for group in groups
        ]

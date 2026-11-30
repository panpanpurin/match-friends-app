from collections.abc import Sequence

from sqlalchemy.orm import Session

from app.core.errors import AppError, ForbiddenError, NotFoundError
from app.core.security import hash_password, verify_password
from app.models import User
from app.repositories.group_repository import GroupRepository
from app.repositories.user_repository import UserRepository
from app.schemas.preference import PreferenceOut
from app.schemas.user import GroupRefOut, MeOut, UserOut
from app.services.preference_service import PreferenceService


class UserService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.groups = GroupRepository(session)
        self.preferences = PreferenceService(session)

    def search(
        self, viewer: User, search: str, limit: int, offset: int
    ) -> tuple[Sequence[User], int]:
        return self.users.search(viewer.id, search, limit, offset)

    def search_all(self, search: str, limit: int, offset: int) -> tuple[Sequence[User], int]:
        return self.users.search_all(search, limit, offset)

    def profile(self, user: User) -> MeOut:
        return MeOut(
            id=user.id,
            username=user.username,
            is_admin=user.is_admin,
            two_factor_enabled=user.totp_enabled,
            recovery_codes_left=len(user.recovery_code_hashes) if user.totp_enabled else 0,
            preferences=[PreferenceOut.model_validate(p) for p in user.preferences],
            friends=[UserOut.model_validate(u) for u in self.users.list_friends(user.id)],
            blocked=[UserOut.model_validate(u) for u in self.users.list_blocked(user.id)],
            groups=[GroupRefOut.model_validate(g) for g in self.groups.list_for_user(user.id)],
        )

    def set_preferences(self, user: User, preference_ids: list[int]) -> None:
        user.preferences = self.preferences.resolve(preference_ids)
        self.session.commit()

    def change_password(self, user: User, current_password: str, new_password: str) -> None:
        if not verify_password(current_password, user.password_hash):
            raise ForbiddenError("wrong_password", "The current password is wrong.")
        user.password_hash = hash_password(new_password)
        user.token_version += 1
        self.session.commit()

    def add_friend(self, user: User, friend_id: int) -> None:
        self._require_other(user, friend_id)
        if self.users.is_blocked_between(user.id, friend_id):
            raise ForbiddenError("blocked", "You cannot interact with this user.")
        self.users.add_friend(user.id, friend_id)
        self.session.commit()

    def remove_friend(self, user: User, friend_id: int) -> None:
        self.users.remove_friend(user.id, friend_id)
        self.session.commit()

    def block(self, user: User, blocked_id: int) -> None:
        self._require_other(user, blocked_id)
        self.users.block(user.id, blocked_id)
        self.users.remove_friend(user.id, blocked_id)
        self.users.remove_friend(blocked_id, user.id)
        self.session.commit()

    def unblock(self, user: User, blocked_id: int) -> None:
        self.users.unblock(user.id, blocked_id)
        self.session.commit()

    def delete(self, admin: User, user_id: int) -> None:
        target = self._require_other(admin, user_id)
        self.users.delete(target)
        self.session.commit()

    def _require_other(self, user: User, other_id: int) -> User:
        if user.id == other_id:
            raise AppError("cannot_target_self", "You cannot do this to your own account.")
        other = self.users.get(other_id)
        if other is None:
            raise NotFoundError("user_not_found", "User not found.")
        return other

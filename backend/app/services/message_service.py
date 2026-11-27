from collections.abc import Sequence

from sqlalchemy.orm import Session

from app.core.errors import AppError, ForbiddenError, NotFoundError
from app.core.events import group_topic, user_topic
from app.models import DirectMessage, GroupMessage, User
from app.repositories.event_repository import EventRepository
from app.repositories.group_repository import GroupRepository
from app.repositories.message_repository import MessageRepository
from app.repositories.user_repository import UserRepository


class MessageService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.messages = MessageRepository(session)
        self.users = UserRepository(session)
        self.groups = GroupRepository(session)
        self.events = EventRepository(session)

    def contacts(self, user: User) -> Sequence[User]:
        return self.users.list_contacts(user.id)

    def list_direct(
        self, user: User, other_id: int, limit: int, before_id: int | None
    ) -> list[DirectMessage]:
        self._require_reachable(user, other_id)
        return self.messages.list_direct(user.id, other_id, limit, before_id)

    def send_direct(self, user: User, other_id: int, body: str) -> DirectMessage:
        self._require_reachable(user, other_id)
        message = DirectMessage(sender_id=user.id, recipient_id=other_id, body=body)
        self.messages.add(message)
        # The sender hears it too, so their other tabs and devices update.
        self.events.publish(user_topic(other_id), {"type": "direct", "user_id": user.id})
        self.events.publish(user_topic(user.id), {"type": "direct", "user_id": other_id})
        self.session.commit()
        return message

    def list_group(
        self, user: User, group_id: int, limit: int, before_id: int | None
    ) -> list[GroupMessage]:
        self._require_membership(user, group_id)
        return self.messages.list_group(group_id, user.id, limit, before_id)

    def send_group(self, user: User, group_id: int, body: str) -> GroupMessage:
        self._require_membership(user, group_id)
        message = GroupMessage(group_id=group_id, sender=user, body=body)
        self.messages.add(message)
        self.events.publish(group_topic(group_id), {"type": "group", "group_id": group_id})
        self.session.commit()
        return message

    def live_topics(self, user: User) -> list[str]:
        """What a live-updates stream of this user listens to: their own direct messages
        and the groups they are in right now."""
        groups = sorted(self.groups.joined_ids(user.id))
        return [user_topic(user.id), *(group_topic(group_id) for group_id in groups)]

    def _require_reachable(self, user: User, other_id: int) -> None:
        if user.id == other_id:
            raise AppError("cannot_target_self", "You cannot do this to your own account.")
        if self.users.get(other_id) is None:
            raise NotFoundError("user_not_found", "User not found.")
        if self.users.is_blocked_between(user.id, other_id):
            raise ForbiddenError("blocked", "You cannot interact with this user.")

    def _require_membership(self, user: User, group_id: int) -> None:
        if self.groups.get(group_id) is None:
            raise NotFoundError("group_not_found", "Group not found.")
        if group_id not in self.groups.joined_ids(user.id):
            raise ForbiddenError("not_a_member", "Join the group to see its messages.")

from collections.abc import Sequence

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models import DirectMessage, GroupMessage, blocks


class MessageRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def add(self, message: DirectMessage | GroupMessage) -> None:
        self.session.add(message)

    def list_direct(
        self, first_id: int, second_id: int, limit: int, before_id: int | None
    ) -> list[DirectMessage]:
        """The most recent messages, oldest first."""
        query = select(DirectMessage).where(
            or_(
                (DirectMessage.sender_id == first_id) & (DirectMessage.recipient_id == second_id),
                (DirectMessage.sender_id == second_id) & (DirectMessage.recipient_id == first_id),
            )
        )
        if before_id is not None:
            query = query.where(DirectMessage.id < before_id)
        newest_first: Sequence[DirectMessage] = self.session.scalars(
            query.order_by(DirectMessage.id.desc()).limit(limit)
        ).all()
        return list(reversed(newest_first))

    def list_group(
        self, group_id: int, viewer_id: int, limit: int, before_id: int | None
    ) -> list[GroupMessage]:
        """The most recent messages, oldest first, without people the viewer blocked."""
        blocked = select(blocks.c.blocked_id).where(blocks.c.user_id == viewer_id)
        query = select(GroupMessage).where(
            GroupMessage.group_id == group_id, GroupMessage.sender_id.not_in(blocked)
        )
        if before_id is not None:
            query = query.where(GroupMessage.id < before_id)
        newest_first: Sequence[GroupMessage] = self.session.scalars(
            query.options(joinedload(GroupMessage.sender))
            .order_by(GroupMessage.id.desc())
            .limit(limit)
        ).all()
        return list(reversed(newest_first))

    def count_direct(self) -> int:
        return self.session.scalar(select(func.count()).select_from(DirectMessage)) or 0

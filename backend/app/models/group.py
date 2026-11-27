from sqlalchemy import Column, ForeignKey, Index, String, Table, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin
from app.models.preference import Preference
from app.models.user import User

group_members = Table(
    "group_members",
    Base.metadata,
    Column("group_id", ForeignKey("groups.id", ondelete="CASCADE"), primary_key=True),
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True),
)

group_preferences = Table(
    "group_preferences",
    Base.metadata,
    Column("group_id", ForeignKey("groups.id", ondelete="CASCADE"), primary_key=True),
    Column(
        "preference_id",
        ForeignKey("preferences.id", ondelete="CASCADE"),
        primary_key=True,
        index=True,
    ),
)


class Group(CreatedAtMixin, Base):
    __tablename__ = "groups"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60))

    preferences: Mapped[list[Preference]] = relationship(
        secondary=group_preferences, order_by=Preference.name, passive_deletes=True
    )
    members: Mapped[list[User]] = relationship(
        secondary=group_members, order_by=User.username, passive_deletes=True
    )


Index("uq_groups_name_lower", func.lower(Group.name), unique=True)

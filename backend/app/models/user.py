from sqlalchemy import (
    CheckConstraint,
    Column,
    ForeignKey,
    Index,
    String,
    Table,
    false,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin
from app.models.preference import Preference

user_preferences = Table(
    "user_preferences",
    Base.metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column(
        "preference_id",
        ForeignKey("preferences.id", ondelete="CASCADE"),
        primary_key=True,
        index=True,
    ),
)

# One-directional: each user keeps their own friend list.
friendships = Table(
    "friendships",
    Base.metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("friend_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True),
    CheckConstraint("user_id <> friend_id", name="not_self"),
)

blocks = Table(
    "blocks",
    Base.metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("blocked_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True),
    CheckConstraint("user_id <> blocked_id", name="not_self"),
)


class User(CreatedAtMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(30))
    password_hash: Mapped[str] = mapped_column(String(255))
    is_admin: Mapped[bool] = mapped_column(server_default=false(), default=False)
    # Bumped on password change, which invalidates every token issued before it.
    token_version: Mapped[int] = mapped_column(server_default="0", default=0)

    # Two-step login with an authenticator app (TOTP). The secret is set during setup
    # and only takes effect once a first code confirms it.
    totp_secret: Mapped[str | None] = mapped_column(String(32))
    totp_enabled: Mapped[bool] = mapped_column(server_default=false(), default=False)
    # The last accepted 30-second step, so a code cannot be used twice.
    totp_last_step: Mapped[int | None]
    # SHA-256 of each unused recovery code.
    recovery_code_hashes: Mapped[list[str]] = mapped_column(
        ARRAY(String(64)), server_default="{}", default=list
    )

    preferences: Mapped[list[Preference]] = relationship(
        secondary=user_preferences, order_by=Preference.name, passive_deletes=True
    )


Index("uq_users_username_lower", func.lower(User.username), unique=True)

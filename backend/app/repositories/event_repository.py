import json
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.events import CHANNEL


class EventRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def publish(self, topic: str, event: dict[str, Any]) -> None:
        """Queued in the current transaction: PostgreSQL sends it on commit, and drops it
        on rollback, so nobody hears about a message that was never saved."""
        payload = json.dumps({"topic": topic, "event": event}, separators=(",", ":"))
        self.session.execute(select(func.pg_notify(CHANNEL, payload)))

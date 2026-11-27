from collections.abc import Collection, Sequence

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Preference


class PreferenceRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def list_all(self) -> Sequence[Preference]:
        return self.session.scalars(select(Preference).order_by(func.lower(Preference.name))).all()

    def list_by_ids(self, ids: Collection[int]) -> Sequence[Preference]:
        if not ids:
            return []
        return self.session.scalars(select(Preference).where(Preference.id.in_(ids))).all()

    def add(self, preference: Preference) -> None:
        self.session.add(preference)

    def delete(self, preference: Preference) -> None:
        self.session.delete(preference)

    def count(self) -> int:
        return self.session.scalar(select(func.count()).select_from(Preference)) or 0

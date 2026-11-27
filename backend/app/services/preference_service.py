from collections.abc import Sequence

from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.models import Preference
from app.repositories.preference_repository import PreferenceRepository


class PreferenceService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.preferences = PreferenceRepository(session)

    def list_all(self) -> Sequence[Preference]:
        return self.preferences.list_all()

    def resolve(self, ids: list[int]) -> list[Preference]:
        found = list(self.preferences.list_by_ids(set(ids)))
        if len(found) != len(set(ids)):
            raise NotFoundError("preference_not_found", "One of the preferences does not exist.")
        return found

    def replace_all(self, names: list[str]) -> Sequence[Preference]:
        """Make the catalogue match `names`, keeping the ids of those that stay.

        Removing a preference also removes it from every user and group.
        """
        wanted = {name.lower(): name for name in names}
        for existing in self.preferences.list_all():
            name = wanted.pop(existing.name.lower(), None)
            if name is None:
                self.preferences.delete(existing)
            else:
                existing.name = name
        for name in wanted.values():
            self.preferences.add(Preference(name=name))
        self.session.commit()
        return self.preferences.list_all()

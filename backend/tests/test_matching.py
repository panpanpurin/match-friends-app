"""The Jaccard score computed in SQL (app/repositories/similarity.py)."""

import pytest

from app.repositories.user_repository import UserRepository
from tests.conftest import World


@pytest.mark.parametrize(
    ("mine", "theirs", "expected"),
    [
        ("ab", "ab", 1.0),
        ("ab", "bc", 1 / 3),
        ("a", "b", 0.0),
        ("", "a", 0.0),
        ("a", "", 0.0),
        ("", "", 0.0),  # empty union: must not divide by zero
        ("abcd", "a", 1 / 4),
    ],
)
def test_similarity(world: World, mine: str, theirs: str, expected: float) -> None:
    preferences = {name: world.preference(name) for name in "abcd"}
    me = world.user("carol", *(preferences[name] for name in mine))
    world.user("bob", *(preferences[name] for name in theirs))

    rows, total = UserRepository(world.session).ranked_matches(me.id, limit=10, offset=0)

    assert total == 1
    assert rows[0].score == pytest.approx(expected)

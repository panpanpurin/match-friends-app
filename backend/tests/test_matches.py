import pytest

from tests.conftest import World


def test_users_are_ranked_by_similarity(world: World) -> None:
    games, music, books = (world.preference(n) for n in ("Games", "Music", "Books"))
    me = world.user("carol", games, music)
    world.user("twin", games, music)
    half = world.user("half", games, books)
    world.user("none", books)
    world.user("root", games, music, is_admin=True)
    client = world.sign_in(me)
    client.put(f"/api/me/friends/{half.id}")

    page = client.get("/api/matches/users").json()

    assert page["total"] == 3
    matches = page["items"]
    assert [m["username"] for m in matches] == ["twin", "half", "none"]
    assert [m["score"] for m in matches] == pytest.approx([1, 1 / 3, 0])
    assert [m["is_friend"] for m in matches] == [False, True, False]


def test_new_users_do_not_match_each_other(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    world.user("bob")
    assert [m["score"] for m in client.get("/api/matches/users").json()["items"]] == [0]


def test_blocked_users_are_not_suggested(world: World) -> None:
    bob, dave, erin = world.user("bob"), world.user("dave"), world.user("erin")
    client = world.sign_in(world.user("carol"))
    client.put(f"/api/me/blocked/{bob.id}")
    # A block between two other users does not hide either of them from carol.
    world.sign_in(dave).put(f"/api/me/blocked/{erin.id}")

    page = client.get("/api/matches/users").json()

    assert [m["username"] for m in page["items"]] == ["dave", "erin"]
    assert page["total"] == 2


def test_users_who_blocked_me_are_not_suggested(world: World) -> None:
    carol = world.user("carol")
    world.sign_in(world.user("bob")).put(f"/api/me/blocked/{carol.id}")
    assert world.sign_in(carol).get("/api/matches/users").json() == {"items": [], "total": 0}


def test_user_matches_are_paginated_in_rank_order(world: World) -> None:
    games, music = world.preference("Games"), world.preference("Music")
    me = world.user("carol", games, music)
    world.user("zed", games, music)  # best score, last name: rank beats name
    for name in ("bob", "amy", "dan"):
        world.user(name, games)
    world.user("eve")
    client = world.sign_in(me)

    pages = [
        client.get("/api/matches/users", params={"limit": 2, "offset": offset}).json()
        for offset in (0, 2, 4)
    ]

    assert [page["total"] for page in pages] == [5, 5, 5]
    names = [[m["username"] for m in page["items"]] for page in pages]
    # Equal scores are ordered by name, so pages never overlap or skip anyone.
    assert names == [["zed", "amy"], ["bob", "dan"], ["eve"]]


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 101}, {"offset": -1}])
def test_match_page_size_is_validated(world: World, params: dict[str, int]) -> None:
    client = world.sign_in(world.user("carol"))
    assert client.get("/api/matches/users", params=params).status_code == 422


def test_groups_are_ranked_by_similarity(world: World) -> None:
    games, books = world.preference("Games"), world.preference("Books")
    world.group("Readers", books)
    players = world.group("Players", games)
    world.group("Empty")
    client = world.sign_in(world.user("carol", games))
    client.put(f"/api/groups/{players.id}/members/me")

    page = client.get("/api/matches/groups").json()

    assert page["total"] == 3
    assert [(m["name"], m["score"], m["is_member"]) for m in page["items"]] == [
        ("Players", 1, True),
        ("Empty", 0, False),
        ("Readers", 0, False),
    ]


def test_group_matches_are_paginated(world: World) -> None:
    games = world.preference("Games")
    for name in ("Gamma", "Alpha", "Beta"):
        world.group(name)
    world.group("Zeta", games)
    client = world.sign_in(world.user("carol", games))

    page = client.get("/api/matches/groups", params={"limit": 2, "offset": 1}).json()

    assert page["total"] == 4
    assert [m["name"] for m in page["items"]] == ["Alpha", "Beta"]

from tests.conftest import World


def usernames(response) -> list[str]:
    return [user["username"] for user in response.json()["items"]]


def test_listing_never_exposes_private_fields(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    world.user("bob")
    body = client.get("/api/users").json()
    assert body["total"] == 1
    assert body["items"][0].keys() == {"id", "username"}


def test_search_is_case_insensitive_and_paginated(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    for name in ("Anna", "annie", "bob"):
        world.user(name)

    response = client.get("/api/users", params={"search": "ANN", "limit": 1})
    assert usernames(response) == ["Anna"]
    assert response.json()["total"] == 2
    assert usernames(client.get("/api/users?search=ANN&limit=1&offset=1")) == ["annie"]


def test_search_treats_wildcards_as_text(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    world.user("bob")
    assert client.get("/api/users", params={"search": "%"}).json()["total"] == 0


def test_friends_can_be_added_twice_and_removed(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    friend = world.user("bob")
    for _ in range(2):
        assert client.put(f"/api/me/friends/{friend.id}").status_code == 204
    assert [f["username"] for f in client.get("/api/me").json()["friends"]] == ["bob"]

    client.delete(f"/api/me/friends/{friend.id}")
    assert client.get("/api/me").json()["friends"] == []


def test_invalid_friends_are_rejected(world: World) -> None:
    carol = world.user("carol")
    client = world.sign_in(carol)
    assert client.put(f"/api/me/friends/{carol.id}").json()["code"] == "cannot_target_self"
    assert client.put("/api/me/friends/999999").json()["code"] == "user_not_found"
    assert client.put("/api/me/friends/0").status_code == 422


def test_blocking_hides_both_users_and_ends_the_friendship(world: World) -> None:
    carol, bob = world.user("carol"), world.user("bob")
    as_carol, as_bob = world.sign_in(carol), world.sign_in(bob)
    as_carol.put(f"/api/me/friends/{bob.id}")
    as_bob.put(f"/api/me/friends/{carol.id}")

    assert as_carol.put(f"/api/me/blocked/{bob.id}").status_code == 204

    for client, other in ((as_carol, bob), (as_bob, carol)):
        assert usernames(client.get("/api/users")) == []
        assert client.get("/api/me").json()["friends"] == []
        assert client.put(f"/api/me/friends/{other.id}").json()["code"] == "blocked"
    assert as_bob.get("/api/me").json()["blocked"] == []

    as_carol.delete(f"/api/me/blocked/{bob.id}")
    assert usernames(as_carol.get("/api/users")) == ["bob"]


def test_admins_list_every_account(world: World) -> None:
    bob, carol = world.user("bob"), world.user("carol")
    admin = world.user("root", is_admin=True)
    as_admin = world.sign_in(admin)
    world.sign_in(bob).put(f"/api/me/blocked/{admin.id}")  # blocks do not hide anyone here

    page = as_admin.get("/api/admin/users", params={"limit": 2}).json()
    assert page["total"] == 3
    assert page["items"] == [
        {"id": bob.id, "username": "bob", "is_admin": False},
        {"id": carol.id, "username": "carol", "is_admin": False},
    ]
    rest = as_admin.get("/api/admin/users", params={"limit": 2, "offset": 2}).json()["items"]
    assert rest == [{"id": admin.id, "username": "root", "is_admin": True}]
    found = as_admin.get("/api/admin/users", params={"search": "CAR"}).json()["items"]
    assert [u["username"] for u in found] == ["carol"]

    assert world.sign_in(carol).get("/api/admin/users").json()["code"] == "admin_only"


def test_only_admins_delete_users(world: World) -> None:
    bob = world.user("bob")
    admin = world.user("root", is_admin=True)
    as_bob, as_admin = world.sign_in(bob), world.sign_in(admin)

    assert as_bob.delete(f"/api/users/{admin.id}").json()["code"] == "admin_only"
    assert as_admin.delete(f"/api/users/{admin.id}").json()["code"] == "cannot_target_self"
    assert as_admin.delete(f"/api/users/{bob.id}").status_code == 204
    assert as_bob.get("/api/me").status_code == 401


def test_deleting_a_user_removes_everything_they_own(world: World) -> None:
    games = world.preference("Games")
    carol, bob = world.user("carol"), world.user("bob", games)
    group = world.group("Players", games)
    as_carol, as_bob = world.sign_in(carol), world.sign_in(bob)
    as_admin = world.sign_in(world.user("root", is_admin=True))
    as_carol.put(f"/api/me/friends/{bob.id}")
    as_bob.put(f"/api/groups/{group.id}/members/me")
    as_bob.post(f"/api/groups/{group.id}/messages", json={"body": "hi"})
    as_bob.post(f"/api/messages/direct/{carol.id}", json={"body": "hi"})

    assert as_admin.delete(f"/api/users/{bob.id}").status_code == 204

    assert as_carol.get("/api/me").json()["friends"] == []
    assert as_carol.get("/api/messages/contacts").json() == []
    assert as_carol.get(f"/api/groups/{group.id}").json()["members"] == []

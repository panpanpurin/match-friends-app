from tests.conftest import World


def test_only_admins_create_and_delete_groups(world: World) -> None:
    group = world.group("Players")
    client = world.sign_in(world.user("carol"))
    assert client.post("/api/groups", json={"name": "Mine"}).status_code == 403
    assert client.delete(f"/api/groups/{group.id}").status_code == 403


def test_admin_creates_and_deletes_a_group(world: World) -> None:
    games = world.preference("Games")
    client = world.sign_in(world.user("root", is_admin=True))

    response = client.post("/api/groups", json={"name": "Players", "preference_ids": [games.id]})
    assert response.status_code == 201
    group = response.json()
    assert group["preferences"] == [{"id": games.id, "name": "Games"}]
    assert group["member_count"] == 0

    assert client.delete(f"/api/groups/{group['id']}").status_code == 204
    assert client.get(f"/api/groups/{group['id']}").json()["code"] == "group_not_found"


def test_group_names_are_unique_ignoring_case(world: World) -> None:
    world.group("Players")
    client = world.sign_in(world.user("root", is_admin=True))
    response = client.post("/api/groups", json={"name": "PLAYERS"})
    assert response.status_code == 409
    assert response.json()["code"] == "group_name_taken"


def test_join_and_leave(world: World) -> None:
    group = world.group("Players")
    client = world.sign_in(world.user("carol"))

    for _ in range(2):  # joining twice is harmless
        assert client.put(f"/api/groups/{group.id}/members/me").status_code == 204
    detail = client.get(f"/api/groups/{group.id}").json()
    assert detail["is_member"] is True
    assert detail["member_count"] == 1
    assert [m["username"] for m in detail["members"]] == ["carol"]
    assert [g["name"] for g in client.get("/api/me").json()["groups"]] == ["Players"]


def test_group_survives_losing_its_last_member(world: World) -> None:
    group = world.group("Players")
    client = world.sign_in(world.user("carol"))
    client.put(f"/api/groups/{group.id}/members/me")
    assert client.delete(f"/api/groups/{group.id}/members/me").status_code == 204

    items = client.get("/api/groups").json()["items"]
    assert [(g["name"], g["member_count"], g["is_member"]) for g in items] == [
        ("Players", 0, False)
    ]
    assert client.put(f"/api/groups/{group.id}/members/me").status_code == 204


def test_search_by_name_and_preference(world: World) -> None:
    games, books = world.preference("Games"), world.preference("Books")
    world.group("Players", games)
    world.group("Readers", books)
    client = world.sign_in(world.user("carol"))

    def names(**params) -> list[str]:
        return [g["name"] for g in client.get("/api/groups", params=params).json()["items"]]

    assert names() == ["Players", "Readers"]
    assert names(search="read") == ["Readers"]
    assert names(preference_id=games.id) == ["Players"]
    assert names(search="read", preference_id=games.id) == []


def test_unknown_group(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    assert client.put("/api/groups/999999/members/me").status_code == 404

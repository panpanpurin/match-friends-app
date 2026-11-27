from tests.conftest import World


def test_user_selects_preferences(world: World) -> None:
    games, music = world.preference("Games"), world.preference("Music")
    client = world.sign_in(world.user("carol", games))

    response = client.put("/api/me/preferences", json={"preference_ids": [music.id, music.id]})

    assert response.status_code == 204
    assert [p["name"] for p in client.get("/api/me").json()["preferences"]] == ["Music"]
    client.put("/api/me/preferences", json={"preference_ids": []})
    assert client.get("/api/me").json()["preferences"] == []


def test_unknown_preferences_are_rejected(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    response = client.put("/api/me/preferences", json={"preference_ids": [999999]})
    assert response.status_code == 404
    assert response.json()["code"] == "preference_not_found"


def test_only_admins_replace_the_catalogue(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    assert client.put("/api/preferences", json={"names": ["Games"]}).status_code == 403


def test_replacing_keeps_ids_and_drops_removed_preferences(world: World) -> None:
    games, music = world.preference("games"), world.preference("Music")
    as_carol = world.sign_in(world.user("carol", games, music))
    as_admin = world.sign_in(world.user("root", is_admin=True))

    response = as_admin.put("/api/preferences", json={"names": [" Games ", "Books", "books"]})

    assert response.status_code == 200
    by_name = {p["name"]: p["id"] for p in response.json()}
    assert by_name.keys() == {"Games", "books"}
    assert by_name["Games"] == games.id
    assert [p["name"] for p in as_carol.get("/api/me").json()["preferences"]] == ["Games"]


def test_blank_names_are_rejected(world: World) -> None:
    client = world.sign_in(world.user("root", is_admin=True))
    assert client.put("/api/preferences", json={"names": ["  "]}).status_code == 422

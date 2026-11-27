from tests.conftest import World


def bodies(response) -> list[str]:
    assert response.status_code == 200
    return [message["body"] for message in response.json()]


def test_conversation_is_shared_and_private(world: World) -> None:
    carol, bob, eve = world.user("carol"), world.user("bob"), world.user("eve")
    as_carol, as_bob, as_eve = (world.sign_in(u) for u in (carol, bob, eve))

    sent = as_carol.post(f"/api/messages/direct/{bob.id}", json={"body": " hello "})
    as_bob.post(f"/api/messages/direct/{carol.id}", json={"body": "hi!"})

    assert sent.status_code == 201
    assert sent.json()["sender_id"] == carol.id
    assert bodies(as_carol.get(f"/api/messages/direct/{bob.id}")) == ["hello", "hi!"]
    assert bodies(as_bob.get(f"/api/messages/direct/{carol.id}")) == ["hello", "hi!"]
    assert bodies(as_eve.get(f"/api/messages/direct/{carol.id}")) == []


def test_history_returns_the_latest_messages(world: World) -> None:
    carol, bob = world.user("carol"), world.user("bob")
    client = world.sign_in(carol)
    sent = [
        client.post(f"/api/messages/direct/{bob.id}", json={"body": str(n)}).json()
        for n in range(4)
    ]
    url = f"/api/messages/direct/{bob.id}"
    assert bodies(client.get(url, params={"limit": 2})) == ["2", "3"]
    older = client.get(url, params={"limit": 2, "before_id": sent[2]["id"]})
    assert bodies(older) == ["0", "1"]


def test_contacts_are_friends_and_people_who_wrote(world: World) -> None:
    carol, friend, stranger = world.user("carol"), world.user("friend"), world.user("stranger")
    world.user("unrelated")
    as_carol, as_stranger = world.sign_in(carol), world.sign_in(stranger)
    as_carol.put(f"/api/me/friends/{friend.id}")
    as_stranger.post(f"/api/messages/direct/{carol.id}", json={"body": "hey"})

    def contacts() -> list[str]:
        return [u["username"] for u in as_carol.get("/api/messages/contacts").json()]

    assert contacts() == ["friend", "stranger"]
    as_carol.put(f"/api/me/blocked/{stranger.id}")
    assert contacts() == ["friend"]
    response = as_stranger.post(f"/api/messages/direct/{carol.id}", json={"body": "hey"})
    assert response.json()["code"] == "blocked"


def test_invalid_messages_are_rejected(world: World) -> None:
    carol, bob = world.user("carol"), world.user("bob")
    client = world.sign_in(carol)
    url = f"/api/messages/direct/{bob.id}"
    assert client.post(url, json={"body": "   "}).status_code == 422
    assert client.post(url, json={"body": "x" * 2001}).status_code == 422
    assert client.post(f"/api/messages/direct/{carol.id}", json={"body": "me"}).status_code == 400
    assert client.post("/api/messages/direct/999999", json={"body": "hi"}).status_code == 404


def test_group_messages_are_for_members_only(world: World) -> None:
    group = world.group("Players")
    member, outsider = world.user("member"), world.user("outsider")
    as_member, as_outsider = world.sign_in(member), world.sign_in(outsider)
    url = f"/api/groups/{group.id}/messages"
    as_member.put(f"/api/groups/{group.id}/members/me")

    assert as_member.post(url, json={"body": "hello"}).json()["sender"]["username"] == "member"
    assert bodies(as_member.get(url)) == ["hello"]
    assert as_outsider.get(url).json()["code"] == "not_a_member"
    assert as_outsider.post(url, json={"body": "hello"}).status_code == 403


def test_blocked_people_are_hidden_in_group_chat(world: World) -> None:
    group = world.group("Players")
    carol, bob = world.user("carol"), world.user("bob")
    as_carol, as_bob = world.sign_in(carol), world.sign_in(bob)
    url = f"/api/groups/{group.id}/messages"
    for client, body in ((as_carol, "from carol"), (as_bob, "from bob")):
        client.put(f"/api/groups/{group.id}/members/me")
        client.post(url, json={"body": body})

    as_carol.put(f"/api/me/blocked/{bob.id}")

    assert bodies(as_carol.get(url)) == ["from carol"]
    assert bodies(as_bob.get(url)) == ["from carol", "from bob"]


def test_report_is_admin_only_and_counts_records(world: World) -> None:
    carol = world.user("carol", world.preference("Games"))
    root = world.user("root", is_admin=True)
    world.group("Players")
    as_carol, as_root = world.sign_in(carol), world.sign_in(root)
    as_carol.post(f"/api/messages/direct/{root.id}", json={"body": "hi"})

    assert as_carol.get("/api/admin/report").status_code == 403
    assert as_root.get("/api/admin/report").json() == {
        "users": 2,
        "preferences": 1,
        "groups": 1,
        "direct_messages": 1,
    }

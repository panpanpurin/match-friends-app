from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.core.security import create_access_token, expiry_in
from tests.conftest import PASSWORD, World


def register(client: TestClient, username: str = "carol", password: str = PASSWORD, **extra):
    return client.post(
        "/api/auth/register", json={"username": username, "password": password, **extra}
    )


def test_register_signs_in_with_an_empty_profile(client: TestClient) -> None:
    response = register(client)
    assert response.status_code == 201
    assert response.json().keys() == {"id", "username"}

    me = client.get("/api/me").json()
    assert me["username"] == "carol"
    assert me["preferences"] == me["friends"] == me["groups"] == me["blocked"] == []


def test_register_cannot_grant_admin(client: TestClient) -> None:
    register(client, is_admin=True, admin=1)
    assert client.get("/api/me").json()["is_admin"] is False


def test_session_cookie_is_not_readable_by_scripts(client: TestClient) -> None:
    cookie = register(client).headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=lax" in cookie


def test_username_is_unique_ignoring_case(client: TestClient) -> None:
    register(client, "Carol")
    response = register(client, "cAROL")
    assert response.status_code == 409
    assert response.json()["code"] == "username_taken"


@pytest.mark.parametrize(
    ("username", "password"),
    [("ab", PASSWORD), ("has space", PASSWORD), ("carol", "short"), ("a" * 31, PASSWORD)],
)
def test_register_validates_input(client: TestClient, username: str, password: str) -> None:
    assert register(client, username, password).status_code == 422


def test_login_does_not_reveal_whether_the_user_exists(client: TestClient, world: World) -> None:
    world.user("carol")
    wrong_password = client.post(
        "/api/auth/login", json={"username": "carol", "password": "wrong-password"}
    )
    unknown_user = client.post(
        "/api/auth/login", json={"username": "nobody", "password": "wrong-password"}
    )
    assert wrong_password.status_code == unknown_user.status_code == 401
    assert wrong_password.json() == unknown_user.json()


def test_logout_ends_the_session(client: TestClient) -> None:
    register(client)
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/me").status_code == 401


def test_logout_revokes_the_token_on_the_server(world: World) -> None:
    """A copied cookie must stop working too, not just the one the browser deleted."""
    user = world.user("carol")
    client, thief = world.sign_in(user), world.make_client()
    thief.cookies.set("atlax_session", client.cookies["atlax_session"])
    assert thief.get("/api/me").status_code == 200

    client.post("/api/auth/logout")

    assert thief.get("/api/me").status_code == 401


def test_logout_only_ends_this_browser(world: World) -> None:
    user = world.user("carol")
    here, elsewhere = world.sign_in(user), world.sign_in(user)
    here.post("/api/auth/logout")
    assert elsewhere.get("/api/me").status_code == 200


def test_logout_without_a_session_still_succeeds(client: TestClient) -> None:
    assert client.post("/api/auth/logout").status_code == 204
    client.cookies.set("atlax_session", "not-a-token")
    assert client.post("/api/auth/logout").status_code == 204


def test_tokens_without_a_session_are_rejected(world: World) -> None:
    """Tokens issued before sessions were stored on the server have no session id."""
    user = world.user("carol")
    client = world.make_client()
    client.cookies.set("atlax_session", create_access_token(user.id, 0, expires_at=expiry_in(60)))
    assert client.get("/api/me").status_code == 401


def test_signing_out_other_devices_keeps_this_one(world: World) -> None:
    user = world.user("carol")
    here, elsewhere = world.sign_in(user), world.sign_in(user)

    assert here.post("/api/auth/logout-others").status_code == 204

    assert here.get("/api/me").status_code == 200
    assert elsewhere.get("/api/me").status_code == 401


def test_signing_out_other_devices_requires_a_session(client: TestClient) -> None:
    assert client.post("/api/auth/logout-others").status_code == 401


def test_sign_up_is_limited_per_address(make_client: Callable[..., TestClient]) -> None:
    limit = get_settings().signup_attempts_per_address
    client = make_client("203.0.113.7")
    for number in range(limit):
        assert register(client, f"user{number}").status_code == 201

    blocked = register(client, "onetoomany")

    assert blocked.status_code == 429
    assert blocked.json()["code"] == "too_many_signups"
    assert int(blocked.headers["retry-after"]) > 0
    assert register(make_client("203.0.113.8"), "elsewhere").status_code == 201


def test_failed_sign_ups_count_towards_the_limit(make_client: Callable[..., TestClient]) -> None:
    client = make_client("203.0.113.9")
    register(client, "carol")
    for _ in range(get_settings().signup_attempts_per_address - 1):
        assert register(client, "carol").status_code == 409
    assert register(client, "dave").status_code == 429


def test_tampered_token_is_rejected(client: TestClient) -> None:
    client.cookies.set("atlax_session", "not-a-token")
    assert client.get("/api/me").status_code == 401


def test_nul_bytes_are_rejected_instead_of_crashing(client: TestClient) -> None:
    response = client.post("/api/auth/login", json={"username": "a\x00b", "password": "x"})
    assert response.status_code == 422


@pytest.mark.parametrize(
    "path",
    [
        "/api/me",
        "/api/users",
        "/api/preferences",
        "/api/groups",
        "/api/matches/users",
        "/api/matches/groups",
        "/api/messages/contacts",
        "/api/messages/direct/1",
        "/api/groups/1/messages",
        "/api/admin/report",
    ],
)
def test_reading_requires_authentication(client: TestClient, path: str) -> None:
    response = client.get(path)
    assert response.status_code == 401
    assert response.json()["code"] == "not_authenticated"


def test_password_change_requires_the_current_password(world: World) -> None:
    client = world.sign_in(world.user("carol"))
    response = client.put(
        "/api/me/password",
        json={"current_password": "wrong-password", "new_password": "brand-new-pass"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "wrong_password"


def test_password_change_signs_out_other_sessions(world: World) -> None:
    user = world.user("carol")
    here, elsewhere = world.sign_in(user), world.sign_in(user)

    response = here.put(
        "/api/me/password", json={"current_password": PASSWORD, "new_password": "brand-new-pass"}
    )

    assert response.status_code == 204
    assert here.get("/api/me").status_code == 200
    assert elsewhere.get("/api/me").status_code == 401
    credentials = {"username": "carol", "password": "brand-new-pass"}
    assert elsewhere.post("/api/auth/login", json=credentials).status_code == 200

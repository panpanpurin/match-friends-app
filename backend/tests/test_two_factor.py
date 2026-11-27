import time
import uuid

import pyotp
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import TWO_FACTOR_TOKEN, create_access_token, expiry_in
from app.models import User
from app.services.two_factor_service import matching_step, normalize_code
from tests.conftest import PASSWORD, World

settings = get_settings()


def code_for(secret: str, steps_ahead: int = 0) -> str:
    totp = pyotp.TOTP(secret)
    return totp.generate_otp(int(time.time() // 30) + steps_ahead)


def turn_on(client: TestClient) -> tuple[str, list[str]]:
    """Runs the setup from the profile and returns the secret and recovery codes."""
    setup = client.post("/api/me/two-factor/setup", json={"password": PASSWORD})
    assert setup.status_code == 200
    secret = setup.json()["secret"]
    enable = client.post("/api/me/two-factor/enable", json={"code": code_for(secret)})
    assert enable.status_code == 200
    return secret, enable.json()["recovery_codes"]


def login(client: TestClient, user: User):
    return client.post("/api/auth/login", json={"username": user.username, "password": PASSWORD})


def second_step(client: TestClient, code: str):
    return client.post("/api/auth/login/two-factor", json={"code": code})


@pytest.fixture
def carol(world: World) -> User:
    return world.user("carol")


def test_setup_gives_a_secret_an_app_link_and_a_qr_code(world: World, carol: User) -> None:
    client = world.sign_in(carol)
    data = client.post("/api/me/two-factor/setup", json={"password": PASSWORD}).json()

    assert data["otpauth_uri"].startswith("otpauth://totp/Atlax:carol?secret=")
    assert data["qr_svg"].startswith("<svg")
    # Not on until a code confirms the app was set up.
    assert client.get("/api/me").json()["two_factor_enabled"] is False
    assert login(world.make_client(), carol).json()["two_factor_required"] is False


def test_setup_needs_the_password(world: World, carol: User) -> None:
    client = world.sign_in(carol)
    response = client.post("/api/me/two-factor/setup", json={"password": "wrong-password"})
    assert response.status_code == 403
    assert response.json()["code"] == "wrong_password"


def test_enable_needs_a_valid_app_code(world: World, carol: User) -> None:
    client = world.sign_in(carol)
    assert client.post("/api/me/two-factor/enable", json={"code": "123456"}).json()["code"] == (
        "two_factor_setup_required"
    )
    client.post("/api/me/two-factor/setup", json={"password": PASSWORD})
    response = client.post("/api/me/two-factor/enable", json={"code": "000000"})
    assert response.json()["code"] == "invalid_two_factor_code"
    assert client.get("/api/me").json()["two_factor_enabled"] is False


def test_enable_returns_recovery_codes_and_ends_other_sessions(world: World, carol: User) -> None:
    other_device = world.sign_in(carol)
    client = world.sign_in(carol)
    _, codes = turn_on(client)

    assert len(codes) == len(set(codes)) == 10
    me = client.get("/api/me").json()
    assert me["two_factor_enabled"] is True
    assert me["recovery_codes_left"] == 10
    assert other_device.get("/api/me").status_code == 401


def test_login_asks_for_the_code_before_signing_in(world: World, carol: User) -> None:
    secret, _ = turn_on(world.sign_in(carol))
    client = world.make_client()

    response = login(client, carol)
    assert response.status_code == 200
    assert response.json() == {"two_factor_required": True, "user": None}
    assert client.get("/api/me").status_code == 401  # the password alone is not enough

    response = second_step(client, code_for(secret, steps_ahead=1))  # small clock drift is fine
    assert response.status_code == 200
    assert response.json()["username"] == "carol"
    assert client.get("/api/me").status_code == 200


def test_a_code_cannot_be_used_twice(world: World, carol: User) -> None:
    secret, _ = turn_on(world.sign_in(carol))
    code = code_for(secret, steps_ahead=1)  # newer than the code used to enable
    first, second = world.make_client(), world.make_client()
    login(first, carol)
    login(second, carol)

    assert second_step(first, code).status_code == 200
    response = second_step(second, code)
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_two_factor_code"


def test_recovery_codes_work_once(world: World, carol: User) -> None:
    _, codes = turn_on(world.sign_in(carol))
    client = world.make_client()
    login(client, carol)

    typed = codes[0].lower().replace("-", " ")  # forgiving about how it is typed
    assert second_step(client, typed).status_code == 200
    assert client.get("/api/me").json()["recovery_codes_left"] == 9

    again = world.make_client()
    login(again, carol)
    assert second_step(again, codes[0]).status_code == 400


def test_the_second_step_needs_the_password_step_first(world: World, carol: User) -> None:
    secret, _ = turn_on(world.sign_in(carol))
    response = second_step(world.make_client(), code_for(secret))
    assert response.status_code == 401
    assert response.json()["code"] == "two_factor_expired"


def test_tokens_of_one_kind_are_not_accepted_as_the_other(world: World, carol: User) -> None:
    turn_on(world.sign_in(carol))
    client = world.make_client()
    login(client, carol)
    half_signed_in = client.cookies.get("atlax_two_factor")
    assert half_signed_in

    client.cookies.set("atlax_session", half_signed_in)
    assert client.get("/api/me").status_code == 401

    session_token = create_access_token(
        carol.id, carol.token_version, expires_at=expiry_in(60), session_id=uuid.uuid4()
    )
    other = world.make_client()
    other.cookies.set("atlax_two_factor", session_token, path="/api/auth")
    assert second_step(other, "123456").json()["code"] == "two_factor_expired"


def test_an_expired_second_step_is_refused(world: World, carol: User, session: Session) -> None:
    secret, _ = turn_on(world.sign_in(carol))
    session.refresh(carol)
    expired = create_access_token(
        carol.id, carol.token_version, TWO_FACTOR_TOKEN, expires_at=expiry_in(-1)
    )
    client = world.make_client()
    client.cookies.set("atlax_two_factor", expired, path="/api/auth")
    assert second_step(client, code_for(secret, 1)).json()["code"] == "two_factor_expired"


def test_wrong_codes_are_limited_even_from_many_addresses(world: World, carol: User) -> None:
    secret, _ = turn_on(world.sign_in(carol))
    for number in range(settings.two_factor_attempts):
        client = world.make_client(f"203.0.113.{number + 1}")
        login(client, carol)
        assert second_step(client, "000000").status_code == 400

    client = world.make_client("198.51.100.1")
    login(client, carol)
    response = second_step(client, code_for(secret, 1))
    assert response.status_code == 429
    assert response.json()["code"] == "too_many_attempts"


def test_a_right_code_clears_previous_wrong_codes(world: World, carol: User) -> None:
    secret, _ = turn_on(world.sign_in(carol))
    client = world.make_client()
    login(client, carol)
    for _ in range(settings.two_factor_attempts - 1):
        second_step(client, "000000")
    assert second_step(client, code_for(secret, 1)).status_code == 200

    client = world.make_client()
    login(client, carol)
    for _ in range(settings.two_factor_attempts - 1):
        assert second_step(client, "000000").status_code == 400


def test_disable_needs_password_and_code(world: World, carol: User) -> None:
    client = world.sign_in(carol)
    secret, _ = turn_on(client)
    url = "/api/me/two-factor/disable"

    wrong_password = client.post(url, json={"password": "wrong-password", "code": "000000"})
    assert wrong_password.json()["code"] == "wrong_password"
    wrong_code = client.post(url, json={"password": PASSWORD, "code": "000000"})
    assert wrong_code.json()["code"] == "invalid_two_factor_code"

    response = client.post(url, json={"password": PASSWORD, "code": code_for(secret, 1)})
    assert response.status_code == 204
    assert client.get("/api/me").json()["two_factor_enabled"] is False
    assert login(world.make_client(), carol).json()["two_factor_required"] is False


def test_new_recovery_codes_replace_the_old_ones(world: World, carol: User) -> None:
    client = world.sign_in(carol)
    secret, old = turn_on(client)
    response = client.post("/api/me/two-factor/recovery-codes", json={"code": code_for(secret, 1)})
    new = response.json()["recovery_codes"]
    assert len(new) == 10
    assert not set(new) & set(old)

    other = world.make_client()
    login(other, carol)
    assert second_step(other, old[0]).status_code == 400
    assert second_step(other, new[0]).status_code == 200


def test_cannot_turn_on_twice_or_off_when_off(world: World, carol: User) -> None:
    client = world.sign_in(carol)
    response = client.post(
        "/api/me/two-factor/disable", json={"password": PASSWORD, "code": "000000"}
    )
    assert response.json()["code"] == "two_factor_not_enabled"
    turn_on(client)
    response = client.post("/api/me/two-factor/setup", json={"password": PASSWORD})
    assert response.json()["code"] == "two_factor_already_enabled"


def test_password_change_cancels_a_pending_second_step(world: World, carol: User) -> None:
    owner = world.sign_in(carol)
    secret, _ = turn_on(owner)
    attacker = world.make_client()
    login(attacker, carol)

    owner.put(
        "/api/me/password", json={"current_password": PASSWORD, "new_password": "new-password-1"}
    )
    assert second_step(attacker, code_for(secret, 1)).json()["code"] == "two_factor_expired"


def test_matching_step_allows_one_step_of_drift() -> None:
    secret = pyotp.random_base32()
    now = 1_800_000_000.0
    step = int(now // 30)
    totp = pyotp.TOTP(secret)
    assert matching_step(secret, totp.generate_otp(step - 1), None, now) == step - 1
    assert matching_step(secret, totp.generate_otp(step + 1), None, now) == step + 1
    assert matching_step(secret, totp.generate_otp(step + 2), None, now) is None
    assert matching_step(secret, totp.generate_otp(step), step, now) is None


def test_normalize_code() -> None:
    assert normalize_code(" abcde-fghjk ") == "ABCDEFGHJK"
    assert normalize_code("123 456") == "123456"

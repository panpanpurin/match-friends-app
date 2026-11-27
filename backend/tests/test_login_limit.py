from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import LoginThrottle
from app.services.login_limiter import network_of
from tests.conftest import PASSWORD, World

settings = get_settings()


def attempt(client: TestClient, username: str, password: str = "wrong-password"):
    return client.post("/api/auth/login", json={"username": username, "password": password})


def fail_until_blocked(client: TestClient, username: str) -> None:
    for _ in range(settings.login_attempts_per_account):
        assert attempt(client, username).status_code == 401


def test_too_many_failures_block_even_the_right_password(client: TestClient, world: World) -> None:
    world.user("carol")
    fail_until_blocked(client, "carol")

    response = attempt(client, "CAROL", PASSWORD)  # case must not bypass the limit

    assert response.status_code == 429
    assert response.json()["code"] == "too_many_attempts"
    assert 0 < int(response.headers["retry-after"]) <= settings.login_window_minutes * 60


def test_other_accounts_are_not_affected(client: TestClient, world: World) -> None:
    world.user("carol")
    world.user("bob")
    fail_until_blocked(client, "carol")
    assert attempt(client, "bob", PASSWORD).status_code == 200


def test_other_addresses_are_not_affected(client: TestClient, world: World, make_client) -> None:
    world.user("carol")
    fail_until_blocked(client, "carol")
    assert attempt(make_client("203.0.113.7"), "carol", PASSWORD).status_code == 200


def test_unknown_accounts_are_limited_too(client: TestClient) -> None:
    fail_until_blocked(client, "nobody")
    assert attempt(client, "nobody").status_code == 429


def test_success_clears_previous_failures(client: TestClient, world: World) -> None:
    world.user("carol")
    for _ in range(3):
        for _ in range(settings.login_attempts_per_account - 1):
            assert attempt(client, "carol").status_code == 401
        assert attempt(client, "carol", PASSWORD).status_code == 200


def test_guessing_many_accounts_from_one_address_is_blocked(client: TestClient) -> None:
    for number in range(settings.login_attempts_per_address):
        assert attempt(client, f"user{number}").status_code == 401
    assert attempt(client, "another").status_code == 429


def test_the_limit_ends_with_the_window(client: TestClient, world: World, session: Session) -> None:
    world.user("carol")
    fail_until_blocked(client, "carol")
    assert attempt(client, "carol", PASSWORD).status_code == 429

    age = timedelta(minutes=settings.login_window_minutes)
    session.execute(update(LoginThrottle).values(window_started_at=func.now() - age))
    session.commit()

    assert attempt(client, "carol", PASSWORD).status_code == 200


def test_expired_records_are_deleted(client: TestClient, session: Session) -> None:
    attempt(client, "old")
    age = timedelta(minutes=settings.login_window_minutes)
    session.execute(update(LoginThrottle).values(window_started_at=func.now() - age))
    session.commit()
    attempt(client, "new")
    keys = session.scalars(select(LoginThrottle.key)).all()
    assert not [key for key in keys if key.endswith(":old")]


@pytest.mark.parametrize(
    ("address", "expected"),
    [
        ("203.0.113.7", "203.0.113.7"),
        ("::ffff:203.0.113.7", "203.0.113.7"),
        ("2001:db8:1:2:3:4:5:6", "2001:0db8:0001:0002::/64"),
        ("unknown", "unknown"),
    ],
)
def test_network_of(address: str, expected: str) -> None:
    assert network_of(address) == expected

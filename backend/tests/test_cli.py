import sys

import pytest
from sqlalchemy import Connection, func, select
from sqlalchemy.orm import Session

from app import cli
from app.core.security import verify_password
from app.models import Group, User
from app.repositories.user_repository import UserRepository
from tests.conftest import World


@pytest.fixture
def run(connection: Connection, monkeypatch: pytest.MonkeyPatch):
    """Runs the command line as typed, on the test database."""
    monkeypatch.setattr(cli, "get_engine", lambda: connection)

    def run_command(*args: str) -> None:
        monkeypatch.setattr(sys, "argv", ["app.cli", *args])
        cli.main()

    return run_command


def test_create_admin(run, session: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ADMIN_PASSWORD", "admin-password")
    run("create-admin", "boss")
    admin = UserRepository(session).get_by_username("boss")
    assert admin is not None
    assert admin.is_admin
    assert verify_password("admin-password", admin.password_hash)


def test_create_admin_validates_input(run, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ADMIN_PASSWORD", "short")
    with pytest.raises(SystemExit) as exit_info:
        run("create-admin", "boss")
    assert "at least 8 characters" in str(exit_info.value.code)


def test_create_admin_refuses_a_taken_name(
    run, world: World, monkeypatch: pytest.MonkeyPatch
) -> None:
    world.user("boss")
    monkeypatch.setenv("ADMIN_PASSWORD", "admin-password")
    with pytest.raises(SystemExit) as exit_info:
        run("create-admin", "BOSS")
    assert exit_info.value.code == "That username is already taken."


def test_reset_two_factor(run, world: World, session: Session) -> None:
    user = world.user("carol")
    user.totp_enabled = True
    user.totp_secret = "A" * 32
    user.recovery_code_hashes = ["x" * 64]
    session.commit()
    version = user.token_version

    run("reset-two-factor", "CAROL")

    session.refresh(user)
    assert not user.totp_enabled
    assert user.totp_secret is None
    assert user.recovery_code_hashes == []
    assert user.token_version == version + 1  # signs out every session


def test_reset_two_factor_of_unknown_user(run) -> None:
    with pytest.raises(SystemExit) as exit_info:
        run("reset-two-factor", "nobody")
    assert exit_info.value.code == "No user named 'nobody'."


def test_seed_creates_demo_data_once(run, session: Session, capsys) -> None:
    run("seed")
    users = session.scalars(select(User.username).order_by(User.username)).all()
    assert users == ["admin", "alice", "bob", "carol", "dave"]
    assert session.scalar(select(func.count()).select_from(Group)) == len(cli.DEMO_GROUPS)

    run("seed")
    assert "nothing to seed" in capsys.readouterr().out
    assert session.scalar(select(func.count()).select_from(User)) == len(users)


def test_seed_refuses_production(run, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(cli.get_settings(), "environment", "production")
    with pytest.raises(SystemExit) as exit_info:
        run("seed")
    assert "production" in str(exit_info.value.code)

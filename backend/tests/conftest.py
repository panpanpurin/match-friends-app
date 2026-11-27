"""Tests run on a separate PostgreSQL database; each test is rolled back when it ends."""

from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Connection, Engine, create_engine, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_session
from app.main import create_app
from app.models import Group, Preference, User
from app.services.auth_service import AuthService

TEST_DATABASE = "atlax_test"
PASSWORD = "correct-horse"


@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    settings = get_settings()
    admin_engine = create_engine(
        settings.database_url(), isolation_level="AUTOCOMMIT", connect_args={"connect_timeout": 5}
    )
    with admin_engine.connect() as connection:
        connection.execute(text(f"DROP DATABASE IF EXISTS {TEST_DATABASE} WITH (FORCE)"))
        connection.execute(text(f"CREATE DATABASE {TEST_DATABASE}"))
    admin_engine.dispose()

    url = settings.database_url(TEST_DATABASE)
    config = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    config.attributes["database_url"] = url
    command.upgrade(config, "head")

    test_engine = create_engine(url)
    yield test_engine
    test_engine.dispose()


@pytest.fixture
def connection(engine: Engine) -> Iterator[Connection]:
    with engine.connect() as connection:
        transaction = connection.begin()
        yield connection
        transaction.rollback()


@pytest.fixture
def session(connection: Connection) -> Iterator[Session]:
    with new_session(connection) as session:
        yield session


def new_session(connection: Connection) -> Session:
    return Session(connection, expire_on_commit=False, join_transaction_mode="create_savepoint")


@pytest.fixture
def make_client(connection: Connection) -> Callable[[], TestClient]:
    app = create_app()

    def override() -> Iterator[Session]:
        with new_session(connection) as session:
            yield session

    app.dependency_overrides[get_session] = override
    return lambda address="testclient": TestClient(app, client=(address, 50000))


@pytest.fixture
def client(make_client: Callable[[], TestClient]) -> TestClient:
    return make_client()


class World:
    """Shortcuts for building data and signed-in clients."""

    def __init__(self, session: Session, make_client: Callable[[], TestClient]) -> None:
        self.session = session
        self.make_client = make_client

    def preference(self, name: str) -> Preference:
        preference = Preference(name=name)
        self.session.add(preference)
        self.session.commit()
        return preference

    def user(self, username: str, *liked: Preference, is_admin: bool = False) -> User:
        user = AuthService(self.session).register(username, PASSWORD, is_admin=is_admin)
        user.preferences = list(liked)
        self.session.commit()
        return user

    def group(self, name: str, *topics: Preference) -> Group:
        group = Group(name=name, preferences=list(topics))
        self.session.add(group)
        self.session.commit()
        return group

    def sign_in(self, user: User) -> TestClient:
        client = self.make_client()
        response = client.post(
            "/api/auth/login", json={"username": user.username, "password": PASSWORD}
        )
        assert response.status_code == 200
        return client


@pytest.fixture
def world(session: Session, make_client: Callable[[], TestClient]) -> World:
    return World(session, make_client)

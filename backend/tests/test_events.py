"""Live updates: the broker, the event stream, and the real LISTEN/NOTIFY round trip."""

import asyncio
import json
import threading
import time
from collections.abc import Callable, Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, delete, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.events import APP_NAME, EventBroker, group_topic, user_topic
from app.models import User
from app.repositories.event_repository import EventRepository
from app.services.auth_service import AuthService
from app.services.message_service import MessageService
from tests.conftest import PASSWORD, World


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


async def next_event(queue: asyncio.Queue, seconds: float = 5) -> dict:
    return await asyncio.wait_for(queue.get(), seconds)


# The broker on its own


@pytest.mark.anyio
async def test_events_reach_only_subscribers_of_their_topic() -> None:
    broker = EventBroker()
    carol = broker.subscribe([user_topic(1), group_topic(7)])
    bob = broker.subscribe([user_topic(2)])

    broker.dispatch(group_topic(7), {"type": "group", "group_id": 7})

    assert await next_event(carol.queue) == {"type": "group", "group_id": 7}
    await asyncio.sleep(0.05)
    assert bob.queue.empty()


@pytest.mark.anyio
async def test_unsubscribed_streams_get_nothing() -> None:
    broker = EventBroker()
    subscription = broker.subscribe([user_topic(1)])
    broker.unsubscribe(subscription)

    broker.dispatch(user_topic(1), {"type": "direct", "user_id": 2})

    await asyncio.sleep(0.05)
    assert subscription.queue.empty()
    assert broker.subscriber_count() == 0


@pytest.mark.anyio
async def test_events_from_other_threads_are_delivered() -> None:
    broker = EventBroker()
    subscription = broker.subscribe([user_topic(1)])
    thread = threading.Thread(target=broker.dispatch, args=(user_topic(1), {"type": "x"}))
    thread.start()
    thread.join()
    assert await next_event(subscription.queue) == {"type": "x"}


@pytest.mark.anyio
async def test_malformed_notifications_are_ignored() -> None:
    broker = EventBroker()
    subscription = broker.subscribe([user_topic(1)])
    for payload in ("not json", "[]", '{"topic": "user:1"}'):
        broker._handle(payload)
    broker._handle(json.dumps({"topic": "user:1", "event": {"type": "ok"}}))
    assert await next_event(subscription.queue) == {"type": "ok"}


# The stream endpoint


@pytest.fixture
def short_streams(monkeypatch: pytest.MonkeyPatch) -> None:
    """The test client returns a response only once it ends, so streams must end fast."""
    monkeypatch.setattr(get_settings(), "events_max_seconds", 0.6)
    monkeypatch.setattr(get_settings(), "events_heartbeat_seconds", 0.2)


def frames(body: str) -> list[dict]:
    return [json.loads(line[6:]) for line in body.splitlines() if line.startswith("data: ")]


def dispatch_once_subscribed(client: TestClient, topic: str, event: dict) -> threading.Thread:
    broker: EventBroker = client.app.state.broker  # type: ignore[attr-defined]

    def run() -> None:
        deadline = time.monotonic() + 5
        while broker.subscriber_count() == 0 and time.monotonic() < deadline:
            time.sleep(0.01)
        broker.dispatch(topic, event)

    thread = threading.Thread(target=run)
    thread.start()
    return thread


def test_the_stream_needs_a_session(client: TestClient) -> None:
    response = client.get("/api/events")
    assert response.status_code == 401
    assert response.json()["code"] == "not_authenticated"


@pytest.mark.usefixtures("short_streams")
def test_the_stream_starts_with_ready_and_keeps_alive(world: World) -> None:
    client = world.sign_in(world.user("carol"))

    response = client.get("/api/events")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    assert response.text.startswith("retry: 3000\n")
    assert frames(response.text)[0] == {"type": "ready"}
    assert ": ping" in response.text


@pytest.mark.usefixtures("short_streams")
def test_the_stream_forwards_the_users_events(world: World) -> None:
    carol = world.user("carol")
    client = world.sign_in(carol)
    event = {"type": "direct", "user_id": 99}
    thread = dispatch_once_subscribed(client, user_topic(carol.id), event)

    response = client.get("/api/events")
    thread.join()

    assert frames(response.text) == [{"type": "ready"}, event]


@pytest.mark.usefixtures("short_streams")
def test_the_stream_listens_to_joined_groups_only(world: World) -> None:
    carol = world.user("carol")
    joined, other = world.group("Joined"), world.group("Other")
    client = world.sign_in(carol)
    client.put(f"/api/groups/{joined.id}/members/me")

    for group, expected in ((other, []), (joined, [{"type": "group", "group_id": joined.id}])):
        event = {"type": "group", "group_id": group.id}
        thread = dispatch_once_subscribed(client, group_topic(group.id), event)
        response = client.get("/api/events")
        thread.join()
        assert frames(response.text)[1:] == expected


# The real round trip through PostgreSQL


@pytest.fixture
def committed_users(engine: Engine) -> Iterator[Callable[[str], User]]:
    """NOTIFY is only sent on commit, so these users are really saved, then removed."""
    created: list[int] = []
    with Session(engine, expire_on_commit=False) as session:

        def make(username: str) -> User:
            user = AuthService(session).register(username, PASSWORD)
            created.append(user.id)
            return user

        yield make
        session.execute(delete(User).where(User.id.in_(created)))
        session.commit()


@pytest.mark.anyio
async def test_a_sent_message_reaches_both_sides_through_postgres(
    engine: Engine, committed_users: Callable[[str], User]
) -> None:
    carol, bob = committed_users("livecarol"), committed_users("livebob")
    broker = EventBroker()
    broker.start(engine.url.set(drivername="postgresql").render_as_string(hide_password=False))
    try:
        assert await asyncio.to_thread(broker.listening.wait, 5)
        to_bob = broker.subscribe([user_topic(bob.id)])
        to_carol = broker.subscribe([user_topic(carol.id)])

        def send() -> None:
            with Session(engine) as session:
                sender = session.get(User, carol.id)
                assert sender is not None
                MessageService(session).send_direct(sender, bob.id, "hello")

        await asyncio.to_thread(send)

        assert await next_event(to_bob.queue) == {"type": "direct", "user_id": carol.id}
        assert await next_event(to_carol.queue) == {"type": "direct", "user_id": bob.id}
    finally:
        await asyncio.to_thread(broker.stop)


@pytest.mark.anyio
async def test_a_rolled_back_message_sends_no_event(
    engine: Engine, committed_users: Callable[[str], User]
) -> None:
    bob = committed_users("rbbob")
    broker = EventBroker()
    broker.start(engine.url.set(drivername="postgresql").render_as_string(hide_password=False))
    try:
        assert await asyncio.to_thread(broker.listening.wait, 5)
        to_bob = broker.subscribe([user_topic(bob.id)])

        def publish_then_roll_back() -> None:
            with Session(engine) as session:
                EventRepository(session).publish(user_topic(bob.id), {"type": "direct"})
                session.rollback()

        await asyncio.to_thread(publish_then_roll_back)
        await asyncio.sleep(1.5)
        assert to_bob.queue.empty()
    finally:
        await asyncio.to_thread(broker.stop)


@pytest.mark.anyio
async def test_streams_are_told_to_reload_after_the_broker_reconnects(engine: Engine) -> None:
    broker = EventBroker()
    broker.start(engine.url.set(drivername="postgresql").render_as_string(hide_password=False))
    try:
        assert await asyncio.to_thread(broker.listening.wait, 5)
        subscription = broker.subscribe([user_topic(1)])

        def kill_listener() -> None:
            with engine.connect() as connection:
                connection.execute(
                    text(
                        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                        "WHERE application_name = :name AND datname = current_database()"
                    ),
                    {"name": APP_NAME},
                )

        await asyncio.to_thread(kill_listener)

        assert await next_event(subscription.queue, seconds=10) == {"type": "ready"}
    finally:
        await asyncio.to_thread(broker.stop)

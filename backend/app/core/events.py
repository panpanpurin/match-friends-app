"""Live updates with PostgreSQL LISTEN/NOTIFY. Each API process runs one `EventBroker`,
a thread that LISTENs on a dedicated connection and hands each event to the open streams
subscribed to its topic. Events are published by `EventRepository`."""

import asyncio
import contextlib
import json
import logging
import threading
from collections import defaultdict
from collections.abc import Iterable
from typing import Any

import psycopg
from psycopg import sql

CHANNEL = "atlax_events"
# Names the LISTEN connection in pg_stat_activity.
APP_NAME = "atlax-events"
# Sent to every stream when it opens and after the broker reconnects: events may
# have been missed, so the browser should reload what it shows.
RESYNC: dict[str, Any] = {"type": "ready"}

logger = logging.getLogger(__name__)


def user_topic(user_id: int) -> str:
    return f"user:{user_id}"


def group_topic(group_id: int) -> str:
    return f"group:{group_id}"


class Subscription:
    """The events for one open stream. Created and read on the event loop; the broker
    thread delivers into it."""

    def __init__(self, topics: Iterable[str], loop: asyncio.AbstractEventLoop) -> None:
        self.topics = frozenset(topics)
        self.loop = loop
        # A slow browser loses events rather than growing memory. Losing some is safe:
        # each event only asks for a reload, and one reload catches up with all of them.
        self.queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=100)

    def deliver(self, event: dict[str, Any]) -> None:
        """Safe to call from any thread."""
        with contextlib.suppress(RuntimeError):  # the loop already closed
            self.loop.call_soon_threadsafe(self._put, event)

    def _put(self, event: dict[str, Any]) -> None:
        with contextlib.suppress(asyncio.QueueFull):
            self.queue.put_nowait(event)


class EventBroker:
    def __init__(self) -> None:
        self._subscriptions: dict[str, set[Subscription]] = defaultdict(set)
        self._lock = threading.Lock()
        self._stopping = threading.Event()
        # Set while the LISTEN connection is up.
        self.listening = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self, conninfo: str) -> None:
        self._stopping.clear()
        self._thread = threading.Thread(
            target=self._listen, args=(conninfo,), name="event-broker", daemon=True
        )
        self._thread.start()

    def stop(self) -> None:
        self._stopping.set()
        if self._thread is not None:
            self._thread.join(timeout=5)
            self._thread = None

    def subscribe(self, topics: Iterable[str]) -> Subscription:
        subscription = Subscription(topics, asyncio.get_running_loop())
        with self._lock:
            for topic in subscription.topics:
                self._subscriptions[topic].add(subscription)
        return subscription

    def unsubscribe(self, subscription: Subscription) -> None:
        with self._lock:
            for topic in subscription.topics:
                subscribers = self._subscriptions.get(topic)
                if subscribers is not None:
                    subscribers.discard(subscription)
                    if not subscribers:
                        del self._subscriptions[topic]

    def dispatch(self, topic: str, event: dict[str, Any]) -> None:
        with self._lock:
            subscribers = list(self._subscriptions.get(topic, ()))
        for subscription in subscribers:
            subscription.deliver(event)

    def subscriber_count(self) -> int:
        return len(self._everyone())

    def _broadcast(self, event: dict[str, Any]) -> None:
        for subscription in self._everyone():
            subscription.deliver(event)

    def _everyone(self) -> set[Subscription]:
        with self._lock:
            return {s for subscribers in self._subscriptions.values() for s in subscribers}

    def _listen(self, conninfo: str) -> None:
        """Runs in its own thread with a blocking connection, which works with any event
        loop (psycopg's async mode does not support the default loop on Windows)."""
        connected_before = False
        while not self._stopping.is_set():
            try:
                with psycopg.connect(
                    conninfo, autocommit=True, connect_timeout=5, application_name=APP_NAME
                ) as connection:
                    connection.execute(sql.SQL("LISTEN {}").format(sql.Identifier(CHANNEL)))
                    self.listening.set()
                    if connected_before:
                        self._broadcast(RESYNC)
                    connected_before = True
                    while not self._stopping.is_set():
                        for notification in connection.notifies(timeout=1.0):
                            self._handle(notification.payload)
            except psycopg.Error:
                self.listening.clear()
                logger.warning("Live updates lost the database connection; retrying.")
                self._stopping.wait(2)
        self.listening.clear()

    def _handle(self, payload: str) -> None:
        try:
            message = json.loads(payload)
            topic, event = message["topic"], message["event"]
        except (ValueError, KeyError, TypeError):
            logger.warning("Ignored a malformed live event: %.200s", payload)
            return
        self.dispatch(topic, event)

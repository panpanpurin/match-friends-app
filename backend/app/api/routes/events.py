"""Server-sent events: the browser keeps one stream open and reloads a conversation when
told it changed. See app/core/events.py for how events travel between processes."""

import asyncio
import json
import time
from collections.abc import AsyncIterator
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import SESSION_COOKIE
from app.core.config import get_settings
from app.core.database import get_session
from app.core.events import RESYNC, EventBroker
from app.services.auth_service import AuthService
from app.services.message_service import MessageService

router = APIRouter(tags=["events"])

# Closed as soon as the route returns, before streaming starts: an open stream must not
# hold one of the few pooled database connections for minutes.
ShortSession = Annotated[Session, Depends(get_session, scope="function")]

RETRY_MS = 3000


def _frame(event: dict[str, Any]) -> str:
    return f"data: {json.dumps(event, separators=(',', ':'))}\n\n"


async def _stream(broker: EventBroker, topics: list[str], request: Request) -> AsyncIterator[str]:
    settings = get_settings()
    deadline = time.monotonic() + settings.events_max_seconds
    subscription = broker.subscribe(topics)
    try:
        yield f"retry: {RETRY_MS}\n" + _frame(RESYNC)
        while (left := deadline - time.monotonic()) > 0 and not await request.is_disconnected():
            try:
                timeout = min(settings.events_heartbeat_seconds, left)
                event = await asyncio.wait_for(subscription.queue.get(), timeout)
            except TimeoutError:
                yield ": ping\n\n"
            else:
                yield _frame(event)
    finally:
        broker.unsubscribe(subscription)


@router.get(
    "/events",
    response_class=StreamingResponse,
    responses={
        200: {
            "description": "A text/event-stream of JSON events: `ready` (reload everything), "
            "`direct` with `user_id`, `group` with `group_id`.",
            "content": {"text/event-stream": {}},
        }
    },
)
def live_events(request: Request, session: ShortSession) -> StreamingResponse:
    # Services are built here rather than injected, because the shared dependencies keep
    # their session until the response ends.
    user = AuthService(session).user_from_token(request.cookies.get(SESSION_COOKIE))
    topics = MessageService(session).live_topics(user)
    broker: EventBroker = request.app.state.broker
    return StreamingResponse(
        _stream(broker, topics, request),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

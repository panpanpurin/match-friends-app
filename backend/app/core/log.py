"""Logging with a request id. Every request gets an id (taken from the `X-Request-ID` header
that nginx sets, or made up here), which is added to every log line written while the
request is handled and sent back in the response's `X-Request-ID` header.

Production writes one JSON object per line, which log tools can search by field; development
writes readable text. Only the standard library is used."""

import json
import logging
import re
import sys
import time
import uuid
from contextvars import ContextVar
from datetime import UTC, datetime
from typing import Any

from starlette.types import ASGIApp, Message, Receive, Scope, Send

request_id: ContextVar[str | None] = ContextVar("request_id", default=None)

HEADER = "X-Request-ID"
# Ids from outside are only trusted when they look like an id, so they cannot forge log lines.
_VALID_ID = re.compile(r"[A-Za-z0-9._-]{1,64}")
# Attributes every LogRecord has; anything else was passed with `extra=` and is logged too
# (except uvicorn's copy of the message with terminal colors).
_STANDARD = set(vars(logging.LogRecord("", 0, "", 0, "", None, None))) | {
    "message",
    "taskName",
    "color_message",
}
# Marks the handler added here, so configuring twice (tests, reloads) does not add another.
_HANDLER_NAME = "atlax"

access_logger = logging.getLogger("atlax.access")


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry: dict[str, Any] = {
            "time": datetime.fromtimestamp(record.created, UTC).isoformat(timespec="milliseconds"),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if (current := request_id.get()) is not None:
            entry["request_id"] = current
        entry.update({k: v for k, v in vars(record).items() if k not in _STANDARD})
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, default=str)


class TextFormatter(logging.Formatter):
    """For development: `12:00:01 INFO atlax.access [ab12cd34] GET /api/me 200 3.1ms`."""

    def __init__(self) -> None:
        super().__init__("%(asctime)s %(levelname)s %(name)s %(request)s%(message)s", "%H:%M:%S")

    def format(self, record: logging.LogRecord) -> str:
        current = request_id.get()
        record.request = f"[{current[:8]}] " if current else ""
        return super().format(record)


def configure_logging(*, json_lines: bool, level: str = "INFO") -> None:
    """Sends the app's and uvicorn's logs through one handler on the root logger."""
    root = logging.getLogger()
    root.setLevel(level)
    for handler in root.handlers:
        if handler.get_name() == _HANDLER_NAME:
            root.removeHandler(handler)
    # Standard output, where container platforms collect logs.
    handler = logging.StreamHandler(sys.stdout)
    handler.set_name(_HANDLER_NAME)
    handler.setFormatter(JsonFormatter() if json_lines else TextFormatter())
    root.addHandler(handler)

    for name in ("uvicorn", "uvicorn.error"):
        uvicorn_logger = logging.getLogger(name)
        uvicorn_logger.handlers.clear()
        uvicorn_logger.propagate = True
    # Replaced by the access line below, which also has the request id and the duration.
    logging.getLogger("uvicorn.access").disabled = True


class RequestIdMiddleware:
    """Plain ASGI rather than Starlette's BaseHTTPMiddleware, which would hold back the
    streamed live-updates response."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        incoming = dict(scope["headers"]).get(HEADER.lower().encode(), b"").decode("latin-1")
        current = incoming if _VALID_ID.fullmatch(incoming) else uuid.uuid4().hex
        token = request_id.set(current)
        started = time.perf_counter()
        status = 500

        async def send_with_id(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                headers = [*message.get("headers", []), (b"x-request-id", current.encode())]
                message["headers"] = headers
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        except Exception:
            # Logged here, while the request id is still known; the server logs it again.
            access_logger.exception("Unhandled error")
            raise
        finally:
            duration_ms = round((time.perf_counter() - started) * 1000, 1)
            fields = {
                "method": scope["method"],
                "path": scope["path"],
                "status": status,
                "duration_ms": duration_ms,
            }
            access_logger.info(
                "%(method)s %(path)s %(status)s %(duration_ms)sms", fields, extra=fields
            )
            request_id.reset(token)

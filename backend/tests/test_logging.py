import json
import logging
from collections.abc import Iterator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.log import JsonFormatter, RequestIdMiddleware, TextFormatter, request_id


class Captured(logging.Handler):
    """Formats each record when it is written, while the request id is still set."""

    def __init__(self, formatter: logging.Formatter) -> None:
        super().__init__()
        self.setFormatter(formatter)
        self.lines: list[str] = []

    def emit(self, record: logging.LogRecord) -> None:
        self.lines.append(self.format(record))


@pytest.fixture
def json_lines() -> Iterator[list[str]]:
    handler = Captured(JsonFormatter())
    root = logging.getLogger()
    level = root.level
    root.setLevel(logging.INFO)
    root.addHandler(handler)
    yield handler.lines
    root.removeHandler(handler)
    root.setLevel(level)


def access_lines(lines: list[str]) -> list[dict]:
    entries = [json.loads(line) for line in lines]
    return [entry for entry in entries if entry["logger"] == "atlax.access"]


def test_every_response_has_a_request_id(client: TestClient) -> None:
    first = client.get("/api/health").headers["X-Request-ID"]
    second = client.get("/api/health").headers["X-Request-ID"]
    assert len(first) == 32
    assert first != second


def test_a_request_id_from_the_proxy_is_kept(client: TestClient) -> None:
    response = client.get("/api/health", headers={"X-Request-ID": "nginx-abc.123"})
    assert response.headers["X-Request-ID"] == "nginx-abc.123"


@pytest.mark.parametrize("bad", ["has spaces", "line\nbreak", "x" * 65, '{"level":"ERROR"}'])
def test_a_request_id_that_does_not_look_like_one_is_replaced(client: TestClient, bad: str) -> None:
    response = client.get("/api/health", headers={"X-Request-ID": bad})
    assert response.headers["X-Request-ID"] != bad
    assert len(response.headers["X-Request-ID"]) == 32


def test_each_request_is_logged_once_with_its_id(client: TestClient, json_lines: list[str]) -> None:
    response = client.get("/api/me")

    [entry] = access_lines(json_lines)
    assert entry["request_id"] == response.headers["X-Request-ID"]
    assert entry["level"] == "INFO"
    assert entry["message"].startswith("GET /api/me 401 ")
    assert entry["method"] == "GET"
    assert entry["path"] == "/api/me"
    assert entry["status"] == 401
    assert entry["duration_ms"] >= 0


def test_log_lines_written_during_a_request_carry_its_id(json_lines: list[str]) -> None:
    app = FastAPI()
    app.add_middleware(RequestIdMiddleware)

    @app.get("/work")
    def work() -> None:
        logging.getLogger("app.work").warning("Something to look at", extra={"user_id": 7})

    response = TestClient(app).get("/work")

    entry = next(json.loads(line) for line in json_lines if "Something" in line)
    assert entry["request_id"] == response.headers["X-Request-ID"]
    assert entry["logger"] == "app.work"
    assert entry["user_id"] == 7


def test_an_unhandled_error_is_logged_with_the_request_id(json_lines: list[str]) -> None:
    app = FastAPI()
    app.add_middleware(RequestIdMiddleware)

    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("broken")

    response = TestClient(app, raise_server_exceptions=False).get("/boom")

    assert response.status_code == 500
    error, access = access_lines(json_lines)
    assert error["level"] == "ERROR"
    assert "RuntimeError: broken" in error["exception"]
    assert access["status"] == 500
    assert error["request_id"] == access["request_id"]


def test_lines_outside_a_request_have_no_id() -> None:
    record = logging.LogRecord("app", logging.INFO, "", 0, "Started", None, None)
    assert "request_id" not in json.loads(JsonFormatter().format(record))


def test_development_logs_are_readable_text() -> None:
    record = logging.LogRecord("app", logging.INFO, "", 0, "Hello", None, None)
    token = request_id.set("0123456789abcdef")
    try:
        line = TextFormatter().format(record)
    finally:
        request_id.reset(token)
    assert line.endswith("INFO app [01234567] Hello")

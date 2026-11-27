from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from app.api.routes import admin, auth, events, groups, matches, me, messages, preferences, users
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.events import EventBroker


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    url = get_settings().database_url().set(drivername="postgresql")
    app.state.broker.start(url.render_as_string(hide_password=False))
    yield
    app.state.broker.stop()


def create_app() -> FastAPI:
    app = FastAPI(
        title="Atlax API",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )
    app.state.broker = EventBroker()
    register_error_handlers(app)

    api = APIRouter(prefix="/api")
    for module in (auth, me, users, preferences, groups, matches, messages, events, admin):
        api.include_router(module.router)

    @api.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(api)
    return app


app = create_app()

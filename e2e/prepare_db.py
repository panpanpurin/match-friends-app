"""Recreates the end-to-end test database, applies migrations and adds the demo data.

Run from `backend/` with POSTGRES_DB set to the test database (playwright.config.ts does this).
"""

import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND))

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.cli import seed  # noqa: E402
from app.core.config import get_settings  # noqa: E402

settings = get_settings()
name = settings.postgres_db
if not name.endswith("_e2e"):
    sys.exit(f"Refusing to recreate '{name}': the database name must end with _e2e.")

admin = create_engine(settings.database_url("postgres"), isolation_level="AUTOCOMMIT")
with admin.connect() as connection:
    connection.execute(text(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)'))
    connection.execute(text(f'CREATE DATABASE "{name}"'))
admin.dispose()

config = Config(str(BACKEND / "alembic.ini"))
config.attributes["database_url"] = settings.database_url()
command.upgrade(config, "head")

engine = create_engine(settings.database_url())
with Session(engine) as session:
    seed(session)
engine.dispose()

from alembic import context
from sqlalchemy import create_engine

from app.core.config import get_settings
from app.models import Base


def run_migrations() -> None:
    # Tests pass their own URL; every other caller uses the configured database.
    url = context.config.attributes.get("database_url") or get_settings().database_url()
    engine = create_engine(url, connect_args={"connect_timeout": 5})
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()


run_migrations()

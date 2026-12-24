from logging.config import fileConfig

from alembic import context
from sqlalchemy import Connection

from app.config import settings
from app.database import make_engine
from app.models import Base


def run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


# The tests pass in a connection to the test database.
test_connection = context.config.attributes.get("connection")

if test_connection is not None:
    run_migrations(test_connection)
else:
    fileConfig(context.config.config_file_name, disable_existing_loggers=False)
    engine = make_engine(settings.database_url)
    with engine.connect() as connection:
        run_migrations(connection)
    engine.dispose()

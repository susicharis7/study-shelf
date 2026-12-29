from logging.config import fileConfig

from alembic import context
from sqlalchemy import Connection

from app.config import settings
from app.database import make_engine
from app.models import Base


def run_migrations(connection: Connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        # Alembic ignores default values and check rules unless asked.
        compare_server_default=True,
        autogenerate_plugins=["alembic.autogenerate.*", "alembic.ext.checkconstraint_byname"],
    )
    with context.begin_transaction():
        context.run_migrations()


# The tests pass in a connection to the test database.
test_connection = context.config.attributes.get("connection")

if test_connection is not None:
    run_migrations(test_connection)
else:
    fileConfig(context.config.config_file_name, disable_existing_loggers=False)
    # A change to a big table can take longer than any query of the app.
    engine = make_engine(settings.database_url, max_query_seconds=0)
    with engine.connect() as connection:
        run_migrations(connection)
    engine.dispose()

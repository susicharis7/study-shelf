from alembic import command
from sqlalchemy import Connection, inspect

from app.models import Base
from tests.conftest import alembic_config


def test_migrations_can_be_undone_and_applied_again(connection: Connection) -> None:
    config = alembic_config(connection)

    command.downgrade(config, "base")
    assert inspect(connection).get_table_names() == ["alembic_version"]

    command.upgrade(config, "head")
    tables = set(inspect(connection).get_table_names())
    assert tables == {"alembic_version", *Base.metadata.tables}


def test_migrations_match_the_models(connection: Connection) -> None:
    # Raises an error if a model was changed without a migration.
    command.check(alembic_config(connection))

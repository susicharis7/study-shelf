import pytest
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
    # Raises an error if a model was changed without a migration. Check rules are compared
    # only by name, so the rule tests cover what each one says.
    command.check(alembic_config(connection))


def test_only_two_dates_are_optional(connection: Connection) -> None:
    inspector = inspect(connection)

    optional = [
        f"{table}.{column['name']}"
        for table in Base.metadata.tables
        for column in inspector.get_columns(table)
        if column["nullable"]
    ]

    assert optional == ["notes.review_due_date", "users.email_confirmed_at"]


@pytest.mark.parametrize(
    ("table", "columns"),
    [
        ("notes", ["user_id", "course_id"]),
        ("note_tags", ["tag_id", "user_id"]),
        ("note_parts", ["user_id"]),
    ],
)
def test_the_extra_indexes_exist(connection: Connection, table: str, columns: list[str]) -> None:
    indexes = inspect(connection).get_indexes(table)

    assert columns in [index["column_names"] for index in indexes]

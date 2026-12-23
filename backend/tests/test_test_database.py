import pytest

from tests.conftest import require_test_database


def test_a_test_database_is_accepted() -> None:
    url = "postgresql+psycopg://user@localhost/study_shelf_test"

    assert require_test_database(url) == url


@pytest.mark.parametrize("url", [None, "", "postgresql+psycopg://user@localhost/study_shelf"])
def test_any_other_database_is_refused(url: str | None) -> None:
    with pytest.raises(RuntimeError, match="_test"):
        require_test_database(url)

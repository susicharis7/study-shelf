import pytest

from tests.conftest import require_test_database


def test_a_test_database_is_accepted() -> None:
    assert require_test_database("study_shelf_test") == "study_shelf_test"


@pytest.mark.parametrize("name", ["", "study_shelf"])
def test_any_other_database_is_refused(name: str) -> None:
    with pytest.raises(RuntimeError, match="_test"):
        require_test_database(name)

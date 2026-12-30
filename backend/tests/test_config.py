import pytest
from pydantic import ValidationError

from app.config import Settings


def make_settings(
    password: str = "", jwt_secret: str = "x" * 32, digest_secret: str = "y" * 32
) -> Settings:
    return Settings(
        db_host="db.test",
        db_port=5440,
        db_user="student",
        db_password=password,
        db_name="shelf",
        cors_origins="http://one.test, http://two.test",
        app_url="https://shelf.test/",
        jwt_secret=jwt_secret,
        digest_secret=digest_secret,
    )


def test_the_database_address_is_built_from_its_parts() -> None:
    url = make_settings("p@ss/word").database_url

    assert (url.host, url.port, url.username, url.database) == ("db.test", 5440, "student", "shelf")
    assert url.password == "p@ss/word"


def test_the_password_is_optional_and_never_shown() -> None:
    assert make_settings("").database_url.password is None
    assert "p@ss/word" not in repr(make_settings("p@ss/word"))


def test_cors_origins_are_split_on_commas() -> None:
    assert make_settings("").cors_origin_list == ["http://one.test", "http://two.test"]


def test_the_host_is_the_address_without_the_rest() -> None:
    assert make_settings("").app_host == "shelf.test"


@pytest.mark.parametrize("name", ["jwt_secret", "digest_secret"])
def test_a_short_secret_is_refused_without_showing_it(name: str) -> None:
    with pytest.raises(ValidationError, match=name) as error:
        make_settings(**{name: "s" * 31})

    assert "sss" not in str(error.value)


@pytest.mark.parametrize("name", ["jwt_secret", "digest_secret"])
def test_a_secret_has_no_default(name: str) -> None:
    assert Settings.model_fields[name].is_required()


def test_the_cookie_is_secure_unless_a_setting_turns_it_off() -> None:
    assert Settings.model_fields["cookie_secure"].default is True

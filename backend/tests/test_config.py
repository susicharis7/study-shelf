from app.config import Settings


def make_settings(password: str) -> Settings:
    return Settings(
        db_host="db.test",
        db_port=5433,
        db_user="student",
        db_password=password,
        db_name="shelf",
        cors_origins="http://one.test, http://two.test",
    )


def test_the_database_address_is_built_from_its_parts() -> None:
    url = make_settings("p@ss/word").database_url

    assert (url.host, url.port, url.username, url.database) == ("db.test", 5433, "student", "shelf")
    assert url.password == "p@ss/word"


def test_the_password_is_optional_and_never_shown() -> None:
    assert make_settings("").database_url.password is None
    assert "p@ss/word" not in repr(make_settings("p@ss/word"))


def test_cors_origins_are_split_on_commas() -> None:
    assert make_settings("").cors_origin_list == ["http://one.test", "http://two.test"]

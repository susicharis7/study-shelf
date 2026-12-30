import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
def project(tmp_path: Path) -> Path:
    """A copy of only the files the script needs, so the real .env files are never touched."""
    for name in ("scripts/env.sh", "backend/.env.example", "frontend/.env.example"):
        (tmp_path / name).parent.mkdir(exist_ok=True)
        shutil.copy(ROOT / name, tmp_path / name)
    return tmp_path


def run(project: Path, **env: str) -> str:
    result = subprocess.run(
        [project / "scripts/env.sh"],
        check=True,
        capture_output=True,
        text=True,
        env={**os.environ, **env},
    )
    return result.stdout + result.stderr


def read(project: Path) -> dict[str, str]:
    lines = (project / "backend/.env").read_text().splitlines()
    return dict(line.split("=", 1) for line in lines if line and not line.startswith("#"))


def test_new_files_get_every_setting_and_random_secrets(project: Path) -> None:
    output = run(project)

    settings = read(project)
    assert settings["DB_NAME"] == "study_shelf"
    assert settings["COOKIE_SECURE"] == "false"
    assert settings["JWT_SECRET"] != settings["DIGEST_SECRET"]
    for name in ("JWT_SECRET", "DIGEST_SECRET"):
        assert len(settings[name]) == 64
        assert settings[name] not in output
    assert (project / "frontend/.env").exists()


def test_every_computer_gets_its_own_secret(project: Path) -> None:
    run(project)
    first = read(project)["JWT_SECRET"]
    (project / "backend/.env").unlink()

    run(project)

    assert read(project)["JWT_SECRET"] != first


def test_no_empty_secret_is_written_when_openssl_fails(project: Path) -> None:
    fake = project / "bin/openssl"
    fake.parent.mkdir()
    fake.write_text("#!/bin/sh\nexit 1\n")
    fake.chmod(0o755)

    with pytest.raises(subprocess.CalledProcessError):
        run(project, PATH=f"{fake.parent}:{os.environ['PATH']}")

    assert "JWT_SECRET" not in read(project)


def test_running_it_again_changes_nothing(project: Path) -> None:
    run(project)
    before = (project / "backend/.env").read_text()

    run(project)

    assert (project / "backend/.env").read_text() == before


def test_existing_settings_are_kept_and_missing_ones_added(project: Path) -> None:
    # No line break at the end, as some editors leave it.
    (project / "backend/.env").write_text("DB_NAME=my_own\nDIGEST_SECRET=mine")

    run(project)

    settings = read(project)
    assert settings["DB_NAME"] == "my_own"
    assert settings["DIGEST_SECRET"] == "mine"
    assert len(settings["JWT_SECRET"]) == 64
    assert settings["DB_HOST"] == "127.0.0.1"


def test_every_setting_of_the_example_is_added_to_an_old_file(project: Path) -> None:
    (project / "backend/.env").write_text("DB_NAME=my_own\n")
    example = (project / "backend/.env.example").read_text().splitlines()
    names = {line.split("=")[0] for line in example if "=" in line and not line.startswith("#")}

    run(project)

    assert "N8N_CONFIRM_URL" in names
    assert names <= read(project).keys()

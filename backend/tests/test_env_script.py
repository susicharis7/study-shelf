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


def run(project: Path) -> str:
    result = subprocess.run(
        [project / "scripts/env.sh"], check=True, capture_output=True, text=True
    )
    return result.stdout + result.stderr


def read(project: Path) -> dict[str, str]:
    lines = (project / "backend/.env").read_text().splitlines()
    return dict(line.split("=", 1) for line in lines if line and not line.startswith("#"))


def test_new_files_get_every_setting_and_a_random_secret(project: Path) -> None:
    output = run(project)

    settings = read(project)
    assert settings["DB_NAME"] == "study_shelf"
    assert settings["COOKIE_SECURE"] == "false"
    assert len(settings["JWT_SECRET"]) == 64
    assert settings["JWT_SECRET"] not in output
    assert (project / "frontend/.env").exists()


def test_running_it_again_changes_nothing(project: Path) -> None:
    run(project)
    before = (project / "backend/.env").read_text()

    run(project)

    assert (project / "backend/.env").read_text() == before


def test_existing_settings_are_kept_and_missing_ones_added(project: Path) -> None:
    # No line break at the end, as some editors leave it.
    (project / "backend/.env").write_text("DB_NAME=my_own\nJWT_SECRET=mine")

    run(project)

    settings = read(project)
    assert settings["DB_NAME"] == "my_own"
    assert settings["JWT_SECRET"] == "mine"
    assert settings["DB_HOST"] == "127.0.0.1"

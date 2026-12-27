"""The n8n workflows in the repository must be safe to import and contain nothing private."""

import json
import re
from pathlib import Path

import pytest

FILES = sorted((Path(__file__).resolve().parents[2] / "n8n/workflows").glob("*.json"))


def read(name: str) -> dict:
    [file] = [file for file in FILES if file.stem == name]
    return json.loads(file.read_text())


def settings_of(workflow: dict) -> dict:
    [node] = [node for node in workflow["nodes"] if node["name"] == "Settings"]
    return {
        item["name"]: item["value"] for item in node["parameters"]["assignments"]["assignments"]
    }


def test_the_workflows_are_found() -> None:
    assert [file.stem for file in FILES] == ["digest-alert", "review-digest"]


@pytest.mark.parametrize("file", FILES, ids=lambda file: file.stem)
def test_a_workflow_is_switched_off_and_uses_the_time_in_sarajevo(file: Path) -> None:
    workflow = json.loads(file.read_text())

    assert workflow["active"] is False
    assert workflow["settings"]["timezone"] == "Europe/Sarajevo"


@pytest.mark.parametrize("file", FILES, ids=lambda file: file.stem)
def test_a_workflow_has_no_email_address_and_no_test_data(file: Path) -> None:
    text = file.read_text()

    assert re.findall(r"[\w.+-]+@[\w-]+\.\w+", text) == []
    # n8n saves the results of a test run here, with the real notes in them.
    assert not json.loads(text).get("pinData")


def test_the_digest_sends_nothing_to_students_until_it_is_turned_on() -> None:
    settings = settings_of(read("review-digest"))

    assert settings["send_to_users"] is False
    assert settings["test_recipient"] == ""


def test_a_failed_digest_starts_the_alert() -> None:
    alert = read("digest-alert")

    assert read("review-digest")["settings"]["errorWorkflow"] == alert["id"]
    assert any(node["type"].endswith("errorTrigger") for node in alert["nodes"])
    assert settings_of(alert) == {"alert_recipient": ""}


def test_the_digest_runs_every_day_at_eight() -> None:
    [trigger] = [
        node for node in read("review-digest")["nodes"] if node["type"].endswith("scheduleTrigger")
    ]

    [rule] = trigger["parameters"]["rule"]["interval"]
    assert (rule["field"], rule["daysInterval"]) == ("days", 1)
    assert (rule["triggerAtHour"], rule["triggerAtMinute"]) == (8, 0)

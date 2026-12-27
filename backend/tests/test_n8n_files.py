"""The n8n workflows in the repository must be safe to import and contain nothing private."""

import json
import re
import subprocess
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


# n8n gives the code of a node these two names.
RUN_CODE = """
const { code, settings, students } = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const node = (json) => ({ first: () => ({ json }) });
const emails = new Function('$', '$input', code)(() => node(settings), node({ students }));
console.log(JSON.stringify(emails.map((email) => email.json)));
"""


def write_emails(students: object = None, **changes) -> subprocess.CompletedProcess[str]:
    """Run the code of "Write emails" for one student."""
    digest = read("review-digest")
    [node] = [node for node in digest["nodes"] if node["name"] == "Write emails"]
    note = {"title": "<b>T</b>", "course": "<i>C</i>", "status": "to_study", "days_left": 0}
    student = {"email": "amina@example.com", "total": 1, "overdue": 0, "notes": [note]}
    data = {
        "code": node["parameters"]["jsCode"],
        "settings": settings_of(digest) | {"test_recipient": "me@example.com"} | changes,
        "students": [student] if students is None else students,
    }
    return subprocess.run(
        ["node", "-e", RUN_CODE], input=json.dumps(data), capture_output=True, text=True, timeout=30
    )


@pytest.mark.parametrize("send_to_users", [False, "false", "true", None])
def test_no_student_gets_an_email_in_test_mode(send_to_users: object) -> None:
    [email] = json.loads(write_emails(send_to_users=send_to_users).stdout)

    assert email["to"] == "me@example.com"
    assert email["subject"] == "[Test for amina@example.com] 1 note to review"


def test_students_get_their_own_email_when_it_is_turned_on() -> None:
    [email] = json.loads(write_emails(send_to_users=True).stdout)

    assert (email["to"], email["subject"]) == ("amina@example.com", "1 note to review")


def test_the_run_stops_without_an_address_for_test_emails() -> None:
    result = write_emails(test_recipient=" ")

    assert result.returncode != 0
    assert "Fill in test_recipient" in result.stderr


def test_the_run_stops_when_the_answer_is_not_a_digest() -> None:
    result = write_emails(students="<html>")

    assert result.returncode != 0
    assert "Check api_url" in result.stderr


def test_nobody_gets_an_email_when_nothing_is_due() -> None:
    assert json.loads(write_emails(students=[]).stdout) == []


def test_html_in_a_title_or_course_is_shown_as_text() -> None:
    [email] = json.loads(write_emails().stdout)

    assert "<b>" not in email["html"] and "<i>" not in email["html"]
    assert "&#60;b&#62;T" in email["html"] and "&#60;i&#62;C" in email["html"]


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

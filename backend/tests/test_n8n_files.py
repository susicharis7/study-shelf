"""The n8n workflows in the repository must be safe to import and contain nothing private."""

import json
import re
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
FILES = sorted((ROOT / "n8n/workflows").glob("*.json"))


def read(name: str) -> dict:
    [file] = [file for file in FILES if file.stem == name]
    return json.loads(file.read_text())


def settings_of(workflow: dict) -> dict:
    [node] = [node for node in workflow["nodes"] if node["name"] == "Settings"]
    return {
        item["name"]: item["value"] for item in node["parameters"]["assignments"]["assignments"]
    }


def test_the_workflows_are_found() -> None:
    assert [file.stem for file in FILES] == ["confirm-email", "digest-alert", "review-digest"]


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


@pytest.mark.parametrize("name", ["review-digest", "confirm-email"])
def test_nothing_is_sent_to_students_until_it_is_turned_on(name: str) -> None:
    settings = settings_of(read(name))

    assert settings["send_to_users"] is False
    assert settings["test_recipient"] == ""


@pytest.mark.parametrize("name", ["review-digest", "confirm-email"])
def test_gmail_sends_to_the_address_that_the_code_chose(name: str) -> None:
    [gmail] = [node for node in read(name)["nodes"] if node["type"].endswith(".gmail")]

    # Any other address would ignore the test mode.
    assert gmail["parameters"]["sendTo"] == "={{ $json.to }}"
    assert not {"ccList", "bccList"} & gmail["parameters"]["options"].keys()


# n8n gives the code of a node these two names.
RUN_CODE = """
const { code, nodes, input } = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const node = (json) => ({ first: () => ({ json }) });
const emails = new Function('$', '$input', code)((name) => node(nodes[name]), node(input));
console.log(JSON.stringify(emails.map((email) => email.json)));
"""


def run_code(workflow: str, name: str, nodes: dict, input: dict) -> subprocess.CompletedProcess:
    """Run the code of one node. `nodes` holds what the nodes before it returned."""
    [node] = [node for node in read(workflow)["nodes"] if node["name"] == name]
    data = {"code": node["parameters"]["jsCode"], "nodes": nodes, "input": input}
    return subprocess.run(
        ["node", "-e", RUN_CODE], input=json.dumps(data), capture_output=True, text=True, timeout=30
    )


def write_emails(students: object = None, **changes) -> subprocess.CompletedProcess[str]:
    """Write the digest for one student."""
    note = {"title": "<b>T</b>", "course": "<i>C</i>", "status": "to_study", "days_left": 0}
    student = {"email": "amina@example.com", "total": 1, "overdue": 0, "notes": [note]}
    settings = settings_of(read("review-digest")) | {"test_recipient": "me@example.com"} | changes
    due = {"students": [student] if students is None else students}
    return run_code("review-digest", "Write emails", {"Settings": settings}, due)


def write_confirm_email(body: object = None, **changes) -> subprocess.CompletedProcess[str]:
    settings = settings_of(read("confirm-email")) | {"test_recipient": "me@example.com"} | changes
    if body is None:
        body = {"email": "a&b@example.com", "link": 'https://shelf.test/confirm-email#a.b"c'}
    nodes = {"Settings": settings, "The API asks for an email": {"body": body}}
    return run_code("confirm-email", "Write the email", nodes, {})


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


@pytest.mark.parametrize("app_url", ["https://shelf.test", " https://shelf.test/ "])
def test_the_digest_says_where_to_turn_it_off(app_url: str) -> None:
    [email] = json.loads(write_emails(app_url=app_url).stdout)

    assert 'href="https://shelf.test/daily-email"' in email["html"]
    assert "You can turn this email off in Study Shelf" in email["html"]


@pytest.mark.parametrize("send_to_users", [False, "true", None])
def test_no_student_gets_a_link_in_test_mode(send_to_users: object) -> None:
    [email] = json.loads(write_confirm_email(send_to_users=send_to_users).stdout)

    assert email["to"] == "me@example.com"
    assert email["subject"] == "[Test for a&b@example.com] Confirm your address for Study Shelf"


def test_a_student_gets_the_link_when_it_is_turned_on() -> None:
    [email] = json.loads(write_confirm_email(send_to_users=True).stdout)

    assert email["to"] == "a&b@example.com"
    assert email["subject"] == "Confirm your address for Study Shelf"
    assert 'href="https://shelf.test/confirm-email#a.b&#34;c"' in email["html"]
    assert "a&#38;b@example.com" in email["html"]


@pytest.mark.parametrize(
    ("changes", "problem"),
    [
        ({"test_recipient": ""}, "Fill in test_recipient"),
        ({"body": {}}, "no address or no link"),
        ({"body": {"email": "a@example.com"}}, "no address or no link"),
    ],
)
def test_no_link_is_sent_when_something_is_missing(changes: dict, problem: str) -> None:
    result = write_confirm_email(**changes)

    assert result.returncode != 0
    assert problem in result.stderr


def test_only_the_api_can_ask_for_a_link_and_hears_if_it_was_sent() -> None:
    workflow = read("confirm-email")
    nodes = {node["name"]: node for node in workflow["nodes"]}

    asks = nodes["The API asks for an email"]
    assert asks["parameters"]["authentication"] == "headerAuth"
    assert asks["parameters"]["responseMode"] == "responseNode"
    assert asks["parameters"]["httpMethod"] == "POST"
    # An error of Gmail must stop the run before the answer.
    assert "onError" not in nodes["Send with Gmail"]
    [[after]] = workflow["connections"]["Send with Gmail"]["main"]
    assert json.loads(nodes[after["node"]]["parameters"]["responseBody"]) == {"sent": True}


@pytest.mark.parametrize(
    ("file", "setting", "host"),
    [
        ("backend/.env.example", "N8N_CONFIRM_URL=", "localhost"),
        ("deploy/compose.yml", "N8N_CONFIRM_URL: ", "n8n"),
    ],
)
def test_the_api_knows_where_to_ask_for_a_link(file: str, setting: str, host: str) -> None:
    nodes = {node["name"]: node for node in read("confirm-email")["nodes"]}
    path = nodes["The API asks for an email"]["parameters"]["path"]

    lines = [line.strip() for line in (ROOT / file).read_text().splitlines()]
    assert f"{setting}http://{host}:5678/webhook/{path}" in lines


def test_n8n_does_not_keep_the_links() -> None:
    settings = read("confirm-email")["settings"]

    assert settings["saveDataSuccessExecution"] == "none"
    assert settings["saveManualExecutions"] is False

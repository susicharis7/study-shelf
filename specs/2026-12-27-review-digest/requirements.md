# Phase 6: Automation (n8n) – Requirements

## Goal

Every morning, n8n asks Study Shelf which notes are due for review and emails each student their own list. If that fails, the owner of the app gets an alert.

**The database does not change in this phase.** `notes.status` and `notes.review_due_date` from [Phase 2](../2026-12-23-database-schema/requirements.md) already hold everything.

## How it works

```text
Every day at 08:00 → Ask the API for due notes → Write one email per student → Send with Gmail
                                    if anything fails → Alert email to the owner
```

## Which notes are in the digest

| Note | In the digest? |
|---|---|
| Review date in the past, not Done | Yes, every day until it is Done or gets a new date |
| Review date today or in the next 3 days, not Done | Yes |
| Review date in 4 days or later | No |
| Done | Never |
| No review date | Never |

- "Today" is the date in Sarajevo, whatever time zone the server uses.
- A student without such notes gets no email.

## The endpoint

`GET /api/digest`, with the secret in the `X-Digest-Secret` header.

```json
{
  "students": [
    {
      "email": "amina@example.com",
      "total": 2,
      "overdue": 1,
      "notes": [
        { "title": "Joins", "course": "Databases", "status": "to_study", "review_due_date": "2026-12-26", "days_left": -1 },
        { "title": "Indexes", "course": "Databases", "status": "in_progress", "review_due_date": "2026-12-28", "days_left": 1 }
      ]
    }
  ]
}
```

- `days_left` is negative for an overdue note and `0` for today.
- Students are sorted by email. Notes are sorted by review date, then by title.
- `notes` holds at most the 20 most urgent notes of a student. `total` counts all of them, and `overdue` all that are late.
- If nobody has due notes, `students` is an empty list.
- A missing or wrong secret answers `401`. A student's login does not open this endpoint.
- The endpoint only reads. It changes nothing.

### Privacy

This is the **only** endpoint that reads the notes of more than one student, so it has stricter rules:

- Only the secret opens it, and the secret is compared in constant time.
- Each note appears only under its owner.
- The text and tags of a note are never sent, only its title, course, status and review date.

### The secret

- `DIGEST_SECRET` in `backend/.env`, at least 32 characters. The API does not start without it, the same as `JWT_SECRET`.
- `make setup` creates a random one if it is missing, and never shows it.
- In n8n it is stored only in a credential.

## The workflows

### 1. Study Shelf · Review digest

| # | Node | What it does |
|:--:|---|---|
| 1 | **Every day at 08:00** (Schedule) and **Run by hand** (Manual) | Two ways to start it |
| 2 | **Settings** (Edit Fields) | The four settings below |
| 3 | **Get due notes** (HTTP Request) | Calls the endpoint. Waits up to 60 seconds and tries 3 times, 5 seconds apart |
| 4 | **Write emails** (Code) | Makes one email per student |
| 5 | **Send email** (Gmail) | Sends each email. If one fails, the others are still sent |
| 6 | **Some emails failed** (Stop and Error) | Runs only after a failed email, so the run counts as failed and the alert starts |

| Setting | Value in the repository | Meaning |
|---|---|---|
| `api_url` | `http://host.docker.internal:8000` | Where n8n finds the API. A slash at the end does no harm. If the answer is not a digest, the run stops with a clear message |
| `app_url` | `http://localhost:5173` | Where the button in the email leads |
| `send_to_users` | off | Off: every email goes to `test_recipient`. On: every student gets their own. Anything but a real `true` counts as off |
| `test_recipient` | empty | The address for test emails. If it is empty while `send_to_users` is off, the run stops with a clear message |

**`send_to_users` stays off on a development computer.** The database there can hold real addresses.

### 2. Study Shelf · Digest alert

| # | Node | What it does |
|:--:|---|---|
| 1 | **When the digest fails** (Error Trigger) | n8n starts it when a scheduled run of the digest fails |
| 2 | **Settings** (Edit Fields) | `alert_recipient`, empty in the repository |
| 3 | **Send alert** (Gmail) | Sends the workflow's name, the error and a link to the failed run |

- n8n starts it only for scheduled runs. A failed run by hand shows its error in the editor.
- If Gmail itself is the problem, the alert can't be sent either. The failed run is still in n8n under **Executions**.

Both workflows use the time zone `Europe/Sarajevo`.

## The email

![The digest email](design/email.png)

- **Subject:** `3 notes to review, 1 overdue`, or `1 note to review` when nothing is overdue
- For each note: its title, course, status and when it is due: `2 days late`, `1 day late`, `Today`, `Tomorrow` or `In 3 days`
- With more than 20 notes, the last line says how many more there are
- One button, **Open Study Shelf**
- In test mode, the subject starts with `[Test for amina@example.com]`
- Titles, courses and addresses are shown as plain text, so HTML in a title does nothing

## Running n8n

- n8n runs in Docker on the developer's computer, set up with n8n's own setup script. The version is **3.7.6**.
- It is installed in `~/.study-shelf/n8n`, next to the database folder and outside the repository.
- It is reachable only from the same computer, at <http://localhost:5678>.

**It is separate from other projects.** Colima runs Docker in small virtual machines, and Study Shelf has its own, named `study-shelf`, with 2 CPUs, 3 GB of memory and up to 20 GB of disk.

- Containers, images and data of other projects are in another machine, which the commands below never use.
- Starting it does not change which machine the `docker` command uses in a terminal.
- The machine can read only `~/.study-shelf/n8n`, no other folder of the computer.

| Command | What it does |
|---|---|
| `make n8n` | Creates the machine and installs n8n the first time, then starts them |
| `make n8n-stop` | Stops n8n and its machine, which frees the memory, and keeps the data |
| `make n8n-import` | Loads both workflows from `n8n/workflows/` |

Importing replaces both workflows, switches them off and empties their recipients. Other workflows and all credentials stay.

## What is needed from the owner

These steps are done by hand. No key or password goes into the repository or into a chat.

1. **An n8n account** on the local n8n, created the first time it opens.
2. **A Google Cloud project** with the Gmail API and an OAuth client, as shown in the lecture. The app's audience is **Internal** when the account belongs to an organization, such as a university. Otherwise it is **External** with the publishing status **In production**, because with **Testing** Google ends the access after 7 days.
3. **Two credentials in n8n:** Gmail, and Header Auth with the digest secret.
4. **An address** for the test emails and alerts.

## Tests

- Each row of "Which notes are in the digest", also exactly at its limits: yesterday, today, 3 days and 4 days
- Two students: each note is only under its owner, and a student without due notes is left out
- No text, tags or IDs in the answer
- The order, `days_left`, and `total` and `overdue` with more than 20 notes
- No secret, a wrong secret, a secret with unusual characters and a student's login all answer `401`
- "Today" in Sarajevo when it is still yesterday in UTC, in winter and in summer
- `make setup` creates the secret, keeps an existing one and never shows it
- The two workflow files are switched off, contain no email address, have `send_to_users` off, use the right time zone, and the digest names the alert as its error workflow
- The code of **Write emails**, run with Node: test mode never writes to a student, an empty `test_recipient` or an answer that is not a digest stops the run, and HTML in a title or course is shown as text

The rest of the workflows is checked by hand with [validation.md](validation.md).

## Out of scope

- A setting in the app to turn the reminder off or choose its time or address
- Sending a missed digest later, or remembering what was sent. A second run on the same day sends the emails again
- AI-written text, Google Sheets, and other channels such as Telegram
- Hosting n8n and sending to real students: decided and switched on in Phase 9
- Creating the Google Cloud project with Terraform

## For Phase 9

- Automation earns its points only when it works with the **deployed** app. n8n only makes outgoing calls, so changing `api_url`, `app_url` and the secret is enough to point it at the live app.
- Anyone can register with an address that is not theirs. Before `send_to_users` is turned on, Phase 9 decides how addresses are confirmed or who gets emails.
- On a laptop, the schedule runs only while the computer and Docker are on. Phase 9 decides where n8n runs.
- `DIGEST_SECRET` must be in the hosting's secret settings, with a different value than the local one.

## Decisions

| Decision | Why |
|---|---|
| n8n asks the API, not the database | The rules stay in the backend, where they are tested, and the database stays closed to other programs |
| A shared secret, not a student's login | The digest covers all students, and a login lasts only 8 hours |
| One request for all students | n8n needs no list of students and no access to an account |
| Overdue notes stay in the digest | A missed review is the one a student most needs to see |
| At most 20 notes in an email | A longer list is not read, and the total still shows the rest |
| Test mode, off by default | Nobody gets an email by accident |
| A separate Docker machine for n8n | One of its containers has extra system rights, and other projects on the same computer must not be affected |
| The second example user has an `example.com` address | Nobody can receive mail there, so a mistake can't reach a real person |
| n8n's official setup script | One command, and the same kind of setup as the course's example |
| No new index | The query runs once a day and reads a small table |

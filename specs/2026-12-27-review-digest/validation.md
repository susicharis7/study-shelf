# Phase 6: Automation (n8n) – Validation

The branch can be merged when every box is ticked.

## Automated checks

- [ ] `make lint` reports no problems
- [ ] `make test` passes, including the tests from earlier phases
- [ ] Both CI jobs are green on the pull request

## Set up

Follow `n8n/README.md` from the start. Keep `send_to_users` **off** in every check.

- [ ] `make n8n` starts n8n at <http://localhost:5678>
- [ ] `make n8n-import` loads both workflows, switched off
- [ ] After `make n8n-stop` and `make n8n`, the account, workflows and credentials are still there
- [ ] `docker ps` shows the same containers before and after `make n8n`, and none of n8n's

## The digest

Prepare five unfinished notes: one overdue, one due today, one due in 3 days, one due in 4 days and one without a date. Add a note that is due today and Done. Then choose **Execute workflow**.

- [ ] The email lists exactly the first three, the overdue one first
- [ ] The email looks like the image in [requirements.md](requirements.md), also on a phone
- [ ] The button opens Study Shelf
- [ ] A second student with due notes gives a second email, with only their notes
- [ ] After setting the overdue note to Done and running it again, the note is gone
- [ ] A note titled `<b>Test</b>` shows exactly that text
- [ ] With an empty `test_recipient`, the run stops with a clear message and sends nothing

## The schedule and the alert

- [x] Set the schedule a few minutes ahead and publish both workflows. The digest arrives on its own
- [x] Do the same with the API stopped. The alert arrives, and its link opens the failed run
- [x] The schedule is set back to 08:00

## Privacy and safety

- [ ] `GET /api/digest` answers `401` without the secret, also for a logged-in student
- [ ] The answer in n8n contains no note text
- [ ] The Google app's audience is **Internal**, or its publishing status is **In production**
- [ ] The workflow files contain no secret and no email address
- [ ] The pull request has no database migration
- [ ] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [ ] The pull request contains no keys, passwords or connection strings

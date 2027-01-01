# Phase 9: Deployment and CI/CD – Validation

## Pull request 1: Deployment

It can be merged when every box in the first four parts is ticked.

### Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [x] All CI jobs are green on the pull request, including **Deployment files**
- [x] `terraform fmt -check` and `terraform validate` pass

### Limits, on the development computer

- [x] The 21st question of a day is refused with the message from the spec, and another student can still ask
- [x] A second question at the same time is refused, and works after the first one is answered
- [x] A very slow search with `search_notes` ends after about 5 seconds with a clear message
- [x] 30 logins at the same time all get an answer, and the memory of the API stays below its limit

### From the images, on the development computer

- [x] Registering, adding a note, Ask and `/mcp` work
- [x] All parts together stay below 1.7 GB of memory, also during Ask
- [x] After a restart of all containers, the data is still there
- [x] A version that doesn't start is replaced by the one before it, also when only Caddy doesn't start
- [x] A version without the newest migration, as after a revert, can be put online
- [x] A request of more than 1 MB is refused
- [x] A backup can be loaded into an empty database, and the notes are there

### Safety

- [x] The repository contains no key, password, state or `.tfvars` file
- [x] The deploy key can't open a terminal, and can't put a commit online that is not in `main`
- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)

### After the merge

- [x] The merge deployed the app without any manual step, and the health check passed
- [x] `https://<domain>` opens with a valid certificate, and `http://` leads to it
- [x] Registering, logging in, adding a note with a tag and logging out work
- [x] Ask answers from the example notes, with sources
- [x] All four MCP tools work from Claude Code with the live address
- [x] The digest in n8n on the server arrives at the test address, started by its schedule
- [x] A second `terraform plan` says "No changes"
- [x] Only ports 22, 80 and 443 answer from outside
- [ ] The server uses less than 1.7 GB of memory after a day

## Pull request 2: Daily email

It can be merged when every box in the first three parts is ticked.

### Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [x] All CI jobs are green on the pull request
- [x] The migration works on a database with accounts. They keep their data and start with the switch off

### In the browser

- [x] Turning on the switch sends the link, and the page shows "One step left"
- [x] The link works in a browser without a login, and only after the button is pressed
- [x] After that, the page shows the switch as on, without "One step left"
- [x] A changed link and a link older than 24 hours say that they don't work any more
- [x] The fourth link of a day is refused with the message from the spec
- [x] With n8n stopped, the page says that the email couldn't be sent
- [x] Both pages work at 390 pixels, and with only the keyboard

### Privacy

- [x] A student who never confirmed is not in the digest, even with the switch on
- [x] A student who turned the switch off is not in the digest
- [x] A second student can't see or change the switch of the first one
- [x] The link doesn't work as a login, and a login doesn't work as a link
- [x] The pull request contains no keys, passwords or connection strings

### After the merge

- [ ] The merge deployed the new version, and the accounts and notes are still there
- [ ] On the live app, a confirmed student gets the digest at 08:00 at their own address
- [ ] On the live app, a student who didn't turn it on gets nothing

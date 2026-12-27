# Phase 7: MCP server – Validation

Each pull request can be merged when every box in its part is ticked.

## Pull request 1: MCP server

### Automated checks

- [ ] `make lint` reports no problems
- [ ] `make test` passes, including the tests from earlier phases
- [ ] Both CI jobs are green on the pull request
- [ ] `make migrate` adds the table to a database that already has notes, and the notes stay

### In Claude Code

Follow the README from the start, with the test account.

- [ ] `claude mcp list` shows `study-shelf` as connected, and `/mcp` shows four tools
- [ ] "List my courses" gives the same courses and note counts as the web app
- [ ] "Find my notes about joins" finds the right notes
- [ ] "Read the note about joins and summarize it" uses the whole text of the note
- [ ] "Save a note about MCP in one of my courses" asks for approval, and the note is then in the web app
- [ ] Asking for a course that does not exist gives a clear error, and no note is added
- [ ] After removing the key, the tools stop working

### Privacy and safety

- [ ] With a key of the first student, the agent can't find or read a note of the second student
- [ ] <http://localhost:8000/mcp> answers `401` in the browser, also for a logged-in student
- [ ] In DBeaver, `access_keys` shows no key, only hashes
- [ ] The terminal of `make api` shows no key
- [ ] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [ ] The pull request contains no keys, passwords or connection strings

## Pull request 2: Access keys page

### Automated checks

- [ ] `make lint` reports no problems
- [ ] `make test` passes, including the tests from earlier phases
- [ ] Both CI jobs are green on the pull request

### In the browser

- [ ] A new key is shown once with its command, and both **Copy** buttons work
- [ ] Claude Code connects with the copied command, without changing it
- [ ] Clicking next to the window or pressing `Esc` does not close it before **Done**
- [ ] After **Done** and after a reload, the key can't be seen anywhere
- [ ] Removing a key asks first, and Claude Code then loses access
- [ ] The second student sees none of the first student's keys

### Design

- [ ] The page and the window match the images in [requirements.md](requirements.md)
- [ ] At 390 pixels wide, nothing is cut off and the page does not scroll sideways
- [ ] Everything works with only the keyboard

### Safety

- [ ] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [ ] The pull request contains no keys, passwords or connection strings

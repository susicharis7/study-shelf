# Phase 7: MCP server – Validation

Each pull request can be merged when every box in its part is ticked.

## Pull request 1: MCP server

### Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [x] Both CI jobs are green on the pull request
- [x] `make migrate` adds the table to a database that already has notes, and the notes stay

### In Claude Code

Follow the README from the start, with the test account.

- [x] `claude mcp list` shows `study-shelf` as connected, and `/mcp` shows four tools
- [x] "List my courses" gives the same courses and note counts as the web app
- [x] "Find my notes about joins" finds the right notes
- [x] "Read the note about joins and summarize it" uses the whole text of the note
- [x] "Save a note about MCP in one of my courses" asks for approval, and the note is then in the web app
- [x] Asking for a course that does not exist gives a clear error, and no note is added
- [x] After removing the key, the tools stop working

### Privacy and safety

- [x] With a key of the first student, the agent can't find or read a note of the second student
- [x] <http://localhost:8000/mcp> answers `401` in the browser, also for a logged-in student
- [x] In DBeaver, `access_keys` shows no key, only hashes
- [x] The terminal of `make api` shows no key
- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [x] The pull request contains no keys, passwords or connection strings

## Pull request 2: Access keys page

### Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [x] Both CI jobs are green on the pull request

### In the browser

- [x] A new key is shown once with its command, and both **Copy** buttons work
- [x] Claude Code connects with the copied command, without changing it
- [x] Clicking next to the window or pressing `Esc` does not close it before **Done**
- [x] After **Done** and after a reload, the key can't be seen anywhere
- [x] Removing a key asks first, and Claude Code then loses access
- [x] The second student sees none of the first student's keys

### Design

- [x] The page and the window match the images in [requirements.md](requirements.md)
- [x] At 390 pixels wide, nothing is cut off and the page does not scroll sideways
- [x] Everything works with only the keyboard

### Safety

- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [x] The pull request contains no keys, passwords or connection strings

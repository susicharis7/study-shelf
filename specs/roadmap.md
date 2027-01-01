# Roadmap

Study Shelf is built in the 10 phases required by the course. The finished, deployed project is due on **10 January 2027**.

## Rules

- Finish one phase, with its tests, before starting the next.
- Each phase has its own spec folder, its own branch and at least one pull request.
- A phase may be split into several pull requests. Each part gets its own branch from an up-to-date `main`, and all parts share the phase's one spec folder.
- Two phases are never merged into one.
- To change direction, update this file and the spec first, then the code.
- A phase gets a ✅ after its last pull request is merged. The mark is the first commit on the next phase's branch. Phase 10 is marked in a small closing pull request.
- If a date slips, cut extras first. Never cut something the course requires.

## Schedule

| # | Phase | Merged by |
|:--:|---|---|
| 1 | Constitution and skeleton | 24 December |
| 2 | Database schema | 26 December |
| 3 | Authentication | 27 December |
| 4 | Core backend | 29 December |
| 5 | Core frontend | 31 December |
| 6 | Automation (n8n) | 2 January |
| 7 | MCP server | 3 January |
| 8 | RAG (Ask) | 5 January |
| 9 | Deployment and CI/CD | 7 January |
| 10 | Final polish | 8 January |
| – | Time for fixes | 9–10 January |

Phases 1 to 5 need no new course material. Phases 6 to 9 start when their course material arrives, or right after the previous phase if it is late.

**Before the first deploy in Phase 9:** the DigitalOcean account and the domain are ready, so the deployment days are not spent waiting for approval.

---

## Phase 1: Constitution and skeleton ✅

**Pull request 1: constitution**
- Mission, tech stack, roadmap and `CLAUDE.md`
- `.gitignore` that keeps secrets out of git
- A pull request template

**Pull request 2: skeleton**
- The Phase 1 spec folder: requirements, plan and validation
- FastAPI app with `GET /api/health`, which also checks the database
- React app that shows whether the API is reachable
- PostgreSQL running locally, with setup steps in the README
- GitHub Actions running the backend and frontend tests on every pull request

**Done when** the constitution is merged, the backend, React app and PostgreSQL run locally, and the health endpoint answers.

## Phase 2: Database schema ✅

- Models and Alembic migrations for `users`, `courses`, `notes`, `tags`, `note_tags` and `revoked_tokens`
- Seed data with two users, so privacy can be checked by hand
- Tests for the relationships and database rules

**Done when** migrations create every table in an empty database, the seed data loads and the tests pass.

## Phase 3: Authentication ✅

**Pull request 1: login API**
- Register, log in and log out in the API, with hashed passwords
- Protected endpoints that reject missing, expired and revoked tokens

**Pull request 2: login pages**
- The look of the app: colors, bookshelf and sidebar
- Register and login pages, a log out button and protected pages

**Done when** a user can register, log in and log out in the browser, and a test shows the same token is rejected right after logout.

## Phase 4: Core backend ✅

- Create, read, update and delete endpoints for courses, tags and notes
- Tags, status and review due date on notes
- Changing a note's tags also updates its `updated_at`
- Notes filtered by course, tag and status
- Input validation, and tests that a second user gets `404`

**Done when** every endpoint is validated, private to its user and tested.

## Phase 5: Core frontend ✅

**Pull request 1: courses and tags**
- Courses in the sidebar, with a page for each one
- Create, rename and delete courses and tags

**Pull request 2: note cards and filters**
- Notes as cards, and a window with the whole note
- Filters for course, tag and status

**Pull request 3: note form**
- Create, edit and delete notes
- Tags, status and review due date on the note form

All three have loading, empty and error states, on phone and computer screens.

**Done when** a student can do everything from Phase 4 in the browser.

## Phase 6: Automation (n8n) ✅

- An endpoint that returns the notes that are overdue or due soon and not Done, protected by a secret
- A scheduled n8n workflow that emails them to each student as a digest
- A second workflow that alerts the owner when the digest fails
- Both workflow exports, without credentials, in `n8n/`
- Tests that leave out Done notes, notes without a date and another user's notes

**Done when** the workflow runs against the app, the digest contains only the notes that match the rule in the Phase 6 spec, and the tests pass.

## Phase 7: MCP server ✅

**Pull request 1: MCP server**
- Access keys, so an agent can prove which student it works for
- Four tools: list courses, search notes, read a note and add a note
- The same services and privacy rules as the API
- README steps for connecting the server to an agent
- Tests for every tool, including one with a second user

**Pull request 2: Access keys page**
- A page where a student creates and removes keys

**Done when** all the tools work from Claude Code, including the one that writes, and the tests pass.

## Phase 8: RAG (Ask) ✅

**Pull request 1: Ask API**
- A search by meaning and by words in the user's own notes, with a reranker
- An endpoint that answers from the notes it found and names them as sources
- A clear reply when the notes do not contain the answer
- Tests for sources, for a question with no answer, for a question that asks for secrets and for a second user

**Pull request 2: Ask page**
- A chat with follow-up questions
- Links from each answer to the notes it used, and a page for one note
- Answers from Groq instead of OpenRouter, because it is faster and allows more questions a day

**Done when** Ask answers with sources, and a test shows it never uses another user's notes.

## Phase 9: Deployment and CI/CD ✅

**Pull request 1: Deployment**
- Terraform for one server at DigitalOcean
- Automatic deployment of every merge to `main`, followed by a health check
- n8n on the same server, so the digest does not depend on a laptop
- The digest and Ask working against the live app, and the MCP server connected to it
- A limit on slow note searches, so one student can't slow down the app for the others
- A limit on Ask questions, so one student can't use up the free questions of the day

**Pull request 2: Daily email**
- A switch for the daily review email, off at first
- A link that confirms the address before the first email

**Done when** Terraform creates the hosting, CI tests every pull request and deploys every merge, the live URL works, and the hosted n8n sends the digest from the live app.

## Phase 10: Final polish ✅

- README with the live URL and steps to run the app, run the tests and connect the MCP server
- A full check of every feature on the live app, with fixes for what it finds
- Small improvements from that check: a logo, messages after every change, and an eye that shows the password

**Done when** the README is complete, all checks are green and there are no known bugs.

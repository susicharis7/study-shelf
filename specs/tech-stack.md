# Tech Stack

This stack is fixed. To change it, record the decision in [Decisions](#decisions) first, then change the code.

## Overview

| Part | Choice |
|---|---|
| Backend | Python 3.12, FastAPI, Pydantic |
| Database access | SQLAlchemy 2, with Alembic for migrations |
| Database | PostgreSQL 17, with pgvector for the search by meaning |
| Login | Email and password, 8-hour JWT in an httpOnly cookie, with server-side logout |
| Frontend | React with Vite, in JavaScript |
| Frontend state and pages | Zustand, React Router |
| Styles and icons | Tailwind CSS, Lucide icons, React DayPicker for the calendar |
| Tests | pytest for the backend, Vitest for the frontend |
| Code style | Ruff for the backend, ESLint for the frontend |
| CI/CD | GitHub Actions |
| Automation | n8n |
| Agent access | MCP server inside the API, with the official MCP SDK for Python |
| Ask | Search by meaning and by words, small models for embeddings and reranking inside the API, and AI models at Groq, on its free plan, for the answers |
| Hosting | One DigitalOcean server with Docker, and Caddy for HTTPS |
| Infrastructure | Terraform |

## Repository layout

```text
study-shelf/
├── backend/      # FastAPI app, migrations and tests
├── frontend/     # React app and tests
├── n8n/          # Exported workflows and their setup (Phase 6)
├── deploy/       # What runs on the server (Phase 9)
├── infra/        # Terraform (Phase 9)
├── docs/         # The pictures of the README (Phase 10)
├── scripts/      # Local database, n8n and settings scripts
├── specs/        # Constitution and one folder per phase
├── Makefile      # Commands to run and test the app
└── CLAUDE.md     # Rules for AI agents
```

## Backend rules

- All endpoints live under `/api`, except the MCP server at `/mcp`. Request and response bodies are JSON.
- Pydantic validates all input. Status codes are meaningful: `201` created, `204` deleted, `401` not logged in, `404` not found, `409` conflict, `422` invalid input.
- Routers stay thin. Logic lives in `services/`, so the API, MCP server and Ask share the same rules.
- Endpoints get their database session from `get_db`, which lets at most 15 requests in at a time. The others wait their turn.
- `GET /api/health` reports whether the API can reach the database.
- CORS allows only the frontend addresses set in the configuration.

### Privacy

- Every query for courses, notes and tags is limited to the logged-in user.
- Another user's item returns `404`, so the API does not reveal that it exists.
- A note can use only a course and tags that belong to the same user.
- Every endpoint that touches user data has a test with a second user.
- The one exception to the first rule is `GET /api/digest`, which n8n uses for all students who turned on the daily email and confirmed their address. Only a secret opens it, and it never sends the text of a note.

### Ask

- Only the question, the chat so far and the matching parts of the student's own notes go to Groq. The page says so.
- An answer that names no note as its source is not shown.
- The AI model has no tools, and no setting, key or password is ever in the text it gets.
- No request waits for an AI model while it holds a database connection.
- Tests never call a real AI model. The rules are in the [Phase 8 spec](2026-12-29-ask/requirements.md).

### Login and logout

- Passwords are stored only as Argon2 hashes.
- Login sets a signed JWT with a unique token ID (`jti`) in an httpOnly, `SameSite=Lax` cookie. It lasts 8 hours and is never in the body of an answer.
- An AI agent uses an access key instead, which opens only `/mcp`. The database holds only its hash. The rules are in the [Phase 7 spec](2026-12-27-mcp-server/requirements.md).
- Logout saves that `jti` in PostgreSQL until the token expires. Protected endpoints reject a saved `jti` with `401`.
- A test confirms that the same token is rejected immediately after logout.
- There are no refresh tokens. When a token expires, the user logs in again.

## Database

Alembic migrations make every schema change. The app never creates tables on its own.

| Table | Holds | Main columns |
|---|---|---|
| `users` | Accounts | `id`, `email` (unique), `password_hash`, `daily_email`, `email_confirmed_at` (optional) |
| `courses` | A user's courses | `id`, `user_id`, `name` |
| `notes` | Notes in a course | `id`, `user_id`, `course_id`, `title`, `body`, `status`, `review_due_date` (optional) |
| `tags` | A user's tags | `id`, `user_id`, `name` |
| `note_tags` | Which tags are on which notes | `note_id`, `tag_id`, `user_id` |
| `revoked_tokens` | Logged-out tokens | `jti`, `expires_at` |
| `access_keys` | Keys for AI agents | `id`, `user_id`, `name`, `key_hash` |
| `note_parts` | Parts of notes, prepared for Ask | `id`, `user_id`, `note_id`, `position`, `title`, `text`, `words`, `embedding` |

- **One-to-many:** a user has many courses and tags, a course has many notes, and a note has many parts.
- **Many-to-many:** notes and tags, through `note_tags`.
- The first five tables are the main data model. `revoked_tokens` only supports logout, `access_keys` only the MCP server, and `note_parts` only Ask.
- Foreign keys include `user_id`, so the database refuses a note that uses another user's course or tag.
- Exact types, limits and delete rules are in the [Phase 2 spec](2026-12-23-database-schema/requirements.md).

## Frontend rules

- `src/services/api.js` is the only file that calls the API.
- Zustand holds the login state, the courses and tags, short messages such as "Note saved", and unsaved text.
- Every request shows a loading state and a readable error. Empty lists say what to do next.
- Styles are Tailwind classes in the JSX. `src/index.css` is the only CSS file: it loads Tailwind and names the colors.
- Only the colors in `src/index.css` exist. Tailwind's own colors are turned off. The design is in the [Phase 3 spec](2026-12-24-authentication/requirements.md#design).
- An inline `style` is only for sizes that are calculated in the code, such as the drawn books.
- Styles start from small screens and scale up.
- Pages that need a login redirect to the login page.

### Frontend folders

Every component and page has its own folder. Its tests are in a `test/` folder inside it.

```text
frontend/src/
├── components/       # Shared parts
│   └── field/
│       ├── Field.jsx
│       └── test/
│           └── Field.test.jsx
├── pages/            # One folder for each page, such as login/
├── services/         # api.js, the only file that calls the API, and rules for names and dates
├── stores/           # Zustand stores
├── test/             # Tests of the whole app, and the test setup
├── App.jsx           # The addresses, and who may open them
├── index.css         # Tailwind and the colors
└── main.jsx          # Starts the app
```

## Tests

- Every phase adds tests for its backend logic, and all earlier tests keep passing.
- Backend coverage stays at 50% or higher, and CI checks it.
- Tests use their own database, never the development one.
- CI runs all tests and code style checks on every pull request, starting with the first pull request that contains code.

## Local setup

- PostgreSQL 17 from Homebrew runs on **port 5440**, not the default 5432. Study Shelf has its own server and data folder, `~/.study-shelf/postgres`.
- `make` commands start the database, the API and the React app, and run the tests.
- Node 24 runs the frontend tools.
- n8n runs in Docker on port 5678, in its own Colima machine named `study-shelf`, apart from other projects. Its settings are in `~/.study-shelf/n8n`.
- DBeaver is used to look at the data, never to change the schema.
- `uv` manages Python and the backend packages. `npm` manages the frontend packages.
- `backend/.env.example` and `frontend/.env.example` list every setting and contain no secrets. The local database has no password.

## Secrets

- API keys, passwords and connection strings never go into git or into a chat with an agent.
- Local secrets live in `.env` files, which git ignores. Deployed secrets live only on the server, which creates them itself, and the key for deploying in GitHub's secrets.
- Terraform state and `.tfvars` files can contain secrets, so git ignores them too.

## Deployment rules

- Terraform creates the infrastructure, and the app has a public URL. Only the owner runs `terraform apply`, never CI.
- Every merge to `main` runs the tests, deploys, then checks `/api/health`.
- The web app and the API have the same address, so the login cookie works.
- The database and n8n can't be reached from the internet.
- The rules are in the [Phase 9 spec](2026-12-29-deployment/requirements.md).

## Not used

- TypeScript, Redux or a UI component library
- Docker for the app or its database in local development. Locally, only n8n runs in Docker

## Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-12-23 | FastAPI, React with Vite, PostgreSQL | Meets the project requirements and matches the course |
| 2026-12-23 | JavaScript, not TypeScript | Less setup for a small app |
| 2026-12-23 | Homebrew PostgreSQL on port 5433 | Port 5432 is already in use on the development machine |
| 2026-12-23 | JWT with revoked token IDs in PostgreSQL | Logout takes effect on the server at once |
| 2026-12-23 | Choose the host in Phase 9 | Depends on the credits available |
| 2026-12-23 | A separate PostgreSQL server for this project | Keeps other projects' databases untouched |
| 2026-12-23 | Makefile for local commands | One short command for each task |
| 2026-12-23 | Ruff and ESLint in CI | Catch simple mistakes before the review |
| 2026-12-23 | Separate database settings, such as `DB_HOST` and `DB_NAME` | No connection string is ever in git |
| 2026-12-24 | UUIDs for users, numbers for all other IDs, unique names for each user, and privacy enforced in the database | Set in the Phase 2 spec |
| 2026-12-24 | One 8-hour token in an httpOnly cookie | JavaScript can't read it, and it needs no refresh token |
| 2026-12-24 | Google's colors on cream, and Lucide icons | Set in the Phase 3 spec |
| 2026-12-24 | Tailwind CSS instead of plain CSS files | The styles are next to the elements they belong to |
| 2026-12-25 | React DayPicker for the review date | Set in the Phase 5 spec |
| 2026-12-27 | n8n in Docker, which reads the due notes through the API with a secret | Set in the Phase 6 spec |
| 2026-12-27 | The digest goes out by Gmail, with a test mode | Set in the Phase 6 spec |
| 2026-12-27 | The MCP server is part of the API, and access keys show which student an agent works for | Set in the Phase 7 spec |
| 2026-12-29 | Ask searches by meaning with pgvector and by words, and free AI models write the answers | Set in the Phase 8 spec |
| 2026-12-29 | The embedding model and the reranker run inside the API | They are free, have no daily limit and keep the notes at home until a question is asked |
| 2026-12-29 | Groq writes the answers instead of OpenRouter | Answers in about a second instead of 9 to 25, about 200 free questions a day instead of 50, and no training with the notes |
| 2026-12-29 | The local database moves from port 5433 to 5440 | Port 5433 is also needed by another program on the development machine |
| 2026-12-29 | One DigitalOcean server with 2 GB for the app, the database and n8n | Set in the Phase 9 spec |
| 2026-12-29 | The daily email is a switch, and a link confirms the address | Nobody gets an email they didn't ask for |

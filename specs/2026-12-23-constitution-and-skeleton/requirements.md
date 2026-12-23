# Phase 1: Constitution and skeleton – Requirements

## Goal

The project has its constitution, and an empty but working app: PostgreSQL, the API and the React app run locally and talk to each other. CI checks every pull request from here on.

Phase 1 has two pull requests that share this spec:

1. **Constitution:** mission, tech stack, roadmap, agent rules and pull request template. Merged on 2026-12-23.
2. **Skeleton:** everything below.

## In scope

### Local database
- A PostgreSQL 17 server used only by Study Shelf, on port 5433, with its data in `~/.study-shelf/postgres`.
- It accepts connections only from the same computer, so it needs no password.
- Two databases: `study_shelf` for development and `study_shelf_test` for tests.
- One command starts it. The first run also creates the data folder and both databases.

### API
- `GET /api/health` runs a small query to check the database.

| Database | Status | Body |
|---|---|---|
| Reachable | `200` | `{"status": "ok", "database": "ok"}` |
| Not reachable | `503` | `{"status": "error", "database": "unavailable"}` |

- When the database is down, the answer comes within about 3 seconds and does not include the connection address or the error text.
- Settings come from environment variables or `backend/.env`.
- CORS allows only the frontend addresses in the settings.

### React app
- One page with the name Study Shelf and one status message:

| Situation | Message |
|---|---|
| Waiting for the answer | Checking the connection… |
| API and database work | The API and database are connected. |
| API works, database does not | The API is running, but it can't reach the database. |
| API does not answer | Can't reach the API. |

- Only `src/services/api.js` calls the API.
- The page is readable on phone and computer screens, with minimal styling.

### Commands

| Command | What it does |
|---|---|
| `make setup` | Installs packages and creates missing `.env` files from the examples |
| `make db` / `make db-stop` | Starts or stops the local database |
| `make api` | Runs the API on port 8000 |
| `make web` | Runs the React app on port 5173 |
| `make test` | Runs all tests |
| `make lint` | Checks code style |

### CI
- GitHub Actions runs on every pull request and on every push to `main`.
- **Backend:** Ruff, then pytest with a real PostgreSQL 17, failing below 50% coverage.
- **Frontend:** ESLint, Vitest and a production build.

### README
- What the app is, what to install, how to run it and how to run the tests.

## Out of scope

- Tables, models, Alembic and seed data: Phase 2
- Accounts, login, page navigation, Zustand and React Router: Phase 3
- The app's visual design: Phase 3
- Deployment and Terraform: Phase 9

## Decisions

| Decision | Why |
|---|---|
| A separate database server for this project | Other projects' databases on the same computer stay untouched |
| A Makefile for daily commands | Short to type, and the README explains what each one runs |
| Ruff and ESLint in CI | They catch simple mistakes before the review |
| `503` when the database is down | The deployment check in Phase 9 can rely on the status code alone |
| Tests use a real PostgreSQL | They check the same database the app runs on |

## Context

- The phase follows Phase 1 in [roadmap.md](../roadmap.md) and the rules in [tech-stack.md](../tech-stack.md).
- There is no database design to review yet. It comes in the Phase 2 spec.

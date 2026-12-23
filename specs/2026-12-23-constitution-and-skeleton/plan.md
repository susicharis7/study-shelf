# Phase 1: Constitution and skeleton – Plan

The constitution was delivered in the first pull request. These task groups are for the second one, the skeleton. Each group ends in one commit.

## 1. Local database

- Add `scripts/db.sh` with `start` and `stop`. `start` is safe to run again when the server is already running.
- On the first start, create the data folder, the `study_shelf` user and both databases.
- Stop with a clear message if PostgreSQL 17 is missing or port 5433 is taken by something else.
- Add a `Makefile` with `db` and `db-stop`.

**Commit:** Add local database commands

## 2. API with health check

- Set up `backend/` with uv, Python 3.12 and `backend/.env.example`.
- Add `config.py`, `database.py` and `main.py` with CORS, plus the health router and service.
- Write tests for a working database, an unreachable database, an allowed and a refused CORS address.
- Make the tests refuse to run on a database whose name does not end in `_test`.
- Add `make api`, and the backend parts of `make setup`, `make test` and `make lint`.

**Commit:** Add API with health check

## 3. React app with status page

- Set up `frontend/` with Vite, React and `frontend/.env.example`.
- Add `services/api.js` and the status page.
- Write a test for each of the four status messages.
- Add `make web`, and the frontend parts of `make setup`, `make test` and `make lint`.

**Commit:** Add React app with status page

## 4. CI

- Add `.github/workflows/ci.yml` with one backend job and one frontend job that run side by side.
- Give the workflow read-only access to the repository.

**Commit:** Run tests and linting on every pull request

## 5. README

- Write the setup, run and test steps, then follow them from the start to check them.

**Commit:** Add setup and test steps to the README

## Libraries

Approving this spec approves these. The lock files record the exact versions.

| Part | Library | Used for |
|---|---|---|
| Backend | FastAPI, Uvicorn | The API and the server that runs it |
| Backend | SQLAlchemy, Psycopg 3 | Connecting to PostgreSQL |
| Backend | pydantic-settings | Reading the settings |
| Backend, development | pytest, pytest-cov, httpx2 | Tests, coverage and FastAPI's test client |
| Backend, development | Ruff | Code style |
| Frontend | React, React DOM | The app |
| Frontend, development | Vite and its React plugin | Running and building the app |
| Frontend, development | Vitest, jsdom, Testing Library (React, DOM and jest-dom) | Tests |
| Frontend, development | ESLint with its rule sets, `globals` and React plugins | Code style |

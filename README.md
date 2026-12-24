# Study Shelf

A personal study library for students. Keep notes for each course, organize them with tags, track what still needs studying and, later, ask questions about your own notes.

This is the course project for IT 502 AI-Driven Software Engineering at International Burch University. It is built phase by phase from written specs.

**Status:** Phase 3, authentication. The API can register users, log them in and log them out. The web app is still only a status page. See the [roadmap](specs/roadmap.md).

**Built with:** FastAPI, React with Vite, Tailwind CSS, and PostgreSQL.

## What you need

These steps are for a Mac with [Homebrew](https://brew.sh).

| Tool | Install |
|---|---|
| PostgreSQL 17 | `brew install postgresql@17` |
| uv, which also installs Python 3.12 | `brew install uv` |
| Node 24 | `brew install node@24`, then follow its note about `PATH`. In a new terminal, `node --version` should show v24 |
| make | `xcode-select --install`, if `make --version` does not work |

## Run it locally

**1. Get the code.** Run every command below from the `study-shelf` folder.

```bash
git clone https://github.com/susicharis7/study-shelf.git
cd study-shelf
```

**2. Install the packages.** This also creates `backend/.env` and `frontend/.env` from the examples and adds a random `JWT_SECRET`, which signs the login tokens. If you already have these files, it only adds missing settings.

```bash
make setup
```

**3. Start the database.** The first run creates it. It uses port 5433 and its own folder, `~/.study-shelf/postgres`, so other PostgreSQL servers on your computer are not affected.

```bash
make db
```

**4. Create the tables and load the example data.**

```bash
make seed
```

This adds two example users with courses, notes and tags, and shows their password in the terminal. Running it again replaces only those two users. To choose the password yourself, set `SEED_PASSWORD` in `backend/.env`. To create the tables without example data, run `make migrate` instead.

**5. Start the API and the web app**, each in its own terminal.

```bash
make api
```

```bash
make web
```

**6. Open the app** at <http://localhost:5173>. It should say "The API and database are connected."

| Address | What it is |
|---|---|
| <http://localhost:5173> | The web app |
| <http://localhost:8000/api/health> | The health check |
| <http://localhost:8000/docs> | The API documentation |

### Try the login

The API documentation at <http://localhost:8000/docs> can send requests. Open an endpoint, choose **Try it out**, then **Execute**:

1. `POST /api/auth/login` with an example user and the password from `make seed`, or `POST /api/auth/register` with a new email and a password of at least 12 characters.
2. `GET /api/auth/me` shows who is logged in. The browser keeps the login in a cookie for 8 hours.
3. `POST /api/auth/logout` ends the login. `GET /api/auth/me` then answers `401`.

### Update and stop

After getting new code, run `make setup` and `make migrate` to update the packages and tables.

Press `Ctrl+C` to stop the API or the web app. Run `make db-stop` to stop the database.

## Run the tests

```bash
make test
```

This starts the database if needed and runs the backend and frontend tests. Backend tests use a separate database, `study_shelf_test`, and fail if coverage drops below 50%.

To check the code style:

```bash
make lint
```

GitHub Actions runs both on every pull request.

## Look at the database

In DBeaver, create a PostgreSQL connection with these settings:

| Setting | Value |
|---|---|
| Host | `localhost` |
| Port | `5433` |
| Database | `study_shelf` |
| Username | `study_shelf` |
| Password | Leave empty |

The tables are under **Schemas → public**. The local database accepts connections only from your own computer.

## What each command runs

| Command | What it runs |
|---|---|
| `make setup` | `uv sync` in `backend/`, `npm ci` in `frontend/`, then `scripts/env.sh`, which adds missing settings |
| `make db`, `make db-stop` | `scripts/db.sh start`, `scripts/db.sh stop` |
| `make migrate` | Starts the database, then `uv run alembic upgrade head` in `backend/` |
| `make seed` | Checks that the database is local, then `make migrate`, then `uv run python -m app.seed` in `backend/` |
| `make api` | `uv run uvicorn app.main:app --reload --port 8000` in `backend/` |
| `make web` | `npm run dev` in `frontend/` |
| `make test` | `uv run pytest` in `backend/`, `npm test` in `frontend/` |
| `make lint` | `uv run ruff check .` and `uv run ruff format --check .` in `backend/`, `npm run lint` in `frontend/` |

## Project folders

| Folder | What is in it |
|---|---|
| [backend](backend) | The API, database migrations and tests |
| [frontend](frontend) | The web app and its tests |
| [scripts](scripts) | The scripts for the local database and settings |
| [specs](specs) | The mission, tech stack, roadmap and one spec for each phase |

# Study Shelf

A personal study library for students. Keep notes for each course, organize them with tags, track what still needs studying, and ask questions about your own notes.

This is the course project for IT 502 AI-Driven Software Engineering at International Burch University. It is built phase by phase from written specs.

**Status:** Phase 9, Deployment and CI/CD. In the browser you can register, log in, organize courses and tags, and write, edit, delete and filter your notes. If you turn on the daily email, n8n sends you the notes that are due for review every morning. An AI agent, such as Claude Code, can search, read and add notes with an access key that you create in the app. On the Ask page you can ask questions about your own notes, and each answer links to the notes it used. Every merge to `main` is tested and put online by GitHub Actions. See the [roadmap](specs/roadmap.md).

**Built with:** FastAPI, React with Vite, Tailwind CSS, PostgreSQL with pgvector, n8n, the MCP SDK for Python, small AI models inside the API, and AI models at Groq. The live app runs in Docker on a server that Terraform creates.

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

**2. Install the packages.** The first time, this also downloads two small AI models for Ask, about 150 MB, into `backend/.models`. It creates `backend/.env` and `frontend/.env` from the examples and adds two random secrets: `JWT_SECRET` signs the logins and the links in emails, and `DIGEST_SECRET` protects the requests between the API and n8n. If you already have these files, it only adds missing settings.

```bash
make setup
```

**3. Start the database.** The first run creates it. It uses port 5440 and its own folder, `~/.study-shelf/postgres`, so other PostgreSQL servers on your computer are not affected. If pgvector is missing, it is built and added to PostgreSQL 17 first, which takes a few seconds.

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

**6. Open the app** at <http://localhost:5173>. It should show the login page. If it says that Study Shelf isn't answering, check that `make api` is running, then choose **Try again**.

| Address | What it is |
|---|---|
| <http://localhost:5173> | The web app |
| <http://localhost:8000/api/health> | The health check |
| <http://localhost:8000/docs> | The API documentation |
| `http://localhost:8000/mcp` | The MCP server, for AI agents with an access key. A browser gets an error here |

### Try the login

1. Log in with an example user and the password from `make seed`, or choose **Create an account** and use a password of at least 12 characters.
2. Reload the page. You stay logged in for 8 hours.
3. Choose **Log out** at the bottom of the sidebar. In a narrow window, open the menu first.

### Try courses and tags

1. Open a course in the sidebar. The pencil renames it, and the red bin deletes it with all its notes.
2. Choose **+** next to **Courses** to add one.
3. Choose **Tags** to add, rename and delete tags. Deleting a tag keeps its notes.

### Try writing a note

1. Choose **Add note** and fill in the form. Only the title and the course are required.
2. Under **Tags**, type a new name and press `Enter` to create a tag without leaving the form.
3. Leave the form before you save, then open it again. Your text is still there until you save it, throw it away, log out or close the tab.
4. The pencil on a card changes the note. **Delete note** is in the same form.

### Try notes and filters

1. Open **All notes**, or a course to see only its notes. **Expand** shows a whole note when it doesn't fit on its card.
2. Choose a status and one or more tags above the notes. A note must have all of them.
3. Reload the page. The filters are in the address, so they stay.
4. In **Tags**, choose a number of notes to see the notes with that tag.

### Try the API

The API documentation at <http://localhost:8000/docs> can send requests too. Open an endpoint, choose **Try it out**, then **Execute**. Your result is under **Server response**.

1. `POST /api/auth/login` with an example user. The other endpoints need this login. The exceptions are the digest, which only n8n's secret opens, and `POST /api/daily-email/confirm`, which needs the text from a link.
2. `GET /api/courses` and `GET /api/tags` show the example data with its IDs.
3. `POST /api/notes` creates a note. Use your own `course_id` and `tag_ids`.
4. `PATCH /api/notes/{note_id}` changes only the fields you send, for example `{"status": "done"}`.
5. `GET /api/notes` lists the notes. Filter them by course, status and one or more tags.

Every endpoint and rule is in the [Phase 4 spec](specs/2026-12-24-core-backend/requirements.md).

### Try the daily email

Every morning at 08:00, n8n emails you your notes that are overdue or due in the next 3 days. It's off until you turn it on. It needs n8n, with Docker and a Google account. The rest of the app also works without it.

**1. Set up n8n** with the [n8n guide](n8n/README.md), and publish **Confirm email** there. On your computer, every email goes to the test address that you choose in that guide.

**2. Turn it on.** Log in with your own account, choose **Daily email** in the sidebar and turn the switch on. For the example users from `make seed`, it is already on and confirmed.

**3. Confirm the address.** Open the link in the email on this computer and choose **Confirm this address**. The link works for 24 hours, and you can get 3 a day. Back on **Daily email**, "One step left" is gone.

**4. Get the email.** Give a note that isn't Done a review date in the next 3 days, then [run the digest by hand](n8n/README.md#try-it).

You can turn the switch off at any time. If the page says that it couldn't send the email, see [what to check](n8n/README.md#if-something-doesnt-work).

### Ask your notes

Ask answers a question in English from your own notes and names the notes it used. It needs a free key from Groq. Without one, only Ask is off.

**1. Get a key.** Create a free account at [console.groq.com](https://console.groq.com) and create an API key under **API Keys**.

**2. Add the key** to `backend/.env`, after `GROQ_API_KEY=`. If the line is missing, run `make setup` first. Never put it into `.env.example` or into a chat with an agent. Then start `make api` again.

**3. Ask.** Log in with the first example user that `make seed` shows, and choose **Ask** in the sidebar.

1. Ask "How do I combine two tables?". The answer has numbers such as `[1]`, and under it are links to the notes it used.
2. Open a source, then choose **Back to Ask**. The chat is still there.
3. Ask a follow-up question, for example "What does NULL have to do with it?".
4. Ask something that is not in your notes, for example "What is the capital of France?". Ask says that it couldn't find it.
5. **New chat** clears the chat. A reload and logging out clear it too, because it is never saved.

An answer usually takes a few seconds, and longer when many notes are new.

**If Ask can't answer right now**, check these:

- `GROQ_API_KEY` and `GROQ_MODELS` are in `backend/.env`, and you started `make api` again after adding them.
- `make setup` finished, so the two small models are there.
- The free questions of the day are not used up. There are about 200 for everyone together, and only a few a minute.

The endpoint behind the page is `POST /api/ask`. You can try it in the [API documentation](#try-the-api) too.

**What leaves your computer:** your question, the chat so far and the parts of your notes that match it best, 5 at most, go to Groq in the United States. Groq [may not train AI models](https://console.groq.com/docs/legal/services-agreement) with them. It can keep them for [up to 30 days](https://console.groq.com/docs/your-data) to look into errors or abuse, which you can turn off in its [data settings](https://console.groq.com/settings/data-controls). The search itself runs on your computer.

The models are in `GROQ_MODELS` in `backend/.env`. The [Phase 8 spec](specs/2026-12-29-ask/requirements.md) explains how Ask searches, answers and protects your data.

### Connect an AI agent

Study Shelf has an MCP server, so an AI agent can work with your notes. These steps are for [Claude Code](https://code.claude.com/docs/en/setup), used with your own Claude account. This needs no key from Groq. The rest of the app also works without an agent.

**1. Create an access key.** Start the API and the web app, and log in. Open **Access keys** in the sidebar, choose **Add key** and give it a name, for example "My laptop". The key is shown only once, together with the command for Claude Code.

**2. Connect Claude Code.** Choose **Copy** next to the command, then paste it into your own terminal and press `Enter`. Never paste it into a chat with an agent, because the key opens your shelf. The command looks like this, with your key at the end:

```text
claude mcp add --scope user --transport http study-shelf http://localhost:8000/mcp --header "Authorization: Bearer <key>"
```

Claude Code saves the key in its settings on your computer. Choose **Done** in the web app when you have copied the command.

**3. Check the connection.** This should show `study-shelf` as connected:

```bash
claude mcp list
```

**4. Try it.** Open a new Claude Code chat. `/mcp` shows `study-shelf` with four tools. Then ask, for example:

| Ask | Tool | What it does |
|---|---|---|
| "List my courses in Study Shelf" | `list_courses` | Shows your courses and how many notes each has |
| "Find my notes about joins" | `search_notes` | Finds notes by words, course and status |
| "Read the note about joins and summarize it" | `read_note` | Reads one whole note |
| "Save a note about MCP in one of my courses" | `add_note` | Adds a note, which you then see in the web app |

Claude Code asks before it uses a tool, unless you allow it. The agent sees only your own shelf and can't change or delete a note.

**5. Disconnect.** Remove the server from Claude Code:

```bash
claude mcp remove --scope user study-shelf
```

Then remove the key in **Access keys**, so that nobody can use it again.

If the connection fails, check that `make api` is running. If the key is wrong or removed, disconnect and start again from step 1.

Other agents can connect too if they accept an address and a header, but only Claude Code is tested. The [Phase 7 spec](specs/2026-12-27-mcp-server/requirements.md) has every tool and rule.

### Update and stop

After getting new code, run `make setup` and `make migrate` to update the packages and tables.

Press `Ctrl+C` to stop the API or the web app. Run `make db-stop` to stop the database and `make n8n-stop` to stop n8n.

## Run the tests

```bash
make test
```

This starts the database if needed and runs the backend and frontend tests. Backend tests use a separate database, `study_shelf_test`, and fail if coverage drops below 50%.

To check the code style:

```bash
make lint
```

GitHub Actions runs both on every pull request. It also checks the Terraform files and builds the Docker images.

## The live app

Every merge to `main` goes online by itself:

1. GitHub Actions runs all tests again and builds the Docker images.
2. The server saves the database, updates the tables and starts the new version. If that version doesn't start, the one before it comes back.
3. GitHub Actions checks from outside that the app answers.

The [guide for the live app](infra/README.md) has every step, from the first server to loading a backup.

## Look at the database

In DBeaver, create a PostgreSQL connection with these settings:

| Setting | Value |
|---|---|
| Host | `localhost` |
| Port | `5440` |
| Database | `study_shelf` |
| Username | `study_shelf` |
| Password | Leave empty |

The tables are under **Schemas → public**. The local database accepts connections only from your own computer.

## What each command runs

| Command | What it runs |
|---|---|
| `make setup` | `uv sync` in `backend/`, `npm ci` in `frontend/`, `scripts/env.sh`, which adds missing settings, then `uv run python -m app.download_models` in `backend/` |
| `make db`, `make db-stop` | `scripts/db.sh start`, `scripts/db.sh stop` |
| `make migrate` | Starts the database, then `uv run alembic upgrade head` in `backend/` |
| `make seed` | Checks that the database is local, then `make migrate`, then `uv run python -m app.seed` in `backend/` |
| `make api` | `uv run uvicorn app.main:app --reload --port 8000` in `backend/` |
| `make web` | `npm run dev` in `frontend/` |
| `make n8n`, `make n8n-stop` | `scripts/n8n.sh start`, `scripts/n8n.sh stop` |
| `make n8n-import` | `scripts/n8n.sh import`, which loads the workflows from `n8n/workflows/` |
| `make live-…` | `scripts/live.sh`, the owner's commands for the [live app](infra/README.md) |
| `make test` | `uv run pytest` in `backend/`, `npm test` in `frontend/` |
| `make lint` | `uv run ruff check .` and `uv run ruff format --check .` in `backend/`, `npm run lint` in `frontend/` |

## Project folders

| Folder | What is in it |
|---|---|
| [backend](backend) | The API, database migrations and tests |
| [frontend](frontend) | The web app and its tests |
| [n8n](n8n) | The workflows for the daily email and their guide |
| [deploy](deploy) | The Docker images, and the scripts that run on the server |
| [infra](infra) | The Terraform files for the server, and the guide for the live app |
| [scripts](scripts) | The scripts for the local database, settings, n8n and the live app |
| [specs](specs) | The mission, tech stack, roadmap and one spec for each phase |

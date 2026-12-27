# Phase 7: MCP server – Plan

Each group ends in one commit, with its tests. Work pauses after each group for a look at the result.

## Pull request 1: MCP server

Branch: `feature/phase-7-mcp-server`

### 1. Access keys

- Add the table with a migration, then the service, schemas and router.

**Look:** at <http://localhost:8000/docs>, log in, create a key, list the keys and remove one.

**Commit:** Add access keys

### 2. MCP server

- Add the MCP SDK and the server at `/mcp`, with the key check and `list_courses`.

**Look:** connect Claude Code, run `/mcp`, and ask for your courses.

**Commit:** Add the MCP server

### 3. Search and read

- Add the word search to the notes service.
- Add `search_notes` and `read_note`.

**Look:** ask Claude Code to find a note and to summarize it.

**Commit:** Add the tools that search and read notes

### 4. Add a note

- Add `add_note`.

**Look:** ask Claude Code to save a note, then find it in the web app.

**Commit:** Add the tool that adds a note

### 5. README

- Add how to connect, use and disconnect the MCP server, and update the status.

**Commit:** Add the MCP server to the README

## Pull request 2: Access keys page

Branch: `feature/phase-7-keys-page`, started from `main` after pull request 1 is merged

### 6. Access keys page

- Add the page, its link in the sidebar and the window with a new key.

**Look:** create a key, copy the command, connect Claude Code with it, then remove the key.

**Commit:** Add the Access keys page

### 7. README

- Create the key on the page instead of in the API documentation.

**Commit:** Add the Access keys page to the README

## Files

| Folder | New files |
|---|---|
| `backend/app/` | `mcp_server.py`, `models/access_key.py`, `routers/keys.py`, `schemas/keys.py`, `schemas/mcp.py`, `services/keys.py` |
| `backend/migrations/versions/` | `0003_create_access_keys_table.py` |
| `backend/tests/` | `test_access_keys.py`, `test_mcp_server.py`, `test_note_search.py` |
| `frontend/src/` | `pages/keys/KeysPage.jsx`, `pages/keys/useKeys.js`, `components/new-key-window/NewKeyWindow.jsx`, and their tests |

These files change: `app/main.py`, `app/services/notes.py`, `app/models/__init__.py`, `app/models/note.py`, `pyproject.toml`, `uv.lock`, `tests/conftest.py`, `tests/test_same_moment.py`, `App.jsx`, `Sidebar.jsx`, `Window.jsx` (a wider window), `DeleteWindow.jsx` (also for **Remove**), `NameWindow.jsx`, `services/names.js`, `services/api.js` and `README.md`.

## Libraries

| Library | For |
|---|---|
| `mcp` 2.4, the official MCP SDK for Python | The MCP server |

## Size

About 1,500 lines for pull request 1, of which about 370 are this spec and its design, and about 700 for pull request 2.

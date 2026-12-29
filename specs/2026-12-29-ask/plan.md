# Phase 8: Ask – Plan

Each group ends in one commit, with its tests. Work pauses after each group for a look at the result.

## Pull request 1: Ask API

Branch: `feature/phase-8-ask`

### 1. Note parts

- Add pgvector to the local setup and to CI.
- Add the table with a migration.
- Delete the parts of a note when its title or text changes.

**Look:** run `make migrate`, then find the empty table `note_parts` in DBeaver.

**Commit:** Add the table for parts of notes

### 2. Prepare the notes

- Add the small model, the cutting into parts and the preparing.

**Look:** run one command that prepares the notes of the test account, then see the parts in DBeaver.

**Commit:** Prepare notes for the search

### 3. Search

- Add both searches, join their results and add the reranker.

**Look:** a table with real questions, the notes that each search finds, and the order before and after the reranker.

**Commit:** Search notes by meaning and by words

### 4. Answer

- Add the settings, the requests to OpenRouter, the rules for the model, the check of the sources and the endpoint.

**Before this step:** create a free OpenRouter account and a key, and add the key to `backend/.env`.

**Look:** at <http://localhost:8000/docs>, log in and ask a question.

**Commit:** Add the Ask endpoint

### 5. README

- Add how Ask works, how to get a key and how to run without one, and update the status.

**Commit:** Add Ask to the README

## Pull request 2: Ask page

Branch: `feature/phase-8-ask-page`, started from `main` after pull request 1 is merged

### 6. The page of a note

- Add `/notes/:id`.

**Look:** open a note by its address, edit it and come back.

**Commit:** Add a page for one note

### 7. Ask page

- Add the page, the chat and the link in the sidebar.

**Look:** ask a question, a follow-up and something that is not in the notes, then open a source.

**Commit:** Add the Ask page

### 8. Groq instead of OpenRouter

- Send the questions to Groq, and ask the second model when the first one can't answer.
- Change the settings, the texts on the page, the README and the tests. Nothing of OpenRouter stays.

**Before this step:** create a free Groq account and a key, and add the key to `backend/.env`.

**Look:** ask a question on the page. The answer comes in a few seconds.

**Commit:** Get the answers from Groq

### 9. README

- Ask on the page instead of in the API documentation.

**Commit:** Add the Ask page to the README

## Files

| Folder | New files |
|---|---|
| `backend/app/` | `download_models.py`, `models/note_part.py`, `routers/ask.py`, `schemas/ask.py`, `services/parts.py`, `services/embeddings.py`, `services/note_search.py`, `services/reranker.py`, `services/groq.py` (in step 8, instead of `services/openrouter.py`), `services/ask.py` |
| `backend/migrations/versions/` | `0004_create_note_parts_table.py` |
| `backend/tests/` | `test_note_parts.py`, `test_prepare_notes.py`, `test_meaning_search.py`, `test_groq.py` (in step 8, instead of `test_openrouter.py`), `test_ask.py` |
| `frontend/src/` | `pages/ask/AskPage.jsx`, `pages/note/NotePage.jsx`, `stores/chat.js`, `components/answer/Answer.jsx`, `components/whole-note/` (shared by the page and the window of a note), `components/library/` (the shelves behind the chat), `components/note-not-found/`, `components/menu-button/`, and their tests |

These files change: `app/config.py`, `app/database.py`, `app/dependencies.py`, `app/services/errors.py`, `app/main.py`, `app/mcp_server.py` (shares one function with Ask), `app/models/__init__.py`, `app/services/notes.py`, `pyproject.toml`, `uv.lock`, `.env.example`, `tests/conftest.py`, `tests/test_mcp_server.py`, `tests/test_same_moment.py`, `tests/test_migrations.py`, `scripts/db.sh`, `Makefile`, `.gitignore`, `ci.yml`, `App.jsx`, `app/services/ask.py`, `Sidebar.jsx`, `NoteWindow.jsx`, `NoteFormPage.jsx`, `wayBack.js`, `PageHeader.jsx`, `Button.jsx`, `Bookshelf.jsx`, `EmptyShelf.jsx`, `index.css`, `services/api.js` and `README.md`.

## Libraries

| Library | For |
|---|---|
| `pgvector` 1.0, the PostgreSQL extension, and `pgvector` for Python | Saving and comparing embeddings |
| `fastembed`, by Qdrant | Running the two small models inside the API |
| `httpx2` | Requests to Groq. It is already used in the tests |

## Size

About 2,000 lines for pull request 1, of which about 500 are this spec and its design, and about 1,800 for pull request 2.

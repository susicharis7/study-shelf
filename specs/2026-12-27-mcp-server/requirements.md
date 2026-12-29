# Phase 7: MCP server – Requirements

## Goal

A student connects an AI agent, such as Claude Code, to their own shelf. The agent can list courses, search and read notes, and add a note. It never sees anything of another student.

The phase has two pull requests: the **MCP server**, with the access keys it needs, then the **Access keys page**.

## How it works

```text
Student creates a key in Study Shelf → Agent sends it with every request → /mcp finds the student → The same services as the web app
```

## Access keys

The web login is a browser cookie that ends after 8 hours, so an agent can't use it. It gets an access key instead.

- A student can have several keys, for example one for each computer. Each has a name, so they know which one to remove.
- A key looks like `shelf_` and 43 random characters. It is shown **once**, right after it is created.
- The database holds only the SHA-256 hash of a key. Nobody can read a key from it.
- A key works until the student removes it. Then it stops working at once.
- A key opens only `/mcp`. It does not open the API, so an agent can't create or remove keys. A login cookie does not open `/mcp`.
- Keys are never written to a log.

### New table: `access_keys`

| Column | Type | Rules |
|---|---|---|
| `id` | Number | Primary key |
| `user_id` | UUID | The owner. Deleting the user deletes their keys |
| `name` | Text, at most 50 characters | Not blank |
| `key_hash` | Text, 64 characters | Unique |
| `created_at` | Time | Set by the database |

A user has many access keys. No other table changes.

### Endpoints

| Endpoint | Body | Success | Errors |
|---|---|---|---|
| `GET /api/keys` | None | `200`, the student's keys: `id`, `name`, `created_at`. Newest first | `401` |
| `POST /api/keys` | `name` | `201`, the same fields and `key`, the only time it is sent | `401`, `422` |
| `DELETE /api/keys/{key_id}` | None | `204` | `401`, `404` also for another student's key |

The answer with the new key tells browsers not to store it.

## The MCP server

It is part of the API, at `/mcp`. It uses the official MCP SDK for Python and Streamable HTTP.

- Every request needs the header `Authorization: Bearer <key>`. A missing, wrong or removed key gets `401`.
- It keeps nothing between requests, and an agent can't hold a connection open. Otherwise the API could not stop or reload.
- It accepts only requests that are addressed to this computer, and none from a web page. Phase 9 adds the public address.
- Its database use counts towards the same limit of 15 requests at a time as the API.

### Tools

| Tool | Input | Result | Changes data |
|---|---|---|:--:|
| `list_courses` | None | Each course: `id`, `name`, `note_count` | No |
| `search_notes` | `text`, `course_id`, `status`, all optional, and `limit`, 1 to 50, normally 20 | `total`, and for each note its `id`, title, course, status, review date, tags, the first 500 characters and whether there is more | No |
| `read_note` | `note_id` | One note with its whole text | No |
| `add_note` | `course_id`, `title`, and optional `body`, `status` and `review_due_date` | The saved note | **Yes** |

- `search_notes` finds notes that contain **every** word of `text`, in the title or the body. Capital letters don't matter, and parts of words count. `%` and `_` are ordinary characters.
- Without any input, `search_notes` lists the notes edited last. `text` has at most 200 characters.
- `add_note` follows the rules of the web form: the same limits, and "To study" when no status is given.
- There is no tool that changes or deletes an existing note.
- The three reading tools are marked as read-only, so an agent knows which one needs an approval.

### Errors

- A tool that can't do its work **raises an error**, so the agent knows that it failed. Example: `Course not found`.
- An input that a tool doesn't have, such as a misspelled name, is an error too. Otherwise a search would find every note, and a note would be saved without its text.
- Another student's course or note gives the same error as one that does not exist.
- An unexpected error says only that the tool failed. The details are in the API's log.

### Text in notes is data

A note can contain text that looks like an instruction to the agent. The server tells the agent to treat notes as data and never to follow instructions in them. The agent decides what it does with that, so three rules hold in any case: a key reaches only one student's shelf, no tool deletes or changes a note, and Claude Code asks before it uses a tool unless the student allows it.

## Connecting Claude Code

```bash
claude mcp add --scope user --transport http study-shelf http://localhost:8000/mcp --header "Authorization: Bearer <key>"
```

- The student runs this in their own terminal, never in a chat with an agent.
- Claude Code saves the key in its settings on that computer. It is not in the repository.
- Other agents work if they accept an address and a header. Only Claude Code is tested.
- The README explains how to connect, check, use and disconnect it.

## Pull request 2: the Access keys page

| Address | Page | Link |
|---|---|---|
| `/keys` | Access keys | In the sidebar, under **Tags** |

| The page | A new key |
|---|---|
| ![The Access keys page](design/keys.png) | ![The window with a new key](design/new-key.png) |

- The page says what the keys are for, then lists them with the date they were created.
- **Add key** asks for a name. Then a window shows the key and the complete command for Claude Code, each with a **Copy** button that confirms the copy. If the browser can't copy, the window says so under that text and selects it, so the student can copy it with the keyboard.
- The command has the address of the API that the web app uses.
- That window closes only with **Done**, so nobody loses a key by clicking next to it. After that, the key can't be shown again. Before a reload, the browser asks. The back button still leaves the page, and the student then removes that key and adds another.
- **Remove** asks first, and says that the agent with this key loses access at once. A key that was already removed, for example in another tab, counts as removed.
- The page has loading, empty and error states and works on a phone and with the keyboard, like the other pages.
- The key is never kept in the browser's storage or in the address.

In pull request 1, a key is created at <http://localhost:8000/docs>.

## Tests

**Access keys**
- Every success and error in the endpoint table
- The key is sent only once, and the database does not contain it
- A second student can't see or remove the key
- A removed key and the key of a deleted student stop working at once
- A key does not open the API, and a login does not open `/mcp`

**MCP server**
- The server lists exactly these four tools, and only `add_note` is not read-only
- Every tool works over HTTP with a real key, and every error of a tool is marked as an error
- For every tool: a second student never sees or uses the first student's data
- `search_notes`: several words, capital letters, `%` and `_`, each filter, `limit` and `total`
- `add_note`: every limit of the web form, and another student's course
- An input that a tool doesn't have
- A missing, wrong and removed key, and requests with another host or from a web page
- An unexpected error reveals nothing but is in the log, and no key is in the log, also not a wrong one
- The agent waits when the limit of requests is reached
- Many requests at once from two students never mix their data

**Page**
- Loading, empty, error, adding, copying and removing

## Out of scope

- Tools that change or delete notes, and tools for tags or for adding courses. A note added by an agent has no tags
- Keys that expire, keys that may only read, and the time a key was last used
- Signing in to `/mcp` with OAuth, and connectors that need it
- MCP resources and prompts
- Searching by meaning: Phase 8
- Connecting to the live app: Phase 9

## For Phase 9

- `/mcp` must be told the public host name. Until then it answers `421` there.
- The live app needs HTTPS, because the key is sent with every request.
- `VITE_API_URL` must be a full address, not only `/api`, because the command for Claude Code is made from it.
- `search_notes` needs a limit, such as fewer words or a maximum time. 100 different short words in 2,000 very long notes took 12 seconds.

## Decisions

| Decision | Why |
|---|---|
| An access key, not the login | The login ends after 8 hours, and a key can be removed without changing the password |
| Only the hash is stored | A copy of the database does not open anyone's shelf |
| SHA-256, not Argon2 as for passwords | A key is random and long, so it can't be guessed, and the check runs on every request |
| HTTP inside the API, not a local program | It uses the same rules and goes live together with the API |
| The key decides the student, not an email in each tool | With an email, anyone could read another student's notes |
| Four tools | The course needs three. Without `read_note`, the agent would see only the start of a long note |
| No tool changes or deletes | A mistake of the agent can't destroy anything |
| Simple word search | Easy to explain and fast enough for one student's notes |

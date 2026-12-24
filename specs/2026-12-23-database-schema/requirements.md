# Phase 2: Database schema – Requirements

## Goal

Migrations create every table the app needs, the database itself enforces the most important rules, and seed data makes it easy to look at.

## Table design

```mermaid
erDiagram
    users ||--o{ courses : has
    users ||--o{ tags : has
    courses ||--o{ notes : contains
    notes ||--o{ note_tags : has
    tags ||--o{ note_tags : "used in"
    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        timestamptz created_at
    }
    courses {
        int id PK
        uuid user_id FK
        varchar name
        timestamptz created_at
        timestamptz updated_at
    }
    tags {
        int id PK
        uuid user_id FK
        varchar name
        timestamptz created_at
    }
    notes {
        int id PK
        uuid user_id FK
        int course_id FK
        varchar title
        text body
        varchar status
        date review_due_date
        timestamptz created_at
        timestamptz updated_at
    }
    note_tags {
        int note_id PK
        int tag_id PK
        uuid user_id FK
    }
    revoked_tokens {
        uuid jti PK
        timestamptz expires_at
    }
```

- **One-to-many:** a user has many courses and tags, and a course has many notes.
- **Many-to-many:** a note has many tags, and a tag is on many notes, through `note_tags`.

For all tables:

- Every column is required unless the table says "optional".
- Times are stored with their time zone.
- "Not blank" means at least one character that is not a space, tab or line break.
- The database sets `created_at`. It also sets the first `updated_at`, and the app's models change it on every edit. Editing a row by hand in DBeaver does not.
- Changing only a note's tags also counts as an edit. The database can't do this on its own, because tags are in another table, so Phase 4 updates the note's `updated_at` in the API.

### `users`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid | Primary key, a random ID created by the database |
| `email` | varchar(320) | Unique, stored in lowercase |
| `password_hash` | varchar(255) | An Argon2 hash, never the password |
| `created_at` | timestamptz | Set by the database |

### `courses`

| Column | Type | Rules |
|---|---|---|
| `id` | integer | Primary key, numbered by the database |
| `user_id` | uuid | The owner, from `users` |
| `name` | varchar(100) | Not blank, unique for each user, ignoring capital letters |
| `created_at`, `updated_at` | timestamptz | Set automatically, see above |

### `tags`

| Column | Type | Rules |
|---|---|---|
| `id` | integer | Primary key, numbered by the database |
| `user_id` | uuid | The owner, from `users` |
| `name` | varchar(50) | Not blank, unique for each user, ignoring capital letters |
| `created_at` | timestamptz | Set by the database |

### `notes`

| Column | Type | Rules |
|---|---|---|
| `id` | integer | Primary key, numbered by the database |
| `user_id` | uuid | The owner, always the same as the course's owner |
| `course_id` | integer | From `courses` |
| `title` | varchar(200) | Not blank |
| `body` | text | Plain text, may be empty, at most 50,000 characters |
| `status` | varchar(20) | `to_study` (default), `in_progress` or `done` |
| `review_due_date` | date | Optional |
| `created_at`, `updated_at` | timestamptz | Set automatically, see above |

### `note_tags`

| Column | Type | Rules |
|---|---|---|
| `note_id` | integer | From `notes` |
| `tag_id` | integer | From `tags` |
| `user_id` | uuid | The owner of both the note and the tag |

The primary key is `note_id` and `tag_id` together, so a tag can be on a note only once.

### `revoked_tokens`

| Column | Type | Rules |
|---|---|---|
| `jti` | uuid | Primary key, the ID of a logged-out token |
| `expires_at` | timestamptz | When the row is no longer needed |

Phase 3 starts using this table.

## Rules the database enforces

### Privacy
- A note's course must belong to the same user as the note.
- A note and its tag must belong to the same user.
- The foreign keys include `user_id`, so the database refuses anything else, even if the code has a bug.
- Code always sets a note's `user_id` and `course_id` itself. The `Note` model has no `course` shortcut, because SQLAlchemy would copy the course's owner into the note and hide the mistake.
- PostgreSQL needs a unique rule on the columns a foreign key points to, so `courses`, `tags` and `notes` each have one on `id` and `user_id` together.

### Deleting

| When this is deleted | This goes too |
|---|---|
| A user | Their courses, notes and tags |
| A course | Its notes |
| A note | Its links to tags, but not the tags |
| A tag | Its links to notes, but not the notes |

## Indexes

Primary keys and unique rules already have an index. PostgreSQL does not add one for foreign keys, so there are two more:

| Table | Columns | Makes this fast |
|---|---|---|
| `notes` | `user_id`, `course_id` | Listing a user's notes, filtering by course, and deleting a course |
| `note_tags` | `tag_id`, `user_id` | Finding the notes with a tag, and deleting a tag |

## Also in scope

- SQLAlchemy models for all six tables
- Alembic migrations that can be applied and undone
- `make migrate` to bring the development database up to date
- `make seed` to load two example users with courses, notes and tags
- Tests for the relationships and for every rule above

### Seed data
- Two users, so privacy can be checked by hand:

| User | Email |
|---|---|
| Haris Susic | `haris.susic@stu.ibu.edu.ba` |
| Becir Isakovic | `becir.isakovic@ibu.edu.ba` |

- Only the email is stored, because `users` has no name column.
- Each user has 2 courses, 3 tags and 4 notes. Both have a course called "Databases" and a tag called "Exam".
- Each user has notes with every status, with and without a review date.
- Review dates are counted from the day `make seed` runs, so some notes are always due in the next few days.
- `make seed` first checks that the database is local, then runs `make migrate`, then loads the data.
- No password is in git. `make seed` creates a random one for both users and shows it in the terminal. To choose it, set `SEED_PASSWORD` in `backend/.env`. A chosen password is not shown.
- Running it again deletes the accounts with these two emails, with all their data, and creates them again. Other users are not touched.
- It runs only when the database host is `localhost` or `127.0.0.1`.

## Out of scope

- API endpoints, input validation and services: Phases 3 and 4
- Register, log in and log out: Phase 3
- Deleting expired rows from `revoked_tokens`: Phase 3
- Search indexes for Ask: Phase 8

## Decisions

| Decision | Why |
|---|---|
| Deleting a course deletes its notes | It is what "delete course" means. The app will warn first, in Phase 5 |
| Course and tag names are unique for each user, ignoring capital letters | Lists and filters never show two identical names |
| The API and the database both protect privacy | One missed check in later code can't mix up two students' data |
| UUIDs for user IDs | They can't be guessed or counted. This is an extra layer: privacy comes from checking the owner |
| Numbers for all other IDs | Easy to read and test, and short in URLs |
| Status as text with a fixed list of values | Easier to change in a migration than a PostgreSQL enum |
| No password in the seed data | The course rules say never to commit a password |

# Phase 2: Database schema – Plan

Each group ends in one commit, with its tests. Work pauses after each group for a look at the result in DBeaver.

## 1. Migrations and account tables

- Set up Alembic, using the same database settings as the app.
- Add the `users` and `revoked_tokens` models and the first migration.
- Add `make migrate`.
- Make the tests build the test database with the migrations, and undo each test's changes afterwards.
- Test the unique and lowercase email rules.

**Look in DBeaver:** `users`, `revoked_tokens` and Alembic's own `alembic_version` table.

**Commit:** Add migrations with the account tables

## 2. Course, tag and note tables

- Add the `courses`, `tags`, `notes` and `note_tags` models and the second migration.
- Test names, status, required fields, the privacy rules and every delete rule.
- Test that the migrations can be undone and applied again, and that they match the models.
- Test which columns are optional, and that the two extra indexes exist.

**Look in DBeaver:** all six tables, and the ER diagram of the `public` schema.

**Commit:** Add course, tag and note tables

## 3. Seed data

- Add `backend/app/seed.py` and `make seed`.
- Add the optional `SEED_PASSWORD` setting.
- Test the example data, that it can run twice, leaves other users alone and refuses a database that is not local.

**Look in DBeaver:** the rows of two users.

**Commit:** Add seed data

## 4. README

- Add `make migrate` and `make seed` to the setup steps and the command table.

**Commit:** Add database steps to the README

## Libraries

Approving this spec approves these.

| Library | Used for |
|---|---|
| Alembic | Migrations, already in the tech stack |
| argon2-cffi | Argon2 password hashes, needed by the seed data now and by login in Phase 3 |

## Size

About 1,400 lines without lock files, so one pull request.

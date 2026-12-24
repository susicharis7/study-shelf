# Phase 2: Database schema – Validation

The branch can be merged when every check passes.

## Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the Phase 1 tests, with backend coverage of at least 50%
- [ ] Both CI jobs are green on the pull request

## Migrations

- [x] `make migrate` finishes without errors, and running it again changes nothing

From the `backend` folder, undo everything and apply it again. This deletes the local data:

```bash
uv run alembic downgrade base
uv run alembic upgrade head
```

- [x] Both commands finish without errors

## Seed data

- [x] `make seed` finishes and shows the password for the two example users
- [x] Running it again leaves the same number of rows

## In DBeaver

Refresh the `public` schema, then check:

- [x] There are six tables, plus `alembic_version`
- [x] The ER diagram matches the one in [requirements.md](requirements.md)
- [x] `users.password_hash` starts with `$argon2id$`
- [x] Both users have a course and a tag with the same name

### Privacy rule

This tries to put a note from one user into the other user's course:

```sql
INSERT INTO notes (user_id, course_id, title, body)
SELECT becir.id, course.id, 'Should fail', ''
FROM users becir, users haris
JOIN courses course ON course.user_id = haris.id
WHERE becir.email = 'becir.isakovic@ibu.edu.ba' AND haris.email = 'haris.susic@stu.ibu.edu.ba'
LIMIT 1;
```

- [x] The database refuses it with a foreign key error

### Delete rule

```sql
DELETE FROM courses
WHERE id = (SELECT course_id FROM notes ORDER BY id LIMIT 1);
```

- [x] The course and its notes are gone, and the tags are still there
- [x] `make seed` brings the example data back

## Safety

- [x] No password or connection string is in git
- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)

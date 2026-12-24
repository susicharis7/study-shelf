# Phase 2: Database schema – Validation

The branch can be merged when every check passes.

## Automated checks

- [ ] `make lint` reports no problems
- [ ] `make test` passes, including the Phase 1 tests, with backend coverage of at least 50%
- [ ] Both CI jobs are green on the pull request

## Migrations

- [ ] `make migrate` finishes without errors, and running it again changes nothing

From the `backend` folder, undo everything and apply it again. This deletes the local data:

```bash
uv run alembic downgrade base
uv run alembic upgrade head
```

- [ ] Both commands finish without errors

## Seed data

- [ ] `make seed` finishes and shows the password for the two example users
- [ ] Running it again leaves the same number of rows

## In DBeaver

Refresh the `public` schema, then check:

- [ ] There are six tables, plus `alembic_version`
- [ ] The ER diagram matches the one in [requirements.md](requirements.md)
- [ ] `users.password_hash` starts with `$argon2id$`
- [ ] Both users have a course and a tag with the same name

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

- [ ] The database refuses it with a foreign key error

### Delete rule

```sql
DELETE FROM courses
WHERE id = (SELECT course_id FROM notes ORDER BY id LIMIT 1);
```

- [ ] The course and its notes are gone, and the tags are still there
- [ ] `make seed` brings the example data back

## Safety

- [ ] No password or connection string is in git
- [ ] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)

# Phase 4: Core backend – Plan

Each group ends in one commit, with its tests. Work pauses after each group for a look at the result.

Branch: `feature/phase-4-core-backend`, one pull request

### 1. Courses

- Add the parts that all three share: cleaning names, checking IDs, refusing unknown fields, and the answers for "not found" and "name already used".
- Add the course service, schemas and router.

**Look:** log in at <http://localhost:8000/docs>, then create, rename and delete a course.

**Commit:** Add the course endpoints

### 2. Tags

- Add the tag service, schemas and router, using the shared parts.

**Commit:** Add the tag endpoints

### 3. Notes

- Add creating, reading, changing and deleting a note, with its tags, status and review date.
- Update `updated_at` when only the tags change.
- Run all changes of one student one after the other.

**Look:** create a note with two tags, and see its rows in `notes` and `note_tags` in DBeaver.

**Commit:** Add the note endpoints

### 4. List of notes

- Add the list with its filters, order, previews and total.

**Look:** try the filters with the example data from `make seed`.

**Commit:** Add the list of notes with filters

### 5. README

- Update the status and how to try the API.

**Commit:** Add the core API to the README

## Files

| Folder | New files |
|---|---|
| `backend/app/routers/` | `courses.py`, `tags.py`, `notes.py` |
| `backend/app/services/` | `courses.py`, `tags.py`, `notes.py`, `errors.py`, `locking.py` |
| `backend/app/schemas/` | `courses.py`, `tags.py`, `notes.py`, `common.py` |
| `backend/tests/` | `test_courses.py`, `test_tags.py`, `test_notes.py`, `test_note_list.py`, `test_same_moment.py`, `test_shared_rules.py` |

These files change: `app/main.py` for the new addresses and errors, `app/models/note.py` for the order of the tags and the preview, and `tests/conftest.py` for the two logged-in students.

## Libraries

None. Everything needed is already in the project.

## Size

About 2,300 lines, of which about 270 are this spec and more than half are tests. It stays one pull request, because the parts only make sense together.

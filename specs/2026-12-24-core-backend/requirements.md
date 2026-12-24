# Phase 4: Core backend – Requirements

## Goal

The API can create, read, change and delete courses, tags and notes, and filter the notes. Every endpoint checks its input, and a student reaches only their own data. The pages for it come in Phase 5.

**The database does not change in this phase.** The tables from [Phase 2](../2026-12-23-database-schema/requirements.md) already hold everything.

## Endpoints

All of them need a login and answer `401` without one.

| Endpoint | What it does | Success | Errors |
|---|---|---|---|
| `GET /api/courses` | All courses, sorted by name | `200` | |
| `POST /api/courses` | Create a course | `201`, the course | `409`, `422` |
| `GET /api/courses/{id}` | One course | `200`, the course | `404` |
| `PATCH /api/courses/{id}` | Rename a course | `200`, the course | `404`, `409`, `422` |
| `DELETE /api/courses/{id}` | Delete a course **and its notes** | `204` | `404` |
| `GET /api/tags` | All tags, sorted by name | `200` | |
| `POST /api/tags` | Create a tag | `201`, the tag | `409`, `422` |
| `GET /api/tags/{id}` | One tag | `200`, the tag | `404` |
| `PATCH /api/tags/{id}` | Rename a tag | `200`, the tag | `404`, `409`, `422` |
| `DELETE /api/tags/{id}` | Delete a tag and remove it from its notes, which stay | `204` | `404` |
| `GET /api/notes` | A list of notes, with filters | `200` | `422` |
| `POST /api/notes` | Create a note | `201`, the note | `422` |
| `GET /api/notes/{id}` | One whole note | `200`, the note | `404` |
| `PATCH /api/notes/{id}` | Change a note | `200`, the note | `404`, `422` |
| `DELETE /api/notes/{id}` | Delete a note | `204` | `404` |

An ID in the address that can't exist, such as `0`, `abc` or a number above 2,147,483,647, answers `422`.

## What the API sends back

| Item | Fields |
|---|---|
| Course | `id`, `name`, `note_count`, `created_at`, `updated_at` |
| Tag | `id`, `name`, `note_count`, `created_at` |
| Note | `id`, `course_id`, `title`, `body`, `status`, `review_due_date`, `tags`, `created_at`, `updated_at` |
| Note in a list | The same, but with `preview` and `has_more` instead of `body` |

- `note_count` is the number of notes in the course or with the tag.
- `tags` is a list of `id` and `name`, sorted by name.
- `preview` is the first 500 characters of the text. `has_more` says whether the text is longer.
- No answer contains the owner's ID.
- Times are always in UTC, which the `Z` at the end shows. The web app turns them into local time.

For example, `GET /api/notes/12` sends back:

```json
{
  "id": 12,
  "course_id": 3,
  "title": "Joins",
  "body": "An inner join keeps only the rows that match in both tables.",
  "status": "to_study",
  "review_due_date": "2026-12-26",
  "tags": [
    { "id": 5, "name": "Exam" },
    { "id": 8, "name": "Practice" }
  ],
  "created_at": "2026-12-24T18:30:00Z",
  "updated_at": "2026-12-24T21:05:00Z"
}
```

## Rules for the input

| Field | Rule |
|---|---|
| Course `name` | Required, 1 to 100 characters |
| Tag `name` | Required, 1 to 50 characters |
| Note `course_id` | Required, one of the student's own courses |
| Note `title` | Required, 1 to 200 characters |
| Note `body` | Plain text, at most 50,000 characters. Empty if it is left out |
| Note `status` | `to_study`, `in_progress` or `done`. `to_study` if it is left out |
| Note `review_due_date` | A date such as `2026-12-31`, or `null` for no date. Dates in the past are allowed |
| Note `tag_ids` | At most 20 of the student's own tags. The same tag twice counts once. No tags if it is left out |

- **Names and titles are one line.** Spaces around them are removed, and line breaks or several spaces inside them become one space. The length is checked after that. At least one character must be visible. Invisible letters and an accent alone don't count.
- **The text of a note is saved exactly as it was sent.**
- **Course and tag names are unique for each student, ignoring capital letters.** A second one gets `409`. Changing only the capital letters of a name is allowed. Two students can use the same name.
- **Unknown fields and filters get `422`,** so a typing mistake is never ignored. This also means nobody can send an owner's ID.
- Text that PostgreSQL can't store gets `422`: a NUL character, or half of an emoji.
- A `422` answer has the same form as in Phase 3: it names the field and never repeats what was typed.

### Changing something
- `PATCH` changes only the fields that are sent. The others stay as they were. A course or tag has only its name to change, so there the name is required.
- `review_due_date: null` removes the date. `null` is not allowed for any other field.
- `tag_ids` replaces all tags of the note. An empty list removes them.
- A note can move to another course of the same student.
- Every real change to a note updates its `updated_at`, also when only the tags change. Sending the same values again does not.
- Renaming or deleting a tag, or renaming a course, does not count as an edit of its notes.
- When two changes to the same note arrive together, the last one wins. Fields that only the first one changed keep their new value.

## The list of notes

`GET /api/notes?course_id=3&tag_id=5&tag_id=8&status=to_study&limit=24&offset=0`

| Filter | Meaning |
|---|---|
| `course_id` | Only notes in this course |
| `tag_id` | Only notes with this tag. It can be repeated, up to 20 times: a note must have **all** of these tags |
| `status` | Only notes with this status |
| `limit` | How many notes to send, 1 to 100. Normally 24 |
| `offset` | How many notes to skip. Normally 0 |

- All filters are optional and work together.
- The answer is `{"items": [...], "total": 57}`. `total` counts every note that matches, so the page knows whether to show **Load more**.
- The note that was edited last comes first. With the same time, the newer note comes first.
- A course or tag that does not exist or belongs to someone else gives an empty list.

## Privacy

- Every query is limited to the logged-in student, in the services, so the MCP server and Ask can use the same rules later.
- An item of another student answers `404`, exactly like one that does not exist.
- Using another student's course or tag in a note answers `422`, exactly like one that does not exist.
- The database refuses to mix two students' data, even if the code has a bug (Phase 2).

## When things happen at the same moment

All changes of one student run one after the other, so they can't block each other or meet halfway. Reading never waits, and students never wait for each other.

- Two requests that create the same name give one item and one `409`.
- If a course or tag is deleted while a note is being saved with it, the note gets the usual `422`.
- If an item is deleted while it is being changed, the change gets `404`.
- Deleting a course and a tag that share many notes works for both.
- If an item is deleted right after it is saved, the one who saved it still gets the normal answer.
- None of these may answer `500`.

## Tests

- Every success and error in the endpoint table, and every input rule, also exactly at its limits
- For every endpoint: no login gives `401`, and a second student gets `404`, sees nothing in a list and changes nothing
- Each filter alone and all of them together, the order, `limit`, `offset` and `total`
- `updated_at` after each kind of change, and after no change
- What stays and what goes when a course, tag or note is deleted
- The cases under "When things happen at the same moment"

## Out of scope

- All pages: Phase 5
- Searching in the text of notes: Phases 7 and 8
- The list of notes that are due soon: Phase 6
- Sorting by something else, filtering by several courses or statuses, and changing several notes at once
- A trash or undo for deleted items
- A warning when the same note is open in two tabs
- A limit on the number of courses, tags or notes

## For Phase 5

- Deleting a course warns first. `note_count` says how many notes go with it.
- **Expand** shows when `has_more` is true or the text does not fit on the card, and then loads the whole note.
- After creating, changing or deleting a note, the page loads the list again from the start. Otherwise **Load more** could skip a note or show one twice.

## Decisions

| Decision | Why |
|---|---|
| A note must have all chosen tags | Every extra tag makes the list shorter, which helps to find one note |
| Last edited first | The note a student is working on is on top |
| 24 notes at a time, with only the start of each text | The list stays fast with hundreds of long notes. 24 fills rows of two, three or four cards |
| `PATCH` and not `PUT` | A page or agent can change the status without sending the whole note |
| `422` for a course or tag that can't be used in a note | The address is right and the input is wrong, so the form can mark the field |
| No new index | Every query is already limited to one student by the indexes from Phase 2 |

# Phase 5: Core frontend – Plan

Each group ends in one commit, with its tests. Work pauses after each group for a look at the result.

## Pull request 1: courses and tags

Branch: `feature/phase-5-courses-and-tags`

### 1. Courses in the sidebar

- Add the store that loads the courses and tags.
- Add the pile of books, with its loading, empty and error states, and a page that shows the name of the open course.
- Make fields 44 pixels high, like the buttons.
- Forget the open page on **Log out**.

**Look:** log in with an example account from `make seed`, and see its courses.

**Commit:** Add the courses to the sidebar

### 2. Course page

- Add the shared windows: one for a name, and one that asks before deleting.
- Add creating, renaming and deleting a course.

**Look:** create, rename and delete a course, also in a narrow window.

**Commit:** Add the course page

### 3. Tags page

- Add the list of tags, using the shared windows.

**Look:** create, rename and delete a tag.

**Commit:** Add the tags page

### 4. README

- Update the status.

**Commit:** Add courses and tags to the README

## Pull request 2: note cards and filters

Branch: `feature/phase-5-notes`, started from `main` after pull request 1 is merged

### 5. Note cards

- Add the list with **Load more**, the cards and the window with the whole note.

**Look:** the example notes on **All notes** and on a course page.

**Commit:** Add the note cards

### 6. Filters

- Add the filters for status and tags, and keep them in the address.
- Link the tags page to the notes with a tag.

**Look:** combine a course, two tags and a status, then reload.

**Commit:** Add the note filters

### 7. README

- Update the status and the first steps in the app.

**Commit:** Add note cards and filters to the README

## Pull request 3: note form

Branch: `feature/phase-5-note-form`, brought up to date with `main` after pull request 2 is merged

### 8. Note form

- Add writing, changing and deleting a note, with the calendar and the tag field.

**Look:** write a note with a new tag, then edit and delete it.

**Commit:** Add the note form

### 9. Unsaved text

- Keep the text when the student leaves the form or the login expires.

**Look:** leave a half-written note and come back to it.

**Commit:** Keep unsaved text in the note form

### 10. README

- Update the status and the first steps in the app.

**Commit:** Add the note form to the README

## Files

Every component and page gets its own folder, with its tests in `test/`.

| Folder in `frontend/src/` | Pull request 1 | Pull request 2 | Pull request 3 |
|---|---|---|---|
| `components/` | `course-pile`, `note-count`, `message`, `shelf-status`, `window`, `name-window`, `delete-window`, `add-course-window`, `icon-button` | `note-list`, `note-card`, `note-window`, `status-label`, `review-date`, `tag-label`, `note-filters` | `note-form`, `select`, `date-field`, `calendar`, `tag-picker`, `tag-chips`, `chip`, `add-note`, `empty-shelf`, `notice`, `discard-window` |
| `pages/` | `course`, `tags` | | `note-form` |
| `stores/` | `shelf.js` for the courses and tags | | `notice.js` for "Note saved", `drafts.js` for unsaved text |
| `services/` | | | `names.js` for the rules of names, `days.js` for dates without a time |

These files change: `App.jsx` for the new addresses, `services/api.js` for the new requests, `stores/login.js` for **Log out**, `index.css` for the status colors, and the sidebar, page header, button, field and notes page.

## Libraries

Approving this spec approves this one.

| Part | Library | Used for |
|---|---|---|
| Frontend | React DayPicker | The calendar for the review date, in pull request 3 |

## Size

| Pull request | New lines |
|---|---|
| 1 | About 2,200, of which about 500 are this spec and the design preview |
| 2 | About 1,500 |
| 3 | About 2,100 |

Half of the code is tests. Notes, filters and the form were first planned as one pull request, but it would have had about 3,000 lines.

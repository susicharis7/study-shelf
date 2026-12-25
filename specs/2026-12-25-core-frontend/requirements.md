# Phase 5: Core frontend – Requirements

## Goal

A student can do everything from [Phase 4](../2026-12-24-core-backend/requirements.md) in the browser: manage courses, tags and notes, and find a note again with filters.

**The database and the API do not change in this phase.**

The phase has three pull requests: **courses and tags**, then **note cards and filters**, then the **note form**.

## Pages

All of them need a login.

| Address | Page | Pull request |
|---|---|---|
| `/` | All notes, with filters | 2 |
| `/courses/3` | The notes of one course. The course can be renamed and deleted here | 1, its notes in 2 |
| `/tags` | All tags | 1 |
| `/notes/new` | Write a note | 3 |
| `/notes/12/edit` | Change or delete a note | 3 |

- A course or note that doesn't exist, or belongs to someone else, shows "not found" and a link to **All notes**.
- **Log out** forgets the open page, so the next person starts at `/`. After an expired login, the student returns to the page they were on. If another student logs in instead, they also start at `/`.
- Nothing from one student is ever shown to the next one who logs in, even if an answer arrives late.

## Design

Open [design/preview.html](design/preview.html) in a browser to try it. The black bar on top only switches between the pages.

| All notes, with a filter | New note |
|---|---|
| ![All notes](design/notes.png) | ![New note](design/note-form.png) |
| **Tags** | **Deleting a course** |
| ![Tags](design/tags.png) | ![Deleting a course](design/delete-course.png) |
| **Choosing a review date** | |
| ![The calendar](design/calendar.png) | |

On a phone, the notes are in one column and each row of filters scrolls sideways:

![All notes on a phone](design/phone.png)

The colors and rules are from [Phase 3](../2026-12-24-authentication/requirements.md#design). New colors are only for the three status labels:

| Status | Background | Text |
|---|---|---|
| To study | `#FEF0C3` | `#5C3B00` |
| In progress | `#E3EDFD` | `#174EA6` |
| Done | `#DCF2E2` | `#0D652D` |

### Sizes
- **Fields, buttons, filters and tags are all 44 pixels high.** Only the field for the text is higher. They grow only when the student makes the text of the browser larger.
- All fields have the same border, corners and text size, and are as wide as their column. Two fields next to each other are equally wide.
- Lists, such as course and status, look the same in every browser, with our own arrow.
- The review date opens our own calendar, not the one of the browser.

## Pull request 1: courses and tags

### Courses in the sidebar
- The courses are a pile of books, sorted by name, each with its number of notes. **All notes** shows the number of all notes.
- All books have the same height. A name that needs more than two lines is cut off with "…". The whole name shows under the mouse and on the course page.
- The first course a student creates is red, the second blue, the third green, and then again from red. Deleting a course can change the colors of the newer ones.
- The open course has an outline.
- **+** opens a small window for the name. The new course then opens.

### Course page
- The title is the name of the course, with a button to rename it and one to delete it.
- Deleting asks first, and says how many notes are deleted too.
- In this pull request, the page says that the notes come here. The cards follow in pull request 2.

### Tags page
- A list of all tags, sorted by name, with buttons to rename and delete each one.
- All rows have the same height. A name that needs more than two lines is cut off with "…". The whole name shows under the mouse and in the window for renaming.
- The number of notes is a link to the notes with this tag. It is only text for a tag without notes, and for every tag until pull request 2.
- Deleting asks first, and says how many notes lose the tag. The notes stay.

### Names
- A name that is already used shows "You already have a course with this name" next to the field. An empty or too long name also gets a clear message.
- The window stays open with the typed name until the name is saved. `Esc` can't close it while it is saving. If the login expires, the name has to be typed again.
- Closing a window returns the keyboard to the button that opened it, or to the start of the page if that button is gone.

## Pull request 2: note cards and filters

### Note cards
- Every card has the same height, with the course on its spine. It shows the title, the start of the text, the status, the review date and the first two tags, with "+2 more" for the others.
- **Expand** appears only when something does not fit. It loads the whole note and shows it in a window that scrolls.
- The text is shown exactly as it was written, with its line breaks and spaces. Only empty lines at its start and end are left out on the card. HTML in it is only text.
- A review date shows the day and month, and the year if it is not this year. The time zone of the computer never changes the day.
- 24 notes are shown at first. **Load more** adds the next 24, and the keyboard continues at the first of them, or at the last note if there was nothing new. If notes were added or deleted in another tab meanwhile, the list starts again, so that no note is missing.

### Filters
- **Status** is one of All, To study, In progress and Done.
- **Tags** can be several, and a note must have all of them. The row shows the chosen tags and the first tags by name, 10 in total, and **More** shows the rest. **Fewer** hides them again. At most 20 can be chosen, and the page says so when that is reached.
- A chosen filter has a dark background, and a chosen tag an ✕. It keeps its size and place, so nothing moves under the mouse. A tag name that is too long for its button is cut off with "…", and shows whole under the mouse.
- On a phone, each row of filters is one line that scrolls sideways.
- The course is chosen in the sidebar, and the filters also work there. Opening another course starts without filters.
- The filters are in the address, for example `/courses/3?status=done&tag=5&tag=8`. Reloading, a bookmark and the Back button keep them. A value in the address that can't be right is ignored, also a tag that was deleted.
- The page shows how many notes match, and **Clear filters** when a filter is on. The keyboard then continues at the first filter.
- A course without notes shows no filters, because there is nothing to filter. This is also true when the address has some.
- When filters change quickly, every click counts, but only the answer to the last one is shown.

## Pull request 3: note form

### Note form
- **Add note** is at the top of **All notes** and of every course with notes. An empty one has it in the message instead. The pencil on a card and **Edit** in the window open a note for editing.
- The fields are title, course, text, status, review date and tags. Only the title and the course are required.
- A new note starts with the course the student came from.
- **The calendar** opens at the review date, starts the week on Monday and marks today and the chosen day. It has buttons for the other months, **Today** and **Clear**. Choosing a day closes it, and so does a click next to it. It always has room for six weeks, so its buttons stay in place. It works with the arrow keys, and `Esc` closes it. The field shows the date as "26 December 2026".
- Mistakes show next to their field, and the first one gets the cursor. A message goes away when its field changes. Nothing that was typed is lost.
- A text that is too long is never cut off. The form shows how long it is and how long it may be.
- Saving goes back to the page the student came from, with its filters, and says "Note saved" for 5 seconds. Without such a page, for example after a bookmark, it opens **All notes**. The list loads again from the start.
- While the note is being saved, its fields can't be changed.
- Editing sends only the fields that changed. If nothing changed, nothing is sent.
- If the course, a tag or the note itself was deleted in another tab, saving says so, and what was typed stays.
- **Delete note** is on the edit page and asks first. It then says "Note deleted".

### Tags in the form
- The field shows the chosen tags and the first tags by name, 10 in total, with **More**, like the filters.
- Typing in the tag field shows only the tags that match, next to the chosen ones. A name that doesn't exist yet offers **Create**. Choosing or creating a tag empties the field for the next one.
- `Enter` chooses the tag with exactly this name, or creates it. It never saves the note.
- A name left in the field when saving is not lost: the form asks to choose it, create it or clear the field.
- A new tag is saved at once, so it stays even if the note is cancelled.
- At most 20 tags can be chosen.

### Unsaved text
- Leaving the form without saving keeps the text. Opening the same form again shows it, and says that it is not saved yet. A new note is one form, and every existing note has its own.
- Only what the student changed is kept. If the note was changed in another tab meanwhile, the other fields show their new values. A new note also keeps its course, once it has one, but a chosen course alone does not count as unsaved text.
- A student who leaves while the note is being saved stays on the page they opened. If saving fails then, the text is kept. Opening the same form again waits for the answer, so that no note is saved twice.
- This also works when the login expires while the student is writing: after logging in again, the text is still there. It never appears for another student.
- **Cancel** throws the changes away, and asks first if there are any: **Keep writing** or **Throw away**.
- Closing or reloading the tab warns first while there is unsaved text, on every page, because the text is only kept while the tab is open. **Log out** removes it.

## Loading, empty and error states

| Situation | What the page shows |
|---|---|
| Loading | That it is loading. While a filter changes, the old cards stay until the new ones arrive |
| No courses | "Your shelf is empty", with **Add course** |
| Courses, but no notes | "No notes yet", from pull request 3 on with **Add note** |
| No note matches the filters | "No notes match", with **Clear filters**. The filters stay visible |
| No tags | What tags are for, with **Add tag**. The filter row for tags is hidden |
| Loading fails | An error with **Try again**. The filters stay visible |
| **Load more** fails | The cards stay, with an error next to the button |
| Saving or deleting fails | An error in the form or window. What was typed stays |

- Every form and button works only once until its answer arrives.
- **Something changed in another tab:** coming back to a tab checks the login, then loads the courses and tags again. If a course, tag or note was deleted while it was in use, the page says so in plain words. A deleted tag among the filters is only taken off them.

## Tests

- Every page: loading, content, empty and error states
- Creating, renaming and deleting a course and a tag, with a name that is already used
- Creating, changing and deleting a note, and what exactly is sent to the API
- Every filter alone and together, the address, reloading, **Load more**, and answers that arrive in the wrong order
- Unsaved text after leaving the form, after an expired login, after **Log out** and for another student
- A second student sees nothing of the first one
- HTML in a note is shown as text, and a review date keeps its day in every time zone

## Out of scope

- Searching in the text of notes: Phases 7 and 8
- An address for reading one note, which the sources in Ask need: Phase 8
- A mark for notes that are due soon: Phase 6
- Changing the status on the card, changing several notes at once, and sorting
- Undo after deleting, saving automatically, and warning about the same note in two tabs
- Choosing the color of a course, and a dark theme

## Decisions

| Decision | Why |
|---|---|
| The note form is a page, not a window | Long text needs room, also on a phone, and Back and reload work as expected |
| Filters are buttons above the notes | All choices are visible, and one click changes a filter |
| A tag can be created in the note form | Nobody has to leave a half-written note |
| Filters are in the address | Back, reload and bookmarks keep them, without extra code |
| Courses and tags are in one Zustand store | The sidebar, cards, filters and form all need them |
| Unsaved text stays in memory only | It survives an expired login, and nothing private stays on a shared computer |
| React DayPicker for the calendar | The calendar of the browser looks different everywhere and can't use our colors. This one works with a keyboard |
| No other library | The browser's own windows and lists do the job |

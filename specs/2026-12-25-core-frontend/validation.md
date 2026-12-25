# Phase 5: Core frontend – Validation

A pull request can be merged when every check in its section passes.

Run `make setup` and `make seed`, then `make api` and `make web`. Open <http://localhost:5173> and log in with one of the example emails and the password that `make seed` showed.

## Pull request 1: courses and tags

### Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [x] Both CI jobs are green on the pull request

### In the browser

- [x] The sidebar shows the example courses, each with its number of notes
- [x] A new course opens after it is created. The same name in capital letters shows a clear message and keeps the name
- [x] Renaming a course changes it on the page and in the sidebar
- [x] Deleting a course says how many notes go with it. **Cancel** changes nothing
- [x] A tag can be created, renamed and deleted on the tags page
- [x] A course deleted in one tab is gone from the other when you go back to it
- [x] The address of the first user's course shows "not found" to the second user
- [x] After **Log out** on a course page, the next login starts at **All notes**
- [x] With the API stopped, the pages show an error, and **Try again** works after it starts

### Design

- [x] The sidebar, tags page and windows match the images in [requirements.md](requirements.md)
- [x] At 390 pixels wide, nothing is cut off and the page does not scroll sideways
- [x] Everything works with only the keyboard, and `Esc` closes a window

### Safety

- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [x] The pull request contains no keys, passwords or connection strings

## Pull request 2: note cards and filters

### Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [ ] Both CI jobs are green on the pull request

### In the browser

- [x] **Expand** appears only when something does not fit, and shows the whole note
- [x] A course, two tags and a status together show only the notes that match all of them, also after a reload
- [x] The number of notes on the tags page opens the notes with that tag, and the Back button returns
- [x] With more than 24 notes, **Load more** adds the rest, and no note appears twice
- [x] The second user sees none of the first user's notes

### Design

- [ ] The cards and filters match the images in [requirements.md](requirements.md). The pencil and **Add note** follow in pull request 3
- [x] At 390 pixels wide, nothing is cut off and the page does not scroll sideways
- [x] Everything works with only the keyboard

### Safety

- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [x] The pull request contains no keys, passwords or connection strings

## Pull request 3: note form

### Automated checks

- [ ] `make lint` reports no problems
- [ ] `make test` passes, including the tests from earlier phases
- [ ] Both CI jobs are green on the pull request

### In the browser

- [ ] A note with two tags, one of them new, a status and a review date can be created. It is then first in the list
- [ ] Editing changes only what was edited, and deleting asks first
- [ ] A review date can be chosen in the calendar, with the mouse and with the keyboard, and removed with **Clear**
- [ ] A title that is missing shows a message at the field, and the text stays
- [ ] Leaving a half-written note and coming back shows the text again. **Cancel** removes it
- [ ] The address of the first user's note shows "not found" to the second user

### Design

- [ ] The form and the calendar match the images in [requirements.md](requirements.md)
- [ ] All fields and buttons of the form have the same height, also on a phone
- [ ] At 390 pixels wide, nothing is cut off and the page does not scroll sideways
- [ ] Everything works with only the keyboard

### Safety

- [ ] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [ ] The pull request contains no keys, passwords or connection strings

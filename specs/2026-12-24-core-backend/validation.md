# Phase 4: Core backend – Validation

The branch can be merged when every box is ticked.

## Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [ ] Both CI jobs are green on the pull request

## In the API documentation

Run `make setup` and `make seed`, then `make api`. Open <http://localhost:8000/docs> and log in with `POST /api/auth/login`, one of the example emails and the password that `make seed` showed.

- [ ] `GET /api/courses` lists the example courses, each with its number of notes
- [ ] Creating a course answers `201`. Creating it again in capital letters answers `409`
- [ ] A course name with only spaces answers `422`
- [ ] Creating a note with two tags answers `201` and shows both tags
- [ ] Changing only the `status` with `PATCH` keeps the title, text and tags
- [ ] Changing only the tags gives the note a newer `updated_at` and moves it to the top of `GET /api/notes`
- [ ] `GET /api/notes` with a course, two tags and a status shows only notes that match all of them
- [ ] With `limit` 2 and then `offset` 2, the list continues where it stopped, and `total` stays the same
- [ ] Deleting a tag keeps its notes. Deleting a course also deletes its notes

## Privacy

Write down the ID of one course, tag and note. Then log out, and log in as the other example user.

- [ ] None of the three IDs can be read, changed or deleted: each answers `404`
- [ ] A note can't be created with the first user's course or tag: it answers `422`
- [ ] The lists show only the second user's own data
- [ ] After `POST /api/auth/logout`, `GET /api/notes` answers `401`

## Safety

- [x] The pull request has no database migration
- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)
- [x] The pull request contains no keys, passwords or connection strings

# Phase 3: Authentication – Validation

A pull request can be merged when every check in its section passes.

## Pull request 1: login API

### Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases, with backend coverage of at least 50%
- [x] Both CI jobs are green on the pull request

### Settings

- [x] `make setup` finishes, and running it again changes nothing in `backend/.env`
- [x] The API refuses to start with a short secret. This command, run in `backend`, ends with an error about `JWT_SECRET`:

```bash
JWT_SECRET=short uv run python -c "import app.main"
```

### In the browser

Run `make seed` and `make api`, then open <http://localhost:8000/docs>. The documentation page keeps the cookie by itself.

- [x] `GET /api/auth/me` answers `401` before logging in
- [x] Registering a new email answers `201`, and `me` then shows that email
- [x] Registering the same email again answers `409`
- [x] A password with 11 characters answers `422`, and the answer does not contain the password
- [x] Logging in with a wrong password and with an unknown email give the same `401` answer
- [x] While logged in, open <http://localhost:8000/api/auth/me> in a tab. In its developer tools, under Application → Cookies, `study_shelf_login` is marked `HttpOnly` and `Lax`. The documentation page does not show it, because the cookie belongs only to `/api`
- [x] Logging out answers `204`, and `me` answers `401` again

### In DBeaver

- [x] The new user is in `users`, with a `password_hash` that starts with `$argon2id$`
- [x] The logout added a row to `revoked_tokens`

### Safety

- [x] No secret, password or token is in git
- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)

## Pull request 2: login pages

Run `make setup` and `make migrate` first. They install the new packages and prepare the database.

### Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [x] Both CI jobs are green on the pull request

### In the browser

Run `make api` and `make web`, then open <http://localhost:5173>.

- [x] Without a login, `/` goes to the login page
- [x] Registering opens the empty notes page, with the right email in the sidebar
- [x] Reloading keeps the login
- [x] **Log out** returns to the login page, and the browser's Back button does not show the notes page again
- [x] With two tabs open, logging out in one also ends the other when you go back to it
- [x] A wrong password shows a clear error and keeps the email
- [x] With the API stopped, reloading shows an error, and **Try again** works after it starts

### Design

- [x] The login page, sidebar and phone menu match the images in [requirements.md](requirements.md)
- [x] At 390 pixels wide, nothing is cut off and the page does not scroll sideways
- [x] Every form and button works with only the keyboard

### Safety

- [x] The token is not in the browser's local storage or session storage
- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)

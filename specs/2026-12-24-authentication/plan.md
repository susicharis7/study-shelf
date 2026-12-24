# Phase 3: Authentication – Plan

Each group ends in one commit, with its tests. Work pauses after each group for a look at the result.

## Pull request 1: login API

Branch: `feature/phase-3-login-api`

### 1. Settings

- Add `JWT_SECRET` and `COOKIE_SECURE`, and refuse a secret that is too short.
- Add `scripts/env.sh`, which adds missing settings and creates the secret. Use it in `make setup` and in CI.

**Commit:** Add the login settings

### 2. Passwords and tokens

- Add a service that hashes and checks passwords, and use it in the seed data too.
- Add a service that creates and reads the login token.

**Commit:** Add password and token services

### 3. Register, log in and the current user

- Add the auth service, schemas and router, with the cookie and the shared check for the logged-in user.
- Remove typed values from `422` answers, and allow the cookie in CORS.

**Look:** register and log in at <http://localhost:8000/docs>, and see the new user in DBeaver.

**Commit:** Add register, login and the current user

### 4. Log out

- Save the `jti`, remove the cookie, delete expired rows and reject revoked tokens.

**Look:** log out in the API documentation, and see the row in `revoked_tokens` in DBeaver.

**Commit:** Add logout that takes effect at once

### 5. README

- Describe the new settings and how to try the login.

**Commit:** Add the login API to the README

## Pull request 2: login pages

Branch: `feature/phase-3-login-pages`, started from `main` after pull request 1 is merged

### 6. Design foundation

- Add the colors and base styles, and the shared parts: bookshelf, logo, button and field.

**Commit:** Add the design foundation

### 7. Login state and pages

- Add the API calls, the Zustand store, the routes, the protected pages and the login and register pages.
- Remove the status page.

**Look:** register, log in and reload in the browser.

**Commit:** Add login and register pages

### 8. Tailwind and folders

- Replace the CSS files with Tailwind classes. The pages look the same as before.
- Give every component and page its own folder, with its tests in `test/`.

**Look:** the login and register pages again.

**Commit:** Move to Tailwind and one folder for each component

### 9. Sidebar and log out

- Add the sidebar with the account and **Log out**, the phone menu and the empty notes page.

**Look:** the whole flow, also in a narrow window.

**Commit:** Add the sidebar and log out

### 10. README

- Update the steps and the status.

**Commit:** Add the login pages to the README

## Libraries

Approving this spec approves these.

| Part | Library | Used for |
|---|---|---|
| Backend | PyJWT | Creating and checking the tokens |
| Backend | email-validator | Checking email addresses, through Pydantic |
| Frontend | React Router | Pages and addresses, already in the tech stack |
| Frontend | Zustand | The login state, already in the tech stack |
| Frontend | lucide-react | Icons |
| Frontend | Tailwind CSS, with its Vite plugin | Styles |

## Size

About 1,200 lines for pull request 1, of which about 450 are this spec and the design preview, and about 1,200 for pull request 2. Neither counts lock files.

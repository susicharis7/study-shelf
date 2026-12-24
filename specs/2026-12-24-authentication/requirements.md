# Phase 3: Authentication – Requirements

## Goal

A student can register, log in and log out in the browser. Everything behind the login is closed to everyone else, and logging out takes effect on the server at once.

The phase has two pull requests: the **login API**, then the **login pages**, which also set the look of the whole app.

## Pull request 1: login API

| Endpoint | Body | Success | Errors |
|---|---|---|---|
| `POST /api/auth/register` | `email`, `password` | `201`, the user, and logged in | `409` email already registered, `422` invalid input |
| `POST /api/auth/login` | `email`, `password` | `200`, the user, and logged in | `401` wrong email or password, `422` invalid input |
| `POST /api/auth/logout` | None | `204` | None |
| `GET /api/auth/me` | None | `200`, the user | `401` not logged in |

The user in an answer is only `id` and `email`.

### Register
- The email must be a valid address. Spaces around it are removed and it is stored in lowercase.
- The password has 12 to 128 characters. There are no other rules, and spaces in it count.
- Two requests with the same email at the same moment give one account and one `409`.

### Log in
- Capital letters in the email don't matter.
- A wrong password and an unknown email get the same answer and take about the same time, so nobody can find out who has an account.

### The login token
- The token is a JWT signed with HS256. It holds the user's ID, a unique token ID (`jti`), the time it was created and the time it expires.
- It lasts **8 hours**. There is no refresh token.
- It is only ever sent in a cookie, never in the body of an answer.

| Cookie setting | Value | Why |
|---|---|---|
| Name | `study_shelf_login` | |
| `HttpOnly` | On | JavaScript can't read the token |
| `SameSite` | `Lax` | Other websites can't use the login to change data |
| `Secure` | On, off only on a development computer | The cookie is sent only over HTTPS |
| `Path` | `/api` | Only the API receives it |
| `Max-Age` | 8 hours | The same as the token |

### Log out
- The token's `jti` is saved in `revoked_tokens` and the cookie is removed.
- Only this login ends. The same user stays logged in on other devices.
- Logging out always answers `204`, even when the login has already expired.
- The cookie is removed only when the request contains it. Browsers leave it out of a form sent by another website, so another website can't log the user out.
- Each logout also deletes the rows in `revoked_tokens` that have expired.

### Protected endpoints
- One shared check finds the logged-in user. Later phases use the same one.
- It answers `401` when the token is missing, changed, expired or revoked, or when its user no longer exists.

### Other rules
- A `422` answer never repeats what the user typed. FastAPI does this by default, which would send the password back.
- Passwords, password hashes and tokens are never written to a log. Database errors leave out the values that were sent.
- A body that is not readable text gets FastAPI's own `400` answer. Browsers don't send one.
- At most 15 requests use the database at the same time. The others wait their turn, so many requests at once can't freeze the API.
- CORS allows the cookie, and only from the addresses in the settings.

### Settings

| Setting | Meaning |
|---|---|
| `JWT_SECRET` | Signs the tokens. The API does not start if it has fewer than 32 characters |
| `COOKIE_SECURE` | On by default. `backend/.env.example` turns it off for local development |

`make setup` adds any setting that is missing from `backend/.env` and creates a random `JWT_SECRET` for each computer. It never changes a setting that is already there. CI uses the same script.

## Pull request 2: login pages

| Address | Page | Who sees it |
|---|---|---|
| `/login` | Log in | Only visitors who are not logged in |
| `/register` | Create an account | Only visitors who are not logged in |
| `/` | All notes, empty for now | Only logged-in users |

- Opening a protected page without a login goes to `/login`, then back to that page after logging in.
- A logged-in user who opens `/login` or `/register` goes to `/`. An unknown address also goes to `/`.
- Reloading the page keeps the user logged in.
- When the login expires, the next request that gets `401` returns the user to `/login`. A late `401` from before a new login is ignored.
- Coming back to an open tab checks the login again, because another tab can log out or change the user. The tab then shows the right user or `/login`. If the API doesn't answer, nothing changes.
- While the app checks the login, it says so. If the API can't be reached, it shows an error with a **Try again** button.
- Forms show errors in plain words, keep the email that was typed, and can't be sent twice.
- If the API doesn't confirm the logout, the user stays on the page and sees an error.
- The Phase 1 status page is removed. `GET /api/health` stays.

### The empty notes page
- The sidebar has the logo, **All notes**, and the account with a **Log out** button at the bottom.
- The page says that the shelf is empty. It has no buttons that do nothing: courses, tags, note cards and **Add note** come in Phase 5. Only then can it say what to do next.
- On a phone, the sidebar is a menu that slides in and closes with a button, a click outside it or `Esc`.
- With very large text or on a low screen, the whole sidebar scrolls, so **Log out** can always be reached.

## Design

Open [design/preview.html](design/preview.html) in a browser to try it. The black bar on top only switches between the pages.

| Log in | Notes (Phase 5) |
|---|---|
| ![The login page](design/login.png) | ![The notes page](design/notes.png) |
| **An open note (Phase 5)** | **Phone menu** |
| ![An open note](design/note-open.png) | ![The phone menu](design/phone-menu.png) |

The colors start from Google's red, blue, green and yellow on a warm cream background. Buttons and links use darker versions, because white text on the originals is hard to read.

| Name | Color | Used for |
|---|---|---|
| Cream | `#FFF8F1` | Page background |
| Sand | `#F8EAD8` | Sidebar |
| Ink | `#3C3633` | Text |
| Muted | `#6B5D54` | Less important text |
| Wood | `#8A5A34` | The shelf |
| White | `#FFFFFF` | Fields, cards and text on buttons |
| Border | `#A08C78` | The outline of a field |
| Red | `#C5221F` | Main buttons, links and errors |
| Dark red | `#A81B18` | A main button under the mouse |
| Blue | `#1967D2` | Courses, and the outline of the selected element |
| Green | `#137333` | Courses |
| `#EA4335`, `#4285F4`, `#34A853`, `#FBBC05` | | The drawn books |

- Styles are Tailwind classes in the JSX. The colors are named in `src/index.css`, the only CSS file, and pages never use a color code directly.
- Text uses the computer's own font. Icons come from Lucide.
- Text has a contrast of at least 4.5 to 1. Buttons, links in the sidebar and fields are at least 44 pixels high.
- Everything works with a keyboard, and movement is off for people who ask their computer for less motion.

### For Phase 5
The preview also shows the agreed notes page. Its details go into the Phase 5 spec:
- Courses are a pile of books in the sidebar.
- Every note card has the same height, with the course on its spine.
- **Expand** appears only when something does not fit, and opens the whole note in a window that scrolls.

The Phase 5 spec also decides whether **Log out** forgets the open page. Now the next person who logs in goes to that page.

## Tests

**API**
- Every success and error in the endpoint table
- The same token is rejected right after logout, even when it is sent again by hand
- Logging out in one place keeps the user's other login working
- A missing, changed, expired and revoked token, a token signed with another secret, and a token of a deleted user
- Two users each get only their own account from `/api/auth/me`
- Another website can't log a user out
- 100 requests at once all get an answer
- The cookie settings, and that no answer contains a password, a hash or a token

**Pages**
- Register, log in and log out, and the error messages of each form
- Going to `/login` and back, reloading, an expired login and an API that can't be reached
- Coming back to a tab after another tab logged out or changed the user

## Out of scope

- Password reset, email verification, social login, changing the email or password, and deleting an account
- Refresh tokens and a "remember me" option
- A limit on login attempts
- Endpoints and pages for courses, tags and notes: Phases 4 and 5
- How n8n and the MCP server log in: Phases 6 and 7

## Decisions

| Decision | Why |
|---|---|
| One httpOnly cookie, no refresh token | Safe from JavaScript and simple to build and explain |
| 8 hours | One study day. A stolen token stops working the same day |
| Registering also logs in | Nobody types the same password twice |
| At least 12 characters, no other rules | Length makes a password hard to guess, and a sentence is easy to remember |
| At most 128 characters | Stops very long passwords from keeping the server busy |
| No limit on login attempts yet | The course doesn't ask for it. Argon2 already makes every guess slow |
| Tailwind CSS, with only our own colors | The styles are next to the elements they belong to, and a color outside the design can't be used by mistake |

Because the cookie is `SameSite=Lax`, the web app and the API must be on the **same site** when they are deployed, for example under one domain. Phase 9 has to choose the hosting with this in mind.

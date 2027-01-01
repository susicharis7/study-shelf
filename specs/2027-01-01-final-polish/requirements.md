# Phase 10: Final polish – Requirements

## Goal

Someone who has never seen Study Shelf can open the live app, try every part of it and run it on their own computer, with only the README. Every feature is checked on the live app, and the bugs found are fixed.

**The database does not change in this phase.** The full check also brought five small [improvements](#improvements).

## The README

The live app comes first, because most readers want to try it before they install anything.

| Part | What changes |
|---|---|
| **Top** | The live address, <https://study-shelf.space>, and what the app does, in a few lines. The text about the current phase goes away |
| **Pictures** | Four: the notes, an answer of Ask with its sources, the daily email page and the notes on a phone |
| **Try the live app** | New. Steps from an empty shelf to every feature, see below |
| **Run it locally** | Stays. Every step is run once from a fresh copy of the repository, and corrected where it is wrong |
| **Connect an AI agent** | The steps work for the live app too. Until now they start with the local one |
| **Run the tests** | Stays |
| **The live app** | Stays, with the live address |

### Try the live app

A reader creates their own account, like any student. There is no shared login, and no password in the repository.

1. Create an account, and a course.
2. Add a note. The README has a short example text to paste, so Ask has something to answer from.
3. Give it a tag, a status and a review date, and find it again with the filters.
4. Ask a question that the note answers and one that it doesn't. The live app allows 20 questions a day for each student.
5. Turn on the daily email and confirm the address.
6. Connect Claude Code with an access key.

### Pictures

- They are in a new folder, `docs/`, and show only example notes and example addresses.
- Each has a text that describes it, for readers who can't see it.

## The full check

Every feature is used on the live app the way a student uses it, in a real browser. The whole app is checked **twice**:

1. **First the agent** goes through everything in the table and writes down what it finds.
2. **Then the owner** goes through everything too, with that list at hand, and adds their own findings.

Two reviews find more than one: the agent is thorough with rules and limits, and the owner sees what feels wrong or unclear. Nothing is fixed before both are done, so the fixes start from one complete list.

| Part | What is checked |
|---|---|
| **Account** | Register, log in, log out, wrong password, a page that needs a login |
| **Courses and tags** | Create, rename, delete, a name that is already used, empty lists |
| **Notes** | Create, read, change, delete, status, tags, review date, all three filters together, text that was not saved |
| **Ask** | An answer with sources, a follow-up question, a question without an answer, a request for secrets |
| **Access keys and MCP** | A new key, all four tools, and the key stops working when it is removed |
| **Daily email** | The switch, the link, the confirmation and the email at 08:00 |
| **Privacy** | A second account can't see or open anything of the first one |
| **Screens** | Every page on a phone and on a computer, with no errors in the browser |
| **Server** | Memory after a few days, and the accounts and notes from before the last deploy |

Three things only the owner can check:

- **The emails**, because they arrive in the owner's inbox. The agent checks the page with the switch off.
- **MCP from Claude Code.** The agent calls the same four tools with a small program and a key of its own account.
- **The server**, because only the owner has access to it.

Rules for the agent, because the live app has real accounts:

- It creates two new accounts with addresses at `example.com`, and uses only those. They stay, because the app can't delete an account. Their courses, notes, tags and access keys are deleted at the end.
- It never turns on the daily email for them, because nobody reads those addresses.
- It asks at most 10 questions, because the free questions of the day are shared by everyone.
- It only uses the app normally. Attacks and many requests at once are tried on a local copy.

## Fixes

- A bug that either check finds is fixed in this pull request, in its own commit, with a test that fails without the fix. This is the one exception to the rule in `CLAUDE.md` that a bug gets its own pull request, because finding and fixing them is what this phase delivers.
- A fix that would change the design, the database or a rule in an earlier spec is shown to the owner first.
- An idea that is not a bug is written down. It is built only if the owner decides so and it is in this file.

**Two bugs were found** by the full checks, and both are fixed:

- **Ask:** the AI model sometimes writes a special narrow space, so two words looked like one. The API now turns special spaces and hyphens into normal ones.
- **Windows on a phone:** a swipe moved the page behind an open window, and it stayed in the wrong place after the keyboard closed. Now the page stays still while a window is open, and only long text inside the window scrolls. On a phone, small windows open near the top, so the keyboard never covers them. On a computer, the mouse wheel can't move the page either.

## Improvements

The owner decided on these after the full check.

### 1. Logo

![Four ideas for the logo](design/logos.png)

The owner chose **C**, the open book with a bookmark.

- The logo is next to the name in the sidebar and on the page behind the email link, in place of the drawn books there. The big bookshelf on the login page stays.
- The same logo is the icon of the browser tab, and of the app on the home screen of a phone.

### 2. Name of the page in the browser tab

The tab says which page is open, such as "Tags · Study Shelf", "Databases · Study Shelf" for a course, or the title of a note. Several open tabs are then easy to tell apart.

### 3. Showing the password

![The password hidden and shown](design/password.png)

- The password field has an eye on the login and the register page. A click shows what was typed, and another one hides it.
- It is hidden at first and after each reload. Screen readers hear "Show password" and "Hide password".

### 4. Messages

![A success and an error on a computer](design/messages.png)

| On a phone | |
|---|---|
| ![A message on a phone](design/messages-phone.png) | On a computer, messages appear at the top right, below the main button of the page. On a phone, they are at the top, next to the menu button. They replace the dark "Note saved" at the bottom |

| Kind | When | How long |
|---|---|---|
| **Success**, green | A course or a tag was added, renamed or deleted. A note was saved or deleted. An access key was removed. The daily email was turned on or off | 5 seconds |
| **Error**, red | Something the student asked for didn't work, for example because the app doesn't answer. Also while a window is open | Until the student closes it, tries again or closes the window it is about |

- Each has a button to close it. At most 3 are shown, the newest at the top. A phone shows only the newest success.
- The keyboard goes back to where it was after a message is closed. A name over 40 characters is shortened in a message.
- On a phone, an open window moves down while an error is shown, so its title stays readable.
- A message about **a field stays at that field**, such as "Enter a title" or "Wrong email or password", because there it shows what to correct.
- A text with its own **Try again** or **Load more** stays where it is: a page that couldn't load, an answer of Ask and the link of the daily email.
- Screen readers read each message.

### 5. The address with www

`www.study-shelf.space` leads to `study-shelf.space`. Terraform adds a second DNS record, and Caddy sends visitors on to the address without `www`.

## Packages

`npm audit` reports two packages with a moderate warning, `minimatch` and `@isaacs/nonrecursive-glob-match`. Only the code style check uses them, never the app. They are updated in `package-lock.json`, so that the report is empty.

## Constitution

- `mission.md` still says "Later phases add" the reminder, Ask and the agent tools. They exist now, so the sentence changes.
- `tech-stack.md` gets the new folder `docs/` in its list.

## Out of scope

- New features, except the improvements above
- Deleting an account, and resetting a password
- A shared login, or a button that adds example notes
- A video

## Decisions

| Decision | Why |
|---|---|
| Readers register on their own | It is how every student starts, and it needs no password in the repository |
| An example text in the README | A new shelf is empty, and Ask needs at least one note |
| The check runs on the live app | What counts is the deployed app, and some problems exist only there |
| Two full checks, the agent first | The owner then reviews an app whose problems are already known, and can look for what the agent missed |
| Our own messages, not the library toastr | toastr needs jQuery, and ours have to work inside open windows too. The app already has the small part that shows "Note saved" |
| Errors stay until they are closed | A student who looks away must not miss that something was not saved |
| One pull request | The README and the fixes describe the same finished app |

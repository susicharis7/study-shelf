# Mission

## What we are building

**Study Shelf** is a personal study library for students. A student creates courses, saves plain-text notes in them, organizes the notes with tags, and can set a date to review each note.

Later phases add a reminder for notes that are due for review, an Ask feature that answers questions from the student's own notes, and tools that let an AI agent work with the shelf.

## Who it is for

Students who collect notes across several courses and want one place to keep them, see what still needs studying, and find an answer without rereading everything.

## What a student can do

### Account
- Register with an email and a password, log in and log out.

### Courses
- Create, view, rename and delete their own courses.

### Notes
- Write or paste a plain-text note with a title. Every note belongs to one course.
- View, edit and delete their own notes.
- Track progress with a status: **To study** (the default), **In progress** or **Done**.
- Set, change or clear an optional review due date.
- Filter the list of notes by course, tag and status.

### Tags
- Create, view, rename and delete their own tags.
- Put several tags on a note, and use the same tag on several notes.

### Review reminder (Phase 6)
- Every morning, an n8n workflow emails each student their notes that are overdue or due in the next 3 days, and not Done.
- From Phase 9, only students who turned the email on and confirmed their address with a link get it.
- If the workflow fails, the owner of the app gets an alert.

### AI agent access (Phase 7)
- An MCP server lets an agent, such as Claude Code, read the student's shelf and add to it.
- The student creates an access key for the agent and can remove it at any time.

### Ask (Phase 8)
- Ask a question and get an answer based on the student's saved notes, with links to the notes used.
- Ask follow-up questions in the same chat.
- When the notes do not contain the answer, the app says so.
- The question and the matching parts of the notes go to an outside AI service. The page says so before the first question.

## Principles

1. **Private by default.** Users can reach only their own courses, notes and tags. The API enforces this, so the same rule covers the web app, the reminder, the MCP tools and Ask.
2. **Simple first.** Build the smallest version that works, then grow it one phase at a time.
3. **Clear over fancy.** Pages work on a phone and a computer, and always show loading, empty and error states.
4. **Answers show their sources.** Ask never gives an answer from the notes without linking to them.

## Out of scope

- PDF or other file uploads, saved web links, and formatted (rich text) notes
- Sharing, teams and public pages
- Social login, password reset by email, and email verification for anything but the daily email
- Flashcards, quizzes and calendar views
- Native mobile apps and payments

Anything on this list needs a change to this file and to [roadmap.md](roadmap.md) before any code.

## We have succeeded when

- A student registers, creates a course, adds a tagged note with a review date and finds it again by course, tag or status.
- A second student cannot see or change any of it, in the web app, the API, the MCP tools or Ask.
- The digest lists an unfinished note that is due soon, and leaves out one that is Done.
- An agent lists notes and adds a new one through MCP.
- Ask answers a question from the notes, and its source links open those notes.
- All of this works on the public URL, not only on one computer.

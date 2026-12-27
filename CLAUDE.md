# CLAUDE.md

Rules for AI agents working on Study Shelf.

## Read first

Read `specs/mission.md`, `specs/tech-stack.md` and `specs/roadmap.md` before any work.

This is a graded course project. The course's "Requirements and Grading" PDF wins over everything else, including these files. It is kept outside this repository, so ask the user when a requirement is unclear. If something here disagrees with it, stop and tell the user.

## Git: never push

Never run `git push`, `gh pr create` or `gh pr merge`. The user pushes, opens, reviews and merges every pull request.

Commits go on the current phase or fix branch, never directly on `main`.

## Workflow for a phase

1. Start from an up-to-date `main` and find the first phase in `specs/roadmap.md` without a ✅. Ask the user whether all its pull requests are merged. If they are, the next phase is the one after it.
2. Create the branch `feature/phase-<N>-<short-name>`. Mark the merged phase ✅ in the roadmap as the first commit.
3. Ask the user about the feature with the AskUserQuestion tool **before** writing the spec.
4. Create `specs/YYYY-MM-DD-<feature-name>/` with:
   - `requirements.md`: scope, decisions, context and what is out of scope
   - `plan.md`: numbered task groups, each ending in one commit, and any new libraries
   - `validation.md`: the checks that decide whether the branch can be merged
5. Stop. Build only after the user has read and approved the spec. Point out any database design in it, so the user checks that first.
6. The approved spec is the first commit. Build one task group at a time, with one commit per group.
7. Run the automated checks and report the results, including failures. Then hand over: the user runs `validation.md` and opens the pull request.

One phase has one spec folder and normally one branch and one pull request. If it is split, each part gets its own branch from an up-to-date `main`, named `feature/phase-<N>-<part>`, and all parts share the one spec folder. Two phases are never combined.

Pull requests follow `.github/pull_request_template.md`. Titles are `Feature: Phase <N> - <What it delivers>` or `Fix: <What was wrong>`. When handing over, give the user the title and the text to fill in.

## Bugs and changes

- A bug gets its own `fix/<short-name>` branch and pull request.
- For a new feature or a change of direction, update the constitution and the spec first, then the code.
- Build only what the current `requirements.md` asks for. Suggest anything else instead of adding it.

## Secrets

- Never commit an API key, password or connection string, and never ask the user to paste one into the chat.
- Never open or print `.env` files. Use the `.env.example` files to see which settings exist.

## Code

- Follow the rules in `specs/tech-stack.md`. List any library that is missing there in `plan.md`. Approving the spec approves it.
- Every query for user data is limited to the logged-in user, and a test with a second user proves it. The one exception is `GET /api/digest`, which n8n uses for all students and only a secret opens.
- Every phase adds tests for its backend logic, and all earlier tests must still pass.
- Update the README in the same phase when the way to run, test or connect something changes.

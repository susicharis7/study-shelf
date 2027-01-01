# Phase 10: Final polish – Plan

Each group ends in a commit. Work pauses after each group for a look at the result.

Branch: `feature/phase-10-final-polish`, one pull request. There are no new libraries.

### 1. Packages

- Update the two packages with a warning in `frontend/package-lock.json`.

**Look:** `npm audit` in `frontend/` finds 0 problems.

**Commit:** Update two packages of the code style check

### 2. Full check by the agent

- Go through the whole table in [requirements.md](requirements.md#the-full-check) on the live app, except the three things that only the owner can check.
- Write a list of what was found, the most serious first, with the steps to see each one. Nothing is fixed yet.

**Look:** read the list.

**Commit:** Tick the agent's check of the live app

### 3. Full check by the owner

- The owner goes through the whole table too, on a computer and on a phone, with clear steps for each part.
- Their findings join the agent's list. The owner decides what is a bug, and what stays as it is.

**Commit:** Tick the owner's check of the live app

### 4. Fixes

- Fix each bug from the shared list, with a test.

**Look:** try each fix on the local app.

**Commit:** one for each bug

### 5. README

- Write the new top and "Try the live app", and change the steps for the AI agent.
- Take the four pictures.
- Follow "Run it locally" and "Run the tests" from a fresh copy, with its own database and ports, and correct what is wrong.
- Update `mission.md` and `tech-stack.md`.

**Look:** read the README on GitHub's page of the branch, and follow "Try the live app" with a new account.

**Commit:** Finish the README

### 6. Last checks

- Run all tests, then the two reviews, and fix what matters.
- Compare the project with the course's requirements, point by point.

## After the merge

Fixes reach the live app only with the merge, so the agent and the owner check them there once more. Then a small closing pull request marks Phase 10 in the roadmap and ticks the last boxes.

## Files

| Folder | New files |
|---|---|
| `docs/` | `notes.png`, `ask.png`, `daily-email.png`, `phone.png` |

These files change: `README.md`, `frontend/package-lock.json`, `specs/mission.md`, `specs/tech-stack.md`, and the files of the fixes.

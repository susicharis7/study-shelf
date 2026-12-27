# Phase 6: Automation (n8n) – Plan

Each group ends in one commit, with its tests. Work pauses after each group for a look at the result.

Branch: `feature/phase-6-automation`, one pull request

### 1. Digest endpoint

- Add `DIGEST_SECRET` to the settings, and let `scripts/env.sh` create it.
- Add the digest service, schemas and router.
- Name this endpoint in `CLAUDE.md` as the one exception to the rule that a query is limited to the logged-in user.

**Look:** run `make setup` and `make api`. At <http://localhost:8000/docs>, the endpoint answers `401` without the secret.

**Commit:** Add the review digest endpoint

### 2. n8n on this computer

- Add `scripts/n8n.sh` and the commands `make n8n`, `make n8n-stop` and `make n8n-import`.
- The script gives n8n its own Colima machine, and every Docker command in it names that machine.
- It stops with a clear message if Colima or Docker is missing, or if port 5678 is in use.

**Look:** run `make n8n`, open <http://localhost:5678> and create the n8n account.

**Commit:** Add commands to run n8n

### 3. Digest workflow

- Add the workflow file and its test.
- Give the second example user in `app/seed.py` an address that no real person has.

**Look:** add the two credentials in n8n, run the workflow by hand and read the test email.

**Commit:** Add the review digest workflow

### 4. Alert workflow

- Add the workflow file, and connect the digest to it.

**Look:** let a scheduled run fail and read the alert.

**Commit:** Add the digest alert workflow

### 5. README

- Add `n8n/README.md` with the setup, step by step, including Google.
- Update the status, commands and folders in the main README.

**Commit:** Add n8n to the README

## Files

| Folder | New files |
|---|---|
| `backend/app/` | `routers/digest.py`, `services/digest.py`, `schemas/digest.py` |
| `backend/tests/` | `test_digest.py`, `test_n8n_files.py` |
| `n8n/` | `README.md`, `workflows/review-digest.json`, `workflows/digest-alert.json` |
| `scripts/` | `n8n.sh` |

These files change: `app/seed.py`, `app/config.py` and `.env.example` for the secret, `app/dependencies.py` for its check, `app/main.py` for the new address, `scripts/env.sh`, `tests/test_config.py`, `tests/test_env_script.py`, `Makefile`, `CLAUDE.md` and `README.md`.

## Libraries

None for the app. n8n needs Colima, Docker and Docker Compose, from Homebrew.

## Size

About 1,100 lines, of which about 350 are this spec.

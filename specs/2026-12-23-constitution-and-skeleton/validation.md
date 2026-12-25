# Phase 1: Constitution and skeleton – Validation

The skeleton can be merged when every check passes.

## Constitution (first pull request)

- [x] `specs/mission.md`, `specs/tech-stack.md`, `specs/roadmap.md` and `CLAUDE.md` are on `main`

## Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, with backend coverage of at least 50%
- [x] Both CI jobs are green on the pull request

## Run the app

Follow the README from the start:

- [x] `make setup` finishes without errors
- [x] `make db` starts the database, and running it a second time does no harm
- [x] `make api` and `make web` start in two terminals

## Health endpoint

With the database running:

```bash
curl -i http://localhost:8000/api/health
```

- [x] Returns `200` and `{"status":"ok","database":"ok"}`

After `make db-stop`, run the same command:

- [x] Returns `503` and `{"status":"error","database":"unavailable"}` within about 3 seconds
- [x] After `make db`, it returns `200` again without restarting the API

## In the browser

Open `http://localhost:5173`:

- [x] Shows "The API and database are connected."
- [x] With the database stopped, a reload shows "The API is running, but it can't reach the database."
- [x] With the API stopped, a reload shows "Can't reach the API."
- [x] The page is readable at phone width

## Database in DBeaver

Connect to host `localhost`, port `5433`, user `study_shelf`, no password:

- [x] `study_shelf` and `study_shelf_test` both exist, and neither has any tables yet

## Safety

- [x] `git ls-files | grep .env` lists only the two `.env.example` files
- [x] The pull request contains nothing from "Out of scope" in [requirements.md](requirements.md)

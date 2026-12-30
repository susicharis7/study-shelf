# Phase 9: Deployment and CI/CD – Plan

Each group ends in one commit, with its tests. Work pauses after each group for a look at the result.

## Pull request 1: Deployment

Branch: `feature/phase-9-deployment`

### 1. Ready for the public

- Add `APP_URL`, and let `/mcp` accept its address.
- Add the time limit for the database and the message of `search_notes`. Migrations have no limit.
- Add both Ask limits, and their messages on the Ask page.
- Check at most 2 passwords at the same time.

**Look:** ask two questions at the same time in two tabs. The second one is refused with a clear message.

**Commit:** Add limits for the public app

### 2. Images

- Add a `Dockerfile` for the API, with the small models inside, and one for Caddy with the React app.
- Add `deploy/compose.yml` with all four parts and their memory limits, and `deploy/Caddyfile`.

**Look:** the whole app runs from the images on the development computer, in the Docker machine `study-shelf`. A table shows the memory of each part.

**Commit:** Run the app from Docker images

### 3. Server

- Add the Terraform files and the script for the first start of the server.
- Add the script that puts a commit online, with the backup, the migrations and the way back.
- Add the nightly backup.

**Look:** `terraform plan` lists what will be created. Nothing is created yet.

**Commit:** Describe the server in Terraform

### 4. Deploy from GitHub

- Add the jobs **Deployment files** and **Deploy** to the CI workflow.

**Look:** the new check is green on the pull request.

**Commit:** Deploy every merge to main

### 5. Commands and steps

- Add the `make live-…` commands and the example account.
- Write `infra/README.md`, and update the main README, `n8n/README.md` and the status.

**Commit:** Add the steps for the live app

### Going live

1. The owner follows `infra/README.md`: keys, `terraform apply`, GitHub settings and the Groq key.
2. The owner merges the pull request. This is the first deploy.
3. The owner adds the example account and sets up n8n on the server, with `send_to_users` still off.
4. The checks under "After the merge" in [validation.md](validation.md). They are ticked in the first commit of pull request 2.

## Pull request 2: Daily email

Branch: `feature/phase-9-daily-email`, started from `main` after pull request 1 is merged and live

### 6. The switch and the link

- Add the two columns with a migration.
- Add the four endpoints, the signed link and the limit of 3 links a day.
- Let the digest include only students who confirmed.
- Turn the switch on for both example students of `make seed`, so the digest can still be tried.

**Look:** the two new columns in DBeaver, and the endpoints at <http://localhost:8000/docs>.

**Commit:** Add a switch for the daily email

### 7. The workflow

- Add the third workflow, and the new last line of the digest.

**Look:** ask for a link at `/docs`. It arrives at the test address.

**Commit:** Send the confirmation link with n8n

### 8. The pages

- Add **Daily email** and the confirmation page.

**Look:** turn the switch on, confirm the address, and turn it off again.

**Commit:** Add the Daily email page

### 9. README

**Commit:** Add the daily email to the README

### After the merge

The owner loads the workflows on the server again, turns on `send_to_users` there, and does the last checks.

## New libraries

| What | Used for |
|---|---|
| Terraform, with the providers `digitalocean/digitalocean` 2 and `cloudflare/cloudflare` 5 | The server, the firewall and the DNS record |
| Caddy 2 | HTTPS, the React app and the way to the API |
| GitHub Actions `docker/login-action`, `docker/build-push-action` and `hashicorp/setup-terraform` | Building the images and checking the Terraform files |

No new packages for Python or JavaScript.

## Size

About 1,300 added lines in pull request 1 and 1,100 in pull request 2, tests and READMEs included.

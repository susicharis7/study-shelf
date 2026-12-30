# Phase 9: Deployment and CI/CD – Requirements

## Goal

Study Shelf runs on a public address, day and night. Every merge to `main` is tested, put online and checked without any manual step. Students can choose to get the daily review email.

**Database change, please check first:** the `users` table gets two new columns. See [Database](#database).

## How it works

```text
Student → https://<domain> → Caddy ─┬─ the React app
                                    ├─ /api and /mcp → API → PostgreSQL
                                    │                   └─→ Groq (only for Ask)
                              n8n ──┴─ asks the API every morning → Gmail
```

Everything runs on **one server** at DigitalOcean, each part in its own Docker container.

| Part | Image | Reachable from the internet? |
|---|---|---|
| **Caddy** | Our own, with the built React app inside | Yes, on ports 80 and 443 |
| **API** | Our own, with the small models for Ask inside | Only through Caddy |
| **PostgreSQL 17 with pgvector** | `pgvector/pgvector:1.0.0-pg17`, the same as in CI | No |
| **n8n 3.7.6** | The official one | No |

- The web app and the API have the same address, so the login cookie works as it does now.
- Caddy gets the HTTPS certificate and renews it on its own.

## The server

| Setting | Value |
|---|---|
| Host | DigitalOcean, Frankfurt |
| Size | 1 processor, 2 GB of memory, 50 GB of disk, **about $12 a month** |
| System | Ubuntu 24.04, which installs its own security updates |
| Extra | 2 GB of swap on the disk, for short peaks |

**Why 2 GB:** the API needs up to 600 MB with the models for Ask, n8n about 540 MB, and the rest about 300 MB. Each container has a memory limit, so one part can't stop the others.

## Terraform

The files are in `infra/`. Terraform creates:

- the server and the SSH key for the owner
- a firewall that lets in only ports 22, 80 and 443
- the DNS record at Cloudflare that points the domain to the server

Rules:

- The owner runs `terraform apply` on their own computer. GitHub Actions never does.
- **No secret goes through Terraform.** The server creates its own on the first start, so none is in the state file or in the settings that DigitalOcean stores.
- The two tokens are only in the terminal, as `DIGITALOCEAN_TOKEN` and `CLOUDFLARE_API_TOKEN`. The one for Cloudflare can change only the DNS of this domain.
- Cloudflare only answers where the domain is. Its proxy is off, because Caddy does HTTPS and the proxy would cut off long answers of Ask.
- State and `.tfvars` files stay out of git. `terraform.tfvars.example` shows what to fill in.
- Changing the start script of the server does not replace a running server, because that would delete its data.

## Secrets

| Secret | Where it comes from | Where it is |
|---|---|---|
| Database password, `JWT_SECRET`, `DIGEST_SECRET`, n8n's encryption key | The server creates random ones on its first start | Only on the server |
| `GROQ_API_KEY` | The owner types it into `make live-groq`, which doesn't show it | Only on the server |
| Key for deploying | `make live-keys` creates it | GitHub's secrets and the owner's computer |
| Gmail access | The owner signs in, in n8n | Only in n8n on the server, encrypted |

None of them is the same as on the development computer.

**The key for deploying can do only one thing:** ask the server to put a commit online that is already in `main`. It can't open a terminal.

## Deploying

The existing CI workflow gets two more jobs.

| Job | On a pull request | After a merge to `main` |
|---|:--:|:--:|
| Backend tests, Frontend tests | Yes | Yes |
| **Deployment files:** checks the Terraform files and builds both images | Yes | Yes |
| **Deploy** | No | Yes, only after all other jobs pass |

**Deploy** does this:

1. Builds both images and stores them in GitHub's registry, named after the commit.
2. Tells the server to put this commit online. The server:
   - checks that the commit is in `main` and not older than the one that is online
   - gets the images. It uses the job's own access, which ends with the job
   - makes a backup of the database
   - runs the migrations
   - starts the new version and waits until it is healthy
3. Asks `https://<domain>/api/health` from outside. Any answer but `200` fails the job.

- **If the new version doesn't start**, the server starts the version before it, and the job fails. The database is not changed back, but the backup from step 2 is there.
- **To go back to an older version**, revert the pull request on GitHub. The merge of the revert deploys it. The database keeps its newer tables, so every migration must leave tables that the version before it can use. Before reverting pull request 2, turn off `send_to_users` in n8n on the server: the version before it sends the digest to everyone.
- **If the connection to the server breaks off**, the server finishes the deploy on its own.
- Two deploys never run at the same time.
- For a few seconds during a deploy, the app doesn't answer.

## Backups

- The server saves the database every night and before each deploy, and keeps the newest 14 files.
- They are on the same server. They help after a mistake, but not if the server itself is lost.

## Ready for the public

| Change | Rule |
|---|---|
| **MCP server** | `/mcp` also accepts the public address. Requests from web pages are still refused |
| **Slow searches** | The database stops any query of the API after 5 seconds, and the API answers `503`. `search_notes` says that the search took too long and to use fewer words |
| **Ask: questions a day** | 20 for each student, counted by the date in Sarajevo. A question that ends with an error doesn't count |
| **Ask: one at a time** | A second question is refused while the first is still being answered |
| **Passwords** | At most 2 are checked at the same time, and the others wait. Each check needs 64 MB of memory |
| **API pages** | `/docs` is not public |
| **Big requests** | Caddy passes on at most 1 MB of a request, so nobody can fill the memory of the API. The longest note needs less |
| **Logs** | The database leaves out the details of an error, because they can contain a student's email |
| **Browser rules** | Caddy tells browsers to use only HTTPS, and not to show the app inside other pages |

| Ask limit | Status | What the page says |
|---|---|---|
| 20 questions a day | `429` | "You've asked 20 questions today. You can ask again tomorrow." |
| One at a time | `409` | "Your last question is still being answered. Please wait a moment." |

The counters are in the memory of the API, so they start again after a deploy.

## The daily email

A student decides whether to get the review email from [Phase 6](../2026-12-27-review-digest/requirements.md). It is **off** for every account at first, including existing ones.

### The page

**Daily email** in the sidebar, at `/daily-email`.

![The states of the page](design/daily-email-states.png)

- Turning the switch on for the first time sends a link to the student's address. The email starts only after the student has opened it.
- Turning it off works at once. Turning it on again needs no new link once the address is confirmed.
- Turning it off and on again while the page is open sends no second link, so it doesn't use up the 3 links of the day.
- Opened later, the page can't know if the last link arrived or still works. It then says: "One step left. Open the link in our email to student@example.com. No email, or is it older than 24 hours? Send it again."
- If a link couldn't be sent, it says: "We couldn't send the email. Please try again." If the switch couldn't be saved, the message starts with "Your change wasn't saved."
- When the student comes back to the page, it loads the state again. An address that was confirmed in another tab then shows as confirmed.
- **Send again** sends a new link. At most 3 links a day for each student, so nobody can flood a stranger with emails. After that, the page says: "One step left. We've sent 3 links to student@example.com today. Open the newest one, or get another one tomorrow." A link that could not be sent doesn't count. If n8n got the request but its answer never came, it counts, because the email may still arrive.

| On a phone | The page behind the link |
|---|---|
| ![The page on a phone](design/daily-email-phone.png) | ![The confirmation page](design/confirm.png) |

- The link opens `/confirm-email` and works without logging in, because students often read email on another device.
- The address is confirmed only by the button. Some mail programs open links on their own, and that must not count.
- It says: "Study Shelf will email this address at 08:00 on days when you have notes to review. You can turn it off at any time."
- Afterwards the page says "Your address is confirmed", with a button to Study Shelf.
- With an old or changed link it says "This link doesn't work any more", and that the student can get a new one on the page **Daily email**.

### The link

- It holds a signed text with the student's ID and address, works for 24 hours and is not saved anywhere.
- It can't be used as a login, and a login can't be used as a link.
- The signed text is after a `#` in the address, so it is never in a log of the server.

### Endpoints

| Endpoint | What it does | Login |
|---|---|:--:|
| `GET /api/daily-email` | Returns `{"on": true, "confirmed": false}` | Yes |
| `PUT /api/daily-email` | Sets `{"on": true}` or `{"on": false}` | Yes |
| `POST /api/daily-email/link` | Sends the link. `409` if the switch is off or the address is confirmed, `429` after 3 links, `503` if it could not be sent | Yes |
| `POST /api/daily-email/confirm` | Confirms the address. `422` for a wrong or old link | No |

### Sending the link

A third n8n workflow, **Study Shelf · Confirm email**:

```text
The API asks for an email (Webhook) → Write the email → Send with Gmail → Tell the API that it worked
```

- Only the API can start it, with the same `DIGEST_SECRET` in the header. n8n is not on the internet.
- It has the same `send_to_users` and `test_recipient` settings as the digest, with the same meaning.
- n8n deletes the data of successful runs, because it contains the link. It hides it at once and removes it within about 75 minutes. A failed run stays for 14 days, so the owner can see why, but its link works for only 24 hours.

### Changes to the digest

- `GET /api/digest` returns only students whose switch is on and whose address is confirmed.
- The email gets a last line: "You can turn this email off in Study Shelf", with a link to the page.

## Database

Two new columns in `users`, added by a migration:

| Column | Type | Meaning |
|---|---|---|
| `daily_email` | Boolean, not empty, `false` at first | The switch |
| `email_confirmed_at` | Time, may be empty | When the student confirmed the address |

Existing accounts keep all their data and start with the switch off.

## n8n on the server

- The owner opens it with `make live-n8n`, at <http://localhost:5679>. This goes through SSH, so there is no public login page that someone could attack.
- Port 5679 and not 5678, so the local n8n can run at the same time.
- It runs without the extra containers of the local setup, because the workflows don't use them.
- `send_to_users` is turned on only here, and only after pull request 2 is live.

## Settings

Two new ones in `backend/.env.example`:

| Setting | Local value | Meaning |
|---|---|---|
| `APP_URL` | `http://localhost:5173` | The address of the web app, for the link in the email and for `/mcp` |
| `N8N_CONFIRM_URL` | `http://localhost:5678/webhook/confirm-email` | Where the API asks for the email with the link. If it is empty, no link can be sent and the rest works |

## Commands for the owner

| Command | What it does |
|---|---|
| `make live-keys` | Creates the two SSH keys, once |
| `make live-github` | Saves the deploy key, the domain and the server's identity in the GitHub settings |
| `make live-groq` | Asks for the Groq key and saves it on the server |
| `make live-example` | Asks for an email and a password, and adds an account with the example notes. It refuses an address that already has an account, and never deletes anything |
| `make live-n8n` | Opens n8n of the server |
| `make live-n8n-import` | Loads the workflows into it |
| `make live-secret` | Copies `DIGEST_SECRET` for the credential in n8n, without showing it |
| `make live-logs` | Shows the newest messages of all parts |

The steps in the right order are in `infra/README.md`.

## What is needed from the owner

No key or password goes into the repository or into a chat.

1. **A DigitalOcean account** with a way to pay, and a token
2. **A domain at Cloudflare**, and a token that can change its DNS
3. **Terraform** on the computer: `brew install hashicorp/tap/terraform`
4. In the Google Cloud project, a second redirect address: `http://localhost:5679/rest/oauth2-credential/callback`

## Out of scope

- A second environment for trying releases
- Deploys without a short break
- Backups in another place, and alerts when the server is down
- A limit on wrong passwords. Accounts are protected by the password alone, as before
- Confirming the address for anything but the daily email. Registering and logging in stay the same
- Resetting a password by email
- The live URL in the main README and the full check of every feature: Phase 10

## Decisions

| Decision | Why |
|---|---|
| DigitalOcean, one server with 2 GB | The app, the database and n8n fit together for one fixed price. DigitalOcean is no longer in the GitHub Student Pack, and free plans have too little memory for Ask |
| Not a ready-made platform such as Render | Ask needs more memory than the free plans give, their app sleeps after 15 minutes, and n8n would need another host |
| The database on the same server, not a managed one | A managed database costs about as much again. The app is small, and backups are made every night |
| The DNS stays at Cloudflare | The domain is bought there, and Cloudflare doesn't allow the name servers of another company |
| Docker on the server | The same images are built in CI and run on the server |
| Images are built by GitHub, not on the server | Building needs more memory than the server has free |
| Caddy | HTTPS works without any setup, and one small file holds all rules |
| The server creates its own secrets | They are never on another computer, in the Terraform state or in GitHub |
| n8n only through SSH | It holds the access to Gmail |
| Deployment first, the daily email second | The deployment is required by the course, and the switch is our addition. If time runs out, everything required is already live |
| A switch, and a link that confirms the address | Nobody gets an email they didn't ask for, even if someone else registered with their address |
| Two columns, not a new table | Each student has exactly one address and one switch |
| Limits in memory, not in the database | There is only one API, and starting again after a deploy does no harm |

# The live app

Study Shelf runs on one server at DigitalOcean, and its domain is at Cloudflare. This guide is for the owner. It puts the app online for the first time and explains what to do afterwards.

| Part | Where |
|---|---|
| Terraform files for the server, the firewall and the DNS records | This folder |
| What the server does on its first start | [first-start.sh](first-start.sh) |
| The containers, the deploy script and the backup script | [deploy](../deploy) |
| The jobs that test and deploy every merge | [ci.yml](../.github/workflows/ci.yml) |

The reasons behind it are in the [Phase 9 spec](../specs/2026-12-29-deployment/requirements.md).

## Before you start

- **A DigitalOcean account** with a way to pay. The server costs about $12 a month.
- **A domain at Cloudflare**
- **A free key from Groq**, for Ask. See [Ask your notes](../README.md#ask-your-notes).
- **Terraform and GitHub's command:**

  ```bash
  brew install hashicorp/tap/terraform gh
  gh auth login
  ```

Run every command below from the `study-shelf` folder. Never paste a token, key or password into a chat or into a file of this repository.

## Put it online

### 1. Create the SSH keys

```bash
make live-keys
```

This creates two keys in `~/.study-shelf/live`. `owner` is for you. `deploy` is for GitHub, and it can only ask the server to put a commit online that is already in `main`.

### 2. Fill in the domain

```bash
cp infra/terraform.tfvars.example infra/terraform.tfvars
```

Open `infra/terraform.tfvars` and fill in the domain and its **Zone ID**. The Zone ID is on the domain's overview page at Cloudflare, under **API**. Git ignores this file.

### 3. Create two tokens

| Token | Where | What to choose |
|---|---|---|
| DigitalOcean | **API → Tokens → Generate New Token** | Full Access, and the shortest expiration |
| Cloudflare | **My Profile → API Tokens → Create Token** | The template **Edit zone DNS**, only for your domain |

Give them to the terminal. Nothing appears while you paste, and they are gone when you close it.

```bash
read -rs DIGITALOCEAN_TOKEN && export DIGITALOCEAN_TOKEN
```

```bash
read -rs CLOUDFLARE_API_TOKEN && export CLOUDFLARE_API_TOKEN
```

### 4. Create the server

```bash
terraform -chdir=infra init
terraform -chdir=infra plan
```

The plan should say `5 to add, 0 to change, 0 to destroy`. **The next command starts the monthly cost.** It shows the plan again and waits for `yes`.

```bash
terraform -chdir=infra apply
```

Terraform now remembers the server in `infra/terraform.tfstate`. Keep this file: without it, Terraform no longer knows that the server exists. It contains no password.

### 5. Connect GitHub

```bash
make live-github
```

This waits until the server is ready, which takes a few minutes. Then it saves the deploy key, the domain and the server's identity in the GitHub settings of the repository.

### 6. Add the key for Ask

```bash
make live-groq
```

### 7. Merge

Merge the pull request into `main`. GitHub runs all tests, and then the **Deploy** job puts the app online. Follow it with:

```bash
gh run watch
```

When it is green, open `https://<your domain>`. The address with `www.` in front leads there too.

### 8. Add an example account

```bash
make live-example
```

It asks for an email and a password, and adds an account with four example notes. An address that already has an account is refused.

### 9. Set up n8n

Follow [n8n on the server](../n8n/README.md#on-the-server).

## Afterwards

Every merge to `main` goes online by itself. For a few seconds, the app doesn't answer.

| I want to | Do this |
|---|---|
| See what happens on the server | `make live-logs` |
| Open n8n of the server | `make live-n8n`, then <http://localhost:5679>. `Ctrl+C` closes the way to it |
| Change the Groq key | `make live-groq` |
| Go back to an older version | Choose **Revert** on the merged pull request and merge the new one. The database keeps its newer tables. Before you revert the pull request **Daily email**, turn off `send_to_users` in [n8n on the server](../n8n/README.md#on-the-server) and publish: the version before it emails every student with due notes, not only those who turned it on |
| Change the server, the firewall or a DNS record | Create the tokens again ([step 3](#3-create-two-tokens)), then run `terraform -chdir=infra plan` and read what it wants to do. If it says `0 to destroy`, run `terraform -chdir=infra apply` |

A change to `first-start.sh` does nothing on a server that is already running.

### Open a terminal on the server

```bash
ssh -i ~/.study-shelf/live/owner -o UserKnownHostsFile=~/.study-shelf/live/known_hosts root@$(terraform -chdir=infra output -raw server)
```

### Load a backup

The server saves the database every night and before each deploy, and keeps the newest 14 files. They are on the same server, so they don't help if the server itself is lost.

**This replaces everything in the database.** Open a terminal on the server, save the current state and look at the files. The time in each name is UTC.

```bash
cd /opt/study-shelf
runuser -u deploy -- repo/deploy/backup.sh
ls backups
```

Choose a file:

```bash
FILE=2027-01-05-021500.dump
```

Then load it:

```bash
docker stop study-shelf-api-1
docker exec study-shelf-db-1 dropdb -U study_shelf study_shelf
docker exec study-shelf-db-1 createdb -U study_shelf study_shelf
docker exec -i study-shelf-db-1 pg_restore -U study_shelf -d study_shelf --exit-on-error <backups/$FILE
docker start study-shelf-api-1
```

If the backup is older than the last update, run the last **Deploy** job on GitHub again. It brings the tables up to date. GitHub allows this for 30 days. After that, the next merge does the same.

### Take everything down

**This deletes the server with all accounts, notes and backups**, and it stops the cost. The domain stays yours. Turning the server off is not enough, because DigitalOcean still charges for it.

```bash
terraform -chdir=infra destroy
```

## If something doesn't work

| What you see | What to do |
|---|---|
| `There is no server yet` | Finish step 4 in this same folder. The commands read the address from `infra/terraform.tfstate` |
| `The first start failed` | Open a terminal on the server and run `tail -50 /var/log/cloud-init-output.log`. **Only while nothing is online yet**, create a new server with `terraform -chdir=infra apply -replace=digitalocean_droplet.server`, remove the old identity with `rm ~/.study-shelf/live/known_hosts`, and repeat steps 5 and 6 |
| `Permission denied` or `403` from Terraform | The token is missing in this terminal, is too old or has too few rights. Repeat step 3 |
| **Deploy** says that GitHub doesn't know the server yet | `make live-github`, then run the job again |
| **Deploy** says `Host key verification failed` | The server is not the one GitHub knows. If you replaced it, run `make live-github`. If not, don't deploy, and find out why |
| **Deploy** says `A migration failed` or `The new version did not start` | The version before it is running. The reason is in the log of the job. Fix it in a new pull request |
| The app is online, but the browser shows no valid certificate | `make live-logs` shows the messages of Caddy. Check that the domain points to the server |
| The connection broke off during **Deploy** | The server goes on by itself. Run the job again. `/opt/study-shelf/deploy.log` on the server has the messages of the last deploy |
| **Deploy** says `A newer commit is already online` | You ran an old job again. To go back, revert the pull request |
| Only Ask doesn't answer | The key is wrong or the free questions of the day are used up. Try `make live-groq` |

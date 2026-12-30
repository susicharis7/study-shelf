# The daily email in n8n

Every day at 08:00, n8n asks Study Shelf which notes are due for review and emails them to each student who turned on the daily email and confirmed their address. n8n also sends the link that confirms an address. If the daily email fails, the owner of the app gets an alert.

| File | What it does |
|---|---|
| [review-digest.json](workflows/review-digest.json) | **Study Shelf · Review digest** sends the daily emails |
| [confirm-email.json](workflows/confirm-email.json) | **Study Shelf · Confirm email** sends the link that confirms an address, when the API asks for it |
| [digest-alert.json](workflows/digest-alert.json) | **Study Shelf · Digest alert** emails the owner when a scheduled digest fails |

The rules and the reasons behind them are in the [Phase 6 spec](../specs/2026-12-27-review-digest/requirements.md), and for the link in the [Phase 9 spec](../specs/2026-12-29-deployment/requirements.md#the-daily-email).

## Before you start

First [run Study Shelf locally](../README.md#run-it-locally), and keep `make api` and `make web` running. You also need:

- **A Google account** that may send the emails
- **Colima and Docker**, which run n8n:

  ```bash
  brew install colima docker docker-compose
  ```

  Then follow the note that Homebrew shows for `docker-compose`. Without it, Docker can't find Compose. `docker compose version` should show a version.

Run every command below from the `study-shelf` folder.

## Set it up

### 1. Start n8n

```bash
make n8n
```

The first time, this downloads about 760 MB. Open <http://localhost:5678> and create the owner account. It exists only on your computer. You can skip the offer for a free licence.

n8n runs in its own small virtual machine, `study-shelf`, apart from any other containers you have. Its settings are in `~/.study-shelf/n8n`, and your account, workflows and credentials are inside the virtual machine. Only your own computer can open it.

### 2. Let n8n send with Gmail

In the [Google Cloud console](https://console.cloud.google.com). Google may ask you to turn on 2-step verification first.

1. Create a project named `study-shelf` and select it.
2. Search for **Gmail API** and choose **Enable**.
3. Search for **Google Auth Platform** and choose **Get started**. Enter `Study Shelf` as the app name and your address as the contact.
4. Choose the audience:
   - **Internal** if your account belongs to an organization, such as a university.
   - **External** otherwise. Then set the publishing status to **In production**, because with **Testing** Google ends the access after 7 days.
5. Under **Clients**, create a client of the type **Web application** and add this **Authorized redirect URI**:

   ```text
   http://localhost:5678/rest/oauth2-credential/callback
   ```

6. Keep the window with the **Client ID** and **Client secret** open for the next step.

In n8n:

1. Add a credential of the type **Gmail OAuth2 API**.
2. Paste the Client ID and Client secret, choose **Sign in with Google** and allow the access. With **External**, Google first warns that it hasn't verified the app. Choose **Advanced** and continue.
3. Name the credential `Gmail` and save it.

### 3. Let n8n ask for the due notes

`make setup` created a random `DIGEST_SECRET` in `backend/.env`. This copies it without showing it:

```bash
grep '^DIGEST_SECRET=' backend/.env | cut -d= -f2 | tr -d '\n' | pbcopy
```

In n8n, add a credential of the type **Header Auth**:

| Field | Value |
|---|---|
| Name | `X-Digest-Secret` |
| Value | Paste the secret |

Name the credential itself `Study Shelf API` and save it.

### 4. Load the workflows

```bash
make n8n-import
```

Refresh n8n. All three workflows are there, switched off.

### 5. Choose your credentials

The workflow files name the credentials but don't contain them. Open these nodes and choose yours:

| Workflow | Node | Credential |
|---|---|---|
| Review digest | **Get due notes** | `Study Shelf API` |
| Review digest | **Send email** | `Gmail` |
| Digest alert | **Send alert** | `Gmail` |
| Confirm email | **The API asks for an email** | `Study Shelf API` |
| Confirm email | **Send with Gmail** | `Gmail` |

### 6. Fill in the addresses

Open the **Settings** node of each workflow and fill in only the value. The names must stay as they are.

| Workflow | Setting | Value |
|---|---|---|
| Review digest, Confirm email | `test_recipient` | The address for test emails |
| Digest alert | `alert_recipient` | The address for alerts |

**Leave `send_to_users` off on a development computer.** While it is off, every email goes to `test_recipient`. When it is on, real emails go to every student who turned on the daily email, and to every address that asks for a link.

## Try it

**By hand:** open the digest and choose **Execute workflow**. You get one email for each student with due notes. The example data from `make seed` has some.

**The link that confirms an address:**

1. Publish **Confirm email**. The API can reach it only while it is published.
2. Run `make setup`, if `N8N_CONFIRM_URL` is not in `backend/.env` yet, and start `make api` again.
3. In the web app, log in with your own account and turn on the switch in **Daily email**. The link arrives at `test_recipient`.
4. Open the link on this computer and choose **Confirm this address**. The account is then in the digest.

**On a schedule:**

1. Publish the alert, then the digest.
2. In the digest, open **Every day at 08:00**, set a time a few minutes ahead and choose **Publish** again. A change counts only after you publish it.
3. The emails arrive on their own.

**The alert:** stop the API with `Ctrl+C` and set a new time in the same way. The alert arrives, with a link to the failed run. n8n sends it only for scheduled runs, not for runs by hand.

Afterwards, start the API, set the schedule back to 08:00 and publish. If you don't want an email every morning, unpublish the digest.

The schedule runs only while your computer, n8n and the API are on. A missed digest is not sent later.

## Stop, start and update

| Command | What it does |
|---|---|
| `make n8n-stop` | Stops n8n and its virtual machine, and keeps all its data |
| `make n8n` | Starts them again |
| `make n8n-import` | Loads the workflow files again |

Importing replaces all three workflows, switches them off and empties the addresses, so repeat steps 5 and 6 and publish them again. Your credentials stay.

## On the server

The live app has its own n8n, so the daily email doesn't depend on your computer. First [put the app online](../infra/README.md). Then:

1. In your client in the [Google Cloud console](https://console.cloud.google.com), add a second **Authorized redirect URI**. Keep the first one.

   ```text
   http://localhost:5679/rest/oauth2-credential/callback
   ```

2. Open the way to n8n on the server, and leave this terminal open. Only you can do this, because it goes through SSH.

   ```bash
   make live-n8n
   ```

3. Open <http://localhost:5679> in a private window and create the owner account. It is separate from the one on your computer. In a normal window, logging in to one n8n logs you out of the other.
4. Add the `Gmail` credential, as in [step 2](#2-let-n8n-send-with-gmail). The Client ID and Client secret are the same.
5. In a second terminal, copy the server's own secret. It is not the one from `backend/.env`.

   ```bash
   make live-secret
   ```

   Add the `Study Shelf API` credential with it, as in [step 3](#3-let-n8n-ask-for-the-due-notes).

6. Load the workflows. This also fills in the addresses of the live app.

   ```bash
   make live-n8n-import
   ```

7. Choose your credentials and fill in the addresses, as in [step 5](#5-choose-your-credentials) and [step 6](#6-fill-in-the-addresses). **Turn `send_to_users` on** in **Review digest** and in **Confirm email**, but only here on the server. Then students get their own emails.
8. Publish the alert, then the other two.

### After a change to the workflows

A merge updates the app, but not the workflows in n8n on the server.

1. Wait until the **Deploy** job of the merge is green, then get the newest `main` on your computer. The import uses your local files.
2. Open the way to n8n with `make live-n8n`, and leave that terminal open.
3. In a second terminal, run `make live-n8n-import`. It replaces all three workflows and switches them off, and your credentials stay.
4. Repeat steps 7 and 8 from above.

After the import and until you publish again, no digest goes out, and **Daily email** says that it couldn't send the email.

## If something doesn't work

| What you see | What to do |
|---|---|
| `Port 5678 is already used by another program` | Stop the other program, then run `make n8n` again. For port 5679, it is usually another `make live-n8n` |
| Google shows `redirect_uri_mismatch` | Compare the redirect address with step 2. A change can take a few minutes to work |
| `Fill in test_recipient in the Settings node` | Fill in the address in step 6, and check that the setting is still named `test_recipient` |
| **Get due notes** says the connection was refused | Start the API with `make api` |
| `The answer is not a digest` | Check that `api_url` in the digest's **Settings** is the address of the API, not of the web app |
| **Get due notes** answers `401` | Copy the secret again, as in step 3 |
| **Daily email** says "We couldn't send the email" | Check that **Confirm email** is published, that its `test_recipient` is filled in and that its first node uses `Study Shelf API`. If n8n shows no failed run, the API didn't reach it: check `N8N_CONFIRM_URL` in `backend/.env` |
| The digest runs, but a student is missing | It has only students who turned the daily email on and confirmed their address. `make seed` does both for the example users |
| The digest fails, but no alert arrives | Check that the alert is published and that the run was a scheduled one. If Gmail itself fails, the alert can't be sent either. Every failed run is under **Executions** |

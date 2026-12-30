#!/usr/bin/env bash
# The owner's commands for the live app. The steps in the right order are in infra/README.md.
set -euo pipefail
cd "$(dirname "$0")/.."

KEYS="$HOME/.study-shelf/live"
N8N_PORT=5679
# On the server
APP=/opt/study-shelf
COMPOSE="cd $APP && export VERSION=\$(cat version) &&
  docker compose --env-file settings.env -f repo/deploy/compose.yml"

fail() {
  echo "$1" >&2
  exit 1
}

from_terraform() { # name
  local value
  value=$(terraform -chdir=infra output -raw "$1" 2>/dev/null) || true
  # Without a server, Terraform answers with a warning or with nothing.
  [[ $value =~ ^[a-z0-9.-]+$ ]] || fail "There is no server yet. Follow infra/README.md"
  echo "$value"
}

find_server() {
  [ -f "$KEYS/owner" ] || fail "The SSH keys are missing. Create them with: make live-keys"
  SERVER=$(from_terraform server)
}

connect() { # options and command of ssh
  ssh -i "$KEYS/owner" -o IdentitiesOnly=yes -o UserKnownHostsFile="$KEYS/known_hosts" \
    -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 -o ServerAliveInterval=30 \
    -l root "$SERVER" "$@"
}

need_online() {
  connect "test -f $APP/version" </dev/null ||
    fail "The app is not online yet, or the server doesn't answer. Merge the pull request first"
}

keys() {
  (umask 077 && mkdir -p "$KEYS")
  for name in owner deploy; do
    if [ -f "$KEYS/$name" ]; then
      echo "The key $name is already there"
    else
      ssh-keygen -q -t ed25519 -N '' -C "study-shelf-$name" -f "$KEYS/$name"
      echo "Created the key $name in $KEYS"
    fi
  done
}

wait_for_first_start() {
  echo "Waiting for the server to finish its first start. This takes a few minutes"
  local state
  for _ in $(seq 60); do
    state=$(connect "cloud-init status; if [ -f $APP/ready ]; then echo ready; fi" \
      </dev/null 2>/dev/null) || true
    case $state in
      *ready*) return ;;
      *error* | *done*) fail "The first start failed. See \"If something doesn't work\" in infra/README.md" ;;
    esac
    sleep 10
  done
  fail "The server did not answer in 10 minutes"
}

github() {
  command -v gh >/dev/null || fail "GitHub's command was not found. Install it with: brew install gh"
  # Only this account, because others on the computer don't matter.
  gh auth status --active --hostname github.com >/dev/null 2>&1 ||
    fail "Log in to GitHub first, with: gh auth login"
  find_server
  local domain server_key
  domain=$(from_terraform domain)
  wait_for_first_start
  server_key=$(connect "cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub" </dev/null)
  [[ $server_key == "ssh-ed25519 "* ]] || fail "The server did not send its identity"

  gh secret set DEPLOY_KEY <"$KEYS/deploy"
  gh variable set DOMAIN --body "$domain"
  gh variable set SERVER_KEY --body "$server_key"
  echo "GitHub can now put the app online at https://$domain"
}

groq() {
  find_server
  local key
  read -rsp "Groq key (it stays hidden): " key
  echo
  [[ $key =~ ^[A-Za-z0-9_-]+$ ]] || fail "This is not a key. Nothing was changed"
  # Through the input, so the key is never part of a command that others could see
  connect "set -eu; umask 077; cd $APP; read -r key
    { grep -v '^GROQ_API_KEY=' settings.env; echo \"GROQ_API_KEY=\$key\"; } >settings.new
    chown deploy:deploy settings.new
    # Not in the middle of a deploy
    exec 9>>deploy.lock; chown deploy:deploy deploy.lock; flock 9
    mv settings.new settings.env
    if [ -f version ]; then $COMPOSE --progress quiet up --detach --wait api; fi" <<<"$key"
  echo "The key is on the server"
}

example() {
  find_server
  need_online
  local email password again
  read -rp "Email of the example account: " email
  IFS= read -rsp "Password, at least 12 characters (it stays hidden): " password
  echo
  IFS= read -rsp "The same password again: " again
  echo
  [ "$password" = "$again" ] || fail "The passwords are not the same. Nothing was changed"
  printf '%s\n%s\n' "$email" "$password" |
    connect "$COMPOSE exec -T api python -m app.example_account"
}

n8n() {
  find_server
  need_online
  if nc -z localhost "$N8N_PORT" 2>/dev/null; then
    fail "Port $N8N_PORT is already used by another program."
  fi
  echo "n8n of the server is on http://localhost:$N8N_PORT until you press Ctrl+C"
  connect -N -L "127.0.0.1:$N8N_PORT:127.0.0.1:5679" -o ExitOnForwardFailure=yes
}

n8n_import() {
  find_server
  need_online
  local domain folder
  domain=$(from_terraform domain)
  folder=$(mktemp -d)
  # The files have the addresses of a development computer.
  for file in n8n/workflows/*.json; do
    sed -e 's#http://host.docker.internal:8000#http://api:8000#' \
      -e "s#http://localhost:5173#https://$domain#" "$file" >"$folder/$(basename "$file")"
  done
  COPYFILE_DISABLE=1 tar -cf - -C "$folder" . |
    connect "$COMPOSE exec -T n8n sh -c 'cd /tmp && rm -rf workflows && mkdir workflows &&
      tar -xf - -C workflows && n8n import:workflow --separate --input=workflows'"
  rm -rf "$folder"
}

secret() {
  find_server
  local value
  value=$(connect "sed -n 's/^DIGEST_SECRET=//p' $APP/settings.env" </dev/null)
  [ -n "$value" ] || fail "The server has no DIGEST_SECRET"
  printf '%s' "$value" | pbcopy
  echo "DIGEST_SECRET of the server is copied. Paste it into the credential in n8n"
}

logs() {
  find_server
  need_online
  connect "$COMPOSE logs --tail 40" </dev/null
}

case "${1:-}" in
  keys | github | groq | example | n8n | secret | logs) "$1" ;;
  n8n-import) n8n_import ;;
  *) fail "Usage: scripts/live.sh keys|github|groq|example|n8n|n8n-import|secret|logs" ;;
esac

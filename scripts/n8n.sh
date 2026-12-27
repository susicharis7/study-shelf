#!/usr/bin/env bash
# Runs n8n in its own Docker machine, apart from the containers of other projects.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=3.7.6
PORT=5678
MACHINE=study-shelf
N8N_DIR="$HOME/.study-shelf/n8n"
WORKFLOWS=n8n/workflows

# Every docker command below goes to this machine, whatever the terminal normally uses.
export DOCKER_HOST="unix://$HOME/.colima/$MACHINE/docker.sock"

fail() {
  echo "$1" >&2
  exit 1
}

check_tools() {
  if ! command -v colima >/dev/null || ! docker compose version >/dev/null 2>&1; then
    fail "Colima or Docker was not found. Install them with: brew install colima docker docker-compose"
  fi
}

machine_is_running() {
  colima status "$MACHINE" >/dev/null 2>&1
}

compose() {
  docker compose -f "$N8N_DIR/compose.yml" "$@"
}

n8n_is_running() {
  machine_is_running && [ -f "$N8N_DIR/compose.yml" ] &&
    [ -n "$(compose ps --status running --quiet n8n 2>/dev/null)" ]
}

start_machine() {
  if machine_is_running; then return; fi
  mkdir -p "$N8N_DIR"
  echo "Starting the Docker machine $MACHINE"
  # --activate=false keeps the terminal's docker command on the machine it uses now.
  # --mount shares only this folder with the machine, and only for reading.
  colima start "$MACHINE" --activate=false --cpu 2 --memory 3 --disk 20 --mount "$N8N_DIR" \
    >/dev/null 2>&1 || fail "The machine did not start. See: colima start $MACHINE --activate=false"
}

install() {
  local setup
  setup=$(mktemp)
  echo "Installing n8n $VERSION in $N8N_DIR"
  curl -fsSL https://get.n8n.io -o "$setup"
  N8N_DIR="$N8N_DIR" sh "$setup" --version "$VERSION" --no-start >/dev/null
  rm -f "$setup"
  # The setup writes this file last.
  [ -f "$N8N_DIR/.env" ] || fail "The setup did not finish. Look at $N8N_DIR"
}

# n8n's own file opens the port to the whole network.
keep_private() {
  local file="$N8N_DIR/compose.yml"
  sed -i.bak "s/'$PORT:$PORT'/'127.0.0.1:$PORT:$PORT'/" "$file"
  rm -f "$file.bak"
  grep -q "'127.0.0.1:$PORT:$PORT'" "$file" ||
    fail "Can't limit n8n to this computer, so it was not started. Check the ports in $file"
}

start() {
  check_tools
  if ! n8n_is_running && nc -z localhost "$PORT" 2>/dev/null; then
    fail "Port $PORT is already used by another program."
  fi
  start_machine
  if [ ! -f "$N8N_DIR/.env" ]; then install; fi
  keep_private

  echo "Starting n8n. The first time, this downloads about 760 MB"
  compose up -d --quiet-pull
  for _ in $(seq 90); do
    if curl -sf -o /dev/null --max-time 2 "http://localhost:$PORT/healthz"; then
      echo "n8n is running on http://localhost:$PORT"
      return
    fi
    sleep 2
  done
  fail "n8n did not answer. Run make n8n again"
}

stop() {
  check_tools
  if machine_is_running; then
    if [ -f "$N8N_DIR/compose.yml" ]; then compose stop; fi
    colima stop "$MACHINE" >/dev/null 2>&1
  fi
  echo "n8n is stopped"
}

import() {
  check_tools
  ls "$WORKFLOWS"/*.json >/dev/null 2>&1 || fail "There are no workflows in $WORKFLOWS"
  n8n_is_running || fail "n8n is not running. Start it with: make n8n"
  local folder=/tmp/study-shelf-workflows
  # Old copies would be loaded again.
  compose exec -T -u root n8n rm -rf "$folder"
  compose cp "$WORKFLOWS" "n8n:$folder"
  compose exec -T n8n n8n import:workflow --separate --input="$folder"
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  import) import ;;
  *) fail "Usage: scripts/n8n.sh start|stop|import" ;;
esac

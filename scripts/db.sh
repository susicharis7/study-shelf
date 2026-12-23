#!/usr/bin/env bash
# Starts or stops the local PostgreSQL server used only by Study Shelf.
set -euo pipefail

PORT=5433
DB_USER=study_shelf
DATA_DIR="$HOME/.study-shelf/postgres"
LOG_FILE="$HOME/.study-shelf/postgres.log"

if command -v brew >/dev/null && BREW_DIR=$(brew --prefix postgresql@17 2>/dev/null) && [ -x "$BREW_DIR/bin/pg_ctl" ]; then
  export PATH="$BREW_DIR/bin:$PATH"
fi
if ! pg_ctl --version 2>/dev/null | grep -q ' 17\.'; then
  echo "PostgreSQL 17 was not found. Install it with: brew install postgresql@17" >&2
  exit 1
fi

is_running() { pg_ctl -D "$DATA_DIR" status >/dev/null 2>&1; }

start() {
  if [ ! -f "$DATA_DIR/PG_VERSION" ]; then
    echo "Creating the database server in $DATA_DIR"
    mkdir -p "$(dirname "$DATA_DIR")"
    initdb -D "$DATA_DIR" -U "$DB_USER" --auth=trust --encoding=UTF8 --locale=en_US.UTF-8 >/dev/null
  fi

  if ! is_running; then
    if pg_isready -q -h localhost -p "$PORT" || nc -z localhost "$PORT" 2>/dev/null; then
      echo "Port $PORT is already used by another program." >&2
      exit 1
    fi
    if ! pg_ctl -D "$DATA_DIR" -l "$LOG_FILE" -w -o "-p $PORT -c listen_addresses=localhost" start >/dev/null; then
      echo "The database did not start. See $LOG_FILE" >&2
      exit 1
    fi
  fi

  for name in study_shelf study_shelf_test; do
    if ! psql -h localhost -p "$PORT" -U "$DB_USER" -d postgres -tAc \
      "SELECT 1 FROM pg_database WHERE datname = '$name'" | grep -q 1; then
      createdb -h localhost -p "$PORT" -U "$DB_USER" "$name"
    fi
  done
  echo "The database is running on localhost:$PORT"
}

stop() {
  if is_running; then
    pg_ctl -D "$DATA_DIR" -m fast -w stop >/dev/null
  fi
  echo "The database is stopped"
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  *) echo "Usage: scripts/db.sh start|stop" >&2; exit 1 ;;
esac

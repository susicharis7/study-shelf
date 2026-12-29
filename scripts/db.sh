#!/usr/bin/env bash
# Starts or stops the local PostgreSQL server used only by Study Shelf.
set -euo pipefail

PORT=5440
DB_USER=study_shelf
DATA_DIR="$HOME/.study-shelf/postgres"
LOG_FILE="$HOME/.study-shelf/postgres.log"
PGVECTOR=1.0.0
PGVECTOR_SHA256=4c51677b5620bce4544f06b34e354805ce05662be58927ae6119ce54c4d15952

# PostgreSQL does not start on a Mac when the terminal has no valid locale.
export LC_ALL=en_US.UTF-8

if command -v brew >/dev/null && BREW_DIR=$(brew --prefix postgresql@17 2>/dev/null) && [ -x "$BREW_DIR/bin/pg_ctl" ]; then
  export PATH="$BREW_DIR/bin:$PATH"
fi
if ! pg_ctl --version 2>/dev/null | grep -q ' 17\.'; then
  echo "PostgreSQL 17 was not found. Install it with: brew install postgresql@17" >&2
  exit 1
fi

# After a crash, the saved process ID can belong to another program, so check its name too.
is_running() {
  local pid
  pid=$(head -n 1 "$DATA_DIR/postmaster.pid" 2>/dev/null) || return 1
  [[ "$(ps -p "$pid" -o comm= 2>/dev/null)" == *postgres* ]]
}

# Homebrew has pgvector only for newer versions of PostgreSQL, so it is built here, once.
# It does nothing in a database that does not turn it on.
add_pgvector() {
  if [ -f "$(pg_config --sharedir)/extension/vector.control" ]; then return; fi
  echo "Adding pgvector $PGVECTOR to PostgreSQL 17"
  local folder
  folder=$(mktemp -d)
  if ! {
    curl -fsSL "https://github.com/pgvector/pgvector/archive/refs/tags/v$PGVECTOR.tar.gz" -o "$folder/source.tar.gz" &&
      echo "$PGVECTOR_SHA256  $folder/source.tar.gz" | shasum -a 256 -c - &&
      tar -xzf "$folder/source.tar.gz" -C "$folder" &&
      make -C "$folder/pgvector-$PGVECTOR" PG_CONFIG="$(command -v pg_config)" &&
      make -C "$folder/pgvector-$PGVECTOR" PG_CONFIG="$(command -v pg_config)" install
  } >"$folder/build.log" 2>&1; then
    echo "pgvector could not be added. See $folder/build.log" >&2
    exit 1
  fi
  rm -rf "$folder"
}

start() {
  add_pgvector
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

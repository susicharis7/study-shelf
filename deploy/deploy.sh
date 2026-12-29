#!/usr/bin/env bash
# Puts one version online, on the server. GitHub starts it after every merge to main, and sends
# a password for the images that works only during its job.
set -euo pipefail
cd "$(dirname "$0")"

APP=/opt/study-shelf
IMAGES=$(sed -n 's/^IMAGES=//p' "$APP/settings.env")

compose() { # version, command
  VERSION=$1 docker compose --env-file "$APP/settings.env" -f compose.yml "${@:2}"
}

start() { # version
  compose "$1" up --detach --quiet-pull --remove-orphans --wait --wait-timeout 180
}

migrate() { # version
  compose "$1" up --detach --quiet-pull --wait --wait-timeout 60 db &&
    compose "$1" run --rm --quiet-pull api alembic upgrade head
}

use_files_of() { # version
  if [ -n "$1" ]; then git checkout --quiet --force --detach "$1"; fi
}

go_back() { # version
  echo "The new version did not start. These are its last messages:" >&2
  docker logs --tail 40 study-shelf-api-1 >&2 || true
  if [ -z "$1" ]; then return; fi
  echo "Starting the version before it: $1" >&2
  use_files_of "$1"
  start "$1"
}

remove_old_images() { # versions to keep
  local image
  docker images --format '{{.Repository}}:{{.Tag}}' | grep "^$IMAGES-" |
    grep -v -e ":$1\$" -e ":${2:-$1}\$" | while read -r image; do
    docker rmi "$image" >/dev/null || true
  done
}

main() {
  local new=$1 old
  old=$(cat "$APP/version" 2>/dev/null || true)

  # The password is kept only until the images are here.
  DOCKER_CONFIG=$(mktemp -d)
  export DOCKER_CONFIG
  trap 'rm -rf "$DOCKER_CONFIG"' EXIT
  if ! docker login "${IMAGES%%/*}" --username github --password-stdin >/dev/null 2>&1; then
    echo "The password for the images does not work." >&2
    exit 1
  fi
  compose "$new" pull --quiet api web

  if [ -n "$old" ]; then ./backup.sh; fi
  if ! migrate "$new"; then
    echo "A migration failed. The version before it keeps running." >&2
    use_files_of "$old"
    exit 1
  fi
  if ! start "$new"; then
    go_back "$old"
    exit 1
  fi
  echo "$new" >"$APP/version"
  remove_old_images "$new" "$old" || true
  echo "Version $new is online"
}

main "$@"

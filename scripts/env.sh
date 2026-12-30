#!/usr/bin/env bash
# Adds missing settings to backend/.env and frontend/.env.
# It never changes or shows a setting that is already there.
set -euo pipefail
cd "$(dirname "$0")/.."

has_setting() { # file, name
  grep -Eq "^[[:space:]]*(export[[:space:]]+)?$2[[:space:]]*=" "$1"
}

add_line() { # file, line
  # Without this, a file with no line break at the end would join two settings.
  if [ -s "$1" ] && [ -n "$(tail -c 1 "$1")" ]; then echo >>"$1"; fi
  echo "$2" >>"$1"
}

for folder in backend frontend; do
  file="$folder/.env"
  if [ ! -f "$file" ]; then
    cp "$folder/.env.example" "$file"
    continue
  fi
  while IFS= read -r line; do
    name="${line%%=*}"
    if ! has_setting "$file" "$name"; then
      add_line "$file" "$line"
      echo "Added $name to $file"
    fi
  done < <(grep -E '^[A-Z0-9_]+=' "$folder/.env.example")
done

for name in JWT_SECRET DIGEST_SECRET; do
  if ! has_setting backend/.env "$name"; then
    # On its own line, so the script stops here if openssl fails.
    secret="$(openssl rand -hex 32)"
    add_line backend/.env "$name=$secret"
    echo "Created a random $name in backend/.env"
  fi
done

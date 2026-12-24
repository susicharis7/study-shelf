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
  done < <(grep -E '^[A-Z_]+=' "$folder/.env.example")
done

if ! has_setting backend/.env JWT_SECRET; then
  add_line backend/.env "JWT_SECRET=$(openssl rand -hex 32)"
  echo "Created a random JWT_SECRET in backend/.env"
fi

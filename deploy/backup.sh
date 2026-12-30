#!/usr/bin/env bash
# Saves the database on the server, every night and before each deploy, and keeps the newest 14.
set -euo pipefail

BACKUPS=/opt/study-shelf/backups
KEEP=14

umask 077
file="$BACKUPS/$(date -u +%Y-%m-%d-%H%M%S).dump"
# Under another name until it is complete, so a broken file never counts as a backup.
trap 'rm -f "$file.part"' EXIT
docker exec study-shelf-db-1 pg_dump -U study_shelf --format=custom study_shelf >"$file.part"
mv "$file.part" "$file"

find "$BACKUPS" -name '*.dump' | sort -r | tail -n "+$((KEEP + 1))" | xargs -r rm --
echo "Saved $file"

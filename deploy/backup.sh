#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
BACKUP_DIR="${SPACEK_BACKUP_DIR:-/srv/backups/spacek}"
mkdir -p "$BACKUP_DIR"
FILE="$BACKUP_DIR/spacek-$(date -u +%Y%m%dT%H%M%SZ).dump"
trap 'rm -f "$FILE.partial"' EXIT
sudo -u postgres pg_dump --format=custom --no-owner --no-acl spacek > "$FILE.partial"
pg_restore --list "$FILE.partial" >/dev/null
mv "$FILE.partial" "$FILE"
find "$BACKUP_DIR" -maxdepth 1 -name 'spacek-*.dump' -type f -mtime +7 -delete
printf 'Verified backup: %s\n' "$FILE"

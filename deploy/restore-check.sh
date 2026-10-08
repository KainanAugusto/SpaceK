#!/usr/bin/env bash
set -Eeuo pipefail
[[ $# == 1 && -r "$1" ]] || { echo 'Usage: restore-check.sh /path/spacek-backup.dump' >&2; exit 1; }
TEST_DB="spacek_restore_$(date -u +%Y%m%d%H%M%S)"
sudo -u postgres createdb "$TEST_DB"
trap 'sudo -u postgres dropdb "$TEST_DB"' EXIT
# A fresh, disposable DB only. This command never restores over spacek.
sudo -u postgres pg_restore --exit-on-error --no-owner --no-acl -d "$TEST_DB" < "$1"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "$TEST_DB" -c 'SELECT count(*) AS restored_launches FROM launches'

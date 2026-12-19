#!/bin/bash
# Exercises deploy.sh's prune_migration_backups against a temp directory:
# keeps the newest N pre-migrate dumps (+ ledgers) and never touches other files.

set -Eeuo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEPLOY_SCRIPT="$PROJECT_ROOT/deploy.sh"

fail() {
    echo "FAIL: $*" >&2
    exit 1
}

# The function runs privileged on the host; here the fixture is user-owned.
sudo() { "$@"; }

eval "$(sed -n '/^prune_migration_backups() {$/,/^}$/p' "$DEPLOY_SCRIPT")"
declare -F prune_migration_backups >/dev/null || fail "prune_migration_backups not found in deploy.sh"

grep -Fq 'prune_migration_backups "$MIGRATION_BACKUP_ROOT" "$MIGRATION_BACKUP_KEEP"' "$DEPLOY_SCRIPT" \
    || fail "deploy.sh does not prune after a successful migration"

root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT

for day in 01 02 03 04 05; do
    mkdir "$root/pre-migrate-abc${day}-202607${day}T000000Z.dir"
    : > "$root/pre-migrate-abc${day}-202607${day}T000000Z.dir.migrate-status.txt"
    touch -t "202607${day}0000" "$root/pre-migrate-abc${day}-202607${day}T000000Z.dir"
done
: > "$root/pre-staffing-manual.dump"

prune_migration_backups "$root" 3 >/dev/null

remaining="$(cd "$root" && ls -1d pre-migrate-*.dir | tr '\n' ' ')"
[[ "$remaining" == "pre-migrate-abc03-20260703T000000Z.dir pre-migrate-abc04-20260704T000000Z.dir pre-migrate-abc05-20260705T000000Z.dir " ]] \
    || fail "expected the newest 3 dumps to remain, got: $remaining"
[[ ! -e "$root/pre-migrate-abc01-20260701T000000Z.dir.migrate-status.txt" ]] \
    || fail "ledger of a pruned dump was left behind"
[[ -e "$root/pre-migrate-abc05-20260705T000000Z.dir.migrate-status.txt" ]] \
    || fail "ledger of a kept dump was removed"
[[ -e "$root/pre-staffing-manual.dump" ]] || fail "a non pre-migrate file was removed"

empty="$(mktemp -d)"
prune_migration_backups "$empty" 3 >/dev/null || fail "pruning an empty directory failed"
rmdir "$empty"

echo "PASS: migration backup retention"

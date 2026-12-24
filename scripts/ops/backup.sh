#!/usr/bin/env bash
# My OS — database backup (Operations Sprint O1, Workstream 7).
# Daily-friendly pg_dump of the Postgres container to a local, gzipped, timestamped file. Retains the
# last N backups. Local storage only — no cloud. Idempotent and safe to run any time (dumps are
# read-only). Configure via env vars; defaults target the production compose stack.
#
#   scripts/ops/backup.sh
#
# Env: PG_CONTAINER (myos-postgres-1) · PG_USER (myos) · PG_DB (myos) · BACKUP_DIR (./backups) · RETAIN (7)
set -euo pipefail

PG_CONTAINER="${PG_CONTAINER:-myos-postgres-1}"
PG_USER="${PG_USER:-myos}"
PG_DB="${PG_DB:-myos}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETAIN="${RETAIN:-7}"

mkdir -p "$BACKUP_DIR"
stamp="$(date +%Y%m%d-%H%M%S)"
out="$BACKUP_DIR/myos-$stamp.sql.gz"

echo "[backup] dumping database '$PG_DB' from container '$PG_CONTAINER' …"
# --clean --if-exists makes the dump self-contained and restorable into an existing DB.
docker exec "$PG_CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" --clean --if-exists \
  | gzip -9 > "$out"

# Verify the artifact is non-empty and a valid gzip stream.
if [ ! -s "$out" ] || ! gzip -t "$out" 2>/dev/null; then
  echo "[backup] ERROR: backup failed verification, removing $out" >&2
  rm -f "$out"
  exit 1
fi

size="$(du -h "$out" | cut -f1)"
echo "[backup] wrote $out ($size)"

# Everyone else's account is a database of its own (see apps/web/server/account). Keep one current copy
# of each, and drop the copies of accounts that have since been deleted.
accounts_dir="$BACKUP_DIR/accounts"
mkdir -p "$accounts_dir"
# A failed listing must stop here: an empty one would look like "every account was deleted".
listing="$(docker exec "$PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -Atc \
  "SELECT datname FROM pg_database WHERE datname ~ '^${PG_DB}_u_[0-9a-f]{32}\$'")"
account_dbs=()
[ -n "$listing" ] && mapfile -t account_dbs <<< "$listing"
failed=0
for db in "${account_dbs[@]}"; do
  tmp="$accounts_dir/$db.sql.gz.tmp"
  if docker exec "$PG_CONTAINER" pg_dump -U "$PG_USER" -d "$db" --clean --if-exists \
    | gzip -9 > "$tmp" && gzip -t "$tmp" 2>/dev/null; then
    mv "$tmp" "$accounts_dir/$db.sql.gz"
  else
    rm -f "$tmp"
    failed=$((failed + 1))
  fi
done
for file in "$accounts_dir"/*.sql.gz; do
  [ -e "$file" ] || continue
  name="$(basename "$file" .sql.gz)"
  printf '%s\n' "${account_dbs[@]}" | grep -qx "$name" || rm -f "$file"
done
echo "[backup] ${#account_dbs[@]} account(s) copied, $failed failed"

# Retention: keep the newest $RETAIN, delete older ones.
mapfile -t all < <(ls -1t "$BACKUP_DIR"/myos-*.sql.gz 2>/dev/null || true)
if [ "${#all[@]}" -gt "$RETAIN" ]; then
  for old in "${all[@]:$RETAIN}"; do
    echo "[backup] pruning old backup $old"
    rm -f "$old"
  done
fi

echo "[backup] done. ${#all[@]} backup(s) present (retaining $RETAIN)."

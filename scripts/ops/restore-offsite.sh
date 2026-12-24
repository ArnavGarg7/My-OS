#!/usr/bin/env bash
# My OS — bring everything back from a locked copy made by export-backup.sh, e.g. on a new server.
#
#   bash scripts/ops/restore-offsite.sh path/to/myos-….tar.enc
#
# First set up My OS as usual, with the SAME MYOS_DATA_ENCRYPTION_KEY in .env (without it the copy can't be
# opened). OVERWRITES what is on this server; it asks first (FORCE=1 to skip).
set -euo pipefail
cd "$(dirname "$0")/../.."

ENV_FILE="${ENV_FILE:-.env}"
COMPOSE_FILE="${COMPOSE_FILE:-infra/docker-compose.yml}"
PG_CONTAINER="${PG_CONTAINER:-myos-postgres-1}"
PG_USER="${PG_USER:-myos}"
PG_DB="${PG_DB:-myos}"
file="${1:-}"
[ -n "$file" ] && [ -f "$file" ] || { echo "[restore] Which file? Give the path to the .tar.enc copy." >&2; exit 1; }

MYOS_EXPORT_KEY="$({ grep -E '^[[:space:]]*MYOS_DATA_ENCRYPTION_KEY=' "$ENV_FILE" || true; } | tail -n 1 \
  | cut -d= -f2- | sed -E "s/[[:space:]]+#.*$//; s/^[[:space:]]+//; s/[[:space:]]+$//; s/^[\"'](.*)[\"']$/\1/")"
export MYOS_EXPORT_KEY

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
if ! openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:MYOS_EXPORT_KEY -in "$file" 2>/dev/null \
  | tar -xf - -C "$work" 2>/dev/null; then
  echo "[restore] Can't open this copy. MYOS_DATA_ENCRYPTION_KEY in $ENV_FILE must be the one it was made with." >&2
  exit 1
fi
main="$(ls -1 "$work"/myos-*.sql.gz | head -n 1)"
shopt -s nullglob
accounts=("$work"/accounts/*.sql.gz)
echo "[restore] opened: your data and ${#accounts[@]} other account(s)"
if [ "${FORCE:-0}" != "1" ]; then
  read -r -p "[restore] This OVERWRITES what is on this server. Type 'restore' to continue: " answer
  [ "$answer" = "restore" ] || { echo "[restore] stopped, nothing changed."; exit 1; }
fi

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" stop web worker
FORCE=1 PG_CONTAINER="$PG_CONTAINER" PG_USER="$PG_USER" PG_DB="$PG_DB" bash scripts/ops/restore.sh "$main"

pg() { docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -v ON_ERROR_STOP=1 -q "$@"; }
for dump in "${accounts[@]}"; do
  db="$(basename "$dump" .sql.gz)"
  # Only ever names of the shape we create ourselves.
  [[ "$db" =~ ^${PG_DB}_u_[0-9a-f]{32}$ ]] || { echo "[restore] skipping $db"; continue; }
  pg -d "$PG_DB" -c "DROP DATABASE IF EXISTS \"$db\" WITH (FORCE)" -c "CREATE DATABASE \"$db\"" >/dev/null
  gunzip -c "$dump" | pg -d "$db" >/dev/null
done
echo "[restore] data is back. Now run: bash scripts/ops/update.sh"

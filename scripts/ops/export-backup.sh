#!/usr/bin/env bash
# My OS — make a fresh backup of everything (yours and every account's) as one locked file, ready to be
# copied off this server. Used by scripts/ops/windows/pc-backup.ps1.
#
#   bash scripts/ops/export-backup.sh
#
# The file is locked with MYOS_DATA_ENCRYPTION_KEY from .env, so a stolen copy is useless without it. The
# last line printed is:  EXPORT <path> <sha256> <bytes>
set -euo pipefail
cd "$(dirname "$0")/../.."

ENV_FILE="${ENV_FILE:-.env}"
export BACKUP_DIR="${BACKUP_DIR:-./backups}"
OUT="$BACKUP_DIR/offsite/myos-offsite.tar.enc"

MYOS_EXPORT_KEY="$({ grep -E '^[[:space:]]*MYOS_DATA_ENCRYPTION_KEY=' "$ENV_FILE" || true; } | tail -n 1 \
  | cut -d= -f2- | sed -E "s/[[:space:]]+#.*$//; s/^[[:space:]]+//; s/[[:space:]]+$//; s/^[\"'](.*)[\"']$/\1/")"
export MYOS_EXPORT_KEY
if [ -z "$MYOS_EXPORT_KEY" ]; then
  echo "[export] This server has no encryption key yet. Run: bash scripts/ops/set-encryption-key.sh" >&2
  exit 1
fi

bash scripts/ops/backup.sh
newest="$(ls -1t "$BACKUP_DIR"/myos-*.sql.gz | head -n 1)"

mkdir -p "$(dirname "$OUT")"
chmod 700 "$(dirname "$OUT")"
lock() { openssl enc "$@" -aes-256-cbc -pbkdf2 -iter 200000 -pass env:MYOS_EXPORT_KEY; }
trap 'rm -f "$OUT.tmp"' EXIT
tar -C "$BACKUP_DIR" -cf - "$(basename "$newest")" accounts | lock -salt > "$OUT.tmp"

# Open it again before calling it a backup.
contents="$(lock -d -in "$OUT.tmp" | tar -tf -)"
grep -qx "$(basename "$newest")" <<< "$contents" \
  || { echo "[export] The locked copy couldn't be read back." >&2; exit 1; }
mv "$OUT.tmp" "$OUT"
echo "EXPORT ${OUT#./} $(sha256sum "$OUT" | cut -d' ' -f1) $(stat -c %s "$OUT")"

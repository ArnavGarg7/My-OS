#!/usr/bin/env bash
# My OS — give this server its own encryption key, and re-lock what's already saved with it.
#
#   bash scripts/ops/set-encryption-key.sh
#
# Without a key of its own, the server locks journals and notes with a default that is public in the code.
# The app is off for a few minutes while this runs. It backs up first; if anything fails, the data stays
# as it was and the app comes back. Safe to run again, e.g. after restoring a backup from before.
set -euo pipefail
cd "$(dirname "$0")/../.."

ENV_FILE="${ENV_FILE:-.env}"
COMPOSE_FILE="${COMPOSE_FILE:-infra/docker-compose.yml}"
HEALTH_URL="${HEALTH_URL:-http://localhost:8080/api/health}"
COPY="${KEY_COPY:-$HOME/my-os-encryption-key.txt}"
PROFILE_ARGS=()
[ -n "${PROFILE:-}" ] && PROFILE_ARGS=(--profile "$PROFILE")

compose() { docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "${PROFILE_ARGS[@]}" "$@"; }

value() {
  { grep -E "^[[:space:]]*$1=" "$ENV_FILE" || true; } | tail -n 1 | cut -d= -f2- \
    | sed -E "s/[[:space:]]+#.*$//; s/^[[:space:]]+//; s/[[:space:]]+$//; s/^[\"'](.*)[\"']$/\1/"
}

put() {
  local tmp
  tmp="$(mktemp "$ENV_FILE.XXXXXX")"
  { grep -vE "^[[:space:]]*$1=" "$ENV_FILE" || true; } > "$tmp"
  [ -s "$tmp" ] && [ -n "$(tail -c 1 "$tmp")" ] && echo >> "$tmp"
  [ -z "$2" ] || echo "$1=$2" >> "$tmp"
  cat "$tmp" > "$ENV_FILE"
  rm -f "$tmp"
}

# The key is written down as "pending" before any data changes, so a power cut can't lose it: running this
# again picks the same one up.
choose() {
  local now
  now="$(value "$1")"
  [ -n "$now" ] || now="$(value "$1_PENDING")"
  # A running app may have a key that .env has lost. Never make a second one then.
  [ -n "$now" ] || now="$(compose exec -T web printenv "$1" 2>/dev/null | tr -d '\r\n' || true)"
  [ -n "$now" ] || now="$(openssl rand -hex 32)"
  printf '%s' "$now"
}

[ -f "$ENV_FILE" ] || { echo "[key] there is no $ENV_FILE here." >&2; exit 1; }

echo "[key 1/5] preparing the new version (the app stays on)"
compose build

echo "[key 2/5] making the key"
cp -p "$ENV_FILE" "$ENV_FILE.before-key"
chmod 600 "$ENV_FILE.before-key"
data_key="$(choose MYOS_DATA_ENCRYPTION_KEY)"
connector_key="$(choose MYOS_CONNECTOR_SECRET)"
[ -n "$(value MYOS_DATA_ENCRYPTION_KEY)" ] || put MYOS_DATA_ENCRYPTION_KEY_PENDING "$data_key"
[ -n "$(value MYOS_CONNECTOR_SECRET)" ] || put MYOS_CONNECTOR_SECRET_PENDING "$connector_key"

echo "[key 3/5] pausing the app and backing up"
bring_back() {
  trap - EXIT
  echo "[key] Something went wrong. Your data is as it was; starting the app again." >&2
  compose start web worker || true
}
# On any early exit, Ctrl+C included.
trap bring_back EXIT
compose stop web worker
bash scripts/ops/backup.sh

echo "[key 4/5] re-locking your entries with the new key"
# Passed by name so the keys never appear in the process list.
export MYOS_NEW_DATA_KEY="$data_key" MYOS_NEW_CONNECTOR_SECRET="$connector_key"
compose run --rm -T -e MYOS_NEW_DATA_KEY -e MYOS_NEW_CONNECTOR_SECRET migrate \
  pnpm --filter @myos/db rekey
trap - EXIT

put MYOS_DATA_ENCRYPTION_KEY "$data_key"
put MYOS_CONNECTOR_SECRET "$connector_key"
put MYOS_DATA_ENCRYPTION_KEY_PENDING ""
put MYOS_CONNECTOR_SECRET_PENDING ""
umask 077
{
  echo "My OS encryption keys. Without these, backups of your journal and notes can't be read."
  echo "MYOS_DATA_ENCRYPTION_KEY=$data_key"
  echo "MYOS_CONNECTOR_SECRET=$connector_key"
} > "$COPY"
chmod 600 "$COPY"

echo "[key 5/5] starting the app"
compose up -d
for _ in $(seq 1 60); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    echo "[key] DONE. The server has its own key. A copy is in $COPY"
    exit 0
  fi
  sleep 2
done
echo "[key] The key is set, but the app isn't answering yet. See the logs:" >&2
echo "      docker compose -f $COMPOSE_FILE logs --tail=50 web migrate" >&2
exit 1

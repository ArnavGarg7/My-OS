#!/usr/bin/env bash
# My OS — let anyone with the link sign up, in one step.
#
#   git pull && bash scripts/ops/open-signup.sh
#
# 1. Stops, changing nothing, if this server isn't ready for other people's data.
# 2. Gives the server its own encryption key, if it has none (scripts/ops/set-encryption-key.sh).
# 3. Adds the sign-up switch to .env (a copy is kept as .env.before-signup).
# 4. Runs the normal update (backup, build, migrate, restart, health check).
# 5. Checks that new accounts can really be made.
# Safe to run again.
#
# With --review-code it also makes a sign-in code for Google's Play Store reviewers and prints it.
set -euo pipefail
cd "$(dirname "$0")/../.."

ENV_FILE="${ENV_FILE:-.env}"
stop() {
  echo
  echo "[sign-up] STOPPED, nothing was changed: $1" >&2
  exit 1
}

# The value of a setting: the last one wins, as in Docker. Quotes and spaces around it don't count.
value() {
  { grep -E "^[[:space:]]*$1=" "$ENV_FILE" || true; } | tail -n 1 | cut -d= -f2- \
    | sed -E "s/[[:space:]]+#.*$//; s/^[[:space:]]+//; s/[[:space:]]+$//; s/^[\"'](.*)[\"']$/\1/"
}

put() {
  local tmp
  tmp="$(mktemp "$ENV_FILE.XXXXXX")"
  { grep -vE "^[[:space:]]*$1=" "$ENV_FILE" || true; } > "$tmp"
  # Don't glue the new line onto a last line that has no line break.
  [ -s "$tmp" ] && [ -n "$(tail -c 1 "$tmp")" ] && echo >> "$tmp"
  echo "$1=$2" >> "$tmp"
  cat "$tmp" > "$ENV_FILE" # keeps the file's owner and permissions
  rm -f "$tmp"
}

[ -f "$ENV_FILE" ] || stop "there is no $ENV_FILE here. Run this in the My OS folder on the server."
[ "$(value MYOS_GOOGLE_AUTH)" = "true" ] || stop "Google sign-in is off (MYOS_GOOGLE_AUTH)."
[ -n "$(value AUTH_SECRET)" ] || stop "AUTH_SECRET is empty."
[ -n "$(value MYOS_OWNER_EMAILS)" ] \
  || stop "MYOS_OWNER_EMAILS is empty, so the app couldn't tell which account is yours."
if [ -z "$(value MYOS_DATA_ENCRYPTION_KEY)" ]; then
  echo "[sign-up] this server has no encryption key of its own yet, so that comes first"
  bash scripts/ops/set-encryption-key.sh
fi
echo "[sign-up] this server is ready"

cp -p "$ENV_FILE" "$ENV_FILE.before-signup"
chmod 600 "$ENV_FILE.before-signup"
code="$(value MYOS_REVIEW_CODE)"
if [ "${1:-}" = "--review-code" ] && [ "${#code}" -lt 16 ]; then
  code="$(openssl rand -hex 12)"
  put MYOS_REVIEW_CODE "$code"
fi
put MYOS_OPEN_SIGNUP true
echo "[sign-up] settings saved"

bash scripts/ops/update.sh

# New accounts are copied from a template database that the update should have made just now.
db="$(value POSTGRES_DB)"
db="${db:-myos}"
user="$(value POSTGRES_USER)"
user="${user:-myos}"
found="$(docker exec "${PG_CONTAINER:-myos-postgres-1}" psql -U "$user" -d "$db" -Atc \
  "SELECT 1 FROM pg_database WHERE datname = '${db}_template'" || true)"
echo
if [ "$found" != "1" ]; then
  echo "[sign-up] The app is running, but it isn't ready for new accounts. See the logs:" >&2
  echo "          docker compose -f infra/docker-compose.yml logs --tail=50 migrate" >&2
  exit 1
fi
echo "[sign-up] SUCCESS: anyone who can sign in with Google can now make an account."
if [ "${1:-}" = "--review-code" ]; then
  echo "Review code for Google's form (keep it private): $code"
fi

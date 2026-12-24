#!/usr/bin/env bash
# My OS — let other people sign up (needed for the Play Store), in one step.
#
#   git pull && bash scripts/ops/open-signup.sh
#
# 1. Stops, changing nothing, if this server isn't ready for other people's data.
# 2. Adds the sign-up switch and a review code to .env (a copy is kept as .env.before-signup).
# 3. Runs the normal update (backup, build, migrate, restart, health check).
# 4. Checks that the review code really signs in.
# Safe to run again: it keeps the review code you already have.
set -euo pipefail
cd "$(dirname "$0")/../.."

ENV_FILE="${ENV_FILE:-.env}"
BASE_URL="${HEALTH_URL:-http://localhost:8080/api/health}"
BASE_URL="${BASE_URL%/api/health}"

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
[ -n "$(value MYOS_DATA_ENCRYPTION_KEY)" ] \
  || stop "MYOS_DATA_ENCRYPTION_KEY is empty. Don't add one by hand: existing journals would become unreadable."
[ "$(value MYOS_GOOGLE_AUTH)" = "true" ] || stop "Google sign-in is off (MYOS_GOOGLE_AUTH)."
[ -n "$(value AUTH_SECRET)" ] || stop "AUTH_SECRET is empty."
[ -n "$(value MYOS_OWNER_EMAILS)" ] \
  || stop "MYOS_OWNER_EMAILS is empty, so the app couldn't tell which account is yours."
echo "[sign-up] this server is ready"

cp -p "$ENV_FILE" "$ENV_FILE.before-signup"
chmod 600 "$ENV_FILE.before-signup"
code="$(value MYOS_REVIEW_CODE)"
if [ "${#code}" -lt 16 ]; then
  code="$(openssl rand -hex 12)"
  put MYOS_REVIEW_CODE "$code"
fi
put MYOS_OPEN_SIGNUP true
echo "[sign-up] settings saved"

bash scripts/ops/update.sh

# Through the address the health check uses, or the public one when only that answers.
signs_in() {
  curl -fsS -o /dev/null -X POST -H "content-type: application/json" \
    --data "{\"code\":\"$code\"}" "$1/api/mobile/auth/code" 2>/dev/null
}
site="$(value MYOS_SITE_ADDRESS)"
echo
if signs_in "$BASE_URL" || { [ -n "$site" ] && signs_in "https://${site#https://}"; }; then
  echo "[sign-up] SUCCESS: other people can sign up, and the review code works."
else
  echo "[sign-up] The app is running, but the review code didn't sign in. See the logs:" >&2
  echo "          docker compose -f infra/docker-compose.yml logs --tail=100 web" >&2
  exit 1
fi
echo
echo "Your review code (for Google's form, keep it private): $code"

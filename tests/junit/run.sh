#!/usr/bin/env bash
# Run the JUnit 5 black-box HTTP suite against a locally running Relay API.
# Requires Docker Compose services postgres + mailpit to be up, and a build of apps/api.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HERE="$ROOT/tests/junit"
JAR="$HERE/.lib/junit-platform-console-standalone.jar"
OUT="$HERE/.classes"

if [ ! -f "$JAR" ]; then
  mkdir -p "$HERE/.lib"
  curl -fsSL -o "$JAR" \
    https://repo1.maven.org/maven2/org/junit/platform/junit-platform-console-standalone/1.11.4/junit-platform-console-standalone-1.11.4.jar
fi

rm -rf "$OUT" && mkdir -p "$OUT"
javac -cp "$JAR" -d "$OUT" "$HERE/ApiBlackBoxTest.java"

export DATABASE_URL="${DATABASE_URL:-postgresql://relay:relay@localhost:5432/relay}"
export JWT_SECRET="${JWT_SECRET:-junit-test-secret-at-least-32-characters-long}"
export NODE_ENV=test
export EMAIL_PROVIDER=mailpit
export MAILPIT_HOST="${MAILPIT_HOST:-localhost}"
export MAILPIT_PORT="${MAILPIT_PORT:-1025}"
export MAILPIT_FROM="${MAILPIT_FROM:-Relay <relay@localhost>}"
export FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000}"
export PORT="${PORT:-4000}"
export API_BASE_URL="http://localhost:${PORT}"

API_PID=""
cleanup() {
  if [ -n "$API_PID" ]; then kill "$API_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT

if ! curl -fsS "$API_BASE_URL/api/health" >/dev/null 2>&1; then
  (cd "$ROOT" && node apps/api/dist/index.js >"$HERE/.lib/api.log" 2>&1) &
  API_PID=$!
  for _ in $(seq 1 30); do
    if curl -fsS "$API_BASE_URL/api/health" >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi

java -jar "$JAR" execute --class-path "$OUT" --scan-class-path \
  --details=tree --disable-ansi-colors

#!/usr/bin/env bash
# Runs the app of the base branch and the app of the PR branch side by side,
# takes the same plan's captures on both, then stops everything and removes
# the base worktree.
#
#   before-after.sh --plan plan.json [--base origin/develop] [--after-only]
#                   [--smoke-only] [--after-url http://localhost:3000]
#
# Run it from the PR's checkout (or worktree). Captures land in ./captures.
# --after-only skips the base (a new screen has no before). --smoke-only
# walks the plan and checks it on the PR branch, without captures. --after-url
# uses an app already running on the PR branch instead of starting one.
set -euo pipefail

SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
PLAN=""
BASE="origin/develop"
AFTER_ONLY=0
SMOKE_ONLY=0
AFTER_URL=""
while [ $# -gt 0 ]; do
  case "$1" in
    --plan) PLAN="$(cd "$(dirname "$2")" && pwd)/$(basename "$2")"; shift 2 ;;
    --base) BASE="$2"; shift 2 ;;
    --after-only) AFTER_ONLY=1; shift ;;
    --smoke-only) AFTER_ONLY=1; SMOKE_ONLY=1; shift ;;
    --after-url) AFTER_URL="$2"; shift 2 ;;
    *) echo "Unknown argument: $1" >&2; exit 2 ;;
  esac
done
[ -n "$PLAN" ] || { echo "Usage: before-after.sh --plan plan.json [--base REF] [--after-only] [--after-url URL]" >&2; exit 2; }

REPO="$(git rev-parse --show-toplevel)"
MAIN="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"
OUT="$REPO/captures"
AFTER_PORT="${AFTER_PORT:-3101}"
BEFORE_PORT="${BEFORE_PORT:-3102}"
LOGS="$(mktemp -d)"
BEFORE_DIR=""
PIDS=()

cleanup() {
  for pid in "${PIDS[@]:-}"; do
    [ -n "$pid" ] && kill "$pid" 2>/dev/null && wait "$pid" 2>/dev/null || true
  done
  if [ -n "$BEFORE_DIR" ] && [ -d "$BEFORE_DIR" ]; then
    git -C "$MAIN" worktree remove --force "$BEFORE_DIR" || true
  fi
  rm -rf -- "${LOGS:?}"
  local left
  left="$(lsof -nP -iTCP:"$AFTER_PORT" -iTCP:"$BEFORE_PORT" -sTCP:LISTEN 2>/dev/null | tail -n +2 || true)"
  [ -z "$left" ] || { echo "Still listening:" >&2; echo "$left" >&2; }
}
trap cleanup EXIT

# The checkout gets the dependencies and the configuration of the main one.
# .env is copied, never printed.
prepare() {
  local dir="$1"
  [ -e "$dir/node_modules" ] || ln -s "$MAIN/node_modules" "$dir/node_modules"
  [ -e "$dir/.env" ] || { [ -f "$MAIN/.env" ] && cp "$MAIN/.env" "$dir/.env"; } || true
  if [ ! -f "$dir/public/dist/badsender-editor.js" ] || [ "${BUILD_EDITOR:-0}" = 1 ]; then
    echo "Building the editor in ${dir}..."
    (cd "$dir" && yarn -s editor:build >"$LOGS/editor-$(basename "$dir").log" 2>&1) \
      || { echo "Editor build failed in $dir" >&2; tail -20 "$LOGS/editor-$(basename "$dir").log" >&2; exit 1; }
  fi
}

start() {
  local dir="$1" port="$2" name="$3"
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Port $port is taken: set ${name}_PORT to a free one." >&2; exit 1
  fi
  (cd "$dir" && PORT="$port" lepatron_host="localhost:$port" NODE_ENV=development \
    exec node packages/server/index.js >"$LOGS/$name.log" 2>&1) &
  PIDS+=("$!")
  LAST_PID="$!"
}

wait_up() {
  local port="$1" name="$2" pid="$3" deadline=$((SECONDS + 600))
  until curl -sf -o /dev/null "http://localhost:$port/account/login"; do
    if ! kill -0 "$pid" 2>/dev/null || [ $SECONDS -ge $deadline ]; then
      echo "$name did not start on port $port:" >&2
      tail -30 "$LOGS/$name.log" >&2; exit 1
    fi
    sleep 5
  done
  echo "$name is up on port $port."
}

capture() {
  local url="$1" suffix="$2" dir="$3"
  local extra=""
  [ "$SMOKE_ONLY" = 0 ] || extra="--smoke-only"
  node "$SCRIPTS/capture.mjs" --plan "$PLAN" --base-url "$url" \
    --out-dir "$OUT" --suffix "$suffix" --repo "$dir" $extra
}

git -C "$REPO" fetch -q origin

AFTER_PID=""
BEFORE_PID=""
if [ -z "$AFTER_URL" ]; then
  prepare "$REPO"
  start "$REPO" "$AFTER_PORT" AFTER
  AFTER_PID="$LAST_PID"
fi
if [ "$AFTER_ONLY" = 0 ]; then
  BEFORE_DIR="$MAIN/.claude/worktrees/smoke-before-$$"
  git -C "$MAIN" worktree add -q --detach "$BEFORE_DIR" "$BASE"
  prepare "$BEFORE_DIR"
  start "$BEFORE_DIR" "$BEFORE_PORT" BEFORE
  BEFORE_PID="$LAST_PID"
fi

[ -n "$AFTER_URL" ] || wait_up "$AFTER_PORT" AFTER "$AFTER_PID"
[ "$AFTER_ONLY" = 1 ] || wait_up "$BEFORE_PORT" BEFORE "$BEFORE_PID"

capture "${AFTER_URL:-http://localhost:$AFTER_PORT}" after "$REPO"
[ "$AFTER_ONLY" = 1 ] || capture "http://localhost:$BEFORE_PORT" before "$BEFORE_DIR"

#!/bin/bash
# Periodic deploy script for the Mac mini.
# Run by launchd every 2 minutes. Pulls latest main, rebuilds if anything
# changed, and signals the server launchd job to restart.
#
# Idempotent — exits early if there are no remote changes.

set -euo pipefail

# Default repo path; override with APP_REPO env var if your repo lives elsewhere.
REPO_DIR="${APP_REPO:-$HOME/isabel-starter}"
SERVER_LABEL="${APP_SERVER_LABEL:-com.isabel.starter.server}"
LOG_DIR="$REPO_DIR/scripts/deploy/logs"
mkdir -p "$LOG_DIR"

cd "$REPO_DIR"

git fetch origin main --quiet

LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)

if [ "$LOCAL" = "$REMOTE" ]; then
  exit 0
fi

echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) deploy: $LOCAL -> $REMOTE"

git pull --ff-only origin main

# Re-install deps only if the lockfile changed
if ! git diff --quiet "$LOCAL" "$REMOTE" -- pnpm-lock.yaml; then
  echo "lockfile changed → pnpm install"
  pnpm install --frozen-lockfile
fi

# Re-push schema only if it changed
if ! git diff --quiet "$LOCAL" "$REMOTE" -- src/server/db/schema.ts; then
  echo "schema changed → db:push"
  pnpm db:push
fi

pnpm build

# Restart the server launchd job (KeepAlive=true brings it back automatically)
launchctl kickstart -k "gui/$(id -u)/${SERVER_LABEL}"

echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) deploy complete"

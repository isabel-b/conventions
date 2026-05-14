#!/bin/bash
# One-time installer for the Mac mini.
#
# Prerequisites you have to set up by hand (the script doesn't do these):
#  - Node 22+ and pnpm 10+ installed (`brew install node pnpm`)
#  - Repo cloned to ~/<your-repo-name> (or set APP_REPO env var)
#  - SSH deploy key generated and added to the GitHub repo as a deploy key.
#    See README.md "Mac mini deployment" for the full SSH setup steps.
#  - .env file written at the repo root with at minimum DATABASE_URL.
#  - Initial DB seeded: `pnpm db:push && pnpm db:seed`
#
# Before running this script, edit the .plist files in this directory:
#  - Update the `Label` to a unique name for this app
#  - Update the `WorkingDirectory` placeholder if needed
#  - Update the inline `cd "$HOME/..."` path inside the server plist's
#    ProgramArguments to point at your repo

set -euo pipefail

REPO_DIR="${APP_REPO:-$HOME/isabel-starter}"
APP_SLUG="${APP_SLUG:-isabel-starter}"
LAUNCHAGENTS="$HOME/Library/LaunchAgents"
mkdir -p "$LAUNCHAGENTS"
mkdir -p "$REPO_DIR/scripts/deploy/logs"

echo "Installing launchd jobs from $REPO_DIR (label prefix: com.isabel.${APP_SLUG})"

for label in server deploy; do
    SRC="$REPO_DIR/scripts/deploy/com.isabel.${APP_SLUG}.${label}.plist"
    DST="$LAUNCHAGENTS/com.isabel.${APP_SLUG}.${label}.plist"

    if [ ! -f "$SRC" ]; then
        echo "  ! plist not found: $SRC"
        echo "    (rename the bundled plists to match your APP_SLUG, or set APP_SLUG=isabel-starter)"
        exit 1
    fi

    # Substitute the absolute repo path. (launchd doesn't expand $HOME inside the plist.)
    sed "s|REPLACE_WITH_REPO_PATH|$REPO_DIR|g" "$SRC" > "$DST"

    # Unload if previously installed (safe if not loaded)
    launchctl bootout "gui/$(id -u)/com.isabel.${APP_SLUG}.${label}" 2>/dev/null || true

    # Load
    launchctl bootstrap "gui/$(id -u)" "$DST"
    echo "  ✓ ${label} loaded ($DST)"
done

echo
echo "Done. Useful commands:"
echo "  launchctl list | grep ${APP_SLUG}"
echo "  tail -f $REPO_DIR/scripts/deploy/logs/server.out.log"
echo "  tail -f $REPO_DIR/scripts/deploy/logs/deploy.out.log"
echo "  launchctl kickstart -k gui/\$(id -u)/com.isabel.${APP_SLUG}.server   # force restart"

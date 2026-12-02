#!/usr/bin/env bash
# Run one autonomous ingestion batch (backend/scripts/ingest.py) in an API container.
#
# Usage: scripts/ingest-cron.sh [extra ingest.py args]      (cron: see docs/DEPLOY.md)
#
# Environment:
#   INGEST_CONTAINER  API container to run in   (default: hyphagraph-demo-api-1, behind algiagraph.com)
#   INGEST_DIR        log + pause flag folder   (default: /srv/hyphagraph-ingest)
#
# Appends one JSON report per batch to $INGEST_DIR/ingest.log. If the quality guard trips
# (exit code 3) it creates $INGEST_DIR/PAUSED and later runs do nothing until that file is
# removed by hand, after looking at what went wrong.
set -uo pipefail

container="${INGEST_CONTAINER:-hyphagraph-demo-api-1}"
dir="${INGEST_DIR:-/srv/hyphagraph-ingest}"
mkdir -p "$dir"
log="$dir/ingest.log"
stamp() { date -u +%Y-%m-%dT%H:%M:%SZ; }

if [[ -e "$dir/PAUSED" ]]; then
  echo "{\"at\": \"$(stamp)\", \"skipped\": \"paused\"}" >> "$log"
  exit 0
fi
exec 9>"$dir/.lock"
flock -n 9 || { echo "{\"at\": \"$(stamp)\", \"skipped\": \"already running\"}" >> "$log"; exit 0; }

report=$(docker exec -w /app "$container" uv run --offline python scripts/ingest.py --apply "$@" 2>>"$dir/ingest.err")
code=$?
[[ -n "$report" ]] && echo "$report" >> "$log"
if [[ $code -eq 3 ]]; then
  stamp > "$dir/PAUSED"
  echo "quality guard tripped; ingestion paused (see $log)" >> "$dir/PAUSED"
elif [[ $code -ne 0 ]]; then
  echo "{\"at\": \"$(stamp)\", \"error\": \"ingest.py exited $code (see ingest.err)\"}" >> "$log"
fi
exit 0

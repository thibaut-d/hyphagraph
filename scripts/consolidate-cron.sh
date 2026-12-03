#!/usr/bin/env bash
# Weekly graph consolidation of new compound entities (TODO-graph-consolidation.md, GC-8),
# in an API container. Unattended, like the autonomous ingestion:
#   1. classify only the compound candidates no earlier plan has seen (two-model check,
#      spend capped by CONSOLIDATE_MAX_COST, USD);
#   2. apply the confirmed decisions, except outcome_measure poolings (--no-pooling),
#      the main source of errors at review: they stay proposals in the plan.
# Each run is undoable: scripts/undo_consolidation.py --run <label> --confirm.
#
# Usage: scripts/consolidate-cron.sh                         (cron: see docs/DEPLOY.md)
#
# Environment:
#   CONSOLIDATE_CONTAINER  API container    (default: hyphagraph-demo-api-1, behind algiagraph.com)
#   CONSOLIDATE_DIR        plans + log      (default: /srv/hyphagraph-ingest/consolidation)
#   CONSOLIDATE_MAX_COST   spend cap, USD   (default: 3)
#
# Plans are kept in CONSOLIDATE_DIR: later runs skip their candidates. Runs do nothing
# while CONSOLIDATE_DIR/PAUSED or the ingestion PAUSED flag exists.
set -uo pipefail

container="${CONSOLIDATE_CONTAINER:-hyphagraph-demo-api-1}"
dir="${CONSOLIDATE_DIR:-/srv/hyphagraph-ingest/consolidation}"
max_cost="${CONSOLIDATE_MAX_COST:-3}"
mkdir -p "$dir"
log="$dir/consolidation.log"
stamp() { date -u +%Y-%m-%dT%H:%M:%SZ; }
note() { echo "{\"at\": \"$(stamp)\", $1}" >> "$log"; }

if [[ -e "$dir/PAUSED" || -e "$dir/../PAUSED" ]]; then note '"skipped": "paused"'; exit 0; fi
exec 9>"$dir/.lock"
flock -n 9 || { note '"skipped": "already running"'; exit 0; }

run="consolidation-$(date -u +%Y%m%d-%H%M)"
work="/tmp/$run"
docker exec "$container" mkdir -p "$work" || { note '"error": "container not reachable"'; exit 0; }
skip_args=(--skip-plan data/consolidation/compounds-2026-12-03.json)
for plan in "$dir"/plan-*.json; do
  [[ -e "$plan" ]] || continue
  docker cp "$plan" "$container:$work/" && skip_args+=(--skip-plan "$work/$(basename "$plan")")
done

if ! docker exec -w /app "$container" uv run --offline python scripts/consolidate_compounds.py \
    --plan "$work/plan.json" --max-cost "$max_cost" "${skip_args[@]}" >"$dir/$run.classify.txt" 2>>"$dir/consolidation.err"; then
  note "\"run\": \"$run\", \"error\": \"classification failed (see consolidation.err)\""; exit 0
fi
docker cp "$container:$work/plan.json" "$dir/plan-$run.json"
candidates=$(python3 -c "import json,sys; print(len(json.load(open(sys.argv[1]))['entries']))" "$dir/plan-$run.json")
if [[ "$candidates" == "0" ]]; then
  note "\"run\": \"$run\", \"candidates\": 0"
  rm -f "$dir/$run.classify.txt"
  docker exec "$container" rm -rf "$work"
  exit 0
fi

if ! docker exec -w /app "$container" uv run --offline python scripts/consolidate_compounds.py \
    --apply "$work/plan.json" --run "$run" --no-pooling >"$dir/$run.apply.txt" 2>>"$dir/consolidation.err"; then
  note "\"run\": \"$run\", \"candidates\": $candidates, \"error\": \"apply failed (see consolidation.err)\""; exit 0
fi
docker cp "$container:$work/plan.$run.applied.json" "$dir/" 2>/dev/null
summary=$(grep -m1 "^Run '" "$dir/$run.apply.txt" | sed "s/^Run '[^']*': //" | tr "'" '"')
spend=$(grep -m1 "^spend:" "$dir/$run.classify.txt" | sed 's/^spend: \$\([0-9.]*\).*/\1/')
note "\"run\": \"$run\", \"candidates\": $candidates, \"spend_usd\": ${spend:-null}, \"outcome\": ${summary:-null}"
docker exec "$container" rm -rf "$work"
exit 0

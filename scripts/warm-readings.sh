#!/usr/bin/env bash
# Fill the API's reading cache (services/inference/response_cache.py) after a release,
# so the first visitors do not wait for readings to be computed (the /inferences index
# needs ~20 s cold, ~3 s warm). Readings are computed one at a time, in the order a
# visitor needs them: the entities' summaries, then their detail, rollups and domains.
#
#   scripts/warm-readings.sh [base-url] [entity-count]     (default: https://algiagraph.com 40)
#
# Read-only: only GET requests on public endpoints. Safe to run at any time, e.g. after
# an ingestion batch; demo.sh release runs it in the background.
set -uo pipefail

BASE="${1:-https://algiagraph.com}"
COUNT="${2:-40}"
start=$(date +%s)

ids=$(curl -fsS "$BASE/api/entities/?limit=$COUNT&offset=0" |
  python3 -c 'import json,sys; print("\n".join(e["id"] for e in json.load(sys.stdin)["items"]))') || {
  echo "warm-readings: cannot list entities at $BASE" >&2; exit 1; }

n=0
for kind in "" /detail /rollups /domains; do
  for id in $ids; do
    curl -fsS -o /dev/null --max-time 120 "$BASE/api/inferences/entity/$id$kind" && n=$((n + 1))
  done
done
echo "warm-readings: $n readings cached in $(( $(date +%s) - start )) s"

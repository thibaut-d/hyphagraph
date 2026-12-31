#!/usr/bin/env bash
# Public GETs only, one at a time. demo.sh uses the priority run after release.
#   scripts/warm-readings.sh [base-url]               homepage + acupuncture and migraine
#   scripts/warm-readings.sh <base-url> --general     original four passes over 40 entities
#   scripts/warm-readings.sh <base-url> <count>       same four passes over the given count
# A response is not proof of cache residency. Writes, eviction, age or a restart
# can invalidate it. Explanations depend on the actual claim selected in the UI.
set -euo pipefail

base="${1:-https://algiagraph.com}"
base="${base%/}"
mode=priority
count=6
kinds=("")
if (( $# > 2 )); then echo "warm-readings: too many arguments" >&2; exit 2; fi
if (( $# == 2 )); then
  mode=general
  count="$2"
  if [[ "$count" == --general ]]; then count=40; fi
  if [[ ! "$count" =~ ^([1-9][0-9]?|100)$ ]]; then
    echo "warm-readings: expected --general or a count from 1 to 100" >&2
    exit 2
  fi
  kinds+=("/detail" "/rollups" "/domains")
fi

stamp() { date -u +%FT%TZ; }
SECONDS=0
# demo.sh exports DEMO_HOME and updates state/current before launching this job.
# A newer release waits for at most one outstanding HTTP request, plus slack.
release=manual
if [[ -n "${DEMO_HOME:-}" ]]; then
  release=$(<"$DEMO_HOME/state/current")
  exec 9>"$DEMO_HOME/state/warm-readings.lock"
  flock -w 130 9 || { echo "warm-readings: cannot lock, release=$release not warmed" >&2; exit 1; }
fi
check_release() {
  if [[ -n "${DEMO_HOME:-}" && "$(<"$DEMO_HOME/state/current")" != "$release" ]]; then
    echo "warm-readings: end=$(stamp) release=$release no longer current, stopping" >&2
    exit 1
  fi
}
check_release
echo "warm-readings: start=$(stamp) release=$release mode=$mode limit=$count"

# Match HomeView's unfiltered list. Both confirmed slugs and UUIDs resolve to
# the same entity cache key, so extra topics need no additional lookup request.
get=(curl --disable -fsS --compressed --connect-timeout 5 --max-time 120)
targets=$("${get[@]}" -- "$base/api/entities/?sort=relations&limit=$count&offset=0" |
  python3 -c '
import json, re, sys, uuid
try:
    page = json.load(sys.stdin)
except ValueError:
    sys.exit("Invalid or missing JSON for public entity list")
items = page["items"]
if not isinstance(items, list) or not items or len(items) != min(page["total"], int(sys.argv[2])):
    sys.exit("Incomplete or empty entity list")
topics = {}
for item in items:
    slug = item["slug"]
    entity = str(uuid.UUID(item["id"]))
    if not re.fullmatch(r"[a-z][a-z0-9-]*", slug) or slug in topics or entity in topics.values():
        sys.exit("Invalid or repeated entity")
    topics[slug] = entity
if sys.argv[1] == "priority":
    for slug in ("acupuncture", "migraine"):
        topics.setdefault(slug, slug)
for slug, ref in topics.items():
    sys.stdout.buffer.write(f"{slug} {ref}\n".encode("ascii"))
' "$mode" "$count") || {
  echo "warm-readings: end=$(stamp) failed to list public subjects" >&2
  exit 1
}
mapfile -t subjects <<< "$targets"
planned=$(( ${#subjects[@]} * ${#kinds[@]} ))
ok=0 failed=0 downloaded=0
metrics='%{http_code} %{time_starttransfer} %{time_total} %{size_download} %{content_type}'
for kind in "${kinds[@]}"; do
  for subject in "${subjects[@]}"; do
    check_release
    read -r slug ref <<< "$subject"
    rc=0
    stats=$("${get[@]}" -o /dev/null -w "$metrics" -- "$base/api/inferences/entity/$ref$kind") || rc=$?
    read -r status first total bytes mime <<< "$stats"
    if [[ "$bytes" =~ ^[0-9]+$ ]]; then downloaded=$((downloaded + bytes)); fi
    result=error
    if [[ "$rc" == 0 && "$status" == 200 && "${mime%%;*}" == application/json && "$bytes" =~ ^[1-9][0-9]*$ ]]; then
      result=ok
      ok=$((ok + 1))
    else
      failed=$((failed + 1))
    fi
    echo "warm-readings: $result topic=$slug kind=${kind:-reading} status=$status curl=$rc first_s=$first total_s=$total download_bytes=$bytes type=$mime"
    # Stop on overload or transport failure. A missing topic is local to that
    # request: report it, continue the remaining subjects and still exit nonzero.
    if [[ "$result" == error && "$status" != 404 ]]; then break 2; fi
  done
done
check_release
echo "warm-readings: end=$(stamp) release=$release mode=$mode planned=$planned ok=$ok failed=$failed skipped=$((planned - ok - failed)) download_bytes=$downloaded elapsed_s=$SECONDS"
(( ok == planned ))

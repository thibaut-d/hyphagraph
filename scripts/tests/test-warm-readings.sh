#!/usr/bin/env bash
# Offline: source the script in a subshell so the curl fixture handles every GET.
set -euo pipefail
script="$(dirname "${BASH_SOURCE[0]}")/../warm-readings.sh"
base=https://example.invalid
prefix=11111111-2222-3333-4444-0000000000
fixture=
unset DEMO_HOME

curl() {
  local url="${!#}" i slug limit
  echo "GET $url" >&2
  [[ "$*" == *" --compressed --connect-timeout 5 --max-time 120 "* ]] || return 90
  if [[ "$url" =~ ^https://example\.invalid/api/entities/\?sort=relations\&limit=([0-9]+)\&offset=0$ ]]; then
    limit="${BASH_REMATCH[1]}"
    case "$fixture" in
      malformed) echo '<html>'; return ;;
      unavailable) return 22 ;;
      partial) limit=1 ;;
    esac
    printf '{"total":40,"items":['
    for ((i=1; i<=limit; i++)); do
      slug=subject-$i
      if [[ "$fixture" == overlap && $i == 2 ]]; then slug=acupuncture; fi
      if [[ "$fixture" == overlap && $i == 6 ]]; then slug=migraine; fi
      if [[ "$fixture" == duplicate && $i == 2 ]]; then slug=subject-1; fi
      if (( i > 1 )); then printf ','; fi
      printf '{"id":"%s%02d","slug":"%s"}' "$prefix" "$i" "$slug"
    done
    printf ']}'
    return
  fi
  [[ "$url" == "$base/api/inferences/entity/"* ]] || return 91
  if [[ "$fixture" == superseded ]]; then echo demo-next > "$DEMO_HOME/state/current"; fi
  if [[ "$url" == *"${prefix}02" ]]; then
    case "$fixture" in
      missing) echo '404 0.1 0.1 0 application/json'; return 22 ;;
      limited) echo '429 0.1 0.1 0 application/json'; return 22 ;;
      overloaded) echo '503 0.1 0.1 0 application/json'; return 22 ;;
      timeout) echo '000 0 120 0'; return 28 ;;
      wrong-type) echo '200 0.1 0.2 42 text/html'; return ;;
      empty) echo '200 0.1 0.2 0 application/json'; return ;;
    esac
  fi
  echo '200 0.123 0.234 100 application/json; charset=utf-8'
}

fail() { printf 'FAIL %s\n%s\n' "$1" "$output" >&2; exit 1; }
contains() { [[ "$output" == *"$1"* ]] || fail "missing $1"; }
run() {
  local expected=$1 status=0
  fixture=$2
  shift 2
  output=$(source "$script" "$base/" "$@" 2>&1) || status=$?
  [[ "$status" == "$expected" ]] || fail "$fixture exit $status, expected $expected"
  echo "ok $fixture"
}
order() {
  local refs
  refs=$(sed -n 's|^GET .*/inferences/entity/||p' <<< "$output" | paste -sd ' ' -)
  [[ "$refs" == "$*" ]] || fail "wrong order ($refs)"
}

run 0 priority
contains 'sort=relations&limit=6&offset=0'
contains 'planned=8 ok=8 failed=0 skipped=0 download_bytes=800'
contains 'first_s=0.123 total_s=0.234'
order "$prefix"{01..06} acupuncture migraine
run 0 overlap
contains 'planned=6 ok=6 failed=0 skipped=0'
order "$prefix"{01..06}
run 0 legacy 2
order "$prefix"{01,02} "$prefix"{01,02}/detail "$prefix"{01,02}/rollups "$prefix"{01,02}/domains
run 0 general --general
contains 'planned=160 ok=160 failed=0 skipped=0'
run 2 invalid 101
[[ "$output" != *"GET "* ]] || fail 'invalid count sent a request'
for scenario in malformed unavailable partial duplicate; do
  run 1 "$scenario"
  contains 'failed to list public subjects'
  order
done
run 1 missing
contains 'error topic=subject-2 kind=reading status=404 curl=22'
contains 'planned=8 ok=7 failed=1 skipped=0'
for scenario in limited overloaded timeout wrong-type empty; do
  run 1 "$scenario"
  contains 'planned=8 ok=1 failed=1 skipped=6'
  order "$prefix"{01,02}
done

# Simulate demo.sh's local state. No lock is taken outside the test directory.
DEMO_HOME=$(mktemp -d)
trap 'rm -f -- "$DEMO_HOME/state/current" "$DEMO_HOME/state/warm-readings.lock"; rmdir -- "$DEMO_HOME/state" "$DEMO_HOME"' EXIT
mkdir "$DEMO_HOME/state"
echo demo-first > "$DEMO_HOME/state/current"
flock() { [[ "$*" == "-w 130 9" && "$fixture" != locked ]]; }
run 1 locked
contains 'cannot lock, release=demo-first not warmed'
[[ "$output" != *"GET "* ]] || fail 'request sent without lock'
run 1 superseded
contains 'release=demo-first no longer current'
order "${prefix}01"
run 0 next
contains 'release=demo-next mode=priority planned=8 ok=8'

#!/usr/bin/env bash
# Public demonstrator (algiagraph.com) release tooling — see docs/DEPLOY.md, "Demo and dev".
#
#   scripts/demo.sh release [git-ref]   publish a commit (default HEAD) to algiagraph.com
#   scripts/demo.sh rollback            go back to the previous release
#   scripts/demo.sh status              show what is running and the last backups
#   scripts/demo.sh dev-refresh-db      copy the demo's real data into the dev database
#
# A release: builds images from `git archive <ref>` (only committed code), backs up the demo
# database, restarts the demo stack (migrations run at startup), smoke-tests the public site
# and rolls back automatically (code + database) if anything fails.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEMO_HOME="${DEMO_HOME:-/srv/hyphagraph-demo}"
BACKUP_DIR="${BACKUP_DIR:-/srv/backups/hyphagraph}"
DEMO_URL="${DEMO_URL:-https://algiagraph.com}"
KEEP_RELEASES="${KEEP_RELEASES:-3}"
export DEMO_HOME

DEMO_DB=hyphagraph-demo-db-1
DEV_COMPOSE=(docker compose -p hyphagraph-dev -f "$REPO/docker-compose.remote-dev.yml")
DEV_DB=hyphagraph-dev-db-1

log()  { printf '\033[1m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[33m!! %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[31mxx %s\033[0m\n' "$*" >&2; exit 1; }

state_get() { cat "$DEMO_HOME/state/$1" 2>/dev/null || true; }
state_set() { mkdir -p "$DEMO_HOME/state"; printf '%s\n' "$2" > "$DEMO_HOME/state/$1"; }
info_get()  { grep -E "^$2=" "$DEMO_HOME/releases/$1/.release-info" 2>/dev/null | cut -d= -f2- || true; }

demo_compose() {  # demo_compose <tag> <compose args...>
  local tag="$1"; shift
  DEMO_VERSION="$tag" docker compose -p hyphagraph-demo \
    -f "$DEMO_HOME/releases/$tag/docker-compose.demo.yml" "$@"
}

psql_demo() {
  docker exec "$DEMO_DB" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "$1"' _ "$1"
}

db_revision() { psql_demo "select version_num from alembic_version" 2>/dev/null || true; }

backup_demo() {  # backup_demo <label> -> prints backup path
  BACKUP_DB_CONTAINER="$DEMO_DB" BACKUP_DIR="$BACKUP_DIR" "$REPO/scripts/backup-db.sh" "$1"
}

restore_demo_db() {  # restore_demo_db <dump>  (API must be stopped)
  local dump="$1"
  log "Restoring demo database from $(basename "$dump")"
  docker exec "$DEMO_DB" sh -c 'dropdb -U "$POSTGRES_USER" --if-exists --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
  docker exec -i "$DEMO_DB" sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner' < "$dump"
}

smoke_test() {
  local ok=1
  for path in / "/api/entities/?limit=1"; do
    local code
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$DEMO_URL$path" || echo 000)"
    if [[ "$code" != 200 ]]; then
      warn "Smoke test: $DEMO_URL$path answered $code"
      ok=0
    fi
  done
  [[ $ok == 1 ]]
}

start_release() {  # start_release <tag>; returns non-zero if unhealthy
  demo_compose "$1" up -d --remove-orphans --wait --wait-timeout 240 && sleep 2 && smoke_test
}

prune_releases() {
  local current previous tag
  current="$(state_get current)"; previous="$(state_get previous)"
  ls -1t "$DEMO_HOME/releases" | tail -n +"$((KEEP_RELEASES + 1))" | while read -r tag; do
    [[ "$tag" == "$current" || "$tag" == "$previous" ]] && continue
    rm -rf "${DEMO_HOME:?}/releases/$tag"
    docker image rm "hyphagraph-demo-api:$tag" "hyphagraph-demo-web:$tag" >/dev/null 2>&1 || true
  done
}

warm_readings() {  # fill the new API process's reading cache, in the background
  mkdir -p "$DEMO_HOME/state"
  nohup "$REPO/scripts/warm-readings.sh" "$DEMO_URL" > "$DEMO_HOME/state/warm-readings.log" 2>&1 &
  log "Warming the reading cache in the background (log: $DEMO_HOME/state/warm-readings.log)"
}

cmd_release() {
  local ref="${1:-HEAD}" sha tag dir site_name previous running pre_rev backup
  cd "$REPO"
  [[ -f "$DEMO_HOME/.env" ]] || die "$DEMO_HOME/.env is missing (one-time setup, see docs/DEPLOY.md)"
  sha="$(git rev-parse --verify "$ref^{commit}")" || die "Unknown git ref: $ref"
  if [[ "$ref" == HEAD && -n "$(git status --porcelain --untracked-files=no)" ]]; then
    warn "Uncommitted changes are NOT part of the release (only commit ${sha:0:8} is published)."
  fi
  tag="demo-$(date -u +%Y%m%d-%H%M%S)"
  dir="$DEMO_HOME/releases/$tag"
  previous="$(state_get current)"

  if docker inspect "$DEMO_DB" >/dev/null 2>&1; then
    running="$(psql_demo "select count(*) from long_running_jobs where status in ('RUNNING','PENDING')" 2>/dev/null || echo 0)"
    if [[ "${running:-0}" != 0 && "${FORCE:-0}" != 1 ]]; then
      die "$running background job(s) running on the demo (extraction…). Wait for them, or FORCE=1 to interrupt them."
    fi
  fi

  log "Release $tag from commit ${sha:0:8} ($(git log -1 --format=%s "$sha"))"
  mkdir -p "$dir"
  git archive "$sha" | tar -x -C "$dir"

  log "Building images (the site stays up meanwhile)"
  site_name="$(grep -E '^VITE_SITE_NAME=' "$DEMO_HOME/.env" | cut -d= -f2- || true)"
  docker build -q -t "hyphagraph-demo-api:$tag" "$dir/backend" >/dev/null
  docker build -q -t "hyphagraph-demo-web:$tag" -f "$dir/frontend/Dockerfile.prod" \
    --build-arg VITE_SITE_NAME="${site_name:-AlgiaGraph}" "$dir/frontend" >/dev/null

  pre_rev=""
  backup=""
  if docker inspect "$DEMO_DB" >/dev/null 2>&1; then
    log "Backing up the demo database"
    backup="$(backup_demo "pre-$tag")"
    pre_rev="$(db_revision)"
  fi
  printf 'sha=%s\ndate=%s\nbackup_before=%s\nrevision_before=%s\n' \
    "$sha" "$(date -u +%FT%TZ)" "$backup" "$pre_rev" > "$dir/.release-info"

  log "Starting $tag"
  if start_release "$tag"; then
    echo "revision=$(db_revision)" >> "$dir/.release-info"
    state_set previous "$previous"
    state_set current "$tag"
    git tag "$tag" "$sha" 2>/dev/null || true
    prune_releases
    log "Published: $DEMO_URL now runs $tag (${sha:0:8}). Git tag $tag created locally (push it with: git push origin $tag)."
    warm_readings
    return 0
  fi

  warn "New release is unhealthy — rolling back automatically"
  demo_compose "$tag" logs --tail 40 api >&2 || true
  if [[ -z "$previous" ]]; then
    die "No previous release to roll back to. Investigate with: make demo-logs"
  fi
  demo_compose "$tag" stop api web >/dev/null 2>&1 || true
  if [[ -n "$backup" && "$(db_revision)" != "$pre_rev" ]]; then
    restore_demo_db "$backup"
  fi
  start_release "$previous" || die "Rollback to $previous is unhealthy too — check: make demo-logs"
  die "Release $tag failed; $previous is back online. Nothing was lost."
}

cmd_rollback() {
  local current previous current_rev previous_rev backup since answer
  current="$(state_get current)"; previous="$(state_get previous)"
  [[ -n "$current" && -n "$previous" ]] || die "No previous release recorded."
  [[ -d "$DEMO_HOME/releases/$previous" ]] || die "Release $previous was pruned."

  current_rev="$(db_revision)"
  previous_rev="$(info_get "$previous" revision)"
  log "Rolling back $current -> $previous"

  demo_compose "$current" stop api web
  if [[ -n "$previous_rev" && "$current_rev" != "$previous_rev" ]]; then
    backup="$(info_get "$current" backup_before)"
    since="$(info_get "$current" date)"
    [[ -f "$backup" ]] || die "Release $current changed the database schema and its backup is missing; not rolling back."
    warn "Release $current migrated the database ($previous_rev -> $current_rev)."
    warn "Rolling back restores the backup taken at $since: changes made since then are lost"
    warn "(a fresh backup of the current state is kept first)."
    if [[ "${YES:-0}" != 1 ]]; then
      read -r -p "Type 'yes' to continue: " answer
      if [[ "$answer" != yes ]]; then
        demo_compose "$current" start api web
        die "Rollback cancelled; $current is still running."
      fi
    fi
    log "Safety backup: $(backup_demo "before-rollback-$current")"
    restore_demo_db "$backup"
  fi
  start_release "$previous" || die "$previous is unhealthy — check: make demo-logs"
  state_set current "$previous"
  state_set previous ""
  log "Rolled back: $DEMO_URL runs $previous again."
}

cmd_status() {
  local current previous
  current="$(state_get current)"; previous="$(state_get previous)"
  echo "Current release : ${current:-none} $( [[ -n "$current" ]] && echo "(commit $(info_get "$current" sha | cut -c1-8), $(info_get "$current" date))")"
  echo "Previous release: ${previous:-none}"
  echo "DB revision     : $(db_revision)"
  echo "Public site     : $(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$DEMO_URL/" || echo 000) ($DEMO_URL)"
  echo "Last backups    :"
  # Read the complete listing. Closing the pipe early can terminate ls with
  # SIGPIPE under pipefail and skip the container status on busy hosts.
  ls -1t "$BACKUP_DIR"/*.dump 2>/dev/null | sed -n '1,5s/^/  /p'
  if [[ -n "$current" ]]; then demo_compose "$current" ps; fi
}

cmd_dev_refresh_db() {
  local dump dev_backup
  log "Snapshot of the demo database"
  dump="$(BACKUP_DB_CONTAINER="$DEMO_DB" BACKUP_DIR="$BACKUP_DIR/dev" "$REPO/scripts/backup-db.sh" for-dev)"
  log "Safety copy of the current dev database"
  dev_backup="$(BACKUP_DB_CONTAINER="$DEV_DB" BACKUP_DIR="$BACKUP_DIR/dev" "$REPO/scripts/backup-db.sh" dev-before-refresh)"
  echo "  $dev_backup"
  "${DEV_COMPOSE[@]}" stop api
  docker exec "$DEV_DB" sh -c 'dropdb -U "$POSTGRES_USER" --if-exists --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
  docker exec -i "$DEV_DB" sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner' < "$dump"
  "${DEV_COMPOSE[@]}" start api
  ls -1t "$BACKUP_DIR"/dev/*.dump 2>/dev/null | tail -n +11 | xargs -r rm -f
  log "Dev database now holds a copy of the demo data (pending migrations apply at API startup)."
}

case "${1:-}" in
  release)        shift; cmd_release "$@" ;;
  rollback)       cmd_rollback ;;
  status)         cmd_status ;;
  dev-refresh-db) cmd_dev_refresh_db ;;
  *) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac

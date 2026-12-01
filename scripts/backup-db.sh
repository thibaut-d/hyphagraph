#!/usr/bin/env bash
# Dump a HyphaGraph Postgres container to a compressed, verified backup file.
#
# Usage: scripts/backup-db.sh [label]
#   label  free-form suffix for the file name (default: "daily")
#
# Environment:
#   BACKUP_DB_CONTAINER  container to dump   (default: the database behind algiagraph.com)
#   BACKUP_DIR           destination folder  (default: /srv/backups/hyphagraph)
#   BACKUP_KEEP_DAILY    number of "daily" backups to keep (default: 14); other labels are never pruned
#
# Prints the path of the backup it wrote. Exits non-zero if the dump is empty or unreadable.
set -euo pipefail

label="${1:-daily}"
backup_dir="${BACKUP_DIR:-/srv/backups/hyphagraph}"
keep="${BACKUP_KEEP_DAILY:-14}"

running() { docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null | grep -q true; }

# Default: the database behind the public site. Once the edge Caddy runs, algiagraph.com is
# served by the demo stack; before that (legacy setup) it is the dev stack.
container="${BACKUP_DB_CONTAINER:-}"
if [[ -z "$container" ]]; then
  if running hyphagraph-edge-caddy-1 && running hyphagraph-demo-db-1; then
    container=hyphagraph-demo-db-1
  elif running hyphagraph-dev-db-1; then
    container=hyphagraph-dev-db-1
  fi
fi
if [[ -z "$container" ]]; then
  echo "backup-db: no running HyphaGraph database container found" >&2
  exit 1
fi

mkdir -p "$backup_dir"
chmod 700 "$backup_dir"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
target="$backup_dir/hyphagraph-$stamp-$label.dump"
tmp="$target.partial"

# Custom format: compressed, restorable with pg_restore, table by table if needed.
docker exec "$container" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$tmp"

# Verify the archive is readable and contains table data before keeping it.
# (grep -c reads everything: grep -q would close the pipe early and trip pipefail.)
tables="$(docker exec -i "$container" pg_restore --list < "$tmp" | grep -c "TABLE DATA" || true)"
if [[ "${tables:-0}" -eq 0 ]]; then
  rm -f "$tmp"
  echo "backup-db: dump from $container is empty or unreadable" >&2
  exit 1
fi
mv "$tmp" "$target"
chmod 600 "$target"

if [[ "$label" == "daily" ]]; then
  ls -1t "$backup_dir"/hyphagraph-*-daily.dump 2>/dev/null | tail -n +"$((keep + 1))" | xargs -r rm -f
fi

echo "$target"

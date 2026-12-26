#!/usr/bin/env bash
# Open the remote dev frontend (dev.algiagraph.com) on this machine without the edge
# Caddy's basic auth, through your SSH access to the VPS:
#
#   bash scripts/dev-tunnel.sh        # or: make dev-tunnel
#   -> http://localhost:5173  (Ctrl+C closes the tunnel)
#
# The tunnel goes straight to the dev Vite container; Vite forwards /api to the dev API
# (__VITE_API_PROXY_TARGET in docker-compose.remote-dev.yml). The local port is bound to
# 127.0.0.1 only. Nothing changes on the server.
#
# Settings (environment variables):
#   DEV_SSH_HOST     SSH destination of the VPS        (default: ubuntu@algiagraph.com)
#   DEV_TUNNEL_PORT  local port                         (default: 5173)
#   DEV_TUNNEL_BG=1  run in the background and print the ssh PID instead of waiting
set -euo pipefail

SSH_HOST="${DEV_SSH_HOST:-ubuntu@algiagraph.com}"
LOCAL_PORT="${DEV_TUNNEL_PORT:-5173}"
WEB_CONTAINER="hyphagraph-dev-web-1"
NETWORK="hyphagraph-edge"

# Container IPs change when the container is recreated: look it up each time.
web_ip="$(ssh -o BatchMode=yes "$SSH_HOST" \
  "docker inspect -f '{{with index .NetworkSettings.Networks \"$NETWORK\"}}{{.IPAddress}}{{end}}' $WEB_CONTAINER")"
if [[ -z "$web_ip" ]]; then
  echo "dev-tunnel: $WEB_CONTAINER has no address on $NETWORK (is the dev stack running?)" >&2
  exit 1
fi

forward="127.0.0.1:${LOCAL_PORT}:${web_ip}:3000"
if [[ "${DEV_TUNNEL_BG:-0}" == "1" ]]; then
  ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -N -L "$forward" "$SSH_HOST" &
  pid=$!
  sleep 2
  if ! kill -0 "$pid" 2>/dev/null; then
    echo "dev-tunnel: ssh exited (port $LOCAL_PORT already in use?)" >&2
    exit 1
  fi
  echo "dev-tunnel: http://localhost:${LOCAL_PORT} -> ${WEB_CONTAINER} (ssh PID ${pid}; kill ${pid} to close)"
else
  echo "dev-tunnel: http://localhost:${LOCAL_PORT} -> ${WEB_CONTAINER} (Ctrl+C to close)"
  exec ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -N -L "$forward" "$SSH_HOST"
fi

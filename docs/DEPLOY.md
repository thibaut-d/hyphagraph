# Multi-Environment Deployment (local, remote dev, production)

Goal: keep **one repository** that can run:
- locally (developer machine)
- on a dev server (`dev.mydomain.com`)
- for self-hosted production (`mydomain.com`)

The public prototype on [algiagraph.com](https://algiagraph.com) is where
Thibaut evaluates each verified change. Development remains separate.

---

## 0. Demo and dev on the OVH VPS (current setup)

The VPS runs **two HyphaGraph environments** behind one edge Caddy:

| | Demo — `algiagraph.com` | Dev — `dev.algiagraph.com` |
|---|---|---|
| Code | Versioned build from a git commit (`docker-compose.demo.yml`) | `/srv/hyphagraph` working tree, live reload (`docker-compose.remote-dev.yml`) |
| Database | **The real data.** Build the knowledge base here. | Own copy, refreshed on demand |
| Audience | Public (CV, visitors) | You only (`noindex`) |

The edge Caddy (`deploy/edge/docker-compose.edge.yml`, `deploy/caddy/Caddyfile.edge`) owns
ports 80/443 and also serves the extra sites in `/srv/caddy-sites` (e.g. brindilo.com).
After editing a `/srv/caddy-sites/*.caddy` file, reload it with `make edge-reload`.

**Dev is password-protected** (HTTP basic auth on everything except `/api`): credentials in
`/srv/hyphagraph-demo/dev-access.txt`, hash in `/srv/hyphagraph-demo/edge.env`. Never expose the
Vite dev server without it: on 2026-12-01 an automated scanner used a Vite 5.4 remote-code-execution
flaw through the public site to drop a web shell in `frontend/public` (removed; nothing was read or
exfiltrated according to the Vite logs; evidence in `/srv/backups/incident-20261201/`).

**Opening dev without the password (SSH tunnel).** From a machine with SSH access to the VPS,
`make dev-tunnel` (or `bash scripts/dev-tunnel.sh` where `make` is missing, e.g. Git Bash on
Windows) opens a tunnel straight to the dev Vite container and serves dev at
`http://localhost:5173`, bound to `127.0.0.1` only. Vite forwards `/api` to the dev API
(`__VITE_API_PROXY_TARGET` in `docker-compose.remote-dev.yml`). Nothing changes on the server and
no extra credential exists. Settings: `DEV_SSH_HOST` (default `ubuntu@algiagraph.com`),
`DEV_TUNNEL_PORT` (default `5173`), `DEV_TUNNEL_BG=1` to run in the background. AI agents use
this to check dev in a browser: they must not type the basic-auth password.

### Day-to-day process

Develop in parallel on separate branches and coordinate deployments through
Integration. Thibaut evaluates each significant change on the public prototype.
Deliver verified changes as they are integrated, including during rehearsals.
Keep meeting materials separate. Documentation and tests alone stay local.

1. Test the changed workflow on an isolated copy or protected dev. Provide
   the exact commit, data impact, evidence and links. Preserve other sessions'
   active environments.
2. Check the active tag, commit ancestry, database revision, disk space and
   job state. Verify the job query directly because the script treats a failed
   query as zero jobs. Only one public deployment runs at a time.
3. For schema changes, rehearse from the public revision and protect writes
   and jobs until verification. Take a new backup, verify a recovery in
   isolation and compare the retained data. Keep public and dev data separate.
4. Use `bash scripts/demo.sh release <verified-commit-sha>`. The script
   builds images, takes a backup, starts the services and probes two URLs.
   A failed start can trigger automatic recovery. Inspect the active version
   and data before any further operation.
5. Check the actual public workflows, private access and retained data. Restore
   normal writes and jobs. Record the tag, commit, time and links in the branch
   tracker and shared handoff. Coordinate the main tracker with its owner.

The deployment script warms the reading cache. For later recovery, check
all writes since the backup before accepting a database restore.

Other commands: `make demo-status`, `make demo-logs`, `make demo-backup`, `make edge-reload`.

### Backups

- `scripts/backup-db.sh` writes verified `pg_dump -Fc` files to `/srv/backups/hyphagraph`
  (outside the repository).
- Daily at 03:17 UTC via the `ubuntu` crontab (14 kept), plus one before every release and
  rollback (kept until deleted by hand).
- Restore into a running database: `docker exec -i hyphagraph-demo-db-1 sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < FILE.dump`
- Backups live on the same disk as the database: copy them off the server from time to time.

### Autonomous ingestion

- `scripts/ingest-cron.sh` runs one batch of `backend/scripts/ingest.py` in the demo API
  container: PubMed search per topic of `backend/ingestion/topics.json` (systematic reviews and
  meta-analyses, last 10 years), import, extraction, auto-commit, display names. Least-covered
  topics first; 8 new studies per batch by default (about 10 minutes, roughly $2 of LLM).
- Not scheduled: ingestion runs only when asked for (decision 2026-12-03; the cron lines
  installed that day were removed). One batch on demand:
  `scripts/ingest-cron.sh --topics ingestion/fibromyalgia.json --per-topic 1 --max-cost 5`
  (fibromyalgia topics) or `scripts/ingest-cron.sh --max-cost 5` (chronic-pain guide topics).
  `--topics ingestion/fibromyalgia-trials.json` takes fibromyalgia randomized trials since 2019
  instead of reviews: in the domain reading only the most recent review votes, with the studies
  published after it, so recent trials are what adds independent evidence.
  Batch of 2026-12-03 (8 fibromyalgia reviews): 69/69 relations admitted, 31 new entities,
  $1.71, 7 minutes.
- After auto-commit each batch merges its new entities into existing strict synonyms
  (`app/services/synonym_resolution.py`, light LLM proposes, main model confirms; a few cents).
  The report's `synonyms.run` label undoes them:
  `docker exec -w /app hyphagraph-demo-api-1 uv run --offline python scripts/undo_consolidation.py --run <label> --confirm`.
- One JSON report per batch in `/srv/hyphagraph-ingest/ingest.log` (studies imported, relations
  staged / admitted, topic coverage). Errors go to `ingest.err`.
- Quality guard: if more than 30 % of extractions fail or fewer than 50 % of staged relations are
  admitted, `/srv/hyphagraph-ingest/PAUSED` is created and later runs do nothing. Look at the
  log, fix, then delete the file to resume.
- Dry run (shows what would be imported): `docker exec -w /app hyphagraph-demo-api-1 uv run --offline python scripts/ingest.py`

### Weekly graph consolidation

- `scripts/consolidate-cron.sh` (TODO-graph-consolidation.md, GC-8) classifies the compound
  entities no earlier plan has seen (`consolidate_compounds.py --skip-plan`, two models, spend
  capped by `CONSOLIDATE_MAX_COST`, default $3) and applies the confirmed decisions: is-a links
  and subgroup splits. `outcome_measure` poolings are never applied unattended
  (`--no-pooling`); they stay proposals in the plan for a reviewed run.
- Cron line (`ubuntu` crontab): `23 5 * * 0 /srv/hyphagraph/scripts/consolidate-cron.sh`
  (Sundays). Nothing new to classify costs nothing.
- Plans, outputs and one JSON line per run in `/srv/hyphagraph-ingest/consolidation/`
  (`consolidation.log`; errors in `consolidation.err`). Paused while
  `/srv/hyphagraph-ingest/consolidation/PAUSED` or the ingestion `PAUSED` flag exists.
- Undo a run: `docker exec -w /app hyphagraph-demo-api-1 uv run --offline python
  scripts/undo_consolidation.py --run <run label from the log> --confirm`.

### Graph cleanup scripts

Run in the API container (`docker exec -w /app <api> uv run --offline python scripts/<name>.py`),
dry run by default, `--apply` after a backup. The LLM ones take `--plan FILE`: written on a first
run, reviewed by hand, then applied as is (on dev first, then on the demo with the same plan; past
plans are in `backend/cleanup-plans/`).

- `clean_graph.py`: rejects review-methodology entities and bucket agents, deletes veterinary studies.
- `classify_entities.py`: display category for uncategorised entities (light LLM).
- `split_multi_agent.py`: one relation per agent when agents were tested separately (light LLM).
- `merge_synonyms.py`: merges strict synonyms (light LLM proposes, main model verifies each pair).
- `merge_number_duplicates.py`, `normalize_outcomes.py`: rule-based merges (number, hyphenation,
  word order; measured outcomes to their concept).
- `fill_display_names.py`: en/fr display names for entities lacking one. Imports name the entities they
  create and report the rest as `unnamed_entities`; this script is for that remainder and the older backlog.

### Files outside the repository

- `/srv/hyphagraph-demo/.env` — demo secrets (copied once from `/srv/hyphagraph/.env`; edit there).
- `/srv/hyphagraph-demo/releases/<tag>/` — the last releases (source archive + release info).
- `/srv/hyphagraph-demo/state/{current,previous}` — which release is live.

## 1. Files added to simplify deployments

### Compose
- `docker-compose.local.yml`: local development
- `docker-compose.remote-dev.yml`: remote development server
- `docker-compose.prod.yml`: production stack from published images
- `docker-compose.e2e.yml`: isolated E2E test stack

### Caddy (versioned templates)
- `deploy/caddy/Caddyfile.dev`
- `deploy/caddy/Caddyfile.self-host`

### Environment templates
- `.env.example` (development: local or remote dev server)
- `.env.prod.template` (self-host production)

### Makefile commands
- `make up`, `make down`, `make logs`
- `make remote-dev-up`, `make remote-dev-down`, `make remote-dev-logs`, `make remote-dev-migrate`
- `make prod-setup`, `make prod-up`, `make prod-logs`, `make prod-update`

---

## 2. Server prerequisites (OVH VPS 2)

On Ubuntu 22.04/24.04:

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker
docker version
docker compose version
```

Open firewall ports:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

DNS:
- `A dev.mydomain.com -> dev VPS public IP`
- later, `A mydomain.com -> production server public IP`

---

## 3. Initial setup: deploy DEV on the VPS (historical; see section 0)

### 3.1 Clone the repository

```bash
sudo mkdir -p /srv
sudo chown $USER:$USER /srv
cd /srv
git clone <REPO_URL> hyphagraph
cd hyphagraph
```

### 3.2 Create `.env`

```bash
cp .env.example .env
```

Edit `.env` and at minimum update:
- `POSTGRES_PASSWORD`
- `DATABASE_URL` (matching DB password)
- `SECRET_KEY`
- `JWT_SECRET_KEY`
- `ADMIN_PASSWORD`
- LLM keys if needed

### 3.3 Update the dev domain

`deploy/caddy/Caddyfile.dev` contains a placeholder domain. Replace it with your actual dev domain before starting:

```bash
sed -i "s|dev.mydomain.com|dev.yourdomain.com|g" deploy/caddy/Caddyfile.dev
```

### 3.4 Start the dev server stack

```bash
make remote-dev-up
```

Migrations run automatically on container start (via `docker-entrypoint.sh`). No separate migration step is needed.
The remote-dev compose file mounts `./backend` and `./frontend` into the running containers so edits made over SSH are reflected immediately by FastAPI reload and the Vite dev server.

Verify:

```bash
make remote-dev-logs
docker compose -p hyphagraph-dev -f docker-compose.remote-dev.yml ps
curl -I https://dev.mydomain.com
curl -I https://dev.mydomain.com/api/docs
```

---

## 4. Remote development workflow

For connection setup details, see `docs/development/REMOTE_DEV_ACCESS.md`.

### Recommended option: VS Code Remote SSH

On your local machine, add this to `~/.ssh/config`:

```sshconfig
Host hyphagraph-dev
  HostName dev.mydomain.com
  User <ssh_user>
  IdentityFile ~/.ssh/id_ed25519
```

Then:
1. Open remote folder `/srv/hyphagraph`.
2. Develop directly on the VPS.
3. Use these commands:

```bash
make remote-dev-logs
docker stats
docker compose -p hyphagraph-dev -f docker-compose.remote-dev.yml exec api pytest -q
docker compose -p hyphagraph-dev -f docker-compose.remote-dev.yml exec web npx tsc --noEmit
```

---

## 5. Local deployment (unchanged)

```bash
cp .env.example .env
docker compose -f docker-compose.local.yml up -d --build
```

> Migrations run automatically on container startup — no manual `alembic upgrade head` needed.
> To run migrations manually (e.g. for debugging): `docker compose -f docker-compose.local.yml exec api alembic upgrade head`

Access:
- `http://localhost`
- `http://localhost/api/docs`

Smoke-check the proxied API path:

```bash
make dev-check
```

---

## 6. Production deployment

### 6.1 Prepare production secrets

```bash
cp .env.prod.template .env
```

Fill all sensitive values, including `HYPHAGRAPH_VERSION`.

### 6.2 Update production domain

Edit `deploy/caddy/Caddyfile.self-host` and replace `your-domain.com` with your actual domain:

```bash
sed -i "s|your-domain.com|yourdomain.com|g" deploy/caddy/Caddyfile.self-host
```

Verify the result before starting the stack:

```bash
cat deploy/caddy/Caddyfile.self-host
```

### 6.3 Start the production stack

```bash
make prod-up
```

Production applies:
- backend and frontend pull published GHCR images pinned by `HYPHAGRAPH_VERSION`
- backend runs `alembic upgrade head` then uvicorn on start
- HTTPS Caddy with persisted certificates

Helpful follow-up commands:

```bash
make prod-logs
make prod-check
make prod-update
```

---

## 7. Important if you only have one VPS

You can use the same repository for dev and prod, but:
- in the current setup, **dev and prod cannot both bind 80/443 at the same time** on one machine
- simplest approach: run **dev OR prod** depending on your current need

If you want both in parallel on one VPS, you need an extra edge reverse-proxy layer (different internal ports + domain routing).

---

## 8. Quick runbook

Update code:

```bash
cd /srv/hyphagraph
git pull
make remote-dev-up
```

Stop dev:

```bash
make remote-dev-down
```

Stop production:

```bash
make prod-down
```

Docker cleanup:

```bash
docker system prune -f
```

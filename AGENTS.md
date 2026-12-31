# Agent Instructions

HyphaGraph uses this file as the canonical AI-agent entrypoint.

Work toward changes that are correct, explicit, auditable, maintainable, and aligned with HyphaGraph's evidence-first architecture.

Check the main worktree's `TODO.md` for current assignments. Keep technical
evidence in the branch tracker. The 12 January ANALGESIA meeting takes
priority alongside ongoing development. Physicians and researchers should
be able to explore independently and trace the sources and history of every
reading. Work may proceed in parallel. Coordinate shared environments and
deliver significant verified changes through the integration owner using
the [deployment procedure](docs/DEPLOY.md#day-to-day-process).

Read policy:

- HyphaGraph is the shared software. AlgiaGraph is a deployed instance. Identify the target, revision and data scope before applying an instance-specific decision to another environment.
- Use the [handoff index](docs/PLANNING_GUIDE.md#resume-an-assignment) to locate the relevant TODO entries. For a disputed result or a missing source, follow [trace-evidence](.agents/skills/trace-evidence/SKILL.md).
- Do not load all docs by default.
- Start with the smallest relevant context set.
- Use `docs/` as the detailed source of truth.
- Store future feature ideas in `docs/ideas/`.
- If a task matches a command workflow, read the matching file in `docs/commands/`.

Default entry set:

1. `README.md`
2. `docs/architecture/ARCHITECTURE.md`
3. `docs/development/CODE_GUIDE.md`
4. `TODO.md`
5. `docs/PLANNING_GUIDE.md`

Core rules:

- documents are sources, not truth
- claims are stored, not human-authored syntheses
- contradictions must remain visible
- computed outputs must be explainable and recomputable
- LLM output is never authoritative
- revision history and user provenance must remain auditable
- prefer local, pattern-matching changes over broad rewrites
- keep business logic in backend services and shared frontend clients

Use these detailed references by task:

| Task | Read |
|------|---------------|
| Backend API or services | `docs/architecture/ARCHITECTURE.md`, `docs/development/CODE_GUIDE.md`, relevant files in `backend/app/` and `backend/tests/` |
| Frontend views or components | `docs/architecture/ARCHITECTURE.md`, `docs/development/CODE_GUIDE.md`, `docs/product/UX.md`, relevant files in `frontend/src/` |
| Database or schema changes | `docs/architecture/ARCHITECTURE.md`, `docs/architecture/DATABASE_SCHEMA.md`, relevant files in `backend/app/models/` and `backend/alembic/` |
| Inference or explanation changes | `docs/architecture/ARCHITECTURE.md`, `docs/architecture/COMPUTED_RELATIONS.md`, relevant files in `backend/app/services/`, `backend/app/schemas/`, and affected UI surfaces |
| Authentication or authorization | `docs/development/CODE_GUIDE.md`, `docs/architecture/ARCHITECTURE.md`, relevant files in `backend/app/utils/`, `backend/app/api/`, and `backend/tests/` |
| E2E changes | `docs/development/CODE_GUIDE.md`, `docs/development/E2E_TESTING_GUIDE.md`, `e2e/README.md` |
| Audit or review work | `docs/audit.md`, `TODO.md` |

## Project skills

Use `$name` in Codex or `/name` in Claude Code. The [Codex](.agents/skills/) and [Claude Code](.claude/skills/) entries share the procedures below. If a client cannot discover a skill, open its procedure directly.

- `trace-evidence` to [trace a result to its sources](.agents/skills/trace-evidence/SKILL.md)
- `bootstrap` for [session setup](docs/commands/bootstrap.md)
- `implement` for [feature work](docs/commands/implement.md)
- `refactor` for [behavior-preserving cleanup](docs/commands/refactor.md)
- `debug` for [investigation and fixes](docs/commands/debug.md)
- `review` for [review work](docs/commands/review.md)
- `audit` for [structured audits](docs/commands/audit.md)

Release gates (non-negotiable):

- **Never declare, label, tag, or otherwise call this project "v1", "v1.0", "stable", "production-ready", or any equivalent milestone** unless the user has explicitly stated both of the following in the same conversation:
  1. "I have tested it myself" (or equivalent confirmation of extensive personal hands-on testing), AND
  2. "Human review is complete" (or equivalent confirmation that a human code/UX review has been conducted).
- AI-generated test results, passing CI, and audit sign-offs do **not** satisfy these gates. They are necessary but not sufficient.
- If asked to prepare a release, cut a changelog, bump a version, or write release notes toward v1, remind the user of these gates before proceeding.

Planning (required for non-trivial work):

Enter plan mode before executing when any of the following apply:
- The task has more than 3 steps
- It touches architecture, schema, or inference logic
- The scope is ambiguous or unknown

A valid plan must include: execution steps, verification steps, identified risks, and stated assumptions. If something breaks mid-execution, stop and re-plan — do not continue blindly.

## Local environment

Independent Docker Compose stacks run on this machine. They do not share
databases or volumes.

| Stack | Compose file | Container prefix | Database | Who accesses it |
|-------|-------------|-----------------|----------|-----------------|
| Prototype in production (versioned build, real data) | `docker-compose.demo.yml` | `hyphagraph-demo-*` | `hyphagraph-demo-db-1` | Public, `algiagraph.com`, via the edge Caddy |
| Remote dev (live tree) | `docker-compose.remote-dev.yml` | `hyphagraph-dev-*` | `hyphagraph-dev-db-1` | `dev.algiagraph.com`, behind HTTP basic auth on the edge Caddy |
| Local dev | `docker-compose.local.yml` | `hyphagraph-*` | `hyphagraph-db-1` (localhost only) | Developer browser on the same machine |
| E2E | `docker-compose.e2e.yml` | `hyphagraph-e2e-*` | `hyphagraph-e2e-db` | Test runs only; ports bound to `127.0.0.1` |

When the user says "the site", they usually mean `algiagraph.com` (demo); for
development checks use `dev.algiagraph.com`. See `docs/DEPLOY.md` section 0.
To look at dev in a browser, do not use the basic-auth password: run
`DEV_TUNNEL_BG=1 bash scripts/dev-tunnel.sh` (SSH tunnel, see `docs/DEPLOY.md`
section 0) and open `http://localhost:5173`; kill the printed ssh PID when done.

Never publish a Vite dev server, a test API or a test database on a public
interface: keep `127.0.0.1:` in published ports and check `docker ps` after
starting a stack. On 2026-12-02 the e2e stack's public Vite port was exploited
within the hour (see `TODO.md`, "Security"). Stop the e2e stack when done.

### Wiping data

To reset knowledge graph data while preserving user accounts:

```bash
# Remote-dev stack (dev.algiagraph.com)
docker exec hyphagraph-dev-api-1 bash -c "cd /app && uv run python scripts/wipe_graph_data.py --yes"

# Local stack (localhost only)
docker compose -f docker-compose.local.yml exec api bash -c "cd /app && uv run python scripts/wipe_graph_data.py --yes"
```

To fully wipe and rebuild a database (drops all data including users):

```bash
# Remote-dev stack
docker exec hyphagraph-dev-db-1 psql -U hyphagraph -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='hyphagraph' AND pid<>pg_backend_pid();"
docker exec hyphagraph-dev-db-1 psql -U hyphagraph -d postgres -c "DROP DATABASE hyphagraph;"
docker exec hyphagraph-dev-db-1 psql -U hyphagraph -d postgres -c "CREATE DATABASE hyphagraph OWNER hyphagraph;"
docker exec hyphagraph-dev-api-1 bash -c "cd /app && uv run alembic upgrade head && uv run python bootstrap_admin.py"
```

Execution notes:

- Identify impacted modules, make a short plan, and state validation before starting.
- Keep temporary notes and scratch outputs in `.temp/`.
- Use `TODO.md` as the live work log; `docs/PLANNING_GUIDE.md` explains the planning format.
- A task is done only when: tests pass, behavior matches expectations, and architecture, provenance, contradiction visibility, and validation expectations still hold. Never mark done without running the relevant tests and verifying against actual behavior.
- Run targeted tests covering the changed area. Run the full test suite only when the change warrants it (cross-cutting, schema changes, auth) or when explicitly asked — it is slow.
- If scope expands unexpectedly, constraints become contradictory, or tests remain broken after two fix attempts: stop, summarize the current state, and surface a proposed reduction plan (including partial revert if needed) to the user before continuing.

Bug fixing:

- Trace root cause via logs, errors, and failing tests — do not treat symptoms.
- Fix bugs immediately; do not defer to a follow-up task unless the fix requires a separate planning cycle.
- No silent failures. No fallback paths that mask real errors.

Hard rules:

- No fallback systems that hide failures
- No silent errors
- No guessing when unsure — investigate first
- No multiple code paths computing the same result
- If unsure whether a fix is correct, it is not done
- Never add secrets, credentials, or API keys to any file in the repository
- Do not add or upgrade runtime dependencies (Python packages, npm packages) without explicit user agreement; dev-only dependencies may be added if clearly justified

Audit output rules:

- `TODO.md` is the single source of truth for actionable findings. Audit reports in `.temp/` are reference material only.
- After every audit, write each actionable finding as a checkbox item in `TODO.md` with: ID, file path and line number, problem statement, and concrete fix. Do not leave actionable items only in the audit report.
- Summaries and references in `ROADMAP.md` or other docs must point to `TODO.md`, never duplicate the item list.
- Mark items `[x]` in `TODO.md` as soon as they are resolved. Do not leave stale open checkboxes.

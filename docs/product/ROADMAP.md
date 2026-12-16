# HyphaGraph Roadmap

**Last Updated**: 2026-12-01 (status refresh after the Apr–Nov 2026 work; open items in [TODO.md](../../TODO.md))

---

## Current Status

| Area | Status | Details |
|------|--------|---------|
| **Backend tests** | ✅ 887/887 | `uv run pytest` (in-memory SQLite, no LLM key needed), 2026-12-01 |
| **Pact contract** | ✅ 23 interactions verified | Regenerated from scratch; provider test runs in CI (needs `pacts/`) |
| **Frontend tests** | ✅ 687/687 (84 files) | `npx vitest run`, 2026-12-01 |
| **Frontend type-check** | ✅ 0 errors | `npx tsc --noEmit`, 2026-12-01 (RD-4 fixed) |
| **E2E tests** | ⚪ Not re-run since 2026-03 | Last known: 166/167 (1 skipped) |
| **Public demonstrator** | ✅ Frozen releases | `algiagraph.com` = released build + real data; dev on `dev.algiagraph.com`; daily DB backups |

### Completed Phases

**Phase 1 — Core Value**: Inference engine, explainability system, authentication, CRUD with revision tracking.

**Phase 2 — Enhanced Usability**: Filter drawers, UX-critical views (PropertyDetail, Evidence, Synthesis, Disagreements), unified search, i18n (EN/FR).

**Phase 3**: Entity terms & UI categories, complete E2E test coverage, async bcrypt, responsive design, admin panel, consensus level filtering, year range filtering, E2E database reset infrastructure.

**Phase 4**: Full-system audit (payload flows, inference engine, security, API boundaries), M3 LLM draft/review workflow (status field on revisions, review queue UI, confirm/discard API), hallucination validation layer, human-in-the-loop extraction review, complete test debt elimination.

**Phase 5 — Extraction at scale (2026-04 → 2026-06)**:
- Extraction model switched to gpt-5.4 (gpt-5.4-nano for entity prefill/suggest); prompts audited, diversified away from the chronic-pain domain, and hardened (code-fence stripping, larger token ceiling, clearer UI errors).
- DB-managed entity categories and relation types (CRUD + merge in the admin panel, injected into LLM prompts; unknown values coerced to `other` instead of failing).
- Expanded observational relation types (`diagnoses`, `predicts`, …) and deterministic normalization of study designs, vague aggregate entities and relation typing.
- Admin UI for entity graph merge.
- Bulk extraction over imported studies (job on the Sources page) with review workflow: relation prerequisites approval, duplicate staged-entity linking, materialization failure handling.
- Entity AI synthesis with review/merge flow.

**Phase 6 — Demonstrator hardening (2026-09 → 2026-11)**:
- `algiagraph.com` health check: mixed-content redirect fix, proxy HTTPS headers trusted, orphaned jobs failed at startup.
- Public read access to search and suggestions; sessions survive reloads and concurrent tabs.
- Smart discovery returns already-imported articles (flagged); "null"-like LLM strings treated as missing.
- Stale frontend tests and all frontend type errors fixed; CI now type-checks the frontend.
- Extraction services resolve the LLM provider lazily, so tests no longer need an API key.
- Pact contract regenerated (obsolete draft-revision interactions removed) and provider verification repaired.
- Demo/dev split (RD-5): frozen releases on `algiagraph.com` with one-command publish/rollback, dev on `dev.algiagraph.com`, daily verified DB backups.

---

## Remaining Work

### High Priority

#### LLM Integration
- ✅ Document ingestion pipeline with LLM-assisted extraction
- ✅ Entity linking / terminology normalization
- ✅ Hallucination validation layer (text span verification)
- ✅ Human-in-the-loop review workflow (COMPLETE - production ready)
  - ✅ Database model (staged_extractions) and migration
  - ✅ Review service with immediate materialization
  - ✅ Full REST API (/api/extraction-review)
  - ✅ Auto-verification for high-confidence extractions
  - ✅ Visibility strategy: show all, flag uncertain
  - ✅ Integration with document extraction pipeline: stage_review_batch uses auto_materialize=False; save_extraction_to_graph calls reconcile_staged_extractions to link staged records to materialized IDs and mark APPROVED/REJECTED
  - ✅ Unit tests for review service (47 tests: auto-commit logic, relation staging, materialization edge cases, filters, pagination, batch ops)
  - ✅ Frontend UI (review queue, badges, type/score/flag filters, batch approve/reject, View Entity/Relation links, 32 tests)
- ✅ Track LLM model version and provider (stored in staged_extractions)
- ✅ Legacy extraction normalization to relations (auto-materialization): extracted assertions materialize as relations with source-bounded notes, scope, and participant roles

#### Batch Operations
- ✅ Bulk entity import (CSV, JSON) — preview + commit workflow, 500-row limit
  - ✅ `ImportService` with CSV/JSON parsing, duplicate detection, per-row status
  - ✅ `POST /api/import/entities/preview` and `POST /api/import/entities`
  - ✅ `ImportEntitiesView` — 3-stage UI (upload → preview table → done summary)
  - ✅ Import button wired into `EntitiesView` toolbar
  - ✅ i18n (EN + FR), 13 backend tests, 18 frontend tests
- ✅ Bulk source import (BibTeX, RIS, JSON) — 3-stage UI, 36 backend tests
- ✅ Batch relation creation — multi-row form, shared source selector, per-row results, 16 frontend tests
- ✅ Export functionality (JSON, CSV, RDF) — already complete
- ✅ Sources export button on SourcesView — `exportType="sources"` (JSON + CSV), dedicated backend endpoint
- ✅ Relations export button on SourcesView — `exportType="relations"` (JSON + CSV + RDF)

#### CI/CD Pipeline
- ✅ GitHub Actions for automated testing (backend + frontend + E2E)
- ✅ Coverage reporting

---

### Audit Follow-up (2026-03-23) — Score 95/100

The full report was a local, untracked file and is no longer available.
Open actionable items are tracked in [`TODO.md`](../../TODO.md). As of 2026-12-01 there is no open item.

---

### Planned experiment · Evidence workbench

The [workbench design](knowledge-workbench/README.md) adds a bounded, question-driven graph to the next prototype. It preserves text-first evidence access and PostgreSQL ownership. The [live plan](../../TODO.md#knowledge-workbench) tracks scope and progress. Existing behavior remains unchanged until implementation.

### Low Priority (Post-v1.0)

- **Whole-graph visualization** — Broad network exploration remains deferred. The experiment above starts from one question and a small authorized selection.
- **TypeDB integration** — Optional reasoning engine for advanced logic
- **Advanced auth** — 2FA (TOTP), OAuth providers (Google, GitHub)
- **Real-time collaboration** — WebSocket/SSE for live updates
- **Multi-tenancy** — Organization model, RBAC

---

## Design Principles (Non-Negotiable)

1. **Scientific honesty** — Contradictions never hidden
2. **Traceability** — Every conclusion links to sources (2 clicks max)
3. **Explainability** — Syntheses are computed, not authored
4. **Progressive disclosure** — Complexity revealed gradually
5. **AI constraint** — LLMs are non-authoritative workers only

---

## Documentation Map

See [README.md](../../README.md) for the full documentation index.

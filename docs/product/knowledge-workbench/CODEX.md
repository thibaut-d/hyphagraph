# Codex handoff for the evidence workbench

[Overview](README.md) · [Single live task list](../../../TODO.md#knowledge-workbench) · [Planning rules](../../PLANNING_GUIDE.md)

The planning branch originated at `630bdfe0`. It includes design documents and mockups only. It can be read from any agent session with repository access. Use the branch containing these files, or a descendant after integration. Check the actual working tree and the live task status before changing anything. A screenshot is a design reference, never evidence of implementation.

## Design phase takes precedence

Follow [the current UX study](design.md) and the DES entries in TODO.md first.
The prompt below applies only to a separate, authorized technical phase.

## Prompt to use when technical implementation is requested

```text
Work in thibaut-d/hyphagraph on the evidence workbench. I authorize one
implementation slice, starting with KW-01 if it is still open. Follow
AGENTS.md and docs/commands/bootstrap.md, then docs/commands/implement.md.
Read TODO.md under “Knowledge workbench” and the overview and handoff in
docs/product/knowledge-workbench/. Open the section specs and owner modules
for the selected slice. Do not rely on an earlier chat or assume any pilot
feature has shipped.

First identify the current commit, uncommitted changes, open dependencies,
key assumptions, affected code, invariants, tests and risks. Plan before
editing. Select the first open KW task with verified prerequisites. State
the task ID, inputs, acceptance IDs and explicit exclusions. Then implement
that slice on an isolated development branch when the working tree is safe.
Protect unrelated changes. Avoid broad rewrites and duplicate computation.
Run the relevant checks and inspect the behavior. Update the existing TODO
block with evidence, outstanding risks and the next step. Mark a task done
only when its exit criteria have been verified. Report changed files, commands,
results, failures and the exact next task. Stop after the agreed slice.

The product is a reusable documentary workbench, health first. Keep medical
vocabulary in configuration. Always preserve a path to the exact source
revision. Model proposals and prose are non-authoritative. In this pilot
LLMs only extract from documents or render a filtered synthesis. Keep all
matching, grouping, eligibility, conflict and export logic deterministic
and reviewable. Never promote drafts to live knowledge. Preserve existing
unscoped contracts. Do not silently hide contrary evidence.

Use simulated fixtures first. Do not use patient data, call paid services,
deploy publicly, reset a database, add runtime dependencies, merge or publish
a release as part of this instruction. Report a genuine blocker with the
remaining runnable checks. Write repository material in English and explain
progress and decisions to me in French.
```

## KW-01 exit criteria

This first slice is a characterization exercise. No application behavior, new API, storage change, graph renderer or extraction job is needed. The objective is to protect current outputs before introducing stricter semantics.

1. Read the [module map](engineering.md), [M10](model-and-evidence.md#acceptance-examples), [computed relations](../../architecture/COMPUTED_RELATIONS.md) and their actual code. Check how a missing statement type becomes a finding. Document why the pilot must explicitly type recommendations.
2. Run the existing baseline before editing. Inspect the active comparator grouping and legacy ID tests in [test_inference_claims.py](../../../backend/tests/test_inference_claims.py). Current code separates categories but can group distinct active comparators. Record what the checked-out implementation actually does.
3. Inspect the source/direction vote and the separate outcome-domain roll-up. Verify within-group discounting, repeated statements, opposing results, overlap, newer trials, withdrawn documents and default extraction. Add only missing focused regressions using fixed IDs and non-sensitive data. If already covered, cite the exact passing tests.
4. Explain the observed category versus comparator identity in the appropriate guide. Do not retroactively alter scores, identifiers or existing test expectations to match the planned scope. Capture evidence and remaining unknowns in the existing task block.

Run from the repository root with the project's prepared dependencies, an isolated test
`DATABASE_URL` and a temporary `SECRET_KEY` in the process environment. The first two
commands in `backend/` reproduce the original suites. The third checks fixed IDs, votes
and simulated extraction responses added in KW-01.

```bash
git status --short --branch
git rev-parse HEAD
cd backend
uv run pytest -q tests/test_inference_claims.py tests/test_inference_domains.py tests/test_review_overlap_claims.py tests/test_inference_math.py
uv run pytest -q tests/test_llm_prompts.py tests/test_llm_schemas.py tests/test_document_service.py tests/test_extraction_evaluation.py
uv run pytest -q tests/test_inference_legacy_replay.py tests/test_legacy_extraction.py
```

## Later verification by change boundary

- **Storage, isolation and policy.** Test empty and populated migration paths on disposable PostgreSQL. Verify historical replay, independent-arm permissions and active graph counts. Include cache, auth, review, inference endpoint and export suites. SQLite unit tests cannot establish concurrent PostgreSQL behavior.
- **Client contracts.** From `frontend/`, run `npm test -- src/views/__tests__/ClaimDetailView.test.tsx src/views/__tests__/EvidenceView.navigation.test.tsx src/views/__tests__/DisagreementsView.test.tsx` and the new targeted tests. Check `npm run build` and the affected client contracts. Use both locales and themes.
- **Full workflow.** Follow the [E2E guide](../../development/E2E_TESTING_GUIDE.md) and [repository safety rules](../../../AGENTS.md). Use only isolated local services. Exercise the [walkthrough](walkthrough.md) on desktop and a phone-sized viewport. Verify keyboard focus and the two-action trace. Stop the test stack afterwards.
- **Interchange.** Execute V07 and V08 against a disposable, pinned Neo4j Community target. A generated ZIP alone cannot demonstrate interoperability. Check exact IDs, incompatible contexts, conditions, citations and import repetition.
- **Real sources.** Use the [source index](sources-and-decisions.md) after the owner has provided the authorized scope and spend limit. Never present a simulation as measured quality, real medical authorship or a paid model run.

Run the wider suite whenever the repository rules and scope call for it. Keep temporary test data in `.temp/`. For a blocked check, state its command, reason, consequence and remaining work.

## Session closing record

Keep a concise record within the task's existing [TODO entry](../../../TODO.md#knowledge-workbench). Include the checked commit or branch, affected files, what was verified, what remains unverified, any changed assumption, and the next eligible task ID. Do not copy the full backlog elsewhere. Preserve previous work and open security items.

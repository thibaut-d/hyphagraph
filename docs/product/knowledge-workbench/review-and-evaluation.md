# Independent comparison, assisted review and evaluation

[Workbench overview](README.md) · [Evidence model](model-and-evidence.md)

**Proposed behavior.** The evaluation asks two separate questions. Can a machine draft help experts catch omissions? Does using that draft reduce total work at comparable quality? Comparing two graphs alone cannot establish either completeness or time saved.

## Freeze the inputs before revealing the draft

The coordinator fixes the question, source revisions, selected passages, coverage checklist, extraction instructions, scoring unit, dictionary, comparison rules, eligibility profile and spending limit. Record each version in the run manifest. Keep the answer key separate from the shared instructions. Use public documents and simulated cases for the demonstration. Exclude patient data.

| Artifact | Writer and inputs | Access boundary |
| --- | --- | --- |
| H0 | Human authors enter structured assertions or import an independently prepared file. | Authors see their sources and the common dictionary. Hide A0, including suggestions, new terms and counts. |
| A0 | An extraction worker reads the agreed sources and schema. Keep raw proposals, deterministic transformations and rejected candidates. | Deny access to H0, reviewer decisions, the checklist answers and R. Never materialize pilot proposals in the active graph. |
| R | Two independent readers derive expected assertions on fully reviewed passages. A third reviewer adjudicates differences. | Seal the reference before exposing either candidate set to reference authors. Keep unresolved items visible to adjudicators. |
| H1 | An assigned reviewer works on a copy of H0 after both freezes. | Append decisions to the working copy only. An observer can read explicitly shared outputs. Publication requires a separate process. |

A freeze records an immutable `snapshot_id`, canonical content hash, run, actor, time and input versions. Reject a claim of full coverage when any selected passage is missing, truncated or unreadable. A new extraction or changed input starts a new pair. Enforce access on the server for details, direct URLs, search, counts, job logs, exports and caches. Audit denied and successful reveals. Keep cached content scoped to the authorized project and artifact.

If a human saw the draft early, flag the run as assisted and exclude it from independent comparisons. Assisted-only work may start H1 from frozen A0 without H0. Disable pairwise metrics. Label simulated H0 throughout the UI, downloads and reports.

## Import, compare and decide

No external schema is assumed. The first adapter accepts versioned JSON with source revisions, anchors, original wording, typed participants, scoped logical groups, modality, polarity, exceptions and external IDs. A CSV adapter can stage one row per statement using `external_id`, `source_id`, `page_or_section`, `original_text`, `kind` and optional structured fields. Preview mappings and line errors. Keep incomplete free text pending manual structuring. Reject duplicate keys, broken references and invalid operators. Replaying an identical import is idempotent. Reject changed content under an existing immutable import ID.

1. Compare the same manifest scope and `profile_id` on both sides. Report exclusions, unavailable passages and source mismatches separately. Use the selected policy (`research`, `expert`, `practitioner` or `institutional`) consistently within each pair. A restrictive profile can legitimately produce an empty comparison.
2. Resolve reviewed aliases using the pinned dictionary. Retain the original term. Find candidates by passage, topic, roles and action family. Do not require agreement on polarity or modality to generate candidates. Preserve candidate IDs, rule versions and rejection reasons. No LLM performs matching.
3. Compare normalized meaning separately from evidence, grade and anchor differences. Sort commutative groups without flattening nested logic. Preserve scope, conditions, units, comparator, population, outcome, sequence and exceptions. Never equate unknown with false. Allow a verified one-to-many split with identical group semantics. Require manual confirmation for ambiguous or many-to-many alignments. Count each scoring unit once.

| Outcome | Example or action |
| --- | --- |
| Exact | R17 has the same two alternatives and conditions, represented by one group or two explicitly linked branches. Inspect evidence discrepancies separately. |
| Partial | One R17 alternative is missing. Highlight the missing branch and its source. |
| Divergent | OR became AND, a possibility became mandatory, or R18 links the liaison letter to the wrong destination. Block bulk acceptance. |
| H0 only | Inspect machine omissions and extraction failures. |
| A0 only | Check for a useful addition or an unsupported proposal. |
| Indeterminate | Route unresolved concepts, units or competing alignments to manual review. |

A reviewer can filter by outcome, severity, source, grade, owner and review status. Keep counts of unresolved and unread items, support resume from the last open item and distinguish filtered rows from completed rows. A separate source checklist can reveal an item missing from both graphs. Record this as a coverage gap outside the six pair outcomes. Without an independent expectation, show “coverage unmeasured”. Filters must never close hidden work.

Prioritize critical changes in meaning. A reviewer opens both original readings, checks the passage, previews a change and chooses keep, add, correct, reject or defer. Each decision stores the alignment, source anchors, actor, time, reason, previous revision and resulting revision. Require passage verification before accepting changes. Reject stale writes. Reopening or undoing appends a superseding event. Unresolved critical items prevent sign-off. Retention in H1 does not confer practitioner eligibility.

Provide an authorized comparison archive with manifest, both snapshots, alignment groups, decisions, H1 lineage, coverage, exclusions and costs in JSON. Include R only when authorized. Keep the readable CSV report linked by stable IDs and escape spreadsheet formulas. A restricted view exports only permitted data. Verify hashes and references before replay. Never infer a full graph from a flattened report.

## Measure fidelity and effort separately

**Fidelity.** Adapt [Cochrane’s independent extraction guidance, section 5.5](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-05). Separate tuning passages from evaluation material. Include empty passages, agreements and hard cases. Mask candidate origin during scoring where feasible. Predefine critical errors. Count unique complete assertions with correct scope and support. Partial matches earn no strict credit. Count unsupported in-scope proposals in the precision denominator. Show indeterminate counts and withhold final scores until adjudication is complete.

- Agreement equals exact common meanings divided by the union of normalized meanings.
- For each of H0, A0 and H1, precision equals strict hits divided by emitted in-scope units. Recall equals strict hits divided by expected units in R on the same passages.
- Report source-confirmed additions from A0 only, corrections, rejected suggestions, shared omissions and residual critical errors separately. Show raw counts and denominators. A zero denominator yields “unavailable”.

**Illustrative arithmetic.** With 10 expected units, 9 emitted by A0 and 8 strict hits, precision is 8/9 and recall is 8/10. Two expected units were missed. Check H0 against the same reference units to identify shared omissions.

**Effort.** Use fresh matched lots. Two readers swap manual and assisted modes across lots in opposite order. Each sees each passage once. Independently score final quality. Compare paired total times including preparation, verification, correction, arbitration and integration. Report active minutes, elapsed time and interruptions separately. A small pilot describes feasibility only.

## Bound costs and reproduce decisions

Calibrate on three representative passages including a table or diagram. Estimate each attempt from bounded input and output tokens at dated per-million rates. With 12,000 input and 2,000 output tokens at hypothetical rates of 2.50 and 15 USD per million, budget 0.06 USD per call before retries. Atomically reserve the upper bound before provider dispatch, including retries. Pause if unavailable. Reconcile actual usage, keeping uncertain charges reserved. Store model, prompt version, parameters, token counts, attempt, price version, currency, cost and retry reason. Track spend per retained unit and reviewer minutes per confirmed addition.

Key extraction reuse by authorized scope, input hash, segmentation, dictionary, schema, model, prompt and parameters. Replay stored outputs to recompute comparisons without inference calls to an LLM. A fresh model run may differ.

## Acceptance examples

| ID | Required observation |
| --- | --- |
| RQ01 | Before double freeze, direct requests and warmed caches reveal no opposite-arm data. Early disclosure disqualifies the run. |
| RQ02 | Reimport preserves IDs. Invalid rows are located. An incomplete passage prevents a complete flag. |
| RQ03 | Fixtures exercise all six outcomes, one verified split and one ambiguous group. A lost exception cannot match exactly. |
| RQ04 | Removing R18 from both graphs creates one gap only when independently expected. |
| RQ05 | A correction and its reversal survive JSON round-trip with both snapshot hashes unchanged. |
| RQ06 | Two simultaneous requests cannot overspend. Missing usage stays reserved. Replay triggers zero provider calls. |
| RQ07 | Reproduce the arithmetic above, suppress empty ratios and exclude simulations from human performance metrics. |

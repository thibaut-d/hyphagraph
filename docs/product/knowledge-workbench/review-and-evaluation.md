# Independent comparison, assisted review and evaluation

[Workbench overview](README.md) · [Evidence model](model-and-evidence.md)

**Proposed behavior.** The evaluation asks two separate questions. Can a machine draft help experts catch omissions? Does using that draft reduce total work at comparable quality? Comparing two graphs alone cannot establish either completeness or time saved.

## Medical wording review

Before a medical summary can be approved, a qualified human reviewer checks the [medical attribution policy](model-and-evidence.md#medical-attribution-and-source-priority) against the original passages. Record the reviewer, date, exact revisions, rationale for source priority, exclusions, uncertainty and unresolved conflict. Changes to a supporting claim, withdrawal or new conflicting guidance require another check of affected summaries. Automated tests only check presentation and contracts.

Reject a draft when the short reading overstates the source, omits a critical restriction, generalizes one study, counts overlapping reviews as independent support or hides material disagreement. Check both languages and the collapsed mobile display. A reader must be able to identify who made each claim, for whom, how certain it is and where to verify it. Check the same claim in search, comparison, map and dossier. For the biopsy example, ask which number concerns fibre density and which concerns a study's diagnostic criteria.

## DES-65 · Mobile comprehension pilot

This pilot asks whether a first-time visitor can find and interpret a document, check a result, coordinate a review or resume a reading. It is separate from the assisted graph comparison study below. The automated rehearsal verifies navigation. Human comprehension, speed and error rates remain unmeasured.

### Participant instructions

Use the French mobile pilot or the local workbench with its simulated fixtures. Start with one task relevant to the participant. Open a fresh session for each task. State that the interface is being tested and they may stop at any point. Present only the task text. Do not show earlier captures, expected answers or button labels beforehand. The pilot allows a participant to reopen the assignment and leave a self-assessment under Mission. The task menu belongs to the test wrapper and grants no account privileges.

| Task | Prompt for the participant |
| --- | --- |
| Practitioner | A colleague asks about acupuncture for adults with fibromyalgia. Which body issued a position, where and on what basis? Has HyphaGraph validated the summary you are reading? |
| Researcher | Find the original passage for the pain intensity result after treatment reported by Zhang and colleagues in 2019. Which other review shares publications with it? Find the same result again. |
| Contributor | Jin and colleagues published a new meta-analysis in 2026. Which cards need attention? Arrange a single review for them in the simulation and find its status. |
| Reviewer | Check the wording of the acupuncture card before approval. After the first check, interrupt the task and return home. Resume the work. What remains to be checked? Is the card already approved? |

### Observer notes to keep separate

Record the task, language, viewport, starting state and whether this was the first attempt. Record the participant's first action, where they stopped or backtracked, what they expected and their own explanation. Ask what they would do next before offering any help. Mark the first hint and distinguish unaided completion, assisted completion and an interrupted attempt. Keep the participant's self-assessment separate from what was observed. If one person tries several tasks, record order and distinguish later attempts from first exposure.

* **Practitioner.** The participant can identify the French HAS reference R.106 and its original page, explain the uncertainty and distinguish the institutional text from the unvalidated local draft. Treat an unsupported claim of approval or a claimed prohibition as a critical misunderstanding.
* **Researcher.** Verify that the passage and both graphs preserve AC2, the comparator and time point. The participant can identify overlap with Deare without treating shared publications as independent confirmations. Reaching a chart alone is insufficient.
* **Contributor.** Look for both direct topics and the dependent summary, one request, and the difference between tracking and a pending reviewer action. No change to a reader-facing edition follows from opening a new paper.
* **Reviewer.** The correct question, scope and first saved check survive the interruption. The participant can explain the two remaining checks and distinguish personal progress from approval. No machine comparison needs to be revealed.

Save only consented, non-identifying observations. Use no patient details. The local wrapper holds voluntary text and self-reported task status in memory and offers a local text download. It records no clickstream. Refresh clears responses. The application can open public sources via explicit links. Compare the same task and starting state after a correction. Record actionable findings in [TODO.md](../../../TODO.md#des-65--rehearse-four-unassisted-mobile-tasks).

## Freeze the inputs before revealing the draft

The coordinator fixes the question, source revisions, selected passages, coverage checklist, extraction instructions, scoring unit, dictionary, comparison rules, eligibility policy and spending limit. Record each version in the run manifest. Keep the answer key separate from the shared instructions. Use public documents and simulated cases for the demonstration. Exclude patient data.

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

1. Compare the same manifest scope and `evidence_scope` on both sides. Report exclusions, unavailable passages and source mismatches separately. Use the selected evidence scope (`allEvidence` or `approvedOnly`) consistently within each pair. A restrictive filter can legitimately produce an empty comparison.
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

## Acupuncture comparison exercise

The local scenario `acu-readings-01` uses the nine [published findings](sources-and-decisions.md#additional-outcome-readings) in Pain-18A, under one comparison of acupuncture and sham for adults with fibromyalgia. All alignments, omissions, errors and readings are deliberate examples. There was no independent extraction run, reviewer panel or performance measurement. The previously documented multi-question introductory exercise is a separate reveal.

| Supplied alignment | Finding and review task |
| --- | --- |
| Exact | AC1 and AC4. Confirm the shared interpretation against the original interval. |
| Partial | AC2 omits heterogeneity on the machine side. AC3 omits very low certainty on the human side. |
| Divergent | AC9 deliberately reverses whether the risk-ratio interval includes one. This is separate from the genuine disagreement between sections about trial counts. Block accepting the injected error. |
| H0 only | AC7. Check the follow-up period and keep the manual result or revise it. |
| A0 only | AC8. Inspect the later assessment and its different scale before adopting anything into H1. |
| Indeterminate | AC6. The machine wording does not identify the FIQ instrument. Leave the mapping for human adjudication. |
| Reference only | AC5. The simulated checklist expects the published sleep result. Neither draft records it. Count it outside the eight pairwise units. |

The mobile list and desktop table use the same order and filters. A continuous branch leads to a reading and a dashed branch denotes an absence. The separate reference below the diagram is a simulated independent interpretation of the same evidence. It does not contribute an observation. Editing H1 can change pending work. It cannot change a frozen alignment, a published estimate, a document, an export or the ordinary practitioner brief.

The [practitioner preview](design.md#preview-a-practitioner-brief-during-review--des-34) is an unapproved working copy. Reviewers can opt into a linked addition while correcting AC9, adding AC5 or accepting AC8. The safety wording describes uncertainty around the comparison in Deare analysis 2.13. It does not resolve the review's conflicting study counts. The optional sleep result comes from analysis 2.7. Preserve the low certainty of Zhang figure 3D and the differing result in Deare analysis 2.2. The French HAS position stays separate throughout.

| Decision | Expected effect on this proposed addition |
| --- | --- |
| Correct, add or accept | Use the exact proposed text when explicitly selected. A replacement without inclusion withdraws any prior addition for that finding. |
| Reject or retain H0 | Remove the proposed addition, preserving the original brief. |
| Defer | Keep the prior addition or its absence. |
| Undo | Restore the state immediately before the superseded event. Preserve both events and all unrelated proposals. |
| Finding without a binding | Record the graph decision only. Show why the brief is unchanged. |

## Second reading of the manual acupuncture card

The [local exercise](design.md#second-reading-of-a-practitioner-preview) starts after the manual comparison. It has a different purpose from scoring H0 against A0. A reviewer assesses the words a practitioner would read. Their decision cannot change study membership, scientific agreement, certainty or the institutional position.

| Section | Binding and scope | Editable content |
| --- | --- | --- |
| Institutional position | The French HAS passage and R.106. Only visible in the French guidance scope, in either interface language. | Explanatory sentence below the fixed position. |
| Expected relief | Both manual readings and their divergence assessment. Shared by both scopes. | Wording about the comparison. |
| Clinical importance | The overview reading, published estimate and limitations. Shared by both scopes. | Optional clarification after the fixed published findings. |

Review events carry the language, section, supporting revision snapshot, passage identifiers, simulated actor, reason, time and previous decision number. A correction request opens an author response. The proposed wording needs a new review. The reviewer must open the relevant passages and attest to checking them before approval. An open issue stays visible beside the affected text without showing private comments in the preview. Reopening restores the initial wording. An input change prevents reuse of a decision on the affected version. The history covers the whole draft, including earlier decisions when the preview becomes unavailable.

The prototype holds events in page memory and omits them from the evidence download. A single operator can play both roles. Opening the evidence does not establish that it was read. A future service would need authenticated separate actors, immutable version references, explicit conflict checks on submit and an independent publication decision. No simulated approval can validate a clinical card.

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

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

## DES-95T · Mobile follow-up

Seven separate agent contexts used the [same screen-only procedure](#procedure) in French at 390 × 844. Four started on the first revision, two repeated browsing and source tracing after wording and layout changes, and one tried the final catalogue. They could act only on their current screenshot. The goals explicitly asked about attribution, submission or the two graph layers. These sessions cannot establish spontaneous interest, reading speed, medical accuracy or human comprehension.

| Goal | Observed route | What the agent reported |
| --- | --- | --- |
| Resume a wording check after Home | In 10 gestures opened the draft benefit, marked one check, went Home and reopened it from the personal shortcut. | Identified the two remaining checks and understood that nothing had been submitted or approved. No committee or recipient was visible. |
| Coordinate Jin | Searched by author, submitted once, inspected personal work and the dossier history in 11 gestures. | Distinguished the request from the untouched checklist. The role description left it unclear whether any work had started. The revised queue reports the presence or absence of recorded findings. |
| Browse without typing | All three opened the question catalogue first. The first reached both study measures in 8 gestures. The next used the mechanisms teaser and finished in 7. The last scrolled down, came back to the Health shortcut and finished in 7. | Each distinguished the two measures. The teaser specifically mentioning biopsy helped with the next choice. The last agent noticed the shortcut and still chose to scan the questions first. No time saving can be inferred. |
| Trace Zhang after treatment | One entered through acupuncture and returned to the expanded AC2 result in 15 gestures. A second searched by author and returned in 12. Both opened the passage, displayed the source link in Relations, switched to Sources and reopened the same passage. | Both distinguished the passage from the article link. The first hesitated over a document icon and an adjacent review. The second hesitated over the reference frame control. Neither saw the surrounding publication. The two starting routes differ. |

The browser checks additionally combined a partial personal checklist and a submitted dossier in a single session. They verified that Home has one review, the personal work stays separate, and reopening it preserves the first check. The dossier shortcut and the directory reach the same article. The author and identifier accompany the selected interpretation below the source graph. The original article was outside this offline test.

The [work log](../../../TODO.md#des-95t--separate-tasks-domains-and-source-actions) records implementation and verification. Keep DES-95 open for independent human observations.

## DES-95S · Simulated first encounters

On 2026-12-22, in the absence of first-time participants, we used **eight isolated agent sessions** on the DES-94 reader at `d291bc7`. Four new sessions tried the revised screens. These are exploratory observations of software agents only. No person participated. The [human pilot](#des-65--mobile-comprehension-pilot) stays open. Do not combine the counts below with participant records, usability scores, reading times or evidence of clinical understanding.

### Procedure

Each agent received a new context without the project conversation, one goal in French and a constraint on attention. Use an offline 390 × 844 phone viewport, French and light mode. Show only the current screen. Allow taps by position, scrolling, typing, Escape and stopping. Do not supply selectors, the code, expected wording, paths, prior screenshots, other agents' replies or coaching. Start at Home except for prepared handoffs. Capture a screen after each gesture. Count a text entry as one gesture in addition to focusing the field. Omit setup, the first screen and recording a prediction. A simulated keyboard did not cover the page. A gesture cap is a test constraint, not a measure of a person's patience.

Use the four [mobile tasks](#participant-instructions). For the researcher also request a graphical link between the result and the source. For the biopsy task ask what the result means, who supports that interpretation and what the cited studies measure. Run once with free search and once browsing without typing. For the [export exercise](design.md#reviewer-exercise) ask for a prediction in each format, including context, citations, private notes and changes to the draft. Record predictions before saving. Keep the saved files out of the participant's view. Inspect them independently. Stop on completion, a request for help or the gesture limit. Separate screen observations from reported uncertainty.

### First attempts

| Task and limit | First action and observed result | Reported difficulty or missing check |
| --- | --- | --- |
| Practitioner, 6 | Opened the acupuncture question, then the institutional position. In 2 gestures identified the issuer, country, recommendation and page, uncertainty and local draft status. | Did not follow an external link. Distinguished insufficient support from a prohibition. |
| Researcher, 17 | Opened acupuncture. In 14 gestures visited the AC2 passage twice, identified Deare, the four shared papers and the difference in controls, then returned to the expanded result. | The first two visible rows suggested the wrong pair. The source node opened below the fixed bar. Explored the relation view and comparison, without switching to the sources graph. |
| Contributor, 14 | Searched for Jin, checked exclusions, submitted one request and reopened it in 11 gestures. Identified the two checks and dependent summary. | Looked for the effect on current editions before sending. Did not verify the contributor's tracking view separately. |
| Reviewer, 13 | Opened acupuncture, left the checklist to read the card and reopened it. After interruption via Home, resumed one of three checks and identified the remaining two in 13 gestures. | The checklist did not show the wording being checked. No approval was inferred. The route to a committee decision remained unclear. |
| Biopsy, 8 with typing | Searched for “biopsie cutanée”, opened the data and scrolled. In 4 gestures distinguished fibre density from study-defined diagnostic criteria and identified the sources. | Correctly declined to infer a conditional probability from two different populations. |
| Biopsy, 8 without typing | Expanded the question list, followed the direct neuropathy entry and went to fibromyalgia and back. Found the interpretation and attribution. | **Partial at the limit.** Did not find the two study measures. The reciprocal link opened the other dossier instead of a comparison. |
| Follow-up export, 18 | From the isolated preview, opened AC8 in one tap, identified figure 3D and table 2, saved both formats and switched to adverse events. | The evidence filter looked broader than the outcome. Did not predict the list of omitted IDs. |
| R17 export, 14 | From Consensus, opened the R17 locator in one tap, checked the evidence and saved both formats in 13 gestures. | The Neo4j label hid the JSON choice. Uncertain about transmitted status, excerpts and omitted IDs. |

No hints were provided. Two dossier routes were specified in advance, so they are not evidence of spontaneous route preference. The cases reached different stopping points. Do not compute a completion rate. No elapsed time or independent user preference was measured. An agent's explanation is a generated interpretation. It is not a quotation from a practitioner.

### Predictions checked against four downloads

The first session started with a simulated acceptance of AC8 and deferral of AC9. Both formats contained the same four nodes, four edges and two references. Only the opted-in JSON evidence index included AC8-1 at H1.2 with action, date and passage flag. The other session started with R18 pinned and R19 folded. Both formats had six nodes, five edges and one reference, including the letter and no form edge. Both JSON packages contained only the requested assertion records. Both formats carried draft status on source-backed edges. Neither Cypher file included a review log. Private reasons and reviewer identifiers were absent. R19 and AC9 survived only as omission IDs in the respective JSON manifests. This checks file contents, not a database import.

### Replays and limits

New agents received the same four prompts and gesture limits on the revised reader. The browsing agent again expanded the list and chose the neuropathy entry. This time the two measures and their separate sources were reached in 6 gestures. The reviewer used the inline text, resumed the same check and finished the task in 10 gestures. The contributor saw the unchanged-editions message before sending and found the dossier in 10 gestures. The researcher used 17 gestures, named the two reviews, also inspected the nine-paper control roster and recovered AC2. The control roster was distinguished from a further estimate. Seeing the source displaced the number on this route. A subsequent layout adjustment limits scrolling to the newly opened content. The two graph layers still need the planned human check.

Treat these as individual paths with a shared model lineage. Explicit goals, complete text entry in one action, familiarity with software patterns and an artificial gesture budget can all distort the results. Repeated uncertainty about the purpose of the checklist, the mixed catalogue and the difference between a personal check and a submitted review warrants further testing. See [the work log](../../../TODO.md#des-95s--simulated-first-encounters) for tracked changes and remaining questions.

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

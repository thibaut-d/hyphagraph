# Engineering boundaries and first integration

[Overview](README.md) · [Domain contract](model-and-evidence.md) · [Visual projection](views-and-neo4j.md) · [Independent review](review-and-evaluation.md)

**Planning baseline** [630bdfe0](https://github.com/thibaut-d/hyphagraph/commit/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd). These observations come from reading the repository. The contracts below are proposals. Resolve the current branch, active routes, persistence and tests before writing migrations. Keep [architecture](../../architecture/ARCHITECTURE.md), [schema](../../architecture/DATABASE_SCHEMA.md) and [computed relations](../../architecture/COMPUTED_RELATIONS.md) authoritative for shipped behavior. Document changes when they ship.

## Where an implementation can go wrong

| Current boundary | Change needed for the workbench | Regression control |
| --- | --- | --- |
| [Document ingestion](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/services/document_service.py#L259-L270) can truncate after 50,000 characters. [Span validation](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/services/extraction_text_span_validator.py) can locate text. | Select pages before truncation, keep page boundaries and a manifest of gaps. Start with manually anchored passages and diagram regions. Validate offsets and meaning separately. | A paragraph on a selected late page, a missing diagram and a wrong modality all produce different outcomes. |
| [Prompt](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/llm/prompts.py#L328) and [second instruction](../../../backend/app/llm/prompts.py#L685) usually skip recommendation-only text. [Schema](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/llm/schemas.py#L536-L566) separates study design and statement kind. | Opt into a workbench schema and corresponding extraction instructions together. Validate the response before conversion. Keep guided and ordinary study runs separate. | A pure recommendation and a screening rule survive. Neither enters an effect vote. Re-run existing prompt fixtures. |
| [Staging](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/models/staged_extraction.py), [review API](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/api/extraction_review.py#L235-L335) and [materialization](../../../backend/app/services/extraction_review/materialization.py) have paths into the live graph. [Synonym resolution](../../../backend/app/services/synonym_resolution.py) can use models. | Keep draft records and terms isolated. No auto-approval, live merge, background enrichment, model-based matching or direct promotion. Use the approved dictionary only. | Count live entities, aliases, relations and revisions before and after the entire pilot, including failed jobs. Assert identical IDs and contents. |
| [Claim identity](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/services/inference/claims.py#L335-L350) uses comparator category and key-role subgroup qualifiers. The [inference guide](../../architecture/COMPUTED_RELATIONS.md) and [fixed replay](../../../backend/tests/test_inference_legacy_replay.py) show why two active controls can share an ID. | Exact comparator identity, age group, dose, horizon and protocol may still require distinct workbench scopes. Partition **before** calling the shared engine. Never globally change legacy keys to implement scoped IDs. | Compare two active comparators, one unstated comparator and a within-group result. Retain the current within-group treatment and unscoped IDs. |
| [Source vote calculation](../../../backend/app/services/inference/claims.py#L244), [review selection](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/services/inference/review_overlap.py#L116-L151) and [domain reading](../../../backend/app/services/inference/domains.py) have distinct responsibilities. Review selection can retain newer primary findings. | Restrict candidates before any score, domain roll-up or cache. Preserve per-direction deduplication and the review pool. Verify the [outcome domain work](../../../TODO-outcome-domains.md) before extending it. An outcome family is a grouping aid, never proof of equivalence. | Run exact claims and domain views on the same inputs. Prove a recent single trial cannot leak into a strict answer and opposing findings stay visible. |
| [Evaluation signatures](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/services/extraction_evaluation.py#L549-L566) accept additional roles. Existing [imports](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/api/import_routes.py) and [exports](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/services/export_service.py#L265-L313) serve general data exchange. | Require scope and logical fidelity in comparisons, including extra exceptions. Use a typed archive for replay. Reuse validation and file delivery patterns, with a separate compact projection exporter. | A role superset with an added mandatory condition fails exact matching. Check V07 and RQ05 independently. |
| [Provider usage](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/backend/app/llm/openai_provider.py#L147-L167) can expose zero counters when provider data is absent. [Reading cache](../../../backend/app/services/inference/response_cache.py) supports keyed results. | Expose whether usage was reported. Persist pending charges in a transactional ledger. Include scope, reader visibility and policy in cache identity. | Simultaneous final calls, a provider timeout and a project role change cannot cause overspend or reveal an unauthorized result. |

## Attributed clinical summaries (DES-90)

The prototype requires a source kind on each `ComparisonSource`. A `ComparisonPair` has an optional contextual statement and a required summary, each with its own source. `ComparisonAnswer` presents them in editorial order and exposes the detailed findings separately. `DossierArticle.summarySources` can link one or two references beside a summary. Reuse shared references across entry points. Never infer authority from a URL, order, study count or model output.

For integration, bind each statement to reviewed, versioned passages with an explicit role, scope, issuer, jurisdiction and review decision. Preserve source-specific grades, outcome certainty, disagreements and shared study identifiers through projection. A version change must invalidate affected review decisions before reuse. The [medical editorial rules](model-and-evidence.md#medical-attribution-and-source-priority) belong in the configured domain policy. The frontend fixtures implement display only.

## A short reading path (DES-89)

This supersedes the DES-88 entry point. Keep the optional map in the dossier directory. Reloading a comparison or changing its selection must never add a finding from an unrelated pair. A comparison pair carries a cited summary and study notes. A pair with a highlighted interpretation can additionally appear under Tests and in matching Home results. The density, clinical definition and interpretation reuse the objects from the detailed reading. Keep a distinct source for each claim. Preserve methods and denominators with the numbers even in an expanded mobile view.

Search uses the current locale and explicit phrases in the domain pack. It normalizes accents, punctuation and word order and requires the whole set of words. Do not ignore extra qualifiers. A unique answer opens a comparison scoped to its two topics. The unfiltered entry still opens all three. No additional reader mode, session role or live evidence provider is required in the prototype.

When a service supplies this result, bind its display to the current reviewed revision and suppression state. Only use the direct answer for the matching scope. Keep links to each source and expose unresolved conflicts at first reading. A timed usability check must record reading accuracy and time to locate the source separately.

## Reading a map of related concepts (DES-88)

A comparison optionally supplies a `TopicRelations` map. Show it when the selected topics include its subject on the patterns or tests tab. A map contains a subject, qualified branches, two related perspectives and an unresolved question. Each reading owns its explanatory copy, cited observations and explicit links. Keep clinical language and study selection in the domain fixture. The comparison and map share citation rendering and references. Reject missing or ambiguous reading keys.

Keep the comparison mounted beneath the map. The lookup path extends `contrast/relations` with an optional reading key and retains the `compare/` prefix when entered through the observation graph. Replace the detail entry when following a related reading so one Back returns to the map. Restore keyboard focus to the last concept, then preserve the comparison tab, selected pair and prior graph state.

For a service implementation, use stable concept and assertion identifiers independent of label keys. Attach source version, evidence locator, population, method, measured endpoint, uncertainty and review state to each assertion. Model the direction of a relationship only when the evidence supports it. A navigational link carries no causal meaning. Keep competing interpretations independently addressable.

## Reading comparisons across topics (DES-87)

Keep the comparison scope independent from the search and graph. The route can start on Home or inside the graph and can open a dossier without discarding the comparison. A typed two-condition Home search starts with that pair. The graph action and the default Home action open the full set. The current domain pack covers three conditions. Do not list these as competing diagnoses, derive an individual probability or infer a triple from pair reports.

The source of each note travels with its language and link. Keep clinical guidance, research classification and descriptive samples distinct. Only display percentages for explicitly matched study arms with denominators, outcomes and measurement precision taken from the same observation records as the graph. The remaining studies are contextual readings outside the original four-column excerpt index. A future service needs versioned, independently reviewable excerpts including the definition of each case, the recruitment direction, any comparator, time order and the unit of analysis. A criterion count, a comparison and a chronology are separate assertions.

## Group-specific observations in combined search (DES-86)

Only authored group observations can become leaves. Store the source revision, exact population, joint eligibility terms, denominator, measured outcome, any broader measure and its count together. A study-level hit can concern eligibility alone. Identical terminology in two groups is insufficient to draw an observation between them. The arms of a comparison are independent branches. The same group under two required subjects retains one identity and count. The current reader renders at most two branches per topic in the sample. A service-backed reader will need a bounded subset and explicit access to further groups.

Resolve the graph against the matrix selection. Keep the current topic if it contains that study, then prefer a requested topic in the study, then use index order. Show an explicit empty state if no eligible observation matches the selected publication. An authored reason for switching topics is meaningful only in the scope of its study. A future service must supply durable study, group and observation revision identifiers in place of in-memory references, enforce visibility at every step and verify the excerpt and publication status before returning counts. Number and wording in this design fixture require independent editorial review.

## Comparing indexed excerpts (DES-85)

Keep search and scientific assertions separate. For each publication revision, store the exact excerpt and locator, population, reported concepts, broader measures and explicit limits. An unindexed item is unknown within that excerpt. Only a reported measure counts toward complete coverage. A matching column is a publication-level result. Claims of joint occurrence would require a separately sourced analysis of that intersection in the same participants.

Use explicit aliases per language and expose any unresolved term. Preserve the editorial order of publications. Initially select the study with the most exact matches. Break ties by the number of broader matches, then by editorial order. This is a navigation choice independent of evidence quality. Cross-study links require an authored common topic and one other selected term on each side. Never turn a shared topic into a new association or recommendation. A future index must recheck visibility, document revision and withdrawal status before resolving either side.

## Home search and dossier destinations (DES-84)

Keep search separate from inference. An editorial term can point to a directory, a symptom comparison within a guide or an article with a selected relation group. It supplies no assertion, probability, treatment ranking or review status. Keep a single corpus of readings, link labels and citations. Resolve every candidate against the visible revision before listing it. A reference-only mention is never enough to expose a traversable link.

In the prototype, labels and alias lists are localized. Search is deterministic prefix matching across the words of a single entry. It folds accents and ligatures. The question and publication search retains its existing single-record constraint and exact assertion identifiers take precedence. No free-form interpretation, live indexing or automatic expansion of the domain vocabulary is implied.

A future index should use stable destination IDs, locale, explicit aliases, scope and revision. Recheck permissions and projection membership when opening a result. Invalidate outdated destinations on revision or withdrawal. Keep the query in the mounted workspace and store only a destination key in navigation history. Return from the workshop to the results without reopening the previous modal.

## Reviewing a reported gap (DES-83)

The prototype tracks one case in memory. Keep the report, proposed association, review decision and editorial application distinct. A future service should deduplicate open reports by dossier revision, question and scope. Preserve the reader's route independently of that key. Queue membership follows the latest case event, with one active owner at a time. An approval awaiting application still belongs in the review queue.

Freeze each submission with source revision IDs, passage locators, eligibility reasons, denominators, proposed wording and relation type. Record actor, time, return reason and checks on each transition. Verify roles server-side and require fresh review if the proposal, evidence or target revision changes. Applying a reviewed revision should atomically update reciprocal links and residual coverage. When several links have different source sets, attribute evidence per link. Keep an unassessed topic out of traversable paths. See [the appraisal example](sources-and-decisions.md#des-83--appraising-the-coeliac-disease-report).

## Reading a coverage gap (DES-82)

Return coverage metadata separately from resolved relations. Bind a comparison to a guide revision, reference document revision, locator and editorial scope. A mention with no appraisal in that scope may link to the document but cannot create a scientific assertion, a traversable edge, a negative vote, or a recommendation. Suppression by a profile, retrieval failure and no match within the chosen scope need distinct states. An out-of-date comparison must be flagged for review before it is shown as current. On replay, preserve the directional label for a disputed association or hypothesis, including on the reverse link. The frontend sample declares this metadata manually.

## Storage and service responsibilities

Use the existing FastAPI → Pydantic → service → repository pattern. Keep PostgreSQL as the only durable system of record. First prove a pure transformation on simulated fixtures. Then decide which records can reference existing immutable revisions and which need new persistence.

| Logical boundary | Minimum invariant |
| --- | --- |
| Project, membership, domain version, evidence scope and policy version | Authorize against current membership on every operation. Domain vocabulary and eligibility policy have independent immutable versions. |
| Corpus manifest, source revision, anchor | Bind offsets to a particular representation and digest. Pin source metadata used by inference. Never resolve a historical reference through “latest”. |
| Run, attempt and reservation | Separate a stable extraction key from individual attempts. Enforce one active dispatch per key. A timeout after dispatch requires reconciliation before resending. |
| Draft assertion, revision, role, group, dependency | Require membership in the same project and valid referenced revisions. Keep original IDs on imports. Reject cross-snapshot references unless explicit lineage permits them. Preserve typed nested expressions. |
| Snapshot, comparison, alignment, checklist and decision | Freeze immutable input sets. Store reviewer edits as revisions with optimistic concurrency and append-only decisions. A frozen snapshot never points at a mutable decision list. |
| Projection and audit index | Recompute or cache only. Include selected IDs, policy version, graph stamp, source and review lineage, code/rule versions and reason codes. No computed projection is written back as a source assertion. |

Use additive migrations, indexes for project plus revision lookup, scoped unique keys for imports and reservations, and foreign keys for dependencies. Prove upgrade on an existing fixture and rollback on a disposable database. Do not backfill unknown legacy semantics as approved. Keep the feature opt-in and disabled on existing installations. Disabling it must preserve data and restore the existing route behavior.

### KW-03 project boundary

The [storage model](../../architecture/DATABASE_SCHEMA.md#isolated-workbench-records),
[submission schema](../../../backend/app/schemas/workbench_project.py) and
[service](../../../backend/app/services/workbench_project.py) are opt-in. No endpoint,
UI provider or job dispatch is registered. Hand the service a session factory and the
authenticated actor ID on the server. Never accept the acting identity from an import.

- Create a project with an agreed common manifest, a trusted domain, and distinct assignees. Keep private reference answers out of the manifest. Changing inputs or roles starts another project. The coordinator can revoke membership or irreversibly mark an early disclosure as assisted.
- Each author, worker or reference reader can access only their own H0, A0 or R arm. A reviewer can reveal H0 and A0 together only after both freezes on an independent run. R stays sealed from that pair. The service bypasses shared caches and logs denied requests on existing projects and successful reveals. It offers no cross-arm counts or search.
- Save a full JSON `Submission` with `draft.project_id` set to `project:<UUID>`. Supply the expected edition number separately, starting at zero. The arm-local `draft.snapshot_id` is the external import ID. Exact replay returns its original edition. Changed content needs a new import ID and changed assertions need fresh revision IDs pointing to their latest predecessors. Server freeze IDs are separate.
- Omissions, incomplete pages, unchecked visuals, unresolved anchors and held dimensions prevent freezing. Save corrections as new editions. The same pinned selection must accompany each edition. A freeze attests to recorded coverage and integrity. The software cannot establish whether a person inspected a visual, whether an author worked independently outside the service or whether a source is clinically valid.
- A full copy per edition and serialized per-project transactions keep this first implementation auditable. Measure large-corpus costs before exposing it. Generated H1, alignment, reference adjudication, evidence policy, real extraction and publication are separate tasks.

Run `python -m pytest -q tests/test_workbench_project.py` from `backend/` with isolated
test settings. For [PostgreSQL checks](../../../backend/tests/test_workbench_postgres.py)
provide `KW03_TEST_PORT` and `KW03_TEST_PASSWORD` in the process environment for a
disposable loopback PostgreSQL cluster with a temporary postgres administrator and
run `python -m pytest -q tests/test_workbench_postgres.py`. The latter creates two
fresh databases. One receives all migrations and the other receives a populated
035 fixture, write guards on the graph tables, upgrade, concurrent operations,
downgrade and re-upgrade. Destroy the temporary cluster after the run.

### KW-04 extraction and replay

[WorkbenchExtraction](../../../backend/app/services/workbench_extraction.py) is an
opt-in service for the A0 worker. The host supplies authenticated identity, trusted
[settings](../../../backend/app/schemas/workbench_extraction.py) and a single-call
adapter. No HTTP endpoint, job, live adapter or browser integration is enabled.

1. Build the [prompt](../../../backend/app/services/workbench_proposals.py) from the question, vocabulary, selected anchors and assertion schema. Project, arm, manifest digest, segmentation, prompt and generation parameters identify reusable work. A price change alone cannot trigger a new call. A matching request returns the latest attempt even if pending. Replay by attempt ID reads the stored result under current access rules.
2. Lock the project, check the A0 freeze and reserve the maximum cost in the [ledger](../../architecture/DATABASE_SCHEMA.md#isolated-workbench-records). Commit before calling the adapter. Rates are thousandths of USD per million tokens, numerically equal to billionths of USD per token. Multiply each token limit by its own rate and sum. One budget cent equals 10,000,000 such units.
3. Preserve the raw response. Verify typed proposals against the manifest and require exact selected text in citation order. A bad row holds the entire batch with zero-based row diagnostics where available. Tables and diagrams need separate inspection. Matching text cannot establish semantic accuracy, page coverage or clinical validity. The worker must separately save and complete a submission before freezing it. Nothing is promoted or scored.
4. Save the outcome and reported usage even if access was revoked during generation. Check access again before returning content. Missing usage keeps the full reservation. A reported zero settles to zero. A coordinator may settle an unpriced receipt once with confirmed usage and a billing reference. A retry requires the latest settled unsuccessful attempt ID, a reason and a fresh reservation. Cancellation or process loss before receipt leaves a pending reservation with no automatic resend or release.

Before enabling a provider, verify the tokenizer, transport overhead, enforced input
and output caps, exact tariff, disabled internal retries and trustworthy usage reporting.
The local prompt byte check alone cannot guarantee a provider's billed token count.
If reported usage exceeds either limit, hold the output and record the full charge.
This detects an adapter failure only after dispatch.
Calibrate on representative passages including visual evidence and define recovery for
interrupted dispatches. Do not interpret synthetic tests as extraction accuracy or
real cost measurements.

Run `python -m pytest -q tests/test_workbench_extraction.py` for offline cases. The
disposable PostgreSQL suite above also upgrades a populated 036 project, races identical
and distinct requests, checks immutable receipts and rolls back 037 before 036.

### KW-05 eligibility and replay

[WorkbenchReading](../../../backend/app/services/workbench_reading.py) is an internal
reviewer service. It reuses KW-03's independent double freeze check and project lock
before every record, reading, cache hit, replay or compact export. It has no public
route. The server must supply a trusted [policy](../../../backend/app/schemas/workbench_policy.py),
canonical study identities and documented assessments. An end user must never grant
themselves approval or select the authority allowlist. The pilot has no clinical
identity verification, institutional authorization service or withdrawal feed.

- Record a complete assessment round for both frozen arms with the previous round number, initially zero. The first policy version must match the manifest. Different rules require a different version. The inputs share one source withdrawal list. A retired assertion or withdrawn document cannot be silently reintroduced on that snapshot.
- [Selection](../../../backend/app/services/workbench_policy.py) evaluates each revision and its required references before any grouping. Omitted assessments are held. Documentary scope keeps assessed drafts visible, including uncertain or mixed findings without a directional vote. Strict scope requires current status, extraction verification and context fit. Guidance requires approval and an allowed issuer, jurisdiction and grade or an explicitly authorized exception that preserves the grade. A supporting synthesis needs a link to admitted guidance, reviewed systematic methods, sufficient identified independent studies, complete membership and accepted certainty for that outcome. Primary findings are excluded even inside a review. Missing prerequisites propagate through dependent actions. Cycles or foreign references reject the round.
- Reading mode never changes admission. The reviewer receives all decisions and input reasons. Only `Reading.projection` supplies the admitted members, dependency edges and [estimates](../../architecture/COMPUTED_RELATIONS.md#workbench-scoped-estimates) for downstream consumers. No admitted members means no eligible content. An empty estimate list says nothing about effectiveness. Compact export checks the expected current key and returns this same typed projection. File packaging, public summaries, graph rendering and domain roll-ups are separate work.
- The one-entry service cache binds the reviewer and role, project manifest including question and vocabulary, arm, frozen edition, decision round and digest, requested evidence scope and calculation version. Each access resolves the current round again. A new round makes prior keys stale. Historical reads recompute from retained inputs with a superseded warning. Unsupported calculation versions fail closed. Changes in the independent project require a new assessment round. Existing files held outside this service cannot be recalled.

Run `python -m pytest -q tests/test_workbench_policy.py tests/test_inference_legacy_replay.py`
from `backend/`. The PostgreSQL suite above also upgrades populated 037 to 038,
races two sessions on one decision round, verifies immutable history and downgrades
to 037 before testing the earlier rollback path.

### KW-06 comparison boundary

The [comparison service](../../../backend/app/services/workbench_comparison.py)
uses the same project lock as policy admission. Import H0 with `import_manual`
using a JSON object with `schema_version` matching the manifest and `submission`
carrying the complete KW-03 submission. External IDs and revisions retain their
existing replay rules. A0 comes from the independently frozen worker submission.

- A reviewer calls `compare` for one scope after the double freeze and paired assessment. Both sides resolve under one lock. After disclosure only `assisted_only=True` is available. That path needs a frozen, assessed A0 and exposes neither H0 nor a pairwise result. Use `record_assisted` to assess an A0-only run. Every result is labelled simulated.
- [Alignment](../../../backend/app/services/workbench_alignment.py) partitions typed topic and canonical roles. Mutually unique passages can disambiguate candidates. A disjoint partition of one step's options under the same matched parent counts once. Other competing groups remain indeterminate. Evidence, wording and issuer grade differences are separate from logical differences. Cross-dictionary matching and arbitrary group restructuring remain manual work.
- Only the reference assignee can release a frozen checklist. Before release, a null checklist means unmeasured coverage. After release, shared absences are reported by reference ID outside the six outcomes. Coverage compares the original submissions to avoid counting filtered records as omissions. Ambiguous expected rows remain unresolved. The operation does not return the reference draft. No clinical independence or time savings can be inferred from these fixtures.

Run `python -m pytest -q tests/test_workbench_comparison.py tests/test_workbench_policy.py tests/test_workbench_project.py` from `backend/`.

### KW-07 and KW-08 choice replay

[WorkbenchQuestion](../../../backend/app/services/workbench_question.py) resolves one
structured selection on a frozen arm for an authorized reviewer. An explicit root,
evidence scope, language, pins and expanded revisions produce a bounded topology.
The selection key binds the actual visible graph, locale and authorized current reading.
A collapsed attachment leaves the choice intact. A held root leaves no graph, focus
or export key. Inspection resolves current access and exact group membership again
before returning a single anchor in its original language. Unsupported complex guards,
essential hidden dependencies and oversized graphs fail closed.

The [offline R17 client](../../../frontend/src/workbench/referralReplay.ts) consumes
[recorded topology](../../../frontend/src/workbench/referralReplay.json) checked against
the Python service by [an integration fixture](../../../backend/tests/test_workbench_question.py).
The local language pack supplies the historical tile IDs, bilingual wording and
French demonstration excerpts. The schema test uses synthetic English paraphrases.
Only graph membership and bindings are replayed. Abridged text is labelled in the
evidence dialog and the original document stays one link away. This demo supplies
neither authenticated live data nor verification of the original PDF.

The card, pathway, accessible list and SVG reuse the same bindings. A document appears
only with its own destination. The renderer rejects duplicate or missing links,
non-finite or overlapping rectangles and contours covering foreign tiles.
Run `python -m pytest -q tests/test_workbench_question.py` from `backend/` and
`npm test -- src/workbench/__tests__/referralReplay.test.ts src/workbench/__tests__/referralContract.test.ts src/workbench/__tests__/projection.test.ts`
from `frontend/`.

### KW-09 review and coverage

[WorkbenchReview](../../../backend/app/services/workbench_review.py) starts H1
from H0 after independent release, or A0 alone in assisted mode. Each comparison
key has its own journal. R-only omissions and unresolved reference items are
separate review units. The [browser comparison](../../../frontend/src/workbench/Review.tsx)
also separates the reference checklist from filtered alignment counts. Browser
decisions are local simulations. No server edits are submitted from this view.

Under the project lock, each command rechecks access, scope, current comparison,
sequence, target, reason and operation identity. Concrete decisions check exact
passage IDs. A correction or addition needs a fresh manual revision in broad
documentary scope. The service validates the resulting draft as a whole. A
change leaving a dependent assertion unbound fails until it can be represented
consistently. Deferral stays pending. Undo appends the previous state of that unit
and names the last decision being reversed. Neither operation changes H0 or A0.

An authorized broad-scope JSON archive contains the sealed inputs, journal,
outstanding units and extraction cost records. Replay checks it against the current
authorized project and rejects divergence. It cannot create or replace a project.
The escaped CSV is a reading aid. Use the JSON for replay. Run
`python -m pytest -q tests/test_workbench_review.py` from `backend/`.
The disposable PostgreSQL integration test covers concurrent decisions.

### KW-10 isolated Neo4j interchange

The [pilot router](../../../backend/app/api/workbench.py) is mounted only in
the in-process test application. Resolve, inspect and download require a current
reviewer. Every download re-resolves the selected frozen arm, policy round, visible
branches, pins and language under the same lock. Stale keys fail. The browser
continues to show an offline demonstration and does not request these routes.

[WorkbenchExport](../../../backend/app/services/workbench_export.py) packages
a single documentary choice. The manifest lists IDs, counts, selection, omissions,
versions and file digests. Audit references point to selected assertion revisions,
anchor offsets and document IDs. The source index carries the issuer, jurisdiction,
language and document digest. The bundle excludes full text and private review
history. Unknown disagreement counts remain empty. Compare package members with
a freshly authorized snapshot before import. Checksums alone cannot authenticate
a new manifest.

Run `python -m pytest -q tests/test_workbench_export.py` from `backend/`.
For [the optional import test](../../../backend/tests/test_workbench_neo4j.py),
use an empty disposable `neo4j:5.26.12-community` container with
`--network none --hostname localhost` so the JVM resolves its name locally,
no published ports or host data, label `hyphagraph.kw10=disposable`, local import
directory `/var/lib/neo4j/import` and authentication disabled only inside this
isolated test. Set `KW10_TEST_CONTAINER` to its full ID once ready. Run
`python -m pytest -q tests/test_workbench_neo4j.py`, then stop and remove the
container. The test copies only generated node and relationship CSVs, imports
each projection twice and checks the first again after a second locale and a
different branch selection. No graph database is required for regular use.

### KW-11 offline arithmetic

The [exercise](../../../backend/app/services/workbench_rehearsal.py) accepts
one pre-adjudicated synthetic set per reading, with the same normalized meaning
ID used only for strict equivalents. The caller must give partial or unsupported
claims separate IDs. Each scope describes the same passages for H0, A0, H1 and R.
The exercise rejects duplicate units. An indeterminate match withholds the scores
and shared omission calculation. Empty denominators yield no ratio. H1 additions
cannot affect H0/A0 agreement. Results are labelled `simulation_only` and do
not feed performance, publication, billing or evidence aggregation.

Run `python -m pytest -q tests/test_workbench_rehearsal.py` from `backend/`.
Real calibration still requires three authorized passages including a visual,
a verified adapter and tariff, a spending limit and recorded actual usage.
The exercise cannot establish reviewer independence or extraction quality.

### KW-11 isolated public calibration

Use the [local runner](../../../backend/scripts/kw11.py) from `backend/`.
Its SQLite ledger is separate from application data, testing stacks and the
browser demo. No application endpoint can run it. Access to the ledger grants
access to raw drafts. Keep it private and retain it across restarts.

[The source selector](../../../backend/scripts/kw11_sources.py) checks whole-file
SHA-256 before parsing. Place the original bytes under `.temp/workbench/kw11/`
at the repository root. The filenames and scope are fixed.

- [has.pdf](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6)
  supplies two excerpts from page 6 for R17. Join PDF line wraps and normalize
  spacing. Inspect the preconditions, modality and document attached to each option.
- [zhang.xml](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC6365227/fullTextXML)
  supplies the overall pain paragraph for figure 3A. Review sign, interval, comparator,
  study count, time, unit and certainty.
- [araya.xml](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC11334136/fullTextXML)
  supplies the caption and first outcome of table 3. Pair leaf headers and cells
  in source order. The model sees the linearized table. This tests column binding
  and excludes image recognition. Original XML locators take precedence over the
  single virtual representation page. Preserve the difference between the table
  and the study count in the separate article narrative.

Set up the normal backend environment. Initialize once with
`python -m scripts.kw11 init`. Never delete or recreate a funded ledger to retry.
Use `python -m scripts.kw11 replay` without API credentials for an offline receipt
report. Only `python -m scripts.kw11 run` reads `OPENAI_API_KEY` from the process.
Use the credited organization. Keep secrets outside files and command arguments.
The CLI checks the age of the tariff. Recheck [standard prices](https://developers.openai.com/api/docs/pricing)
and account eligibility before dispatch. Credentials, service access and rate
availability are external prerequisites.

The authorization is USD 5 total. Six independent projects each reserve at most
62 cents for Sol, Terra and Astra together. Each project permits one attempt per
model in the runner. The KW-04 conservative byte guard reserves using 36,000
input and 4,000 output tokens. After reservation the adapter requests an
[API token count](https://developers.openai.com/api/reference/resources/responses/subresources/input_tokens/methods/count)
for the identical model and prompt. Above 12,000 input tokens no generation is
sent. The 18 generations at these narrower bounds cost at most USD 2.112 at the
recorded rates without cache discounts. The second pass is an independent call
with the same input. A restart reuses the recorded attempts. Reported usage
including cached tokens and dated prices determines the local cost, subject to
comparison with the provider invoice. Missing or uncertain usage leaves the
reservation in place. Investigate interrupted attempts before any further calls.

The [adapter](../../../backend/app/services/workbench_openai.py) uses standard
Responses requests, provider-default sampling, no tools, no redirects, no
automatic retries and disabled response storage. KW-04 validates the returned
JSON array locally. A held output is never a successful draft. Equal raw output
digests indicate byte identity only. Compare the two repetitions with the source
and review critical differences before using any metrics. Keep real drafts
unfrozen until the source, visual and coverage checks are complete.

Run `python -m pytest -q tests/test_workbench_calibration.py tests/test_workbench_extraction.py`
for simulated accounting and restart checks. These tests use no external service.

### KW-11 measured calibration, 23 December 2026

A single authorized USD 5 experiment used the development API credential in
place via SSH. The standard adapter dispatched only the approved public prompts
and received API responses through a temporary transport. No credential was
copied back. The application databases and production were outside the run.
The private local ledger contains real responses and proposed A0 drafts.
The offline simulation and its injected errors remain separate.

| Model | Input tokens | Cached subset | Output tokens | Computed USD | Drafts | Held | Identical raw pairs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| GPT-6.1 Terra | 39,954 | 19,968 | 3,976 | 0.0408644 | 5 | 1 | 0/3 |
| GPT-6.2 Sol | 39,954 | 19,968 | 3,514 | 0.0771088 | 6 | 0 | 0/3 |
| GPT-6.3 Astra | 39,954 | 19,968 | 3,844 | 0.3216352 | 6 | 0 | 2/3 |

Eighteen distinct responses cost USD 0.4396084 at the dated rates using reported
token counts, with zero unsettled reservations. This is a usage calculation.
The linked account's credit allocation and invoice were not inspected.
The second pass benefited from cached input. The identical-pair column compares
raw output bytes across the two calls per passage. Local IDs and formatting can
change while the selected facts stay the same.

**Review findings.** The [post-hoc checks](../../../backend/scripts/kw11_checks.py)
compare selected fields to the [R17 interpretation](model-and-evidence.md)
and [AC2 and AC3 readings](sources-and-decisions.md). Checks are independent
of raw JSON formatting and do not change any receipt or authorize publication.

- All six HAS drafts retained both prerequisites, permission, destinations
  and document bindings. All six also marked the second passage as evidence
  of exclusivity. The [HAS passage on page 6](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6)
  lists alternatives. The pilot reference requires separate support for
  exclusivity. Flag all six for review, even though they passed schema checks.
- All twelve quantitative responses reproduced the signed estimate, both
  interval limits, study count and certainty for the selected passage.
  The second Terra reading of table 3 left time unstated. The ledger held
  it as an unresolved dimension. “Overall” labels a pooled result without
  specifying a follow-up duration. The table reports nine trials. The
  separate narrative reports eight and was outside this input.
- The sample covers three selected excerpts, including linearized table
  cells. No independent reviewer scored them. The case checks cannot
  estimate general accuracy, clinical reliability or human time savings.
  Keep Sol as the provisional comparator. Test other unseen passages before
  choosing a default. No extra provider calls were made to improve results.

### KW-11 interpretation safeguards

The recorded experiment above used `kw11.1`. Replaying it reproduces the
original request and receipt, including its original assessment. The runner reads
the dictionary version from the stored manifest and checks every project digest.
New plans use `kw11.2`. A run cannot silently continue a ledger made with another
dictionary. The three revised requests passed offline input and reservation
checks. They were **not** submitted to a provider.

- **Choice.** An alternative remains `any_of` by default. A passage listing
  destinations or a condition for choosing between them does not establish
  mutual exclusion. A separate, non-overlapping passage from the same
  document is necessary. A shared document step, duplicate text or another
  identifier for the same span fails this check. Even a distinct passage
  leaves an extracted proposal on hold. The reviewer must verify the meaning,
  cite the affected anchors and record a reason on a new manual H1 revision.
  Imported origin flags cannot authorize this. The synthetic positive case
  covers an independent choice. Changing a root with dependent steps still
  requires valid new bindings. The R17 projection does not render exclusive
  rules or convert them into ordinary alternatives.
- **Timing.** The findings dictionary separates pooling scope
  (`h:aggregation`), assessment window (`h:time`) and follow-up
  (`h:duration` in weeks). An absent duration is unresolved with reason
  `not_stated`. The current comparison requires complete dimensions, so
  an unresolved batch stays held with its original raw response.
  A pooled estimate does not supply a date or imply zero weeks.
- **Conflicting counts.** The updated Araya representation pairs the
  [table](https://pmc.ncbi.nlm.nih.gov/articles/PMC11334136/#table3-1759720X241271775)
  with the [paragraph citing Figure 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC11334136/#:~:text=Data%20from%20eight%20randomized%20clinical%20trials).
  Require separate assertions anchored to the table (9 trials) and the
  paragraph (8 trials), with no transfer of missing certainty or comparator.
  Calibration checks match by locator even if output order changes. These are
  two descriptions from one publication, not two independent votes.

On reassessment in memory all six original HAS responses were held for
shared evidence. Six counterfactual copies with only the exclusivity field
cleared passed as drafts. The twelve original findings lacked the new
dimensions and were refused under the revised dictionary. None of these
checks measures how a model would respond to the revised instructions.
See [KW-12](walkthrough.md#kw-12-engineering-rehearsal) for the walkthrough.

## Proposed typed operations

See the [R17 handoff](handoff.md#one-selection-separate-operations) for the component owners, request boundaries and refusal cases. The [example](../../../frontend/src/workbench/__tests__/fixtures/referral.json) is a test input with expected results. Keep it outside authenticated responses.

Names describe intent, not existing endpoints. Choose exact route names after inspecting the current router. Keep an authenticated, project-scoped API and shared TypeScript client. Never authorize a request solely because it contains an opaque ID.

| Operation | Input | Result or refusal |
| --- | --- | --- |
| Prepare corpus | Revision references, page spans, domain version, authorized text scope | Manifest, coverage states and validation messages. No completeness flag with gaps. |
| Stage input | Manifest, arm, origin, import or bounded extraction specification, idempotency key | Preview, typed assertions, unresolved terms, anchors, attempts, spend and reject reasons. No cross-arm inputs. |
| Freeze and compare | Expected working revision, immutable pair, dictionary and policy versions, evidence scope | Hashes, eligible units, excluded counts, semantic outcomes and justification differences. Deny early reveal. |
| Resolve view | Snapshot, typed question, evidence scope, focus, expansion and selected IDs | A single projection used by every representation. Return omissions, reasons and an explicit empty state. |
| Inspect evidence | Projection and assertion revision IDs | Permitted passages, source metadata, calculation, contributions and history. Recheck access after revocation. |
| Record review | Working copy, expected revision, alignment, disposition, reason and verified anchors | New revision and append-only event. Return a conflict for a stale editor. No silent overwrite. |
| Export | Projection ID or authorized review archive ID and exact format | Immutable package and checksums. Reject stale or mismatched selections. An audit archive has broader permissions than a compact export. |

Use the [existing error envelope](../../development/CODE_GUIDE.md). Display one actionable error per failure. Revalidate exports on download. Scrub provider secrets and sensitive raw traces. Version caches by effective permissions. Change of role, withdrawal or evidence scope must evict current dependent content, including browser history restoration. Previously downloaded files cannot be recalled. Include the snapshot date and a way to check currency.

## First slice and rollout

### Transition from the local design study

The [development prototype](design.md) supplies an entire public fixture in one browser process. This makes its reveal control a demonstration only. Never pass private or blinded content through that provider. Before wiring a real project, keep the current KW sequence and require these boundaries.

1. Characterize existing inference first in the later technical phase. Keep legacy IDs and scoring untouched. Treat the displayed formula, grades and eligibility decisions as fixture examples. Remove them with the mock provider.
2. Introduce project-scoped operations through the existing typed client. Return separate authorized responses for H0 authoring, A0, R and H1. Reveal only after freeze and authorization. A role change must discard in-memory state, saved selections and responses in flight. Assign immutable source revisions, normalized offsets, digests and evidence permissions on the server.
3. Replace the static array with a resolved projection per question and evidence scope. Send compact IDs, participants, ordered guards, mandatory dependencies, inclusion reasons and a stable focus mapping. Do not assume the first assertion owns every branch. A partially eligible scope needs a new, eligible summary and graph. The client must never reuse the previous summary. Keep local folding and zoom separate from eligibility.
4. Load evidence by projection and revision. Record H1 as a new authorized revision with an expected predecessor, verified anchors and an idempotency key. A conflict requires a fresh comparison. Rebuild dependent projections on correction or withdrawal. Client-local H1 text cannot confer approval.
5. Hand the exact selection to the server exporter. Verify topology, actor, policy, revision and locale before delivery. Re-run the negative controls, cross-arm access tests and double-import checks in the existing plan. Use non-medical configuration controls before generalizing the health examples.

### Publication identity and quantitative evidence

Preserve the publication, revision and original language separately from the interface locale, excerpt and translated interpretation. Model issuing authority, applicable jurisdiction(s) and population separately. An explicit unknown cannot mean worldwide applicability. The prototype covers France for guidance and no assigned policy jurisdiction for research. The research byline is a display string. Use structured authorship, publisher and version identifiers for integration.

Use outcome-specific records for measure, comparator, horizon, direction of scale, uncertainty type and confidence level, evidence certainty, sample, study identifiers and heterogeneity. Store published results separately from any platform calculation. The examples cover mean differences only, with a zero null and lower scores favourable. Do not generalize this display to ratios, reversed scales or different populations. Require explicit evidence for overlap, including primary study IDs, arm and outcome membership, and unknown coverage. Context edges can carry multiple audit references. Keep distinct result edges and count documents independently of their locators. A partial response must not reuse an unrestricted cross-source summary. The local study withholds incomplete comparisons.

Allow one publication to report conflicting values for the same measure. For AC3, keep the narrative and table counts with separate locators on the same assertion, show a discrepancy in both reading and audit, and omit the resolved count from JSON and Cypher. Never average conflicting counts or create extra source votes. Keep an unrecorded I² distinct from zero. A future resolution should cite the correction or adjudication while retaining the two reported values.

### Publication overlap and provenance

DES-56 compares one incoming analysis to the union of the previously mapped lists for the same outcome. In the local exercise the candidate metadata includes its reported estimate, the overview that assessed it, the two additional rows and their exact table locators. The candidate is inspectable from the read-only consensus. Only the editorial queue can create a decision. A reviewer can defer with a reason, document context after inspecting both additional papers, then separately approve unchanged practitioner text. Preserve both the candidate and the pre-existing disagreement. The panel plots reported intervals on one shared scale without deriving a replacement estimate.

For a service implementation, pin the graph revision, publication and analysis IDs, comparison membership, localization, and exact card text to each sign-off. Check actor authorization, completeness and snapshot freshness server-side. Invalidate affected checks when their source or control mapping changes. Authorize publication separately. The prototype uses an isolated snapshot and an in-session event log with a simulated reviewer.

The three-column check accepts complete, manually reconciled lists for specific pain analyses. Each entry pairs a curated paper identifier with its intervention and control counts in that analysis. The current fixture uses one identifier per paper across all lists. Reject empty lists, repeated columns and duplicate keys within a column. Count one appearance per paper per selected analysis. Show papers present in at least two columns, in every column, or with different group sizes. Recompute the counts when the set of columns changes. An inspection-only list adds no assertion, vote, recommendation, export edge or review decision.

For a service implementation, resolve PMID and DOI aliases before comparing stable paper IDs. Use separate analysis IDs even if two figures share a URL. Require explicit evidence for links between papers, trial registrations, cohorts, arms, outcomes and time points. Record provenance for each match and make unresolved identity visible. A repeated article is an audit signal. Neither the repeated appearance count nor the number of distinct articles is a weight or an estimate of independent trials.

The two-set fixture links each row to a specific result, analysis locator and publication identifier. Reconcile arm counts against that result only. Preserve the difference between study, report, arm and participant identity. A production contract needs versioned mappings, review of ambiguous matches and an explicit coverage flag for partial lists. The interface must distinguish a missing mapping from confirmed absence before offering a comparison.

Use the finding ID as the shared focus of Relations and Sources. A role belongs to the assertion. A primary report belongs to a documented analysis row and can occur in multiple analyses. Keep provenance links outside the scientific contour. In the scoped view, intersect each secondary analysis with the focused set before drawing its outline. Retain the report ID only while a matching row exists. Selecting a shared report preserves the active finding. Selecting a unique report in the comparison opens its owning finding. The overview has no mapped trial rows.

Local history and saved views carry the active layer, finding, selected role term, report PMID, comparison scope, pins and zoom. The prototype uses distinct term keys for its five roles. For repeated terms in a larger corpus, use a stable participation ID with a role binding and validate all references against the authorized snapshot when restoring state.

For the local summary, attach report URLs and the analysis locator to each mapped finding edge. A JSON audit also carries the analysed arm counts by PMID where verified. The overview edge carries the table locator and the IDs of the two reviews shown here. Its own primary reports remain unmapped. The report map is an inspection layer and selecting a report does not change admissibility, votes or the export selection.

### Multiple outcomes in a shared comparison

The acupuncture projection in Pain-18A has two inputs (intervention and comparator), one comparison node scoped to the population and condition, and six outcome branches. Two role links lead to the comparison. Nine independently addressable result links point from it to outcome nodes. Parallel edges keep their assertion IDs even where both endpoints coincide. One outcome may appear again for a different follow-up window. Only displayed findings contribute audit references or source IDs to the nodes. An isolated branch retains both inputs and its own findings. Folding only controls detail. Use a new snapshot when membership changes.

The report viewer uses three coverage levels. AC1 and AC2 include per-arm analysis rows. AC4–AC8 carry bibliographic references only, identified separately in JSON and Cypher. Never reuse sample sizes, arm notes or primary result excerpts from another analysis. AC3 and AC9 have no assigned primary list. Only show links between findings in the selected outcome group. Use a null value of one for risk ratios. The conflicting AC9 counts and certainty statements require inspection and cannot supply a resolved study count. The French guideline is contextual and stays outside the projection.

### Explaining a grouped result

The local provider binds a translated headline and rationale to the complete, ordered member IDs of each outcome group. The trace is read-only. In the acupuncture fixture the population, intervention and control are fixed. Within that question, an estimate of the same outcome in another branch has a different or mixed time window. Other estimates address different outcomes. Account for all nine exactly once. A scope explanation may inspect a different result but never appends that result to the exported selection. If the evidence filter leaves only part of the comparison, suppress the draft and show the existing eligibility view.

For a future provider, return revision-bound editorial wording with the contributing assertion revisions, policy and comparison rule versions, eligibility decisions, scope mismatches and review state. Bind the rationale to that exact snapshot. Require explicit comparison keys and mismatch reasons for population, intervention, comparator, outcome, unit and time before extending this beyond a single fixed question. Recheck the text whenever the membership, evidence or scope changes. Keep unknown coverage separate from a known absence of shared reports.

For conflicting counts, carry the text, table and optional plot as separate located observations. On AC9, the relationship carries the conflicting certainty labels plus the plot URL, number of rows and number without an estimable risk ratio. Do not supply a canonical study count or treat those rows as a verified map of participants. The summary text is still a local reading aid. It is not a new inference or approval record.

### Question-specific draft comparison

The optional `draftReview` on a fixture question names a single frozen case. Resolve the supplied items against that question's assertion IDs and source revisions. Reuse the estimate, comparator, time and publication from those assertions. The six alignment outcomes and the separate coverage checklist are supplied test inputs. Apply eligibility to both sides before computing visible counts. Filters, decisions and returning to a graph never change those inputs.

The prototype holds reveals in memory under snapshot, policy, evidence scope and case. This only tests navigation. The client already has the fixtures. KW-06 must separately authorize each artifact and omit forbidden fields, totals, labels and search results from the response. Persist H1 events under the run and alignment revision with immutable actor, locator, time, verification, reason, previous value and supersession. An approval would require an independent action on that precise revision. The local demonstration has no such action.

### Reading and approval boundaries

The local clinical brief is an editorial preview. Reading modes are free navigation on the same accessible question. Never store a profession or require registration to switch. Bind the projection to the effective evidence scope independently from presentation. A mode switch preserves the selected analysis and does not change admissibility, roles or publication status. Bind each applicability statement to a specific guideline revision and locator when one is available. Bind each benefit statement to the corresponding findings, comparator, population, outcome and follow-up. For this demonstration, the two rounded differences use the underlying negative pain estimates on 100-point scales. Keep their original signs and precision in the analysis and export. A contextual guideline has no vote in this projection and its presence cannot prove that the authority considered the displayed reviews.

The acupuncture brief binds the displayed magnitude and certainty to AC3. The original signed estimate compares pain intensity against sham treatment across mixed follow-up times. Keep the clinical importance threshold attributed to the authors. The safety context and the two primary trial examples link to AC2 and its references. Preserve the independence of the national guidance. The three estimates share source material and remain separate in the graph and export. The new fixture snapshot separates these results and saved selections from the earlier two-review example.

The pre-review checklist is temporary UI state scoped by snapshot, evidence scope and question. It has no effect on evidence, H1 decisions, eligibility or exports. A future service must separately authorize the versioned content available to the reader. Record the approved graph revision, evidence scope, target audience, jurisdiction, exact brief and language, reviewer, decision, time and rationale. Check those bindings again on a source, policy or graph revision. Never infer approval from reading a passage or completing a checklist.

### Previewing the effect of a review

The local projection joins the original brief to explicitly mapped findings in the active question. Use only eligible findings under the effective scope. Required context such as AC7 for AC8 must also be eligible. The same transition prepares the unsaved preview and the optional before and after text recorded on the H1 revision. Preserve each text's language. Replace only the selected entry for a pending decision. Retain the other entries in the proposed brief. Never infer a recommendation from an H1 edit.

For a connected implementation, bind each proposal to its exact source and context revisions, question, target section, baseline brief revision, evidence scope, locale, policy and comparison run. Require independent permission for clinical review and a separate approval event for that edition. Reject stale bindings and require review again when a dependency changes. A new approved edition requires its own revision and explicit publication. The graph selection export must never include private proposals or review history implicitly.

### Optional decision index

The export dialog prepares its three panes from the same package as the download. Select events only after the comparison is revealed for that case and evidence scope. Intersect with the selected assertion IDs, resolve their audit references and pass only the explicitly listed fields to JSON. Never serialize the working revisions directly. In this example, `audit.review_log` has kind `simulated_working_copy`. Each entry records `audit_ref`, `revision`, `action`, `at` and `passage_checked`. Include `supersedes` only if a previous entry on that same reference is present. H1 numbers are local session identifiers. Gaps do not imply missing scientific results. The permission to attach the log resets on scope, format or evidence-index changes and on reopening. Approval status and graph identity never depend on that choice.

The local projection uses globally distinct assertion IDs within one fixture. A connected implementation must bind decisions to a specific immutable assertion revision, run, snapshot, policy, authorized selection and permitted recipients. Recheck these bindings at download. Use an authorized comparison archive for complete decision provenance. The optional redacted log cannot reconstruct edits or prove authorization.

### Paired observations across domains

The [image benchmark](sources-and-decisions.md#image-classification-benchmark) needs a result type separate from a clinical effect estimate. Keep ordered system identities, metric, preferred direction, unit, protocol ID, dataset and paired numeric values on one versioned observation. Distinguish a measurement reported by the authors from a score they cite and a row from a benchmark registry. Version, split, resolution, hardware, batch and preprocessing are optional. Missing fields must remain unknown. Preserve table coordinates and column order through normalization. A production adapter must validate both system bindings, metric identity, unique protocol IDs and numeric ranges before exposing a series.

The prototype requires the full series to pass the active filter. Project two model roles into one metric node and keep a separate result edge per protocol. The active row is a navigation choice. Changing the metric changes projection membership and the omission list. Retain the same observation IDs in the source view and in evidence links. Never infer independent replication from the number of files. A rate entered by a reader is a private scenario, outside the knowledge graph. Clinical grades and trial counts have no meaning in this export. Require a question-specific frozen comparison before enabling review for a new domain.

### Manual draft boundaries

The [manual exercise](design.md#trying-the-manual-exercise) receives a fixed set of source passages and optional source glossaries. Passages are independent of candidate rankings, question search results and review decisions. The direct entry suppresses the prepared reading. It is an interface demonstration. The local bundle contains examples, so it cannot establish a blinded evaluation.

Keep the author's question, subject, predicate, object, prerequisite and exception distinct from the original text. Require an identifiable reference, locator and quotation. An optional author-supplied URL must use HTTPS and contain no credentials. The app does not fetch it or verify the quotation. A correction appends a numbered revision with actor, timestamp and its own source. Preserve separate statements even when the endpoints are spelled identically. The JSON download includes only the latest local revision of each statement, its source and the unreviewed status. It cannot serve as a frozen H0 import or audit archive.

For a connected version, resolve the source revision and passage offsets before verification, store typed concept IDs selected by the author, distinguish modality from the verb and make logical scope explicit. Require a deliberate author decision to reuse a concept. Never collapse matching strings, merge disagreements or infer that a changed source justifies earlier wording. Retain all revisions under the authorized project identity. Only the server can enforce the [independence and freeze rules](review-and-evaluation.md).

### Manual graph identity and choice

The [manual graph](design.md#grow-a-manual-graph--des-38) uses draft-local concept IDs. Each statement revision stores the IDs of its subject, object and optional alternative alongside their wording. An explicit starting-point selection reuses a subject ID. New targets always receive fresh IDs. This yields one or more rooted trees, including independent entries with equal labels. The overview and JSON both use the same current revision per statement and the same endpoint map. A changed, unshared endpoint receives a new ID. Shared endpoints are read-only and the recording function rejects attempts to change or remove them. A predicate or condition correction preserves existing connections.

The download distinguishes `single` from `any_of`. The latter represents two possible targets of one documented statement with shared qualifiers. It does not choose a route, assert exclusivity or imply that both apply. Each follow-up statement starts at one specific target and records its own passage. A document ID can have multiple passage IDs. The source tray groups by document ID and preserves the selected excerpt on each revision. Two excerpts from one document count as one publication.

Before supporting multiple incoming connections, design explicit target reuse, handle cycles in traversal, and preview affected statements when changing a shared concept. Persist document version and passage coordinates separately from the concept identities. A source change must never reassign downstream evidence.

### Parallel manual evidence

The [comparison editor](design.md#comparing-manual-readings) supports a bounded exception to the fresh-target rule. A new source for a single-target statement explicitly reuses the ordered subject and object IDs from the current revision. It cannot change either endpoint or add an OR. The effect of collapsing parallel statements for traversal is still a forest. Draw the shared object and all of its descendants only once. The general relationship command keeps its original semantics.

The source tray reuses the bibliographic records from the research example. The author sees excerpts and locations without prepared findings, numerical transformations, verdicts or grades. Multiple statements referring to the same publication do not establish independent replication. Different source IDs alone do not establish independence either.

Only the author classifies two parallel statements. Require a distinct, ordered pair of statement IDs, the version of each statement, a classification, a nonblank reason, the local actor and a timestamp. Preserve the journal in page memory. A later correction to either statement invalidates the current assessment for that pair, even when the words look similar. Do not copy the previous decision into a new assessment. Keep the latest assessment per pair in the draft export, with a stale flag and the exact versions assessed. No comparison implies an empty list. A future adapter must bind the assessment to immutable revisions and enforce permissions and concurrent edit checks.

### Context matching in the manual prototype

The [review list](design.md#suggested-comparisons-in-a-manual-draft) and draft download share one rule, `manual-context-01`. It operates within one local draft. Enumerate the current statement revisions once per ordered subject and outcome ID pair, with the smaller statement ID first. Require at least one author-supplied context in the pair. Ignore alternatives. Leave unstructured drafts on the existing manual comparison path. The intervention and outcome are the two explicit endpoints. Neither a shared label nor a source identifier establishes this relationship.

Compare population, comparator, result kind, time and unit. Compare the direction for two effect measurements, or the reported integer for two counts. Retain the difference between uncertainty and opposite directions. Normalize text to NFC with trimmed and collapsed whitespace. Preserve unit case. Compare other text without case and normalize leading zeroes on integer counts. Never interpret prose, infer missing values, merge concepts, convert scales or assume that two time windows coincide.

1. Different populations, comparators or result kinds go into the separate group. Keep unknown fields visible even if a known mismatch takes precedence.
2. Any missing required comparison field makes the remaining pairs incomplete. Two blanks do not establish equality.
3. Keep time and unit differences visible for qualitative review. Flag direct numerical comparison as unsafe. Matching fields describe entered metadata only.
4. Put stale human assessments first. Then prioritize contrasting findings, followed by other findings, preferring matching units and timing within either group. Incomplete and separate pairs follow, with previously assessed pairs last. Break ties by statement IDs.

Retain pair IDs, versions, field names, missing values, differences, same-library-document marker, result contrast, review state and rule ID in `matching`. Author decisions remain in `comparisons`. This small local ranking does not establish a conflict, independence, evidence quality or relevance to a person. Free-text conditions, exceptions, protocols and overlap still require source inspection. Before wider use provide controlled identifiers, typed time windows, explicit applicability and indexed retrieval with the same test cases.

### Manual consensus and local practitioner preview

The [consensus journey](design.md#from-a-manual-comparison-to-a-practitioner-preview) starts from a selected manual statement and the current revisions sharing its ordered endpoints. Group by result kind. A common population and comparator appear only when supplied and matching across readings. Preserve every original passage and keep a pair assessment bound to its revisions. This projection provides navigation and a reading of the evidence. It does not pool studies, count sources as votes or feed production inference.

The local acupuncture case links three specific passage IDs to the two pain analyses and the overview already in the corpus. Reuse the report intersection, original estimates, review-specific certainty and guidance record. The pain estimate in the card is the overview's published difference. Do not average it with the earlier estimates. The discrepancy between reported counts remains visible in the source detail. Do not assign a resolved count.

The guided replay uses the manual editor's recording functions and explicitly identifies example entries in the draft and history. New edits are local author revisions. The unreviewed preview uses bounded bilingual wording. It requires the complete mapped group, the scoped fields and supported readings of the example, and a current assessment of the two measurements. Never rewrite a different judgment to fit the example. Unmatched text, contexts and extra parallel readings can be inspected without generating the clinical card. The prototype does not interpret prose. A future adapter should replace the bilingual example checks with reviewed concept, measure, passage and interpretation IDs and an explicit, versioned eligibility decision.

The institutional layer is opt-in. Show the jurisdiction, issuer, year, page and reference outside the research count. The choice lives with the draft during the session. It cannot change a scientific assessment, add assertions to the manual download or modify the original practitioner view. A production workflow would require independent clinical review of all inputs and wording before any publication.

### Practitioner editions and revision candidates

The [version exercise](design.md#revising-a-card-while-preserving-the-edition-in-use) pins the example graph, its evidence context and the wording of a simulated French edition in page memory. It retains separate state for each language. Review events are append-only for that session. An arrival starts one candidate whose additional source and wording are excluded from the reader until a distinct activation event. A matching topic alone cannot authorize pooling or a wording change. The new text is prewritten for one comparator and unit mismatch. The ordinary card, earlier drafts and their exports never inherit this state.

For integration, bind each edition to immutable source and assertion revisions, text, policy, locale, jurisdiction and a predecessor. Require idempotent arrivals keyed by source revision, exact dependencies for affected sections, authorization for each transition and a recorded justification for approval. Record separate review and effective dates. Atomically update the active reference only if the expected predecessor and approved evidence set still match. Any intervening edit requires renewed review. Historical links must resolve against the edition's own evidence manifest. The exercise simulates receipt and both editorial roles. There is no live watch, publication service or patient-level action.

### Task navigation and ownership

The local workbench route supplies optional navigation and search slots in the shared shell. The same controls move between the sidebar and the bottom bar. The shell on other routes keeps its original search and navigation. The question picker only searches the local corpus. It must never submit a local query to a production search endpoint.

The active reading lives on the selection. The separate editorial workspace retains the reading beneath it. Keep comparison authorizations scoped to the review case and evidence policy. Offer comparison only where a case is bound. Copy only the title when documenting a selected question. Opening a blank graph must not seed a prepared answer. Store decision history, drafts and exercise editions independently of the displayed task. Entering the workspace cannot imply an account role or approval. These states remain local to the page and do not support shared links to private work.

### Publication impact and editorial dependencies

The version exercise adds a bounded impact projection in `cardImpact.ts`. Match population, intervention and outcome to a passage for inspection. Different comparators and units still require separate interpretations. Follow explicit reuse edges from those passages to reasoning steps. Group destinations by identity and keep every contributing path. Shared entities alone cannot create a dependency. Original institutional documents stay outside the editable projection.

Keep the card edition journal separate from reasoned assessments of dependent passages. A revision request completes triage only. A changed input reopens the need for review of a dependent step and leaves its earlier reason readable. The local demo uses per-input event counts in an append-only session. Viewing the new publication in the graph cannot satisfy the approval check on the comparison screen.

For integration, bind reuse to immutable passage and edition revisions. Resolve affected destinations on the server, deduplicate notifications by publication revision and destination, retain all paths and stop at already visited nodes. Compare exact input revisions when accepting a decision. Record actor, reason, time and the changed inputs. Protect the active edition with a separate authorized switch. Do not treat unresolved references, a newer study or a neighboring card's approval as authority to replace content.

### Retraction and dependency scope

The [retraction exercise](design.md#following-a-retraction-through-knowledge-dependencies) models a confirmed publisher notice against a document. The dependency projection retains original passage references and excludes the document from current counts for every linked finding. Multiple passages from one document count once per finding. Different papers may reuse trials. These counts establish neither trial independence nor an effect estimate. Each card in this exercise requires all of its inputs. Keep both paths to a shared descendant and create a single review item per affected edition.

For integration, bind the scope to the verified notice and exact affected revisions. Distinguish full retraction from a correction concerning specific passages. Reject cycles and unresolved identifiers. Recompute affected outputs from retained inputs under the recorded policy. Model required versus optional inputs explicitly before extending this rule to other cards. Gate previous answers across search, cached readings, saved graphs and exports while blocking dependencies are unresolved. Preserve an audit view of excluded inputs. Deduplicate deliveries, invalidate stale sign-offs and require a new authorization for restoration. The exercise only affects the three fixture cards in the current language.

### New evidence following a withdrawal

The [recovery exercise](design.md#repairing-an-evidence-link-after-a-withdrawal) adds a passage to an uncovered finding. The original source stays excluded. Keep the report identifier separate from the passage identifier and the endpoint, comparison, analysis population, unit and time horizon. A newly indexed passage in an existing report can change the evidence without introducing a new independent study.

Render the research projection from the current evidence and the reader trace from the edition's own evidence. A public suspension still points to the evidence available when it was issued. A new approved draft stays private until explicit publication. Check each required upstream edition at approval and again at publication. A suspended dependency blocks publication of the summary even if every finding has retained evidence. The example allows publication of a limited synthesis while an input carries a warning. Make that policy explicit per domain.

The exercise uses one fixed replacement row and fixed alternative wording. For a service, pin both to immutable revisions, compare expected inputs on every decision, reject duplicate transitions and commit edition, provenance and notification atomically. Read state belongs to a recipient and a published edition. Never use an editorial preview to acknowledge a practitioner update.

### Practitioner notification semantics

The local multi-card exercise is available from the bottom of Home. It isolates the example subscriptions and restores the previous list on exit. Published dossiers take priority over exercise events. The FIRST hold is a fictional check of local wording. The R17 update concerns the glossary only and leaves the underlying assertion review status unchanged. The acupuncture event reuses the historical publication flow.

For integration, require an explicit public impact classification and event identity tied to destination, language and edition. A subscription starts with the current event seen. Track read receipts per recipient and event, including for a new notice on an unchanged edition. Scope any bulk acknowledgement to the exact routine event IDs displayed. Keep unclassified releases out of that action. A reviewer preview must never record a reader receipt.

Resolve active holds from authoritative publication state independently of delivery, filtering and read receipts. A hold remains visible until an authorized replacement closes it. Preserve all events for audit even though the prototype inbox projects only the latest public status per card. No delivery preferences or external channels are implemented here.

### Topic membership and delivery windows

The subscription exercise uses domain-supplied topic keys on questions. Combine direct follows and all matching topics for the current language. Retain the reasons and one receipt per destination. Removing any one reason preserves the others. Applying a subscription starts with the existing public event seen. A prior suspension still appears as active.

The prototype compares publication times with the next chosen weekday at 08:00 in the browser's local calendar. The boundary is exclusive for new arrivals. An event at 08:00 belongs to the following week. A new weekday takes effect from the time of the change for queued items. Previously delivered updates remain in the inbox. Suspensions, cautions and resolution notices bypass scheduling. A digest shows the latest eligible event on each card in a fixed order independent of the read state. A newer public event can replace an older one in this local projection.

The Home exercise replays two ordinary publications followed by a fictional editorial hold at 10:00. It filters these through the actual subscription set, keeps a separate clock and receipts, and leaves published dossiers in control. Ending the exercise restores the prior session. There is no background delivery.

For service integration, persist the recipient's time zone, language, subscription reasons, effective dates, and immutable issue membership. Use stable topic identifiers independent of translated names. Deduplicate deliveries by recipient, destination, language and event. Recheck active holds before delivery and on opening the card. Delivery and reading need separate receipts. Store schedule revisions to support auditing across time-zone and daylight-saving transitions.

### Shared review of one incoming publication

The local contributor exercise uses the version intake, the matched outcomes of the impact graph and the existing card dependency topology. It projects two paths to one summary. It keeps the simulated retraction and the source passages for the new article separate. A single assignment can include both outcome questions. Each send preserves the instructions and explicit reasons for deferral. Method and outcome findings are separate journal entries. A resumed assignment retains earlier checks on the same snapshot. The synthesis waits for both outcomes. The version decision remains a separate action.

For service integration, deduplicate concurrent assignments by canonical publication revision, dossier language, evidence snapshot and edition. Retain all passage and figure identifiers. Scope method findings to the reviewed methods and outcome findings to the specific outcome, comparator, population and time window. A new input must invalidate the affected findings and dependent decisions. Retain prior findings with reviewer identity and timestamps for audit. Record assignments and their queue transitions atomically. Never infer a practitioner release from the presence of review notes.

### Technical rollout after design review

Start with the R17–R19 JSON fragment and a supplied synthetic screen predicate. Check behavior using a deterministic, offline fixture before any paid run. The same service path must later consume validated provider output. Simulated content is clearly labelled at all times. A fixed return value in a React component cannot satisfy an acceptance case.

Reuse the [typed client](../../../frontend/src/api/client.tsx), [routing](../../../frontend/src/app/routes.tsx), [claim screen](../../../frontend/src/views/ClaimDetailView.tsx), [evidence](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/frontend/src/views/EvidenceView.tsx) and [disagreement](https://github.com/thibaut-d/hyphagraph/blob/630bdfe0faf55d2c28dd11db6fb29d3f1cf218bd/frontend/src/views/DisagreementsView.tsx) conventions. Add contextual entry from a selected entity or claim. Use EN/FR resource files, the existing right-hand filter drawer, and per-request cancellation or response generation checks. Log only aggregate timings and non-sensitive IDs.

Use a separate local development or isolated E2E stack. Keep ports private and stop the test stack after use. A release, database reset, live patient input, publication, unattended provider spending and changes to runtime dependencies are outside this plan.

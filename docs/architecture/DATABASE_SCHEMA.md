# Canonical Logical Data Model

This document defines the logical model and invariants that matter for implementation decisions.

It is intentionally concise. Use models, schemas, and migrations for executable detail.

## Joining the workbench and the research schema (066)

`066_join_workbench_reviews` joins `065_join_field_checks` and
`039_workbench_reviews`, which both descend from 035. It changes no table or
row: a database on either side gains the other side's tables. The published
site runs `066_feedback_context` and `067_report_followup`, not yet on `main`.
Bringing them here needs another join.

## Joining field checks and HAS publications (065)

`065_join_field_checks` joins `064_fields_has` and `060_field_checks` without
changing data. From 064 only the nullable field check is added. No earlier
decision gains a source acknowledgement or a card assessment.

## Joining field edits and HAS publications (064)

`064_fields_has` joins `063_has_publications` and `059_graph_fields`.
The other 059 is `059_checks_corrections`. Use the full identifiers.
The join changes no rows. Private qualifier edits require an explicit
decision on the revised selection. They do not alter the imported study,
the document-only HAS workflow or the material sent to the model.

## HAS physician publications (063)

`has_publications` follows `062_review_opinions`. Each release points to one completed private HAS job, with a publisher, entry, publication number, public UUID and a digest over the underlying request and response. A partial unique index allows only one active publication per run. Withdrawal closes the reference. The raw job and reviewer identifiers are never part of the public response.

For these background passages there is no research clearance or study vote. An optional reviewer assignment, independent verification with dated expiry, personal confirmation, revocation and correction belong to the exact publication. A correction closes the link and blocks reuse of that run. Reopening an author-withdrawn run creates a new publication. Each anonymous read rebinds the captured model response to the current source and relation revisions and checks the content digest. An outdated release is hidden. An expired or revoked check restores the AI warning. No migration grants a publication or confirmation.

## Joining comparison opinions and reviewed selections (062)

`062_review_opinions` joins `061_selection_editions` and
`058_evidence_opinions` without changing rows. Use complete names to
distinguish this journal from `058_reviewer_checks`. Retaining a graph
or its wording in an advisory comparison never authorizes publication.

## Joining source editions and reviewed readings (061)

`061_selection_editions` joins `060_readings_checks` to `057_selection_sources`.
It does not backfill unknown editions. Use full identifiers for both 057
revisions. Changes to selected or omitted evidence block generation from
the outdated review and remove its public projection. Reassessment creates
a private successor, without copying AI runs, editorial clearance, reviewer
verification or publication. The author can withdraw the previous version.

## Joining selection readings with editorial review (060)

`060_readings_checks` joins `059_checks_corrections` and `056_reading_support`.
Use full migration identifiers. The join changes no rows. The contributor's
citations and support locations belong to the private editorial workflow.
They do not become generated evidence, public fields or an approval. Public
reading rechecks the underlying source and relation revisions before showing
the published wording. Retain the links and verification history before
reverting either branch.

## Joining correction history and reviewer checks (059)

`059_checks_corrections` joins `058_reviewer_checks` and `054_correction_origin`.
Use the full revision identifiers. The unrelated `054_physician_runs`
starts from 052 while `054_correction_origin` follows 053. Neither the join
nor the added correction link changes the status of an editorial decision.

## Reviewer verification for a submitted text (058)

`058_reviewer_checks` follows the join at 057. Each row records a private
document reference, the verifier, the assigned reviewer, the topic and the
exact submitted draft. The immutable draft fixes the wording and its scope.
Identifiers of people and the subject are audit snapshots. Current eligibility
is derived in Python from the live assignment, account and graph joins.
The table does not assign general user permissions.

The review lock serializes verification and editorial decisions. A partial
unique index permits one unrevoked check per draft. Approval locks the check
and binds its unique decision in the same transaction. Withdrawal records
the actor, time and reason on the original check. Expiry and withdrawal
exclude the check on subsequent reads. Old approvals retain their history
and never acquire a check retroactively. Publication and correction remain
separate actions. The references and verifier identities stay in the admin API.

Back up this private history before downgrade. Dropping the table loses
the verification trail. Earlier readers use personal confirmation alone,
so keep them offline if reverting the schema.

## Joining correction drafts and physician publications (057)

Revision `057_merge_drafts_publications` joins `053_finding_drafts` and
`056_physician_publications`. Both histories start at 052. Upgrading
from either branch runs only missing revisions before the join. The join
itself changes no rows, permissions, validation status or table definitions.

## Physician publications (056)

`physician_publications` binds a public UUID and one of four physician entries to an immutable practitioner draft and its clearance. A partial unique index allows one current publication per clearance. Publication, replacement and withdrawal record actors and times. Replacement closes the previous record without reusing its URL. The public reader checks the selected and omitted evidence against the review snapshot each time. It does not expose review comments, private user identifiers, journal entries or unsent edits.

`editorial_decisions.human_confirmed` defaults to false for existing and new decisions. Only an explicit confirmation on an approval of the submitted draft by its assigned independent reviewer counts. This attestation concerns the text and does not establish clinical qualifications. Before downgrading, preserve publication history and human confirmations. Downgrading removes both while retaining the private drafts and editorial actions.

## Private physician preparations (054)

For HAS background recommendations there is no study graph revision. Each completed response uses the existing `long_running_jobs` table with kind `HAS_PREPARATION`, scoped to its user and source. The request records the question, language, selection, source and relation revisions and evidence fingerprint. The result holds the model, prompt digest, original response and checked proposal if available. Generic job retrieval excludes this kind. Only the authenticated preparation endpoint restores the owner's latest checked draft after recomputing the evidence fingerprint. PDF offsets are zero-based, end-exclusive indices within the linked page after collapsing whitespace.

`physician_runs` records each completed model response against one saved graph revision and its owner. It keeps the question, model, prompt digest, original response and exact evidence context, including unselected members of the same claims. An unusable response has no proposal. The owner can recover the latest result for an unchanged selection. The private journal is outside inference and public reading.

`practitioner_drafts.ai_run_id` optionally traces edited wording to its original proposal. Saving verifies the author, graph revision, evidence context and existing clearance. Preserve the journal and links before downgrading to 052.

## Review of corrected fields (060_field_checks)

A nullable JSON column on `research_decisions` records a source check only on new clearances of graphs with field edits. Each recorded check contains the exact prior submitted card text identified by the originating opinion (if any), the displayed source fragments, the acknowledged relation IDs and the independent assessment of each card. The server binds these to the immutable field edits and the review ID by a digest, and recomputes the context before accepting the decision. Actor, time and graph rationale live on the decision. Existing decisions remain unchanged. Downgrading discards these checks.

The original submission must concern the same graph, version and reviewer. A private draft is never included. A returned graph needs no source confirmation. No graph decision creates a card, updates a publication or grants editorial approval.

## Working graph field edits (059)

`research_graph_revisions.field_edits` is a nullable list. A field edit binds a single selected relation to its exact source and relation revisions, server-read qualifier, replacement, rationale, supporting location, timestamp, author, originating review, reviewer, earlier edition and opinion token. New private successors reference their parent. Ordinary selection revisions carry changes only on identical retained pins and editions. Reassessment leaves affected historical readings behind.

`POST /research-graphs/reviews/{review_id}/field-corrections` takes the owner's displayed version and source editions, the revised finding and one qualifier. It locks the review, checks the latest revision opinion, re-reads current evidence and creates a successor using the existing compare-and-swap. It never writes to the shared relation or recomputes claims. The snapshot contains both the field edit and its original evidence. An active verified reviewer must be the same person who authored the opinion. Submission and drafting decisions recheck editions, evidence and opinions. Clearance requires explicit acceptance of all edited relations. The reuse package cannot yet encode these edits and is blocked on those versions. Preserve field edits before downgrade.

## Review comparison opinions (058)

`evidence_opinions` is an append-only advisory journal. Each entry identifies the authorized review, actor, date, old and confirmed source revision IDs, paired old/current relation revision IDs, selection membership and latest submitted card ID if any. Authors and assigned reviewers can inspect the journal. Only the assigned active verified reviewer can append. The opinion and its reason apply to this publication within the submitted selection. The graph and card have separate dispositions. No opinion grants clearance, unblocks an obsolete draft or changes inference.

GET and POST `/research-graphs/reviews/{review_id}/comparisons/{source_id}` require a source with both editions available in the review change set. The write takes a review lock, checks the server-derived boundary against a token including the preceding opinion and rejects stale or incomplete choices. A later assessment creates a separate row. Preserve this table before downgrading. Imported text is compared on demand and is never copied into the journal.

## Selection source editions (057)

`research_graph_revisions.source_versions` is a nullable map from source UUID to confirmed revision UUID. New private graph versions record one edition per pinned source. A submitted review's context supplies its wider boundary, including omitted findings. Legacy unsubmitted selections use the exact editions of attached requests when available. Without either baseline, the service can detect changed finding revisions and missing sources, but does not invent an earlier source edition.

`research_impact.changes_for` compares authorized versions in batches and projects field differences without returning either document body. Visibility of pending and historical cards follows the existing editorial grants. The queue is derived from these records. There is no separate alert or approval table.

`POST /research-graphs/{graph_id}/reassess` requires the owner's current version and the source editions displayed for all changes. The service rechecks the boundary, validates pins, advances the graph by compare-and-swap and leaves affected readings on the predecessor. No grant, card or decision is copied. Preserve the map before a downgrade. Older reviews retain their frozen context.

## Supporting locations (056)

The optional `selection_readings.support` records a contributor's label and an optional block in the same PMC article. The server requires an existing PMCID for a block. The client builds the link from that recorded PMCID. The location is an author annotation and the existence and meaning of the target block still require inspection. The selection version identifies the contributor and date. A new location creates a new revision. Restoring a base revision keeps its original location for the same pin. Preserve these annotations before downgrading.

## Selection readings and card citations (055)

`selection_readings` links a graph revision and selected relation (composite key) to a single answered finding request. The server selects the latest answered proposal owned by the graph author. The exact claim, relation revision, source and field come from the frozen request. Restoring a version carries only the chosen base's links whose complete pins survive. Dropping or replacing a link creates another revision. Scientific claims, weights and evidence directions do not change.

An authorized reader of the graph version can see the proposal and its evidence. Only a participant in the underlying exchange can see its request ID and open that thread. The response and question are never part of the selection payload. Before submission, drafting clearance and each editorial transition the server checks the frozen evidence alongside the full claim boundary. Clearance explicitly covers all attached relations. An attached proposal cannot override a passage conflict.

`practitioner_drafts.citations` is a nullable list of relation and field pairs. Older rows have no citations. Each relation can be cited once per text version in either wording or limitations. Resolve through the draft's clearance, its review, the exact graph revision and the matching selection reading. The proposal remains available even when a writer paraphrases it. These references are editorial assertions of use, not automatic checks of semantic equivalence. Preserve both links and citations before downgrading to 054.

## Correction history (054)

Migration 054 adds a nullable `finding_drafts.based_on_request_id` foreign key to an answered `finding_requests` row. Existing versions remain independent. Only the server can set this link, from the latest answered request by the same author on the same revision. Subsequent saves keep the link. A unique index on the nullable submission `request_id` guarantees a single originating draft version per submission.

The inbox resolves a prior request through the submitted version only when the viewer can already read both requests. Earlier feedback, private draft IDs and intermediate versions stay outside the new request. Preserve the links before downgrading to 053. Deleting the author's private drafts also removes this navigation link while the two requests retain their own evidence snapshots.

## Private correction drafts (053)

`finding_drafts` stores a version per explicit save with the author's ID, creation time, group ID, sequence, target revision, server-resolved evidence including selected field, reason and proposed wording. No recipient is stored. One current version per author and relation revision is enforced by a partial unique index. A group and sequence pair is unique. The author alone can see these versions. Account deletion removes private drafts.

Edits atomically retire the expected version and insert its successor. Archiving retires a version without a request. Submission rechecks the exact stored evidence against the current source, relation and claim, creates the existing private request and links the retired version in one transaction. Competing actions cannot both retire the same version. A deleted reviewer on a sent request never implies draft status. Drafts are outside the evidence and inference models. Preserve all drafts separately before downgrading to 052.

## Reviewed reuse events (052)

`reuse_events` is an append-only sequence per named research review and relation. The server records the actor, time, current evidence snapshot, action, reason and structured proposal. A unique sequence constraint prevents competing actions on the same head. Review access is inherited from the submitted revision. Local actor IDs stay in this journal. The proposal and decision identifiers are external audit references. No scientific relation or private card is edited by a transfer decision. See [reviewed reuse](../product/REVIEWED_REUSE.md).

## Private finding requests (050)

`finding_requests` stores a server-resolved statement, claim, relation and source revisions, optional indexed passage, author, assigned reviewer, reason, optional proposed wording and one dated reply. A partial unique index allows one open request per author and relation revision. The preview fingerprint binds submission to the displayed evidence. Requests grant no access to personal graphs or notes. Only the assigned reviewer may reply. These records are outside inference, editorial clearance and publication. Preserve requests separately before any downgrade to 048.

## Core principles

- entities are context-free
- relations carry meaning
- roles remove ambiguity
- sources provide provenance
- inference is computed, never authored

## Core records

### Practitioner wording

- `practitioner_drafts` stores a proposed wording, question, scope and limitations as an editorial artifact. The foreign key to one `research_decisions` clearance binds every version to a reviewed selection and its full evidence boundary. No wording enters the evidence tables or inference pipeline.
- The graph owner appends a numbered version against the previous draft ID. Submission sets its timestamp once and grants the assigned reviewer access to that exact text. Unsubmitted versions remain private, including after a later version is submitted. The next revision must wait for a decision on any pending submission.
- `editorial_decisions` records one reasoned decision by the assigned reviewer per submitted draft. The review lock serializes saves, submissions and decisions. All three require current evidence and a distinct active verified reviewer. A new draft inherits no approval.
- The inbox shows workflow metadata. Opening a card rechecks the reviewed claim groups, including omissions. Changed evidence leaves prior decisions in history and removes current editorial clearance. This private workflow has no publication endpoint or clinical validation status.

### Research review

- A row in `research_reviews` grants a single named reviewer access to one saved revision, its question and name. The owner submits the current version. The review never grants access to the owner's other revisions. The author and reviewer must be different accounts.
- `research_corrections` links one returned review (`parent_id`, unique) to a fresh review (`review_id`, primary key). The new graph revision keeps the original pins. Its author, timestamp and sequence come from the version and submission. Each private item binds a proposed reading to a selected relation, the original extracted assertion and its checked passage. A ready decision on such a review explicitly accepts its private wording for drafting. No correction is inherited by a separate graph or copied into scientific evidence.
- The evidence boundary records claim, relation, relation revision, source and source revision IDs for the entire selected claim groups, including omitted results. Reads and decisions compare this boundary with current records. The interface displays current evidence and flags drift. These IDs do not archive document text or protect against changes outside those groups.
- One `research_decisions` entry per review records the reviewer, time, reason and either a request for changes or clearance to draft. The reviewer must decide again on any subsequent submission. Changes to the evidence boundary block clearance and leave any past decision as history. No decision validates a clinical recommendation.
- The H0/A0 comparison journal in the pilot deals with a pair of independently frozen extractions. This handoff applies its attributed, append-only decision pattern to a single saved selection without creating a synthetic comparison or a second inference path.

### Private research selections

- `research_graphs` associates a name with one owner and one topic entity. Deleting the owner or topic leaves the selection inaccessible.
- `research_graph_revisions` records the author, timestamp, sequence number, optional parent number (`based_on`) and ordered references to findings. Each reference keeps claim, relation, source and relation revision IDs together, even if the underlying evidence later changes.
- `research_questions` stores append-only private questions on a particular graph revision. Each row records the author, timestamp, wording, shared participant, optional bibliographic focus and two ordered evidence anchors. A unique previous-question link prevents concurrent edits from forking a note. Review access grants never include this table. See [Research questions](RESEARCH_QUESTIONS.md).
- A partial unique index allows at most one current version per graph. Appends conditionally retire the expected current version and insert the next number in one transaction. Reopening an older version changes the parent of the next save and preserves intervening revisions.
- Selections carry no validation status, evidence text or aggregate. The service checks membership against topic inference on write. The reader resolves references against current evidence on reopen and blocks export if a reference cannot be verified.

### Entity

Stable domain object with minimal immutable identity.

Current human-facing state lives in `EntityRevision`.

Key fields:

- `Entity`: `id`, `created_at`
- `EntityRevision`: `entity_id`, `ui_category_id`, `slug`, `summary`, `created_with_llm`, `created_by_user_id`, `created_at`, `is_current`

### EntityTerm

Search and display terms for an entity.

Key fields:

- `entity_id`, `term`, `language`, `display_order`, `is_display_name`, `term_kind`

### EntitySubsumption

"Child is a kind of parent" link between two entities (`chronic-low-back-pain` is a
`low-back-pain`). The child keeps its own relations; readings of the parent may add
them up with a per-child breakdown (see `TODO-graph-consolidation.md`). The hierarchy
is a directed acyclic graph: several parents are allowed, cycles are refused by
`EntitySubsumptionService`. Links are never deleted, only deactivated with who, when
and why; merging an entity moves its links onto the surviving entity (or retires
them when they would become self-links, duplicates or cycles).

Key fields:

- `child_entity_id`, `parent_entity_id`, `origin` (`consolidation` | `manual`),
  `reason`, `created_by_user_id`, `created_at`, `is_active`, `deactivated_at`,
  `deactivated_by_user_id`, `deactivation_reason`
- check constraint: child differs from parent; unique active pair (partial index)


### EntityDecomposition

Reversible split of a compound entity into its head plus a qualifier on its relations
(`abdominal-pain` → `pain`, scope `subgroup.<role>.location = "abdominal"`;
`app/services/entity_decomposition_service.py`). The compound is marked merged, its
current revision deactivated, its role rows moved onto the head and its is-a links
repointed. Unlike a merge it creates no `EntityMergeRecord` and no term on the head, so
extraction never resolves the compound's name to the head without the qualifier.
`outcome_measure` qualifiers go to the plain `outcome_measure` scope key and never
overwrite an existing value. A split that would lose information (head already in the
same role, subgroup key already set) is refused as a whole. `scripts/undo_consolidation.py`
undoes a run exactly.


### EntityMergeRecord (undo data)

Since migration 034 every merge (`EntityMergeService.merge_entities`) also records what is
needed to undo it: `source_revision_id`, `moved_role_ids`, `removed_roles` (source role rows
deleted because the target already held that role in the revision), `added_term_id`,
`links_before` (is-a links repointed), `run_label`, `reason`, and `undone_at` /
`undone_by_user_id` / `undo_note`. `EntityMergeService.undo_merge` restores them;
`scripts/undo_consolidation.py --run <label>` undoes all merges of a run. Older records
have these columns empty and cannot be undone. Undone records are ignored by extraction
(`resolve_entity_id`) and by moved-slug redirects.

Key fields:

- `source_entity_id`, `target_entity_id`, `source_slug`, `target_slug`,
  `source_revision_id` (restored on undo), `qualifier_key`, `qualifier_value`
- `moved_roles` (JSON: role row, relation revision, role type, scope key written),
  `links_before` (JSON: is-a links touching the source before the split)
- `run_label` (one consolidation run), `reason`, `created_by_user_id`, `created_at`,
  `undone_at`, `undone_by_user_id`, `undo_note`

### Source

Documentary source from which relations originate.

Current source metadata lives in `SourceRevision`.

Key fields:

- `Source`: `id`, `created_at`
- `SourceRevision`: `source_id`, `kind`, `title`, `authors`, `year`, `origin`, `url`, `trust_level`, `summary`, `metadata`, `created_with_llm`, `created_by_user_id`, `created_at`, `is_current`

### Relation

A single source-grounded relation made by one source.

Current relation state lives in `RelationRevision`.

Key fields:

- `Relation`: `id`, `source_id`, `created_at`
- `RelationRevision`: `relation_id`, `kind`, `direction`, `confidence`, `scope`, `notes`, `created_with_llm`, `created_by_user_id`, `created_at`, `is_current`

### RelationRoleRevision

Defines how entities participate in a relation revision.

Key fields:

- `relation_revision_id`, `entity_id`, `role_type`, `weight`, `coverage`

### UiCategory

Display-oriented grouping for entities.

Key fields:

- `slug`, `labels`, `description`, `order`

### User

Authentication and provenance actor.

Key fields:

- `id`, `email`, `hashed_password`, `is_active`, `is_superuser`, `created_at`

### Isolated workbench records

[Migration 036](../../backend/alembic/versions/036_workbench_projects.py) introduces six
tables outside the active graph. The only external references are to users. The
[project service](../../backend/app/services/workbench_project.py) checks current
membership in a fresh transaction before reading or writing any arm.

| Table | Ownership and identity |
| --- | --- |
| `work_projects` | One immutable run per UUID. The manifest embeds a versioned domain, selected document representations, anchors, page and visual checklist, input versions and spending limit. |
| `work_members` | One role per project and account. A revocation timestamp disables access. |
| `work_editions` | Append a full typed submission under project, arm and sequence number. External import IDs are unique within each arm. |
| `work_revisions` | First appearance and digest of each imported assertion revision, linked to its edition and predecessor in the same project and arm. |
| `work_freezes` | One server snapshot UUID per project and arm, bound to an immutable edition and the manifest through a digest. |
| `work_events` | Access denials, reveal outcomes, revocations and disclosure reports. |

PostgreSQL triggers protect history against row updates and deletes while allowing
account deletion to clear actor references. Project membership remains revocable.
The service serializes changes with a project row lock. Document bytes, trusted identity
and permissions are separate concerns. Embedded text and original creator fields are
submitted evidence. The authenticated actor and time record who actually submitted it.

[Migration 037](../../backend/alembic/versions/037_workbench_extraction.py) adds
three append-only records for worker extraction. Each attempt belongs to one project.

| Table | Ownership and identity |
| --- | --- |
| `work_attempts` | Unique project, request key and attempt number. Stores the exact request, rate snapshot, worker, retry reason and maximum reserved amount before dispatch. |
| `work_receipts` | At most one per attempt. Stores the original UTF-8 response bytes when received, validation outcome and optional reported token counts. |
| `work_charges` | At most one per receipt. Stores billed tokens, amount, provider or confirmation reference and settling actor. |

Use the charge when present, otherwise the full reservation, including for attempts
without a receipt. Integer amounts are in billionths of a US dollar. Rolling back 037
discards the extraction ledger, including unresolved reservations, and retains 036
projects and editions. Never resume paid work against a discarded ledger.

[Migration 038](../../backend/alembic/versions/038_workbench_policies.py) adds
`work_policies`, keyed by frozen snapshot UUID and positive round number. Each
append stores the complete policy, calculation version, revision assessments,
source withdrawals, input digest, reviewer and timestamp. The preceding round
is retained. Each round writes H0 and A0 under the same project lock. Derived
scores are recomputed. Downgrading 038 loses these decisions and preserves
the frozen drafts and extraction ledger.

[Migration 039](../../backend/alembic/versions/039_workbench_reviews.py) adds
`work_reviews` for H1. Each row is scoped to a project and keyed by the frozen
comparison digest and a positive sequence number. Operation IDs are unique per
comparison. The payload records the command, predecessor and before/after states.
The server records the actor, time and payload digest. The existing PostgreSQL
history trigger protects prior events. A reversal appends another row. Downgrading
039 discards H1 history and preserves the earlier snapshots and policy rounds.

Downgrading through 036 removes **all** workbench history and leaves the graph tables intact.
Rehearse downgrade on a disposable database only. Disabling access requires no downgrade.

## Revision model

Mutable domain objects use a base-table plus revision-table pattern.

Rules:

- base tables hold stable identity
- revision tables hold mutable state
- only one revision is current for a given base record
- historical revisions remain queryable
- provenance is preserved with `created_by_user_id` when available
- user deletion should not destroy historical provenance records

## Provenance rules

- every relation references exactly one source
- no relation exists without provenance
- created-with-LLM metadata is descriptive, not authoritative
- computed outputs never replace source-grounded relations

## Relation semantics

- a relation stores what a source states, not what the system believes
- confidence reflects source assertion strength, not system truth
- roles are mandatory because relations carry meaning through role assignment
- revising a relation creates a new full relation snapshot, including roles

## Inference rules

- inference is derived from stored relations
- computed outputs are disposable and recomputable
- no consensus is stored as authoritative fact
- uncertainty must remain explicit

## Inference outputs

Claim inferences are not stored: they are computed on read from the current relations
(see `docs/architecture/COMPUTED_RELATIONS.md`). Each claim has a deterministic `claim_id`
(hash of the relation kind and the entities in its key roles), so identical claims get the
same id across requests.

## Important constraints

- `Relation.source_id` is required
- only one current revision is allowed per base record
- revision provenance foreign keys should use `SET NULL` on user delete
- `trust_level`, `confidence`, and `uncertainty` are bounded numeric values
- category slugs and user emails are unique
- entity terms are unique per entity, term, and language
- an entity is never a kind of itself, and at most one active link exists per
  (child, parent)

## Design guardrails

- do not store human-authored synthesis as fact
- do not let LLM output become authoritative
- do not encode multi-entity relation assertions as simple attributes
- do not bypass revision history for mutable records

# Canonical Logical Data Model

This document defines the logical model and invariants that matter for implementation decisions.

It is intentionally concise. Use models, schemas, and migrations for executable detail.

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

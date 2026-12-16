# From one question to four views and Neo4j

[Workbench overview](README.md) · [Evidence model](model-and-evidence.md) · [UI conventions](../UX.md)

**Proposed behavior.** An expert should be able to answer a narrow question, challenge a connection, and take that exact selection to another tool. The example below describes what a document says. It accepts no patient data and makes no individual decision.

## One selection, four readings

Start from search, an entity, or a claim. Offer a question template, a subject, a predicate or goal, and optional constraints such as outcome, comparator, population, or protocol. Show the resolved terms and let the reader correct ambiguity. P0 uses structured controls and curated examples. It requires no LLM to explore, compare, or export.

The [HAS pathway, page 6](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6) supplies an orientation example. R17, R18 and R19 are local example identifiers. Show this example in the expert workspace with its draft status. An unverified grade cannot pass a strict policy that requires grading.

```mermaid
flowchart TD
    A["Refractory pain despite appropriate first-level care"] -->|Physician may refer| B{"R17 · OR, depending on pain type"}
    B --> C["Local chronic pain service"]
    B --> D["Hospital specialty service"]
    C --> E["R19 · Request form"]
    D --> F["R18 · Liaison letter"]
```

A reader should see two alternatives and which document belongs to each. In particular, R18 attaches only to the specialty service. Keep the condition, permission and choice visible even when the paperwork is collapsed.

| Reading | First screen | On demand |
| --- | --- | --- |
| Domain card | Question, scope, answer, alternatives, exceptions, draft or review status, source date and grade | Open “Why?” for the decision, compatible evidence and conflicts. The next action opens the anchored passage. |
| Pathway | Entry conditions, optional versus mandatory actions, explicit AND / OR / NOT, ordering and exceptions | Expand an option to see its prerequisites and next steps. Mark an undocumented branch as unknown. Link back to a visited step on cycles. |
| Hypergraph | Enclose participants in a selected assertion. Label its predicate, ID, role at each node and internal logical groups. | Select its border or list row to inspect original wording, normalized roles, extraction record, review history and source. |
| Consensus | Short directed captions, context, evidence state, distinct source count and disagreements | Inspect contributing and excluded evidence where authorized, then switch to individual assertions. Offer the exact compressed selection for export. |

A recommendation carries its issuer and modality. R17 reads “may refer · one source”. A scientific finding can show disagreement among sources. An expert accepting a draft changes the review record. Keep these three meanings distinct in legends, filters and exports.

## Interaction and accessibility

**P0.** Open at one hop, initially targeting at most eight concepts and three complete assertions. Offer “Show N more” with up to three additional assertions at a time, collapse, pin, refocus and back. Keep shared or pinned nodes and preserve local positions. Above twenty concepts, invite refocusing or use the ordered list. If one assertion exceeds the budget, show it intact in the list. These thresholds are usability hypotheses.

Switching tabs preserves selection, focus and open evidence. A correction in [review](review-and-evaluation.md) appends an H1 revision with a reason. H0 and A0 stay frozen. Dragging, filtering or pinning only changes presentation or selection. Flag a stale view and offer an explicit refresh when its source or review revision changes. Preserve the prior snapshot for authorized audit.

Use React, existing theme components, typed clients and native SVG. Render one contour by default and at most two during comparison. Test member rectangles for full enclosure and non-members for disjointness after layout, resize and translation. When a contour is ambiguous, display an explicit relation node with labeled role links and explain the change. [Empirical work on set visualization](https://www.repository.cam.ac.uk/items/d05d42bc-7dce-483b-9e86-b47c9099467e) documents misleading membership.

Every action must work from a keyboard and from the equivalent hierarchical list, including export and evidence navigation. Restore focus after collapse. On narrow screens default to the list, use 44 px touch targets, reserve the right drawer for filters and avoid hover-only details. Test English and French, both themes, and labels independent of color. Distinguish loading, partial data, failures, no eligible evidence and a hidden selection.

**P1.** Save and reopen named work graphs with access checks, restore layouts across sessions and expand export scope to selected entities or a full authorized reference set. Preview counts and boundaries first.

## Projection contract

The backend resolves a typed view request. Its inputs include `snapshot_id`, `profile_id`, policy and rule versions, normalized question, output locale, filters, focus and expanded or pinned IDs. Derive `projection_id` from canonicalized semantic inputs, effective visibility scope and the selected revision IDs. Exclude tab, zoom and coordinates. Check current access on every read and export. Discard out-of-order responses.

Return one selection with stable node and relationship IDs, assertion references, role groups, scope, ordered continuations, eligibility explanations and the server-computed compact graph. The client lays out the response. The exporter consumes the same compact graph. If an expired projection cannot be recovered exactly, request a refresh.

1. Apply eligibility and dependency rules before computing agreement. Changing a profile invalidates derived results. Folding a branch never changes an agreement score or hides a conflict warning on a retained claim.
2. Use compatible evidence groups from the [model](model-and-evidence.md). Keep comparator, outcome, population, protocol, units and time window distinctions. Two materials tested at different temperatures must stay separate. Preserve neutral, opposing, unknown and insufficient evidence separately.
3. Project a direct link only when the domain permits that role pair and the caption preserves meaning. Encode indispensable logic with an explicit choice or statement node and role links, following [Neo4j intermediary modeling](https://neo4j.com/docs/getting-started/data-modeling/modeling-designs/). Never infer links among every participant pair. Keep nested detail in the audit record.
4. Include essential qualifications in the selected graph. If a hidden exception changes a claim, withhold the dependent claim and show the reason. Count omitted optional branches. An export must never silently broaden scope.

## Portable Neo4j package

The export preview states the question, profile, snapshot, language, counts, omissions and review status. Keep simulated provenance visible in the package. Target a pinned, documented Neo4j Community version in an isolated test database. PostgreSQL remains authoritative. No runtime graph database, APOC or new application dependency is required.

| ZIP member | Contract |
| --- | --- |
| `manifest.json` | Schema version, selection inputs, versioned rules, stable projection ID, counts and SHA-256 checksums of payload files |
| `nodes.csv` | `:HGNode` with `projection_id`, `id`, `kind`, `name`, optional `operator` and `audit_ref` |
| `relationships.csv` | `:HG_LINK` with `projection_id`, `id`, `from_id`, `to_id`, `predicate`, `caption`, scope, modality, state, disagreement counts, source IDs, audit reference and revision URL |
| `sources.csv`, `audit.json` | Bibliographic index and permitted trace per `audit_ref`, covering assertion IDs, groups, derivation, review, citations and locations. Keep restricted text and credentials out. |
| `import.cypher`, `verify.cypher`, `examples.cypher` | Repeatable import, integrity checks and queries for a neighborhood, conflicts and source references |
| `README.md`, `hyphagraph.grass` | Local import steps, glossary, limitations and [Browser style](https://neo4j.com/docs/browser/operations/browser-styling/) using node names and relationship captions |

Use UTF-8 CSV with quoted fields. Define machine-readable captions separately from localized display text. Scope each package by locale when localized labels differ, so repeated imports never overwrite another language. Convert counts explicitly. Encode controlled source IDs with a reserved separator and split into homogeneous lists without nulls. Store complex objects in the audit sidecar per [property restrictions](https://neo4j.com/docs/cypher-manual/current/values-and-types/property-structural-constructed/). Use fixed Cypher templates and treat every label from a document as data.

Document the [server import directory](https://neo4j.com/docs/cypher-manual/current/clauses/load-csv/) and [Cypher Shell](https://neo4j.com/docs/operations-manual/current/cypher-shell/) commands. Validate IDs, references and endpoints before loading. Enforce [composite uniqueness](https://neo4j.com/docs/cypher-manual/current/schema/constraints/create-constraints/) on `(projection_id, id)` independently for nodes and links. [MERGE](https://neo4j.com/docs/cypher-manual/current/clauses/merge/) nodes by key, then match both endpoints within the projection before merging links by key. Verify counts and exact IDs afterward, since a missing endpoint can silently skip a row. Changed selections coexist under distinct projection IDs.

Example query with parameters supplied by the package for a selected choice node.

```cypher
MATCH (a:HGNode {projection_id: $projection_id, id: $focus_id})
      -[r:HG_LINK {projection_id: $projection_id}]->
      (b:HGNode {projection_id: $projection_id})
RETURN a, r, b, r.caption, r.source_ids, r.audit_ref
```

## Acceptance cases

| Case | Observable result |
| --- | --- |
| V01 | The four views retain R17, “may”, OR and the appropriate documents. R18 cannot attach to the other option. |
| V02 | Opening, pinning and collapsing shared branches preserves selection and source counts. Back restores focus. |
| V03 | Overlap, long labels and resize preserve membership or trigger the labeled relation node. |
| V04 | Keyboard and mobile readers can reach the source in two actions and return without losing context. |
| V05 | Distinct contexts stay separate. A conflicting finding remains visible. Approval creates no new scientific vote. |
| V06 | A stricter profile removes ineligible contributions across UI, history navigation, cache and export. Stale responses cannot restore them. |
| V07 | Unzip and import twice. IDs, counts, conditions, captions and source links match the compact view. A changed projection leaves the first intact. |
| V08 | Reject a corrupt checksum, orphan endpoint or unauthorized projection. A source containing quotes, accents or line breaks round-trips safely. |

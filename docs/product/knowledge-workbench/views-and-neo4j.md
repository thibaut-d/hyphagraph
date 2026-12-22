# From one question to four views and Neo4j

[Workbench overview](README.md) · [Evidence model](model-and-evidence.md) · [UI conventions](../UX.md)

**Proposed behavior.** An expert should be able to answer a narrow question, challenge a connection, and take that exact selection to another tool. The example below describes what a document says. It accepts no patient data and makes no individual decision.

## One selection, four readings

Start from search, an entity, or a claim. Offer a question template, a subject, a predicate or goal, and optional constraints such as outcome, comparator, population, or protocol. Show the resolved terms and let the reader correct ambiguity. P0 uses structured controls and curated examples. It requires no LLM to explore, compare, or export.

The [HAS pathway, page 6](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6) supplies an orientation example. R17, R18 and R19 are local example identifiers. Keep the draft status visible in both reading modes and the workspace. An unverified grade cannot pass a strict policy that requires grading.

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

Use React, existing theme components, typed clients and native SVG. Default to one contour except for a [shared two-option pathway](design.md#shared-participants-in-a-two-option-pathway). In that layout the parent and up to two visible attachments can be drawn together. The parent intersects each child only at its own option. The two children must remain disjoint. Limit comparison to two contours. Test member rectangles for full enclosure and non-members for disjointness after layout, resize and translation. When a contour is ambiguous, display explicit roles in a list or as labeled links and explain the change. [Empirical work on set visualization](https://www.repository.cam.ac.uk/items/d05d42bc-7dce-483b-9e86-b47c9099467e) documents misleading membership.

Every action must work from a keyboard and from the equivalent hierarchical list, including export and evidence navigation. Restore focus after collapse. On narrow screens default to the list, use 44 px touch targets, reserve the right drawer for filters and avoid hover-only details. Test English and French, both themes, and labels independent of color. Distinguish loading, partial data, failures, no eligible evidence and a hidden selection.

**P1.** Save and reopen named work graphs with access checks, restore layouts across sessions and expand export scope to selected entities or a full authorized reference set. Preview counts and boundaries first.

### Outcome branches in the local prototype

The acupuncture Summary is a compact tree over a multigraph. Expand an outcome to read the individual result links and inspect the original passage or hyperrelation. A shared document count is a count of distinct reviews for that branch. Bibliographic overlap never supplies an extra vote. An explicit scope change keeps the comparison context and all parallel estimates for that branch. The JSON and Cypher previews use the same node and link IDs. See [the coverage rules](engineering.md#multiple-outcomes-in-a-shared-comparison). A local download does not demonstrate import into Neo4j.

## Projection contract

The [R17 selection cases](handoff.md#observable-examples) make the distinction between folded details and held assertions testable. Their IDs describe the local simulation.

The backend resolves a typed view request. Its inputs include `snapshot_id`, `evidence_scope`, policy and rule versions, normalized question, output locale, filters, focus and expanded or pinned IDs. Derive `projection_id` from canonicalized semantic inputs, effective visibility scope and the selected revision IDs. Exclude reading mode, tab, zoom and coordinates. All readers can move between Practitioner and Researcher without signing in or losing focus. Check current access on every read and export. Discard out-of-order responses.

Return one selection with stable node and relationship IDs, assertion references, role groups, scope, ordered continuations, eligibility explanations and the server-computed compact graph. The client lays out the response. The exporter consumes the same compact graph. If an expired projection cannot be recovered exactly, request a refresh.

1. Apply eligibility and dependency rules before computing agreement. Changing the evidence filter invalidates derived results. Folding a branch never changes an agreement score or hides a conflict warning on a retained claim.
2. Use compatible evidence groups from the [model](model-and-evidence.md). Keep comparator, outcome, population, protocol, units and time window distinctions. Two materials tested at different temperatures must stay separate. Preserve neutral, opposing, unknown and insufficient evidence separately.
3. Project a direct link only when the domain permits that role pair and the caption preserves meaning. Encode indispensable logic with an explicit choice or statement node and role links, following [Neo4j intermediary modeling](https://neo4j.com/docs/getting-started/data-modeling/modeling-designs/). Never infer links among every participant pair. Keep nested detail in the audit record.
4. Include essential qualifications in the selected graph. If a hidden exception changes a claim, withhold the dependent claim and show the reason. Count omitted optional branches. An export must never silently broaden scope.

## Portable Neo4j package

### Design study differences

The [local study](design.md) previews the active selection and downloads standalone Cypher or JSON. It uses fixed Cypher map keys and escaped string data from controlled fixtures. The compact view retains required branches together. Optional detail checkboxes immediately change the displayed selection. Pins prevent hiding a selected detail. A hidden detail can share an assertion with a retained node, so its node ID belongs in the omission list while the reference remains intact. The UI offers an ordered list first below 900 px. The inspector uses a dialog to reserve the right drawer for filters.

The [isolated KW-10 API](engineering.md#kw-10-isolated-neo4j-interchange) exports
the R17 documentary selection as a ZIP. The compact choice carries both prerequisite
and option logic. Folded optional documents and policy omissions are distinct.
Each edge links to the source IDs and its own revision in the package audit index.
The [import test](../../../backend/tests/test_workbench_neo4j.py) checks two
coexisting selections against the test API. The browser's standalone downloads
remain illustrative. A broader consensus export will also need per-finding
directions and de-duplicated source groups. Repeated links to the same issuer
never imply independent votes.

### Predict the local file contents

The [export preview](design.md#inspect-a-portable-selection--des-35) uses one in-memory projection. The selected outcome and optional details update that projection and the visible graph together. Each revision has its own locator even when several share a publication. Article counts refer to distinct documentary sources. Links to the primary studies listed within a review do not add graph nodes or votes.

| Contents | Cypher | JSON | JSON with evidence index |
| --- | --- | --- | --- |
| Nodes, relationships, exact endpoints, citations and reference IDs | Yes | Yes | Yes |
| Manifest, omission IDs and reference index with assertion locators | No | Yes | Yes |
| Assertion records, eligibility reasons, methods, extraction reliability, available weights and trial mappings | No | No | Yes |
| Simulated review log | No | No | Optional and initially off |
| Reviewer names, comments, edited text, original drafts and proposed brief | No | No | No |

The JSON manifest distinguishes `other_findings` from `folded_details`. A folded detail may still have a retained assertion as in F6. An omitted outcome is absent from the relationships, references and audit, even when a selected finding cites the same publication. A duplicate such as T2 remains identifiable at zero weight in the evidence index.

In the acupuncture follow-up branch the two context links and two distinct outcome links connect four nodes. Only AC7 and AC8 contribute to the two publication records. Seven omitted IDs remain in the JSON manifest. French national guidance and the private clinical draft remain outside this scientific projection. In the complete selection there are nine nodes, eleven relationships and three documentary sources. Neither projection pools or converts estimates.

### Target technical package

The export preview states the question, evidence scope, snapshot, language, counts, omissions and review status. Keep simulated provenance visible in the package. Target a pinned, documented Neo4j Community version in an isolated test database. PostgreSQL remains authoritative. No runtime graph database, APOC or new application dependency is required.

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

## Comparing measurements under different protocols

The [image benchmark](sources-and-decisions.md#image-classification-benchmark) shares one selection across the two reading modes. On the compact graph, the two ordered model nodes point to the selected metric. Each outgoing edge describes one protocol and identifies its source, values, units and direction of preference. A model pair can have opposite rankings on different hardware. No edge declares a universal winner.

The time comparison has five nodes, four links and one publication. Changing the focus from B1 to B2 leaves this projection unchanged. Selecting accuracy instead gives seven nodes, six links and four documents. Its shared links reference B4 through B7. Every result edge references just its own observation. B4 is cited from prior work. B6 and B7 are separate files from one registry. Preserve missing batch sizes and model versions as absent fields. The JSON manifest lists the out-of-scope observations. Neither format includes any reader-supplied rate or estimated bill.

## Acceptance cases

| Case | Observable result |
| --- | --- |
| V01 | The four views retain R17, “may”, OR and the appropriate documents. R18 cannot attach to the other option. |
| V02 | Opening, pinning and collapsing shared branches preserves selection and source counts. Back restores focus. |
| V03 | Overlap, long labels and resize preserve membership or trigger the labeled relation node. |
| V04 | Keyboard and mobile readers can reach the source in two actions and return without losing context. |
| V05 | Distinct contexts stay separate. A conflicting finding remains visible. Approval creates no new scientific vote. |
| V06 | A stricter evidence filter removes ineligible contributions across UI, history navigation, cache and export. Stale responses cannot restore them. |
| V07 | Unzip and import twice. IDs, counts, conditions, captions and source links match the compact view. A changed projection leaves the first intact. |
| V08 | Reject a corrupt checksum, orphan endpoint or unauthorized projection. A source containing quotes, accents or line breaks round-trips safely. |

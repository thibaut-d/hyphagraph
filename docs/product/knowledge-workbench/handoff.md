# DES-96 · One question across the workbench

[Prototype](design.md) · [Engineering responsibilities](engineering.md#proposed-typed-operations) · [Technical backlog](../../../TODO.md#knowledge-workbench)

**Question.** How does the French HAS pathway describe access to specialist advice for chronic pain? Follow the local example R17 from Home to an exported selection. Both reading modes use the same material. A separate exercise compares two drafts about it.

**Boundary.** The [JSON example](../../../frontend/src/workbench/__tests__/fixtures/referral.json) and [contract tests](../../../frontend/src/workbench/__tests__/referralContract.test.ts) describe a public simulation. The example combines inputs and expected results so a future implementation can replay it. No client should request that file as an API response. No authenticated operation, clinical approval, extraction job or Neo4j import is demonstrated here.

## What to keep

Paths below are relative to [the workbench](../../../frontend/src/workbench/) unless linked separately. Reuse the controls and interaction patterns. Each service must decide what data a caller can see.

| Task | Reusable owner | Current shortcut and required replacement |
| --- | --- | --- |
| Find a question | [WorkbenchView](../../../frontend/src/views/WorkbenchView.tsx), `QuestionHome`, `QuestionActions`, `Task` and the shared request states | `WorkbenchProvider.load()` gives the browser a complete `Corpus`. Search authorized summaries first. Resolve one selection on entry. A local search hit, role label or menu item grants no access. |
| Read a card or pathway | `Reading`, `PathwayLead`, `ReadingContext`, `Citation` in `Provenance` | `Question` combines locale keys, educational context, branches and assertions. The first array element currently acts as the root. Supply an explicit root revision, conditions, ordered continuations, issuer, source language and limits. Resolve supporting copy against its own citations. |
| Inspect or filter | `Policies`, `PolicyList` and `Audit`, shared `FilterDrawer` and status badges | `eligible()` reads fixture decisions. `evidenceFor()` looks up a local ID. Resolve eligibility and dependencies before grouping on the server. Fetch permitted evidence by projection and revision. |
| Explore the graph | `Graphs`, `sharedChoice`, `outlinesFor`, accessible list and selection controls | `project()` also constructs topology and uses locale keys for some IDs. Consume authoritative nodes, edges and explicit participant groups. Keep geometry, text wrapping and the list fallback local. A shared node can belong to two groups. |
| Compare and correct | `Review`, `DecisionEditor`, `History`, `EditorialWorkspace` and the independent task entry points | The introductory comparison mixes referral and screening in `Corpus.pairs`. Its reveal control hides data already in memory. Load independent arms separately. Bind decisions to frozen comparison IDs and an H1 predecessor. A personal checklist is local progress. |
| Export | `ExportDialog`, `ExportSelection`, `ExportEvidence` | `packageFor()` builds a demonstration package and `prepareFile()` serializes it. Retain the preview. The server must reproduce the exact authorized selection and check its currency again on download. |

Keep `ClinicalBrief`, `ReviewResults` and `ReviewGraph` for questions with comparable study results. `MeasurementView` is for paired observations. The pathway does not require either data shape. Preserve the [outcome and protocol distinctions](engineering.md#publication-identity-and-quantitative-evidence) when extending the contract. Do not invent a vote, weight, effect size or agreement score for R17.

## One selection, separate operations

The following operations describe proposed data boundaries. Route names remain open. All requests use the [shared client](../../../frontend/src/api/client.tsx) and [error envelope](../../development/CODE_GUIDE.md#error-response-contract). The authenticated service resolves project membership and permissions on every read, write and download. A caller cannot assert its own effective visibility.

| Operation | Minimum request | Required result and failure behavior |
| --- | --- | --- |
| Resolve | Project, snapshot, normalized question or question ID, domain, dictionary, policy and rule versions, evidence scope, locale, filters, focus, expanded, pinned and selected IDs | A projection ID, effective versions and scope, resolved focus, root revision, status, permitted assertions, groups, compact graph, reasons and omissions. Return an explicit empty state if no root survives. Reject foreign IDs. Discard responses from an earlier request or access context. |
| Inspect | Project, projection ID, assertion revision and optional anchor ID | Document revision, issuer, jurisdiction, original language, locator, verification and coverage state, permitted excerpt and applicable derivation and decision references. Distinguish missing, abridged, withdrawn and restricted material. Revoked access must not expose the old text. |
| Compare | Project, frozen H0 and A0 snapshot IDs, authorized reference and checklist scope, dictionary and policy versions | A separately authorized comparison ID with alignments and coverage gaps. Before release, the H0 browser must have no A0, R, derived counts or clues in caches. Missing independent coverage leaves an unknown gap status. |
| Record a decision | Comparison, alignment, H1 ID, expected predecessor, action, reason, checked anchor IDs and idempotency key | The server records actor and time, appends the event and returns the new revision. Undo references the earlier event. Reject stale or cross-project writes. Never update H0, A0, R, an active graph or a published card in place. |
| Export | Project, projection ID, format, permitted audit options and optional authorized decision index | Manifest and immutable payload for that projection only. Refuse an empty, stale, withdrawn or unauthorized selection. Return a refresh action if it cannot be reconstructed. A review archive needs separate permission. |

The semantic key includes the effective visibility scope and selected revisions. Exclude tab, reading mode, zoom, layout and device. A locale change can change the serialized labels and package identity. It leaves the original source language intact. Reset dependent selections, history and pending responses on a scope or access change. A pin cannot restore an ineligible record.

### What the projection must distinguish

Use separate identifiers for a visual element, an assertion, its immutable revision, an option within that revision and a document anchor. The example uses short IDs. Its `R18` tile and `R18` assertion happen to share a string. Join them through the explicit revision reference. The demo exporter creates labels such as `R18-1` from local IDs. Only the server can assign real revisions.

| Field | Values and invariant |
| --- | --- |
| `state` | `ready` carries a root and a graph. `empty` carries no answer, focus, evidence payload or export handle. `partial` requires a newly computed safe subset or a reason for withholding the answer. Loading, permission denial and transport failure are separate UI states. |
| `eligibility[]` | Per permitted revision, return `include`, `hold` or `exclude` with a policy version and reason. A hold can be explained without disclosing the underlying text. |
| `omissions[]` | Per authorized item, distinguish a folded node, another selected outcome, a policy decision and a blocked dependency. Keep the affected record type and ID. Never reveal hidden arm IDs. |
| `evidence[]` | Keep method quality, outcome certainty, recommendation strength, agreement, extraction verification and human review separate. Unknown, unverified and inapplicable have distinct meanings. |
| `groups[]` and `links[]` | Identify the owning revision, participants and roles, guard operator, option and dependency. Preserve order explicitly for ordered steps. The order of serialized edges carries no clinical meaning. |

In [WorkbenchView](../../../frontend/src/views/WorkbenchView.tsx) the documentary card uses `allEvidence`. Evidence remembers its own analysis filter. At a fixed scope, changing the presentation leaves the selection unchanged. When the effective scope changes, resolve that scope separately. A strict empty result must never reuse the broader card as an analysis or export. In production, the card also requires its own edition and release status.

### Follow the identifiers

1. Search for `R17`. The prototype resolves the `referral` question in `Pain-18A` using policy `pilot.2`. These IDs are local. The JSON uses `demo-pathway` and an illustrative document revision to show where project and version boundaries belong.
2. Keep the [source semantics](model-and-evidence.md#three-linked-assertions). R17-1 is a permission with two prerequisites and a choice. The `specialist` option maps to the `hospital` tile and R18-1. The `sdc` option maps to `local` and R19-1. The compact choice node is a visual intermediary. Do not count it as evidence.
3. Inspect the two passage IDs from the manual source tray. The first covers the prerequisites and modality. The second abbreviates the destinations and documents. The reader also shows short excerpts. A page URL and shared issuer cannot establish exact offsets. Supply an immutable document digest and verify the full text, including the association of each document with its branch, before accepting an anchor.
4. Switch reading modes and then pin R18 and fold both optional details. The letter stays attached to the hospital. Both destinations remain. A folded detail is eligible and can be reopened. A held assertion requires an eligibility change. Neither action changes the source.
5. In the separate comparison example, H0 has the local option while A0 also has the hospital option. R17 is partial. Accept and undo the proposed change. Both events remain in H1. The reader still sees the documentary draft. The independent R-only omission in the introductory exercise belongs to the screening example, outside this selection.
6. Preview the [compact selection](views-and-neo4j.md#projection-contract). A JSON decision index requires explicit opt-in and an eligible selected assertion. Exclude private actor, reason and before/after text. Verify counts, exact endpoints and ownership. A later H1 projection would need its own ID and authorization.

### Observable examples

The JSON contains one expected edge list and four cases. Each edge carries the revision that owns it. The tests compare the existing graph and export against the expected selection in both languages.

| Input | Visible revisions | Nodes / links | Reason outside the selection |
| --- | --- | --- | --- |
| Expanded | R17-1, R18-1, R19-1 | 7 / 6 | None |
| R18 pinned, details folded | R17-1, R18-1 | 6 / 5 | R19 folded |
| Both details folded | R17-1 | 5 / 4 | R18 and R19 folded |
| Approved only, R18 pinned | None | 0 / 0 | All three held under the fixture policy. No clinical conclusion follows. |

The last row tests an empty local projection and the absence of exportable content. The service must distinguish a hold from exclusion and a user fold per item, including when several reasons occur together. The current manifest has only one omission category per package. A restricted response may disclose a reason only where authorized.

## Technical dependencies

Follow the [live KW tasks](../../../TODO.md#knowledge-workbench) for implementation status. The arrows below describe prerequisites. They do not authorize any technical phase.

| Milestone in this question | Dependencies | Proof still needed |
| --- | --- | --- |
| Freeze admissible input | KW-01 → 02 → 03 | Legacy regression baseline, versioned domain and guards, verified passage ownership, isolated project and no cross-arm reads or active writes. |
| Return an authorized reading | KW-04 (02, 03) and 05 (02, 03) → 07 | Isolated extraction or replay, eligibility before grouping, independent policy explanations, projected pathway and permitted passage in two actions. |
| Inspect and export the same graph | KW-07 → 08, then 07 and 08 → 10 | Membership under resizing, accessible fallback, verified payload and two isolated Neo4j imports. |
| Compare, correct and undo | KW-03 and 05 → 06, then 06 and 07 → 09 | Double freeze, independent omission checks, immutable inputs, reasoned correction and reversal, stale editor rejection. |
| Evaluate the complete loop | KW-04, 05 and 09 → 11, then 08–11 → 12 | Separately approved budget, measured extraction, failure and replay tests, all [model](model-and-evidence.md#acceptance-examples), [view](views-and-neo4j.md#acceptance-cases) and [review](review-and-evaluation.md) cases. |

KW-13–16 cover later extensions. No local notification, publication, assignment or personal checklist demonstrates those services. Real first-time observations remain tracked separately under DES-95.

## Replay locally

From `backend/` with the [isolated test environment](CODEX.md#kw-01-exit-criteria), run the [draft checks](../../../backend/tests/test_workbench_contracts.py).

```sh
uv run pytest -q tests/test_workbench_contracts.py
```

The Python checks mirror the local R17–R19 roles, conditions and branch bindings using namespaced IDs and synthetic English passages. Their offsets and digests belong to the simulation. The [HAS source on page 6](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6) describes the two destinations and corresponding documents. The three IDs are local to the example. Neither fixture claims complete coverage of the page.

From `frontend/` with the repository's existing development dependencies, run the independent reader check.

```sh
npm test -- src/workbench/__tests__/referralContract.test.ts
```

The test uses the public mock provider and the reader's existing functions. It checks topology, references, policy, bilingual projections and opt-in audit behavior. It also exercises an invalid focus, unknown scope and a deliberately misrouted relationship. Those checks guard the example. They cannot establish server authorization, source fidelity, concurrent review safety, clinical validity or a successful database import.

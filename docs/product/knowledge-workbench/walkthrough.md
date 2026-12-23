# Walking through one question

For the simulated local route, see [Try it locally](design.md#try-it-locally). The figures below are the original studies. [KW-12](#kw-12-engineering-rehearsal) tests the offline client, isolated services, private extraction ledger and disposable Neo4j separately. Independent human evaluation remains open.

[Overview](README.md) · [Interaction contract](views-and-neo4j.md) · [Source index](sources-and-decisions.md)

All five pictures are French-language design studies using simulated data. They are references for the interactions. They do not represent a medical evaluation, a measured extraction result or the deployed application. Reuse the current design system and localize the final screens.

Start with **“Quand demander un avis spécialisé ?”** in the chronic pain pathway. The original figures use the earlier question about level 2. First check whether the reader can describe who coordinates care, what specialist support adds and who continues follow-up. The [care levels on pages 2–3](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=2) provide context. Use the same frozen referral passage from [HAS, December 2024, page 6](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6) throughout. The live example should clearly distinguish the source document, real extracted content, deliberate test mutations and the simulated H0. Keep the original untouched.

## 1. Read the card

![Two alternatives, scope and supporting document for each branch.](figures/card.png)

Can a reader identify both possibilities, the condition and the source without understanding a graph? Introduce a change from “may” to “must” in a separate negative fixture. Verify that a reviewer can see the difference even with an exact passage match.

## 2. Follow the reasoning

Switch from Practitioner to Researcher on the same question to open the pathway. Anyone can change reading modes without registration. The reference figures predate this navigation.

```mermaid
flowchart TD
    Q["Which referral options does the source document?"] --> G{"Refractory pain AND adequate first-level care"}
    G -->|Conditions described| A["R17 · Physician may refer to level 2"]
    G -->|Information missing| U["Scope unresolved · inspect the source"]
    A --> O{"OR · selection depends on pain type"}
    O --> P["Local chronic pain service"]
    O --> S["Hospital specialty service"]
    P --> F["R19 · Request form"]
    S --> L["R18 · Liaison letter"]
```

The unresolved state is a property of the document viewer. It makes no claim about treatment. The question, conditions and original source must remain reachable when following a branch.

## 3. Check hyperedge membership

![R17 includes a condition, context and two alternative destinations. R18 is related but lies outside the contour.](figures/envelope.png)

The original illustration isolates R17. In the interactive study start with both documents expanded. Select R18. The hospital service stays inside both R17 and R18, while the letter belongs only to R18. Select R19 and check the same pattern for the local service and its form. Fold either attachment and check that its service remains in R17. Open the selected source. Long labels and narrow screens must not create spurious membership. Use the role list whenever a faithful contour cannot be drawn.

## 4. Take the compact projection elsewhere

![A compact path preserves the OR node, the source count and the option to inspect evidence or export.](figures/compact.png)

Show the scope and the one-source label. A single issuer does not establish a scientific consensus. Export the visible projection, open it in a disposable local Neo4j instance, and find the same R17 decision and its source IDs. Unrelated nodes stay outside the package. Preload an independently verified export for the live walkthrough and disclose that it was preloaded.

## 5. Compare the independent drafts

![Frozen manual and machine examples overlaid. The hospital branch exists only in A0.](figures/comparison.png)

In this simulation H0 contains the local service. A0 also includes the specialty option. Mark the comparison partial. Open the source, preview the proposed addition, record a reason, then undo it. Verify the frozen inputs retain their original hashes. The reverse case, where A0 omits the option, must be equally visible.

## 6. Check for omissions on both sides

![An independent checklist shows a partial branch, an injected false confirmation, a shared gap and one agreement.](figures/checklist.png)

The negative or uncertain FIRST branch is missing on both sides of this simulation. Only the independent checklist reveals it. Another row contains a deliberately incorrect diagnostic confirmation. Reject it and preserve the decision. In Researcher mode, enable **Approved items only** to show the professional-agreement exclusion and distinguish “no eligible evidence” from a negative outcome.

## Eight-minute review script

| Time | Show | Ask the reader to do |
| --- | --- | --- |
| 0–1 min | Corpus, question and card | Name the condition and alternatives. |
| 1–3 min | Pathway, envelope and compact graph | Find which destination takes the letter and return to the exact passage. |
| 3–5 min | H0 against A0, then the H1 revision | Accept or reject the missing option, give a reason and undo. |
| 5–7 min | Checklist, deliberately wrong screening assertion and evidence filter | Explain the common omission and the empty strict result. |
| 7–8 min | Neo4j selection, audit and cost ledger | Locate the original source again and name an interchange requirement. |

Record errors, time, uncertain labels and what the reader needed to open. Compare card-first and pathway-first tasks with equivalent material. The demo can show feasibility. Only the [independent evaluation](review-and-evaluation.md) can assess quality and time saved.

## KW-12 engineering rehearsal

23 December 2026, branch `codex/evidence-workbench-ux`, starting at
`39153ef`. The client used its recorded topology and simulated review data.
The service exercises used isolated synthetic projects. [KW-11](engineering.md#kw-11-interpretation-safeguards)
replayed real stored responses separately. The browser never accessed the
private ledger or a running application API.

### Observed path

Chrome ran offline in French light mode at 390 and 1280 CSS pixels and
English dark mode at 320 and 768. Each run captured nine states covering the
card, both branch excerpts with and without context, pathway, root evidence,
hypergraph and compact projection. No document exceeded its viewport width.
The compact view used a list on narrow screens. The letter and form remained
under separate options.

A second English dark run exercised touch at 390 × 844 and keyboard plus
pointer at 1280 × 920. Opening R18 showed the relevant passage in one action
and the page 6 PDF link for the second. Escape restored focus to the opener
on both. No external PDF was fetched in this offline check.

| Checkpoint | Phone | Desktop | Observation |
| --- | ---: | ---: | --- |
| Fold R18 and open export | 2.80 s | 2.02 s | Six nodes, five relationships, one source. R19 selected, R18 absent. |
| Authorize comparison and open F7 | 3.93 s | 3.05 s | The independent checklist identifies the shared gap. |
| Record R17 and undo | 5.31 s | 4.36 s | Both entries remain in H1 history. |
| Inspect F6 | 5.89 s | 4.95 s | The injected confirmation has no accept action. Reject with a reason and checked excerpt. |
| Return to the strict view | 7.74 s | 6.59 s | After rejection and a card round trip, no eligible evidence or active export. |

Times are cumulative automated elapsed seconds since navigation, including
scripted waits and screenshots. They do not measure reading speed, accessibility
with assistive technology or human task completion. Two initial script steps
looked for Inspect after opening a row. Use Close for the expanded F7 checklist
and switch from Graph to Table before opening F6. Both reruns completed with
the observed controls. These were automation errors.

### Acceptance evidence

Each row identifies the tested boundary. Test names below refer to
[backend tests](../../../backend/tests/), [projection tests](../../../frontend/src/workbench/__tests__/projection.test.ts)
or [browser component tests](../../../frontend/src/views/__tests__/WorkbenchView.test.tsx).
The tests verify configured examples only.

| ID | Exercise and result |
| --- | --- |
| M01 | Project and extraction tests block freeze on missing visual inspection, unfinished pages or unresolved anchors. |
| M02 | Contracts and extraction retain a recommendation without a finding scope and hold a missing kind. The new choice check holds all six unsupported claims on reassessment. |
| M03 | Semantic changes report stronger modality, altered operators and crossed option bindings. |
| M04 | Policy fixtures exclude primary studies from strict results, including contributions embedded in reviews. The question and export checks refuse stale or empty scope. |
| M05 | Two outcomes from one review receive separate assessments. The agreement exception keeps its own grade. |
| M06 | Policy and projection cases retain overlap and opposition without counting duplicate reports as independent. |
| M07 | Withdrawal blocks a dependent rule. Historical reads retain the earlier decisions and a superseded warning. |
| M08 | Contracts separate benchmark versions, material temperatures and process outcomes through configuration. |
| M09 | Scope changes invalidate the old detail key. Revocation denies the warmed read. Empty evidence is distinct from a negative finding. |
| M10 | The KW-01 baseline retains fixed IDs and scores. All 18 original receipts matched the dispatch log without a provider. |
| V01 | The four views and topology checks preserve permission, alternatives and each option's document. |
| V02 | Folding R18 preserves its shared destination. Pinning retains the selected step and one source. Returning restores context. |
| V03 | Projection tests reject missing members and foreign intersections. The four viewport runs retained both document bindings. |
| V04 | Touch and keyboard exposed the passage and original link within two actions. Focus returned after dismissal. |
| V05 | Different windows and comparators remain distinct. Opposed results remain visible and editorial actions add no votes. |
| V06 | The strict view stayed empty on return. A new eligibility version invalidated both inspection and ZIP retrieval with the previous key even when the topology was unchanged. |
| V07 | Disposable Neo4j Community 5.26.12 imported full and folded packages twice each. Rechecking the preloaded full graph after the second import preserved IDs, counts, labels, links and references. |
| V08 | The export tests reject checksum changes, orphan endpoints and unauthorized access. Quoted accents and line breaks survive CSV round trip. |
| RQ01 | Project tests deny early disclosure and disqualify an exposed run. The browser lock is only a simulation. |
| RQ02 | Repeated import preserves identity. Row errors are located and incomplete editions cannot freeze. |
| RQ03 | Comparison exercises six alignment outcomes, a unique split, ambiguity and changed semantics. F6 rejection was recorded on both layouts. |
| RQ04 | The backend reveals the common omission only with a released independent reference. The UI uses the separate F7 example. |
| RQ05 | Review archives replay correction and reversal with both frozen inputs intact. |
| RQ06 | Disposable PostgreSQL exercises concurrent reservations. Missing usage stays reserved. Real replay made zero new requests. |
| RQ07 | Simulation gives 8/9 precision, 8/10 recall and one common gap. Unavailable denominators stay empty. No human performance claim follows. |

### Reproduction and limits

Run the [legacy baseline](CODEX.md#kw-01-exit-criteria), isolated workbench
pytest modules and `tests/test_kw11_checks.py`. PostgreSQL and Neo4j require
the disposable targets described in their test modules. From `backend/` with
the original private ledger, run `python -m scripts.kw11 replay`. For the
browser use the local route above and follow the checkpoints in order.
From `frontend/`, run the three legacy navigation suites, projection,
referral contract and replay tests, and the R17 and F6 WorkbenchView paths.

The rehearsal establishes feasibility on fixed examples. It does not evaluate
a connected deployment, clinical validity, reviewer independence in practice
or performance on unseen publications. The revised prompts have had no paid
trial. Actual independent evaluation remains a separate protocol.

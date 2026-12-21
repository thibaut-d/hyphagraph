# Walking through one question

For the implemented, simulated local route, see [Try it locally](design.md#try-it-locally). The figures below are the original studies. The preloaded database, real extraction, cost ledger and independent evaluation remain future technical work.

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

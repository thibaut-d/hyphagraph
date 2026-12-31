# Computed Inferences — Claim Model

This document describes how HyphaGraph derives knowledge from documented relations.

> Knowledge is not stored.
> It is derived from documented relations.

Implementation: `backend/app/services/inference/claims.py` (aggregation) and
`backend/app/services/inference/math.py` (primitives). All formulas are in ASCII math.

---

## 1. The unit of aggregation is a claim

A **claim** is what a relation asserts, independently of how a source words it:

```
claim = relation kind + the entities in the roles that kind requires + disease context
```

Examples:

- `treats(agent=ssris, target=pain, condition=fibromyalgia)`
- `causes(agent=ssris, target=nausea)`
- `associated_with(condition=fibromyalgia, target=depression)`

Key roles per kind come from the relation-type role contract (`_REQUIRED_RELATION_ROLE_GROUPS`
in `app/llm/schemas.py`) plus `condition`. Kinds without a contract use every role except pure
qualifiers (population, control_group, study_group, dosage, duration, frequency, severity,
location, effect_size).

Consequences:

- Every relation asserting the same claim, from any source, adds up in **one** score.
- Different outcomes (pain vs depression), efficacy vs adverse effects (`treats` vs `causes`),
  or different disease contexts are **different claims**: they are never mixed.
- The exact comparator is reported with the claim. Only its category enters the key: `placebo`
  (inactive control), `active` (another treatment) or `unspecified`. It comes from the
  `control_group` entities or, for treatment kinds without one, from the text of `scope.comparator`.
- A text comparator that is the same patients before treatment ("baseline", "pre-treatment values",
  "same patients before surgery") or that says "none" is not another treatment: the category stays
  `unspecified`. A baseline comparator also marks the finding as a within-group change, counted at half
  weight. Mixed or unclear wordings ("pre-treatment values or control diet") and earlier drug
  regimens ("GnRH agonist pretreatment before IVF") keep the general reading.
- For adverse effects (`causes`) without a `control_group` entity, the text is read only when it is an
  inactive control and nothing else ("placebo", "sham-operated rats", "placebo or no treatment"): the
  category is then `placebo`. It is `active` when every part of the text names a recognised treatment
  ("Danazol", "conventional laparoscopy", "usual care") other than the studied one at another dose or
  route. Any other text ("wild-type mice", "morphine without nandrolone", "placebo or usual care")
  leaves it `unspecified`, as does a treatment missing from the recognised names.
- When every finding of an `unspecified` claim is a within-group change, the interface says
  "result within one group" instead of "comparator not stated".
- The claim id is a stable hash of the key (`claim_id`, 16 hex chars).
- **Subgroup qualifiers** are part of the key. When graph consolidation splits a compound
  entity into its head (`abdominal-pain` → `pain` + location `abdominal`,
  `TODO-graph-consolidation.md`), it writes the qualifier as a flat scope key
  `subgroup.<role>.<qualifier>` (e.g. `subgroup.target.location: "abdominal"`). On a key role
  it is added to the claim key (value lower-cased and trimmed), so findings about the
  subgroup are never pooled silently with findings about the head; readings of the head add
  them up with a per-subgroup breakdown. On a non-key role (population…) it is ignored by
  the key. The API returns them as `qualifiers` ({role_type, key, value}) and the statement
  reads "duloxetine treats pain (location: abdominal)".
- Free-text scope written at extraction (`timeframe` "3 months", `outcome_measure`, `route`…)
  stays **out** of the key: its wording varies too much to identify a claim.
- The key only grows when a subgroup qualifier is present: claims without one keep the id they
  had before qualifiers existed.

The extraction pipeline makes this possible by encoding the same claim the same way
(`app/services/extraction_canonicalizer.py`): patient wrappers and abbreviations resolve to the
disease entity, a disease given as population becomes `condition`, one claim per target,
duplicates merged.

---

## 2. What each relation contributes

For a relation h asserting claim C:

```
c(h) = +1   if h supports the claim     (direction "supports")
c(h) =  0   if h finds no effect        (direction "neutral": null finding)
c(h) = -1   if h contradicts the claim  (direction "contradicts")

w(h) = trust(source of h) × confidence(h)   if h is a finding
w(h) = 0                                    otherwise (background, methodology, hypothesis)
```

- `trust(source)` is the curated `trust_level` when set, else the `calculated_trust_level`
  computed at import from the study design and venue (`app/utils/source_quality.py`),
  else 0.5.
- `confidence(h)` is the relation confidence (0.5 when missing).
- The statement kind comes from the relation's evidence context. Relations without one
  (curated by hand) count as findings.
- **Context statements are listed with the claim but weigh 0**: an introduction sentence is
  not evidence.

---

## 2b. Harms printed as raw counts

Some sources print only counts for an adverse event, such as 93/186 with the drug and
28/184 with placebo. The model copies the four counts to `arm_counts` and codes the finding
`uncertain`. [The normalizer](../../backend/app/services/extraction_semantic_normalizer.py)
then computes the risk difference during extraction, before review:

```
difference = p1 - p2
lower      = difference - sqrt((p1 - l1)² + (u2 - p2)²)
upper      = difference + sqrt((u1 - p1)² + (p2 - l2)²)
```

`p` is events / participants, and `l` and `u` are the 95% Wilson limits of each arm. This is
[Newcombe's method 10](../../backend/app/utils/arm_counts.py) (Stat Med 1998;17:873-90).
It handles zero events.

- Lower limit above zero: the finding becomes `supports`.
- Otherwise it stays `uncertain`, stored as `neutral`. The software never codes evidence
  against a harm, because that needs a clinical threshold.

`computed_risk_difference` keeps the method, difference, limits and polarity read before the
calculation. It is stored with the counts in the revision's evidence context. A value sent
by the model is discarded.

The calculation applies only to `causes` findings with one agent, one harm and one control
group. All four counts must appear in the quoted passage. It is withheld when the source
reports a test, an interval or a conclusion, when counts are pooled across studies, and for
non-randomized designs. The number check cannot detect swapped arms, so review the passage.
The interval assumes independent arms and does not correct for multiple comparisons or
crossover designs.

## 3. Claim score, confidence, disagreement

**Votes.** A source that states the same result twice (abstract results and conclusion)
must not count twice: the findings of one source with the same contribution form a single
vote v, weighing as the strongest of them. Different findings of one source (e.g. positive
in adults, negative in children) keep separate votes, so a contradiction inside a study stays
visible. In the explanation, each relation carries its vote's weight shared among the
identical findings that form it.

Over the votes V(C) of claim C (each with weight w(v) and contribution c(v)):

```
coverage(C)     = sum over v in V(C) of w(v)

score(C)        = sum of w(v) × c(v)  /  coverage(C)        in [-1, 1]
                  (undefined when coverage is 0: no finding yet)

confidence(C)   = 1 - exp(-λ × coverage(C)),  λ = 1          in [0, 1)

disagreement(C) = 1 - |sum of w(v) × c(v)|  /  sum of w(v) × |c(v)|   in [0, 1]
```

Reading:

- score +1: every weighted finding supports the claim; 0: null findings or balanced
  evidence; -1: every weighted finding contradicts it.
- Null findings pull the score towards 0 but are not disagreement (they carry no direction).
- disagreement 0: findings agree; 1: supporting and contradicting weights cancel exactly.

---

## 3b. Roll-up claims: subtypes and subgroups added up

`GET /api/inferences/entity/{entity}/rollups` returns the roll-up claims of E (`app/services/inference/rollup.py`; served apart from the main reading because it reads every subtype's relations, and loaded by the entity page in the background): E read
together with its subtypes (active `entity_subsumptions` descendants: `chronic-low-back-pain`
under `low-back-pain`) and its subgroups (subgroup qualifiers on E's role: `pain` with location
`abdominal`). A relation joins E's roll-up when, in a key role, a descendant stands where E would
(replaced by E, part "subtype"), or E carries subgroup qualifiers (dropped, part "subgroup"),
or E stands plainly (part "direct"). The rewritten relations are grouped like any claim and
scored with the same formula, so a source still votes once.

Each roll-up claim lists its `breakdown`: one entry per part with its own score and
supporting / null / contradicting counts, so a subtype that contradicts the others stays visible
at the parent level. Roll-ups exist only where they add something: two parts or more, or a
subtype part (a lone subgroup part is already one of E's own claims). They are returned apart
from `claim_inferences`, which are unchanged, so no list counts a finding twice. Their ids are
distinct from the direct claim's; `/api/explain/claim/{entity}/{claim_id}` explains them with
the original relations (each still naming the subtype it was about).

---

## 4. What the API returns

`GET /api/inferences/entity/{entity}` returns the entity's relations grouped by kind and
`claim_inferences`: every claim the entity takes part in, ordered by coverage, with
participants, comparators, subgroup qualifiers, score, confidence, disagreement, finding / context / source counts,
supporting / null / contradicting counts and the ids of the relations behind it.

`GET /api/explain/claim/{entity}/{claim_id}` explains one claim: structured summary,
confidence factors, contradictions (findings only) and the source chain, each relation with
its statement kind, evidence weight and share of the score.

Claims are computed on the fly from the entity's relations; nothing is cached or stored.

---

## 5. What is stored vs derived

Stored: documented relations (kind, direction, confidence, roles, scope, evidence context),
sources (trust levels), provenance.

Derived on read: claims, scores, confidence, disagreement. Never stored: probabilities,
truth, opaque scores.

---

## 6. Consensus Level Thresholds

The `get_entity_consensus_level` method in `derived_properties_service.py` classifies
entities by the fraction of "contradicts" relations out of all directional relations:

| Level      | Condition                        |
|------------|----------------------------------|
| `strong`   | contradictions < 10 % of total   |
| `moderate` | contradictions 10–30 %           |
| `weak`     | contradictions 30–50 %           |
| `disputed` | contradictions ≥ 50 %            |

These thresholds (`_STRONG_THRESHOLD = 0.10`, `_MODERATE_THRESHOLD = 0.30`,
`_WEAK_THRESHOLD = 0.50`) were chosen to match conventional scientific consensus
categories (strong → moderate → contested → disputed) while remaining
conservative enough that a single contradicting source does not immediately
lower the level for well-supported entities.

---

## 7. Summary

A claim inference is the weighted reading of every documented finding that asserts the same
claim, derived from source relations, weighted by source reliability, and fully explainable
down to each relation and source.

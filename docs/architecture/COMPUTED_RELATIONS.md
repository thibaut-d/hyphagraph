# Computed Inferences — Claim Model

This document describes how HyphaGraph derives knowledge from documented relations.

> Knowledge is not stored.
> It is derived from documented relations.

Implementation: `backend/app/services/inference/claims.py` (aggregation) and
`backend/app/services/inference/math.py` (primitives). All formulas are in ASCII math.

---

## 1. The unit of aggregation is a claim

The existing engine groups relations by the same **claim key** across sources.

```
core = sorted pairs of (key role, entity id)
key  = (relation kind, core, comparator category)
       + optional sorted subgroup triples for key roles
```

For example, consider `treats(agent=A, target=pain, condition=fibromyalgia)` with
different controls. The following rows yield three claims.

| Reported control | Category | Grouping |
| --- | --- | --- |
| Exercise | `active` | Shares a claim with usual care |
| Usual care | `active` | Shares a claim with exercise |
| Placebo | `placebo` | Separate claim |
| Unstated | `unspecified` | Separate claim |

Key roles per kind come from the relation-type role contract (`_REQUIRED_RELATION_ROLE_GROUPS`
in `app/llm/schemas.py`) plus `condition`. Kinds without a contract use every role except pure
qualifiers (population, control_group, study_group, dosage, duration, frequency, severity,
location, effect_size).

The [claim builder](../../backend/app/services/inference/claims.py) applies these rules.

- Changing a key participant, disease context or relation kind changes the claim.
- Every relation asserting the same claim, from any source, adds up in **one** score.
- Different outcomes (pain vs depression), efficacy vs adverse effects (`treats` vs `causes`),
  or different disease contexts are **different claims**: they are never mixed.
- The exact comparator is reported with the claim. Only its category enters the key: `placebo`
  (inactive control), `active` (another treatment) or `unspecified`. It comes from the
  `control_group` entities or, for treatment kinds without one, from the text of `scope.comparator`.
  Vague text such as “the control” leaves it unspecified. Between `control_group` entities,
  a mix of active and inactive controls counts as active.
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
- Other free-text fields such as `timeframe`, `outcome_measure` and `route` stay outside
  the key. Without a qualifying subgroup the key retains its original three elements.

A shared ID alone cannot establish that two comparisons answer the same question.
The [workbench design](../product/knowledge-workbench/model-and-evidence.md) calls for
partitioning by compatible scope **before** aggregation while retaining these legacy IDs.

Before inference, [extraction canonicalization](../../backend/app/services/extraction_canonicalizer.py)
resolves patient wrappers and abbreviations, moves a disease supplied as population to
`condition`, separates targets and merges duplicates.

---

## 2. What each relation contributes

For a relation h asserting claim C:

```
c(h) = +1   if h supports the claim     (direction "supports")
c(h) =  0   if h finds no effect        (direction "neutral": null finding)
c(h) = -1   if h contradicts the claim  (direction "contradicts")

w(h) = trust(source of h) × confidence(h) × factor(h)   for findings
w(h) = 0                                                for context
factor(h) = 0.5 for a detected within-group change, 1 otherwise
```

- `trust(source)` is the curated `trust_level` when set, else the `calculated_trust_level`
  computed at import from the study design and venue (`app/utils/source_quality.py`),
  else 0.5.
- `confidence(h)` is the relation confidence (0.5 when missing).
- For a stored relation, an absent or empty `evidence_context.statement_kind` defaults to
  `finding`. Explicit background, methodology and hypothesis statements remain visible
  with zero weight. A document classified as a guideline can still contain a finding.
- The within-group heuristic reads `evidence_context.assertion_text`. A detected change
  from baseline without a between-group signal halves the weight before deduplication.
  This flag leaves the comparator category and claim ID unchanged.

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

**Direct claim.** For each independently counted source and direction, the strongest
positive weight wins. Its share in the explanation is divided equally among the eligible
repeats. Opposing directions from one source retain separate votes.

**Outcome domain.** For a domain such as pain, [the domain reading](../../backend/app/services/inference/domains.py)
uses one vote per source. It averages distinct directions and uses the largest weight
across them. A source with opposing results has a mixed vote with position zero. The
breakdown retains the underlying findings.

**Review overlap.** With study designs supplied, both readings use
[the same selection rule](../../backend/app/services/inference/review_overlap.py).
Withdrawn sources carry zero weight. When at least one eligible systematic review or
meta-analysis is present, all eligible reviews, including narrative reviews, share one
vote. Each review contributes its mean of distinct directions, weighted by
[reported methods and size](../../backend/app/utils/study_design.py). The pooled vote
carries the largest individual review evidence weight. Opposing sides each reaching
25% of total review weight flag the pool as contested.

The highest-weight review leads the display. The year of the **latest systematic review
or meta-analysis** sets the cutoff. Only primary studies dated strictly later vote
independently. Earlier, same-year and undated studies stay visible with zero weight.
This is a heuristic for overlap. It cannot verify which trials a review included.

Without a design map, the direct claim skips review selection. When selection runs,
`counted_studies` counts independent sources plus the review pool, even when a direct
claim has more than one directional vote per source.

Over the votes V(C) of claim C (each with weight w(v) and contribution c(v)):

```
coverage(C)     = sum over v in V(C) of w(v)

score(C)        = sum of w(v) × c(v)  /  coverage(C)        in [-1, 1]
                  (undefined when no positive weight remains)

confidence(C)   = 1 - exp(-λ × coverage(C)),  λ = 1          in [0, 1)

disagreement(C) = 1 - |sum of w(v) × c(v)|  /  sum of w(v) × |c(v)|   in [0, 1]
```

Disagreement is zero when every vote has position zero. Null votes can dilute the score.
A zero score can reflect null findings, balanced evidence or a mixed vote. Read it alongside
the underlying directions, `mixed_studies` on domains and `contested` for review pools.

In the [fixed replay](../../backend/tests/test_inference_legacy_replay.py), one source has
two supporting findings weighing 0.25 and 0.4 and a contrary finding weighing 0.2.
The direct claim keeps +0.4 and −0.2, giving a score of 1/3 and disagreement of 2/3.
The domain gives the source one mixed vote of weight 0.4, with score and disagreement
both zero. Both readings retain all three relation IDs.

---

## 3b. Roll-up claims: subtypes and subgroups added up

`GET /api/inferences/entity/{entity}/rollups` returns the roll-up claims of E (`app/services/inference/rollup.py`; served apart from the main reading because it reads every subtype's relations, and loaded by the entity page in the background): E read
together with its subtypes (active `entity_subsumptions` descendants: `chronic-low-back-pain`
under `low-back-pain`) and its subgroups (subgroup qualifiers on E's role: `pain` with location
`abdominal`). A relation joins E's roll-up when, in a key role, a descendant stands where E would
(replaced by E, part "subtype"), or E carries subgroup qualifiers (dropped, part "subgroup"),
or E stands plainly (part "direct"). The rewritten relations are grouped like any claim and
scored with the same per-source and per-direction rule as direct claims.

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

Claims are derived from the entity's relations. The API can [cache serialized readings](../../backend/app/services/inference/response_cache.py)
when a PostgreSQL graph stamp is available.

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

## Workbench scoped estimates

The [workbench adapter](../../backend/app/services/workbench_scoring.py) uses the
same relation weighting, claim votes, review selection and effective weights after
[policy admission](../product/knowledge-workbench/engineering.md#kw-05-eligibility-and-replay).
Each exact KW-02 finding scope gets a separate deterministic ID. Original participant,
outcome, qualifier, anchor and assertion revision IDs remain on its contributing members.
Unscoped claim identities are unchanged.

Within a scope, primary reports linked by shared study IDs form one voting group.
A report with several results still votes at most once per direction. Opposing
directions remain separate. Known membership in a weighted review overrides a later
primary report date. Otherwise the shared review cutoff applies to the earliest
known primary report, conservatively setting aside groups with an unknown year.
Reviews keep their document identity and share a single pooled vote. Known studies
are listed once across reports. Unknown membership is flagged. Study IDs and method
assessments are supplied by the reviewer, never inferred from titles or counts.

Inspect the unrounded denominator and votes alongside each contribution. Pooled
rows retain their original sign and the review's vote position. Pooled opposition
can coexist with zero disagreement between votes, so inspect the contested pool
and opposing directions separately. A neutral finding with positive weight differs
from an absent score. No score creates a recommendation.

## 7. Summary

A claim inference is the weighted reading of every documented finding that asserts the same
claim, derived from source relations, weighted by source reliability, and fully explainable
down to each relation and source.

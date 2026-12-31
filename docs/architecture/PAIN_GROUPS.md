# ALG-12 | Population and visit review

## Prospective lock

The grouping option on `scripts.audit_pain_context` is a local audit. It may propose a measurement but cannot authorize independent counting, comparisons, graph writes or treatment advice. A reported group is a group heading with a sample size and peers. A randomized arm requires a single explicit randomized partition whose counts reconcile. Membership uses exact components of combination labels and matching totals. This is a conservative structural hypothesis, not proof of study design. Suspected repeats retain both coordinates. Conflicting or rejected evidence requires review.

Use the three ALG-11 shoulder trials for development only. Preserve the previous reader by default. Compare rules alone, the original eight submitted spans and an explicitly extended set that also cites the pain definition in the follow-up table. Keep coverage, overlap and ambiguity visible.

Evaluate the first four new original trial reports by first publication date then PMCID in Europe PMC. Omit cross-sectional surveys, study plans and previously evaluated records. Search returned 23 records.

```
TITLE:acupuncture AND TITLE:"knee osteoarthritis" AND (TITLE:randomized OR TITLE:randomised) AND OPEN_ACCESS:y AND NOT TITLE:protocol AND NOT TITLE:meta-analysis AND FIRST_PDATE:[2015-01-01 TO 2025-12-31]
```

Locked order: PMC5153913, PMC6168192, PMC6723024, PMC7071766. Keep unavailable studies and articles with zero qualifying measurements. Do not select by table layout. Retrieve JATS from PMC OAI only after freezing code. Record reference coordinates before running either reader. Compare ALG-11 and ALG-12 with no supplied proposals. No adjustments on these papers.

The reference follows ALG-11. Count printed point-in-time arm-level pain VAS, NRS or NPRS means with explicit SD, including repeats. Exclude aggregate populations, changes, contrasts, other outcomes and intervals. Count eligible coordinates, exact candidate pairs, unsupported proposals, missed and held cells. Score group identity (exact printed arm label without a sample-size suffix and an arm or group classification), visit and both together separately across eligible coordinates including held cells. Use baseline for explicit baseline, pre-treatment and week zero, after for unspecified post-treatment, otherwise the stated unit and time. Report the intersection with exact candidates. No fuzzy matching. A single session transcribes the references. Independent semantic review remains outstanding.

## Observations after lock bb3e4a2

| Shoulder development run | Exact / 26 | Post-baseline / 14 | Aggregates proposed as independent arms |
|---|---:|---:|---:|
| ALG-11 rules | 4 | 0 | 17 |
| ALG-12 rules | 20 | 12 | 0 |
| ALG-12 with all eight existing spans | 22 | 12 | 0 |
| ALG-12 with one additional table citation | 26 | 14 | 0 |

The final replay reuses Eslamian's pain definition from paragraph 25 for [Table 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC6954538/#Tab3) explicitly. This was an additional manual link during development. The archived results flag six possible repeated occurrences. In [Shi](https://pmc.ncbi.nlm.nih.gov/articles/PMC6165767/#t3-jpr-11-2039), all 16 marginal measurements and the full cohort value remain available with hypothesized membership links. None enters the arm candidate count. Even complete measurements have independent counting and comparison disabled. No effect size was computed.

### New knee articles

| Source | Eligible occurrences | Observation |
|---|---:|---|
| [White](https://pmc.ncbi.nlm.nih.gov/articles/PMC5153913/) | 0 | WOMAC pain subscale outside scope |
| [Jun](https://pmc.ncbi.nlm.nih.gov/articles/PMC6168192/) | 12 | Two pairs held and ten missed by both readers |
| [Krusche-Mandl](https://pmc.ncbi.nlm.nih.gov/articles/PMC6723024/) | 0 | Medians and quartiles |
| [Zhang](https://pmc.ncbi.nlm.nih.gov/articles/PMC7071766/) | 0 | A planned trial without results, despite title screening |

Both readers proposed zero exact pairs and zero unsupported pairs. Grouped mode captured two visits by printed label, zero group identities and zero joint matches. No independent review took place. All eligible observations came from a single article. This does not estimate accuracy across studies.

Jun Table 1 uses a common statistical heading over separate group labels without group sizes in those headers. The reader retained the two values but could not establish group identity or the link to pain locally. In Table 2, groups are rows and visits are columns. The scale appears in the caption without an explicit pain label there. Ten pairs were missed, even though the methods identify the scale. The table grid preserved the significance note targets. Neither table should be repaired by assigning a visit from the numbers. Both Table 1 pairs under baseline characteristics match week 1 in Table 2 and differ from screening. Preserve the printed labels and escalation for review. The group correspondence in the local control transcription comes from the article's allocation description.

### Replay

Run from `backend/`. Supply the exact JATS bytes matching each recorded SHA-256. The CLI writes to a new file. Omit `--groups` for the previous reader. The scorer works on the committed reports without any download.

```sh
python -m scripts.audit_pain_context --groups PMC5153913.xml PMC6168192.xml PMC6723024.xml PMC7071766.xml --out knee.json
python -m scripts.score_pain_groups tests/fixtures/alg12 tests/fixtures/alg12/observed.json
python -m scripts.score_pain_tables tests/fixtures/alg11/retest tests/fixtures/alg12/development.json
```

For shoulder runs use the order PMC11020276, PMC6165767, PMC6954538. Use no proposals, then `--proposals tests/fixtures/alg11/retest/proposals.json`, then that same JSON array with the single object in `tests/fixtures/alg12/additional.json` appended. Rejected spans keep a reason and hold the table. Invalid schemas and mismatched document identities remain hard errors.

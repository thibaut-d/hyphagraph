# ALG-10 | Testing the generality of pain table extraction

## Locked design

Keep the ALG-09 reader and fixtures as the regression baseline. In the shared scorer only, compare the explicit SD column when present. Its absence still implies the mean column. No changes to the earlier score. No study-specific handlers.

Before reading new articles, freeze this protocol, the two readers, scorer and context check. Use all eight articles below in the stated order, including unusable inputs. Europe PMC title searches for acupuncture and either "low back pain" or "neck pain", with randomized or randomised, excluding protocol and meta-analysis in titles, open access, 2015–2025. First four per condition after excluding reviews, correspondence, imagery alone and healthy volunteers. No outcome-based substitutions.

- Lumbar: PMC12432643, PMC12410419, PMC12149192, PMC12271432.
- Cervical: PMC10745119, PMC10945396, PMC9305463, PMC7598807.

Count printed arm-level pain intensity VAS or numerical rating (NRS/NPRS) mean and SD pairs explicitly identified by table, including baseline and repeats. Exclude other symptoms, changes, composites, contrasts, pooled groups, intervals, medians and methods-only dispersion from the strict denominator. Keep ambiguous cases separate. Record the reference before opening reader output. Compare source, table, one-based expanded grid addresses and both numbers exactly. Report unsupported and incorrect candidates even outside the strict reference. Never use candidates in consensus or clinical decisions.

Assess structural recovery separately from interpretation. Each candidate requires verification of arm, visit, instrument, unit and outcome. Test language-model assistance as a small offline feasibility exercise using source spans proposed by the session model, never numbers or treatment conclusions. Match exact spans deterministically against a named location and source fingerprint. No semantic sign-off, automatic acceptance or independent model accuracy claim.

## First run and amendment

The original frozen comparison (`9b79495`) produced eight exact matches against 10 for ALG-09. Both missed all six later measures. The preliminary 25-row reference (SHA-256 bdabc51d25d9341e1f73c88c684f4fffc7bf024a49c43cfd61251a5d43c6c945) omitted two eligible baseline pairs from Hong Table 1. Both readers surfaced them. Verified both addresses and appended the two rows after viewing results. Retain the published reversal of group order for these means between Tables 1 and 3. Report the amended 27-row denominator for both readers. No estimates are transferred between tables.

Post-test repair: preserve time rows below scale headings, read a first statistical header row inside tbody under tight conditions, follow table-footnote scale definitions and support a split parenthesized SD beneath one merged group heading. These changes recover 27/27 in replay. This is development data.

## Second lock

Before reading the next four consecutive lumbar reports from the same search (PMC11060228, PMC10980909, PMC11191944, PMC10671479), freeze the repaired reader. Repeat the same strict protocol. Record raw readings from every table before running both readers. Keep the two runs separate. No further tuning on this set.

## Results

A match counts only when the reader proposed the pair as a candidate. The reviewer queue never contributes to that figure. Columns below give exact per-arm means and SDs at the expected source addresses, over the same reference for each reader. Printed repetitions are counted separately.

| Sample | Eligible | ALG-09 | ALG-10 | Beyond baseline (ALG-10) |
| --- | ---: | ---: | ---: | ---: |
| Original eight, development | 25 | 5 | 25 | 12/12 |
| First holdout, original 9b79495 | 27 | 10 | 8 | 0/6 |
| First holdout, after repair, replay only | 27 | 10 | 27 | 6/6 |
| Second holdout, repaired 6e1649c | 20 | 12 | 12 | 9/9 |

The two holdouts have different reporting patterns. Pooling them or interpreting the difference between 8/27 and 12/20 as a performance gain would be misleading. The most recent blind run shows no increase in directly proposed pairs. The reader recovered additional potential pairs for review. XML navigation, not OCR, was evaluated.

### First holdout

| Paper | Original ALG-10 | Evidence |
| --- | ---: | --- |
| [DeBar](https://pmc.ncbi.nlm.nih.gov/articles/PMC12432643/) | 0/3 | Table 1, row 35, numerical rating defined by footnote e. Exclude overall. |
| [Sotiropoulos](https://pmc.ncbi.nlm.nih.gov/articles/PMC12410419/) | 0/9 | Table 4 uses a body row as header. Methods and Tables 1–2 assign different interventions to groups A, B and C. Keep only the printed letters. Do not assign arm semantics from recovered numbers. |
| [Hong](https://pmc.ncbi.nlm.nih.gov/articles/PMC12149192/) | 2/2 | Table 1 initial VAS. Table 3 reports confidence intervals and reverses the order of arm headings. |
| [Pham](https://pmc.ncbi.nlm.nih.gov/articles/PMC12271432/) | 4/4 | Table 1 pain NRS. Table 2 contrasts are excluded. |
| [Takakura](https://pmc.ncbi.nlm.nih.gov/articles/PMC10745119/) | — | Table 1 rates stiffness. |
| [Wang](https://pmc.ncbi.nlm.nih.gov/articles/PMC10945396/) | 2/4 | Table 2 repeats the two initial values below a separate VAS heading. The initial change to label scoping lost these. |
| [Zeng](https://pmc.ncbi.nlm.nih.gov/articles/PMC9305463/) | 0/5 | Table 1 splits the pair below one heading. |
| [Kim](https://pmc.ncbi.nlm.nih.gov/articles/PMC7598807/) | — | Protocol. |

### Second holdout

- [Jamali Table 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC11060228/#T2) accounts for all 12 proposed pairs, including every later visit. The table defines Post as after one session, End as after the final session and FU as the one-month follow-up. A single shared post-treatment label would conflate these visits.
- [Mudda Table 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC10980909/#TAB2) uses medians and interquartile ranges. No strict pair.
- [Park Table 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC11191944/#T2) distinguishes parentheses for SD and brackets for quartiles. Both readers held the two relevant pairs.
- [Hwangbo Table 1](https://www.mdpi.com/2227-9032/11/22/2939) contains six eligible pairs missed completely by ALG-09. ALG-10 held all six because a range-of-motion abbreviation triggered a dispersion rule. It also held two out-of-scope EQ-VAS values. The test verifies both numbers and coordinates of the eight eligible holds across the two studies. Neither of the two unrelated pairs was proposed as pain. Leave this run frozen for a new validation cycle.

### Context exercise

The session model selected 14 short spans across three candidates (Pham, Wang and Hong) after reading article XML. The verifier reproduced the literal spans in their declared locations. Two proposals have all five fields. Hong lacks a visit anchor in its proposal. The check cannot adjudicate conflicting descriptions, resolve treatment identity or prove applicability. This was an offline feasibility check without API calls or an independent AI-versus-human comparison. No promotion or downstream calculation is available.

### Reproduce

Use the project Python environment in backend. The test fixtures contain addresses, observations, source hashes and proposal excerpts, never whole articles. Each raw source is the article element from the [PMC OAI GetRecord service](https://pmc.ncbi.nlm.nih.gov/tools/oai/) with metadataPrefix=pmc serialized by Python ElementTree using UTF-8. Namespace prefix and upstream content changes may alter byte hashes. Hash mismatches invalidate a direct replay. Read the original ALG-10 script at 9b79495 for the first blind run. The current reader is the second lock.

```sh
python -m scripts.score_pain_tables tests/fixtures/alg10 tests/fixtures/alg10/observed.json
python -m scripts.score_pain_tables tests/fixtures/alg10/retest tests/fixtures/alg10/retest/observed.json
python -m scripts.read_pain_tables /path/to/retest/PMC*.xml --out /path/to/new-output.json
python -m scripts.score_pain_tables tests/fixtures/alg10/retest /path/to/new-output.json
```

Substitute baseline.json for observed.json to score ALG-09. The reference and proposals were produced in the same AI session. They have not received human validation. These are small, selected samples and unsuitable for clinical inference or broad accuracy claims.

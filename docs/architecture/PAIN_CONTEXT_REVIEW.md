# ALG-11 | Reviewing the meaning of extracted measurements

## Prospective protocol

Preserve the previous two readers. Freeze the offline audit, schema and this plan before retrieving the test tables. The holdout is the next four original intervention studies selected from the existing lumbar and cervical search metadata, excluding economic analyses, secondary reports and studies of complex combination interventions. Lumbar trial PMC9154191 and cervical trials PMC5513533, PMC7850897 and PMC4588355. Keep unavailable studies and publications with no eligible table in the report. No change to public interpretation, catalogue, inference or storage.

1. Retrieve JATS. Record table-level expectations separately before opening reader output. Reuse ALG-10 scoring: printed arm-level pain VAS or numerical rating observations with explicit mean and SD, including repeats. Exclude changes, between-group effects, other outcomes and intervals. Preserve ambiguous values separately. XML reading only.
2. Run the fixed ALG-10 baseline and ALG-11 numeric checks on identical inputs. Count exact pairs at both source coordinates, holds, omissions, unsupported candidates and exclusions. Compare on this set only. No fitting on the holdout.
3. Produce an offline evidence packet. A Codex session may extract literal definitions only. No generated numerical observations or clinical conclusions. Record a proposal per table before viewing the context audit. Keep contrary definitions and omit unavailable details. Require a matching SHA-256, PMCID, table and local axis, a named source location and verbatim text. Count complete, incomplete, excluded and conflicting interpretations separately. No interpretation is authorized for comparison, even if all evidence fields are populated.
4. Disclose same-session reference bias and the difference between confirmed text and semantic validation. No external API or paid model call. No independent adjudication is available.

## Development checks

[Jamali Table 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC11060228/#T2) distinguishes first session, last session and one-month follow-up. Preserve each visit definition. [Sotiropoulos](https://pmc.ncbi.nlm.nih.gov/articles/PMC12410419/) gives competing assignments for groups A–C across the methods and baseline table legend. [Pham](https://pmc.ncbi.nlm.nih.gov/articles/PMC12271432/) defines the four groups and the NRS range. [Park](https://pmc.ncbi.nlm.nih.gov/articles/PMC11191944/#T2) specifies parentheses for SD and brackets for quartiles. [Hwangbo](https://www.mdpi.com/2227-9032/11/22/2939) mentions joint range of motion and includes a general health scale. These known examples are regression checks only.

## First blind run and second lock

At commit 71b0001 the audit held every detected pair, including the six eligible pairs the old reader had found. It ignored the proposed pain-to-scale evidence for eligibility, skipped digit-leading groups and missed a caption-only NRS definition. Both also held two test statistics and eight EQ-5D VAS values unrelated to the target measure. Preserve original reports, proposals and references under tests/fixtures/alg11.

The diagnostic replay handles caption-defined single scales, digit-leading arms, test statistic columns, EQ-5D VAS, and explicit cited phrases connecting a scale to pain. These checks are opt-in. The ALG-10 default reader output remains unchanged. This replay retrieves 16/16 printed pairs. Only six have all five context fields from the original proposals. No assignments were authorized.

Second holdout: all three results of the same search strategy with the condition changed to shoulder pain (PMC11020276, PMC6165767, PMC6954538). Require an acupuncture randomized trial in the title, English randomized/randomised spellings, Europe PMC open access, 2015–2025, no explicit protocol or meta-analysis. No selection by table content, no post-test tuning. Evaluate ALG-10, context rules without proposals and the same rules with source-anchored proposals on identical inputs. Count ties and misses.

## Results of the two evaluations

Count a match only when a proposed pair has both printed values at the reference coordinates. A match does not establish semantic correctness. Each repeat counts as a printed occurrence, never as independent evidence. Held counts below refer to eligible cells only.

| Series | Reader | Exact / eligible | Eligible held | Missed | Proposed outside scope |
|---|---|---:|---:|---:|---:|
| Back and neck | ALG-10 | 6 / 16 | 0 | 10 | 0 |
| Back and neck | Frozen audit 71b0001 | 0 / 16 | 6 | 10 | 0 |
| Back and neck | Diagnostic replay after corrections | 16 / 16 | 0 | 0 | 0 |
| Shoulder | ALG-10 | 6 / 26 | 0 | 20 | 17 |
| Shoulder | ae7ecba rules | 4 / 26 | 2 | 20 | 17 |
| Shoulder | ae7ecba with accepted passages | 4 / 26 | 2 | 20 | 17 |

First series contributions were 12 from [laser acupuncture](https://pmc.ncbi.nlm.nih.gov/articles/PMC9154191/) and four from [auricular acupuncture](https://pmc.ncbi.nlm.nih.gov/articles/PMC4588355/). The [abdominal acupuncture](https://pmc.ncbi.nlm.nih.gov/articles/PMC5513533/) and [thread embedding](https://pmc.ncbi.nlm.nih.gov/articles/PMC7850897/) studies had no eligible pairs. The replay used the same articles and original proposals after seeing the failures. It provides no estimate of performance on new sources.

### Shoulder trials

- [Shi, Tables 1–3](https://pmc.ncbi.nlm.nih.gov/articles/PMC6165767/#t2-jpr-11-2039) accounts for 20 of the 26 reference pairs. Four initial pairs matched. The reader lost the scale on numeric week rows in Table 2. It also proposed the entire cohort in Table 1 and 16 marginal observations in Table 3. At week six, the MSAT summary (82 participants) includes two of the four randomized groups of 41. The same people also appear in the other factor's analysis. These published summaries require their own analysis population and membership links. Treating them as additional independent groups would double count participants.
- [Eslamian, Tables 1 and 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC6954538/#Tab3) contributes six pairs. The audit held both initial observations because the cited description did not match its narrow pain-scale phrase. The caption of Table 3 mentions changes alongside absolute values. The reader excluded all four eligible observations there.
- [Minakawa](https://pmc.ncbi.nlm.nih.gov/articles/PMC11020276/) has no eligible pairs under the predefined summary statistic rule. Retain the article in the corpus.

The initial batch of eight proposed spans failed validation. Testing each unchanged span separately identified four rejected Shi group mappings. The exact axis guard did not accept the comma before the sample size. Archive all proposals and score the explicitly retained subset of four separately. No silent retries or modified quotations. No shoulder candidate had complete review context. All readers missed all 14 post-baseline observations. The accepted spans added no matches. The same Codex session transcribed the reference and proposed spans. This small, concentrated sample has no independent adjudication and cannot establish general accuracy or treatment effects.

### Reproduce offline

From `backend/`, run the scorer on frozen reports. Use the same command with `baseline.json` or the second series' `rules.json` to compare readers.

```sh
python -m scripts.score_pain_tables tests/fixtures/alg11 tests/fixtures/alg11/observed.json
python -m scripts.score_pain_tables tests/fixtures/alg11/retest tests/fixtures/alg11/retest/observed.json
```

For a fresh shoulder replay, supply the original JATS article bytes in the order below and a new output path. Source fingerprints are checked by the scorer. An updated XML file is a different input. Keep the original raw proposals for diagnosing the rejected batch.

```sh
python -m scripts.audit_pain_context PMC11020276.xml PMC6165767.xml PMC6954538.xml --proposals tests/fixtures/alg11/retest/accepted.json --out replay.json
python -m scripts.score_pain_tables tests/fixtures/alg11/retest replay.json
```

Omit `--proposals` for rules alone. Use `--packet` to prepare an offline source packet for extraction. Reproducing the first frozen audit requires the code at 71b0001 on the research branch and the first series' proposals from the archive. No automatic import into the graph or publication is permitted by this experiment.

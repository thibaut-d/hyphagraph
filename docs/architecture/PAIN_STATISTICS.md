# ALG-14 | Local statistical evidence and masked table selection

## Prospective lock

Evaluate the same JATS tables twice. Both selectors use the ALG-13 masked packet and the same strict Layout schema and ALG-14 scoped validator. One selector uses fixed rules (`scripts.select_pain_maps`), the other is the current Codex session choosing regions and literal quotes. They can differ in selected cells, visit and group axes, instrument and cited text. Neither can supply a result, unit, effect, sample size or score. Do not interpret this comparison as a general model evaluation. No paid API request, patient data, graph update or deployment.

### Roster

Europe PMC title search for acupuncture, pain and randomized/randomised, abstract VAS, NRS or visual analog/analogue scale, open access. Exclude protocols, reviews, meta-analyses and retraction titles. Searches returned 16 (2023–25) and 23 (2018–22). Remove prior ALG articles, explicit nonrandomized, economic or secondary reports, healthy volunteer and electronic shoe studies by metadata. Keep all 16 below in order regardless of availability, outcome, statistical format or table layout. No replacement.

- 2023–25: PMC10449141, PMC12227939, PMC12121775, PMC12303989, PMC12453036, PMC12682433.
- 2018–22: PMC6084088, PMC6304674, PMC6886190, PMC6935824, PMC7131997, PMC7731605, PMC7994087, PMC8232932, PMC8488730, PMC9364130.

### Procedure

1. Test the statistical rules against synthetic counterexamples and the previous 12 development articles only. Freeze code and roster before downloading the new JATS sources from PMC OAI.
2. Generate both maps from the same masked data before inspecting unmasked tables. Freeze maps, then separately transcribe printed reference cells before opening reader results. Keep rejected cases. No post-test adjustments on this set. This session provides both assisted layouts and a provisional reference. Independent adjudication remains unavailable.
3. Reuse ALG-13 eligibility. Count table coordinates, not independent samples. Include arm-specific point-in-time pain intensity VAS or numerical pain ratings (NRS/NPRS) with an explicit table mean and SD definition, including repeated occurrences. Exclude changes, between-group contrasts, per-protocol subsets, pooled or whole samples, other outcomes and ambiguous dispersion. Preserve source group label minus n. Use baseline for an explicit baseline, pre-treatment or zero week, otherwise preserve visit number or unit and time. Keep screening separate.
4. Score correct numeric candidates, group plus visit plus numbers, post-baseline, missed, held and unsupported cells. Report literal label agreement separately from accepted population classification. Report the count of mixed interval cells in this new set independently of the earlier development replay. No automated comparisons or independent counting are authorized.

## Results

The research branch recorded the code and roster at 6dc75c5, the two masked selections at cd8c924 and the reference at db94a45. All 16 JATS articles were available via [PMC OAI](https://pmc.ncbi.nlm.nih.gov/tools/oai/). As in ALG-13, masking obscured result pairs, but some numeric fragments, adjacent SD values, bounds and text were visible. This was a supervised task within a single Codex session, without a separate model API or blind adjudicator.

### Known cases

The original 12-paper ALG-13 replay with the same maps went from 3 to 30 exact proposals out of 30, including 11 non-baseline occurrences. Ten cells from [Lee's knee trial](https://pmc.ncbi.nlm.nih.gov/articles/PMC11725237/#t0002) retained their printed SD, confidence limits and 95% level. Twelve conflicting SE/SD observations in [a separate lumbar trial](https://pmc.ncbi.nlm.nih.gov/articles/PMC6291972/#Tab5) stayed on hold. The default unscoped reader reproduced the previous report. **None of the new eligible cells tested the same combined mean, SD and interval notation.** The ten interval recoveries are development results only.

### New articles

| Outcome across 109 eligible occurrences | Automatic | Codex layout |
|---|---:|---:|
| Exact numeric pair and coordinates, including holds | 26 | 72 |
| Group label matched, including holds | 26 | 58 |
| Visit label matched, including holds | 26 | 26 |
| Held eligible measurements | 4 | 50 |
| Missed | 83 | 37 |
| Exact candidate with both labels | 22 | 22 |
| Exact candidates outside the baseline label | 19 | 19 |
| Unsupported or numerically wrong candidates | 0 | 0 |

Counts of matched labels are separate diagnostics. A matching string does not confirm the population. Both selectors proposed exactly the same 22 cells, all from two papers. The assisted run also held ten outside-scope cells, so the raw scorer shows 60 total holds. The non-baseline denominator of 94 includes visit labels other than baseline, even visit 1. Do not equate it with a count of independent follow-ups.

| Source | Eligible | Exact pairs located, automatic / assisted | Both selectors proposed | Limitation or observation |
|---|---:|---:|---:|---|
| [Lee](https://pmc.ncbi.nlm.nih.gov/articles/PMC10449141/#pone.0281968.t003) | 6 | 6 / 6 | 6 | Three groups before and after treatment |
| [Gyeltshen](https://pmc.ncbi.nlm.nih.gov/articles/PMC12227939/) | 6 | 0 / 0 | 0 | Separate parenthesized plus-minus column |
| [Allam](https://pmc.ncbi.nlm.nih.gov/articles/PMC12303989/) | 4 | 0 / 4 | 0 | Space-separated pre and post labels |
| [Orak](https://pmc.ncbi.nlm.nih.gov/articles/PMC12682433/) | 14 | 0 / 14 | 0 | Instrument embedded in visit, statistic embedded in arm |
| [Wu](https://pmc.ncbi.nlm.nih.gov/articles/PMC6084088/#t2-jpr-11-1489) | 22 | 0 / 22 | 0 | SD in adjacent column, abbreviated hours and event-based timing |
| [Wang](https://pmc.ncbi.nlm.nih.gov/articles/PMC6304674/) | 8 | 0 / 0 | 0 | Group banners and body-row visit headings |
| [Peacock](https://pmc.ncbi.nlm.nih.gov/articles/PMC6886190/) | 21 | 0 / 0 | 0 | Counts before mean and SD. Included pre-session pain log as 0–10 self-rating from methods, excluding differences and disability. This classification needs independent review |
| [Jeong](https://pmc.ncbi.nlm.nih.gov/articles/PMC7131997/) | 8 | 2 / 8 | 0 | Numeric week labels, CI abbreviation in a note also defining observed SD |
| [Svahn Ekdahl](https://pmc.ncbi.nlm.nih.gov/articles/PMC8488730/) | 2 | 0 / 0 | 0 | Evening pain row combines mean, SD, median and extremes |
| [Tu](https://pmc.ncbi.nlm.nih.gov/articles/PMC9364130/#zoi220727t2) | 18 | 18 / 18 | 16 | Initial pair in each arm held. Minute zero is measured from completion of manipulation |

Six papers contributed zero eligible structured observations. Pu and Lv report other summaries, Xu and the 2019 Wang trial lack explicit table SD definitions for the relevant pairs, Bakacak provides an image and De La Torre Canales reports pressure thresholds. All remain in the denominator of papers. This is a convenience sample of layouts, not an efficacy comparison.

### Post-test range review

A separate read-only diagnostic follows the observation of a discrepancy in Tu. The methods state 0–10 and both table notes state 1–10. Three table means are below 1. The article also describes a repeated-measures model. These observations cannot settle which convention or estimate was intended. Do not correct or pool the numbers. Flag all 16 candidate cells of that instrument for verification and retain exact locations and original values. This leaves six proposals without this specific warning, all in Lee. None is validated. The check is exploratory, matches a limited set of English phrases and may conflate instruments sharing an acronym. It did not change the frozen scores.

### Replay

From `backend/`, run the first two commands using archived reports alone. To reproduce extraction, use new output names and replace `ARTICLES` with the exact source XML paths in roster order. The OAI article element was serialized as UTF-8 by Python ElementTree. Hash mismatches fail closed. Add `--source-dir` pointing to the XML folder with PMCID.xml filenames to repeat the range diagnostic.

```sh
python -m scripts.review_pain_statistics tests/fixtures/alg14 tests/fixtures/alg14/baseline.json
python -m scripts.review_pain_statistics tests/fixtures/alg14 tests/fixtures/alg14/observed.json
python -m scripts.map_pain_tables ARTICLES --packet --out packet.json
python -m scripts.select_pain_maps packet.json --out automatic.json
python -m scripts.map_pain_tables ARTICLES --scoped --maps automatic.json --out automatic-run.json
python -m scripts.map_pain_tables ARTICLES --scoped --maps tests/fixtures/alg14/maps.json --out assisted-run.json
```

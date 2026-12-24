# ALG-09 held-out pain table benchmark

## Protocol locked before looking at article tables

- Europe PMC, 2010–2025 inclusive, open access, acupuncture in title. Fibromyalgia in title and randomized/randomised trial in title, excluding protocols and meeting abstracts. For osteoarthritis in title, require indexed randomized controlled trial type and randomization in title, taking the first four returned, excluding explicit protocols and animals. This is a convenience sample. Fix the list below even if a report has no outcomes, only images, no compatible statistics or fails retrieval.
- Fibromyalgia: PMC8432086, PMC7146219, PMC3518980, PMC2852376.
- Knee osteoarthritis: PMC12239255, PMC12257676, PMC9351930, PMC7478827.
- ALG-08 accepts just two identifiers and is unchanged. The new offline script takes complete JATS XML articles as input. One rule set for all documents. Only synthetic layouts used for development. No DOI, table selection, per-article labels, exceptions or expected values in the reader.
- Count every printed group-level pain intensity VAS or numerical rating (NRS/NPRS) mean and SD pair, including baseline and follow-up. Count each printed cell once, even when repeated across tables. Exclude change scores, between-group effects, other outcomes and other summaries. Record separately when spread is unspecified, and do not infer SD from the ± sign alone. Use explicit table context to qualify SD. Preserve the article and table identifier and 1-based grid coordinates after span expansion.
- Read source tables separately before opening extractor output. Compare exact numbers and cell location. Inspect whether labels recover instrument, arm and visit. Report wrong, missed, held and unscorable results separately. Even correct pairs stay outside the catalogue. This tests structured table reading, not PDF conversion, article quality or treatment efficacy.

## Results from the frozen reader

Commit `0016829` fixed both the protocol and reader before article tables were retrieved. ALG-08 itself rejects every PMID in this set. No test article was used to change the ALG-09 reader. The baseline uses published XML, without OCR or PDF layout recovery.

| Paper | Address | Exact / eligible | Interpretation |
| --- | --- | ---: | --- |
| [Garrido-Ardila 2021](https://www.mdpi.com/2077-0383/10/17/3765) | Tables 1 and 2 | 0/12 | Four tables under floats-group were skipped. Table 1 also splits mean and SD across two columns. Count the three arms, excluding the pooled total. Table 2 repeats these three baseline pairs and includes six later measurements. |
| [Schweiger 2020](https://www.mdpi.com/2072-6643/12/3/821) | Table 1 | — | Also in floats-group. Two baseline pairs are described by the statistical methods. Only age explicitly identifies SD in the table. |
| [Hadianfard 2012](https://pubmed.ncbi.nlm.nih.gov/23285415/) | Table 2 | — | Median and range. No candidate. Malformed spans in the separate demographics table. |
| [Itoh 2010](https://link.springer.com/article/10.1186/1749-8546-5-11) | Tables 2 and 3 | 2/2 | Correct initial VAS in mm. A and B survive but visit identity needs external context. Follow-up summaries use medians and interquartile ranges. |
| [Wei 2025](https://link.springer.com/article/10.1186/s12906-025-04985-w) | Table 2 | — | Mixed summaries. One post-treatment cell in the waiting list group has one spread, consistent with SD but the note permits both summary types. Retain for inspection. |
| [Nie 2025](https://link.springer.com/article/10.1186/s12984-025-01692-y) | Table 1 | 0/3 | Scale on the previous row, next row names the statistic only. |
| [Woo 2022](https://doi.org/10.1097/MD.0000000000029306) | Tables 2 and 3 | 3/8 | Five cells with footnote markers missed in Table 3. Two cells held in Table 2 with unspecified spread and a stale sex heading. Thread embedding at baseline reads 5.20 in Table 2 and 5.21 in Table 3. Preserve both. |
| [Jun 2020](https://doi.org/10.1097/MD.0000000000021957) | Table 1 | — | Protocol, schedule only. No candidate. |

- Eight inputs, 23 table wrappers. Sixteen scanned, five outside the body, one invalid span and one without a unique text table. Four articles had strictly eligible pairs. Only two yielded candidates. A dash means no strictly eligible pair, never a successful extraction.
- Five of 25 exact at their source addresses (20%). Four of 13 at baseline and one of 12 later. No incorrect numbers among five proposed pairs. Only three of the five show both a group and an explicit time in the emitted labels. The raw candidates are unsuitable for automatic use. There is no automatic conversion to clinical observations.
- The 25 are printed arm-level pairs. They include repeated baselines. This is coverage of printed data, not independent measurements. Five additional pairs are reported separately in the CSV. Two require the methods, one is mixed, and two have unspecified dispersion. Including methods-only pairs would yield 5/27. Including the mixed case as well would yield 5/28.
- The reference was read separately by the same AI agent before opening output. All 30 pairs were rechecked against XML coordinates. Neither a human reference nor independent adjudication is available. The convenience set is small and biased toward open access. No inference about treatment effects or general extraction accuracy follows.

## Reproduction

The retained observation file is the Europe PMC rerun. Download each full XML article from `https://www.ebi.ac.uk/europepmc/webservices/rest/{PMCID}/fullTextXML` using the PMCID list above, keeping raw bytes in a separate directory. Do not copy article text into the repository. The first run used [PMC OAI](https://pmc.ncbi.nlm.nih.gov/tools/oai/) article elements for three retrievals during timeouts. All eight table outputs, including cell text and statuses, were identical when rerun on Europe PMC inputs. No parameter changed.

Run from `backend/` with the project environment. Use exactly the eight XML files and an unused output path. The second command alone scores the archived results without any downloads.

```sh
python -m scripts.benchmark_pain_tables /path/to/eight/PMC*.xml --out /path/to/new-run.json
python -m scripts.score_pain_tables tests/fixtures/alg09 tests/fixtures/alg09/observed.json
python -m scripts.score_pain_tables tests/fixtures/alg09 /path/to/new-run.json
```

The scorer rejects changed source hashes and duplicate addresses. References in `tests/fixtures/alg09/reference.csv` are never passed to the reader. The spread field in the CSV is named sd for scoring the strict subset. Outside that subset treat the field as a printed second number pending qualification. Evaluation compares the two decimal values and the exact coordinates, without rounding or fuzzy matching. Separate columns must both be located. Labels are inspected separately. The evaluator does not resolve study identity across reports.

Future runs using these articles for development are regression tests. Use new, preselected papers to validate any updated rules. See TODO.md for tracked findings.

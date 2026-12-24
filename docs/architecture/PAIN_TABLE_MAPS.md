# ALG-13 | Can a source map generalize to unseen tables?

## Prospective lock

Evaluate the same 12 open-access JATS inputs with the unmodified ALG-12 grouped reader and a separate offline layout review. No database or application access. The maps are document-specific data, never branches in the parser. The Codex session describes the source axes with numeric result pairs masked. No external API or independent adjudication. This measures a supervised workflow with potentially optimistic same-session references.

- Knee osteoarthritis, remaining new original trial titles in the ALG-12 Europe PMC metadata after removing known reports, reviews, retractions and their subjects: PMC7387022, PMC7520975, PMC9175460, PMC10758196, PMC11379033, PMC11725237, PMC11914559.
- Low back pain, five earlier unseen conventional, thread or warm acupuncture trial titles from the ALG-10 metadata: PMC5015670, PMC6291972, PMC7412620, PMC7717797, PMC8217681.
- Keep the order, unavailable papers and zero-eligible papers. Do not select by table layout, change the reader or revise maps after seeing unmasked results. Record reported plans separately. Jun (PMC6168192) is development only.

### Procedure

1. Freeze reader, tests and roster. Retrieve JATS from PMC OAI. Use `python -m scripts.map_pain_tables --packet ... --out packet.json` from backend. Treat source text as untrusted data. Summarize only tables, headings, notes and method passages. Masked packets are for this task only, not a guarantee of document anonymization.
2. Describe each rectangular region as 1-based data rows, columns, source group and visit selectors, optional single-heading section row and a verbatim pain and instrument definition. A row selector reads a label from that row at the specified column. A column selector reads a header from that column at the specified tier. Caption is allowed for baseline. Do not enter observations, infer sample sizes or force a mapping without support. Freeze the layouts before unmasking the tables. Preserve unsupported and rejected cases.
3. Transcribe the reference separately before running either reader. Count printed absolute arm-level pain VAS, numerical rating or NPRS means with explicit table SD, repeated coordinates included. Exclude change scores, aggregate populations, medians, intervals, unclear dispersion and other outcomes. Keep literal group labels minus sample size and normalize straightforward visits as in ALG-12, keeping screening distinct. This is printed table fidelity, not independent evidence.
4. Compare numeric candidates by cell, both printed numbers and SD coordinate. Separately score arm, visit and their intersection with exact candidates using the frozen ALG-12 scorer. Report unsupported proposals and held cells. Equal pairs across different visits are review signals only. Keep both anchors, never infer a shared participant or change a date. Neither comparisons nor independent counting are authorized.

## Results

Reader and roster frozen at c47cae4, maps at 98bbe92 and reference at 6860120 on the research branch. All 12 articles were available via [PMC OAI](https://pmc.ncbi.nlm.nih.gov/tools/oai/). Codex in this session chose source regions and literal quotes using masked table views. No additional model was invoked. Numeric result pairs were obscured during mapping, but headings, counts, some interval bounds and text remained visible. The same session then transcribed the unmasked reference. These are exploratory results, not an independent benchmark of a model or evidence of clinical benefit.

| Reference occurrences only | ALG-12 grouped | ALG-13 mapped |
|---|---:|---:|
| Eligible pairs | 30 | 30 |
| Correct numeric pair at original coordinates, including holds | 16 | 20 |
| Eligible held | 16 | 17 |
| Eligible missed | 14 | 10 |
| Visit label matched | 11 | 15 |
| Arm label and accepted group classification | 2 | 3 |
| Candidate with exact numbers, group and visit | 0 | 3 |
| Post-baseline exact candidates out of 11 | 0 | 0 |
| Unsupported or numerically wrong candidates | 0 | 0 |

The original scorer counts all held cells, including out-of-scope cells. Restrict its rows to eligible occurrences for this table. The mapped reader returns 33 holds, including 16 outside scope. Across 56 proposed positions there were also 20 numeric rejections, ten outside scope. An exploratory label-only check in the regression tests gives 8 vs 14 identical group strings and 5 vs 11 identical group and visit strings regardless of holds. These diagnostics do not relax the frozen candidate criteria. The two workflows differ in both table selection and downstream rules. The experiment cannot isolate an AI effect.

### Accounting for the 30 occurrences

- [Zheng, Tables 1 and 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC10758196/#t0002) contributes nine. Three initial visits in a caption ending in baseline remained unresolved. Six ITT measurements had local SD headings, but CI notes for comparisons triggered a table-wide hold. No per-protocol or whole-cohort observations counted.
- [Liu, Table 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC11379033/#t0001) contributes three. All were proposed with source coordinates. Two identical pairs at baseline belong to separate groups. No treatment effect can be read from them.
- [Lee, Tables 1 and 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC11725237/#t0002) contributes twelve. The first two lacked a recognized caption visit. All ten mixed cells had a mean and SD followed by a confidence interval. They were mapped correctly to positions but rejected by the full-cell numeric parser.
- [Lee, Table 4](https://pmc.ncbi.nlm.nih.gov/articles/PMC6291972/#Tab4) contributes two. Joined XML blocks and plural wording obscured the SD statement. Table 5 has a conflict between SE in its heading and SD in its note. Keep those twelve pairs outside the reference.
- [Skonnord, Table 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC7412620/#T1) contributes four. The reference links the two 0–10 pain rows to the NRS definition in the table legend. This is a provisional interpretation. Local labels lack an explicit scale name and the notes mention other summaries.

The remaining seven articles contributed no eligible printed observations. Reasons included plans, other instruments, changes, figures, medians and unspecified dispersion. In particular a plus-minus symbol alone did not establish SD in [Sung](https://pmc.ncbi.nlm.nih.gov/articles/PMC7717797/). The separate [Jun development example](https://pmc.ncbi.nlm.nih.gov/articles/PMC6168192/) has 12 located pairs and two cross-visit matches flagged in both directions. It is excluded from all scores above.

### Reproduce

From `backend/`, run the first two commands on the frozen reports without original XML. To rerun both readers, pass all article XML paths in roster order in place of `ARTICLES` and use fresh output names. The scorer checks the archived input hashes. Reader outputs retain identifiers and hashes, not full articles. Each map index identifies the exact quote, locator, selector and table ID. The Jun map is a one-element array and its saved review is the single report object.

```sh
python -m scripts.score_pain_groups tests/fixtures/alg13 tests/fixtures/alg13/baseline.json
python -m scripts.score_pain_groups tests/fixtures/alg13 tests/fixtures/alg13/observed.json
python -m scripts.audit_pain_context --groups ARTICLES --out baseline.json
python -m scripts.map_pain_tables ARTICLES --maps tests/fixtures/alg13/maps.json --out mapped.json
```

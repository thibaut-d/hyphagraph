# Trial observations and reproducible figure checks

An explanation can include a comparison of individual trial rows from two published reviews. The comparison is read-only and unreviewed. A numerical match does not establish a clinical conclusion, shared cohort, extraction method or error in a publication.

## Evidence model

- A publication is identified by its PMID and DOI. The curated catalogue in `backend/data/trial_observations.json` is versioned in Git. Increment the report revision and retain the original table locator when correcting a transcription. There is no automatic ingestion or independent human verification of this catalogue.
- A trial record names its intervention and control arms independently of their order, including arms left outside the chosen contrast. Arm sizes are analysis group counts. They do not prove complete follow-up at every visit.
- A measure carries an outcome key, instrument, row, table and page. The observation key within a publication is **measure × visit × arm**. Each observation contains a reported mean and standard deviation. Missing fields are nullable. Missing observations cannot be inferred from adjacent rows or the other arm.
- Visits use a baseline or treatment-end anchor. An offset of one month means one month after treatment, regardless of treatment duration. Treatment weeks are separate from the visit and from the review subgroup. Visits outside the explicit comparison scope remain readable without an estimate.
- A contrast links two distinct arms and one measure to review figure rows. Each row has an explicit or candidate reference, a published SMD and a proposed method. A change score check also identifies its candidate visit, both change means and their standard deviations. This association is a hypothesis, even if the arithmetic matches.
- The API returns raw observations and calculated checks in separate objects. The join keys are the contrast key, visit key and review PMID. No trial observations enter relation revisions, claim inference, pooled review weights or expert decisions.

## Reading path

`GET /api/explain/trials/{pmid}` returns the trial record and deterministic checks, or JSON null for an unindexed PMID. The endpoint accepts no supplied statistical inputs. The existing claim comparison resolves the original publication via both review tables. It requires a unique contrast matching outcome, source identifiers, arm sizes, reference numbers, reference status, figures, subgroup and printed SMD before displaying results. An incompatible record stays unlinked. A request failure has an explicit retry state.

For each eligible endpoint the service computes Cohen's d as the treatment mean minus the control mean divided by the pooled within-group SD. The pooled variance weights each arm variance by its group size minus one. For the change hypothesis it uses the review's change SDs only for the designated visit, only when both changes match baseline differences to two decimal places. It applies the approximate Hedges correction 1 − 3/(4N − 9). Scores are compared at the precision of the two-decimal figure rows. No confidence intervals, weights or pooled estimates are recomputed. See [standardised mean differences](https://pmc.ncbi.nlm.nih.gov/articles/PMC6916299/).

## Current evidence

[Karatay et al.](https://doi.org/10.1093/pm/pnx263), Table 1, p. 620, reports VAS scores in three groups through three months. The checked control is penetrating sham. [Martin et al.](https://doi.org/10.4065/81.6.749), Table 3, p. 755, reports the FIQ pain item through seven months. Its authors describe baseline adjustment. The MPI pain score and FIQ total are different measures. Both are compared to [Jin Figure 3A](https://pmc.ncbi.nlm.nih.gov/articles/PMC13033417/#f0003) and [Ye Figure S2](https://ndownloader.figshare.com/files/61456015#page=3). Ye's plot does not specify reference numbers or individual measurement visits.

The initial contract covers continuous outcomes, two-arm contrasts, post-treatment month offsets and a single source article per trial record. It does not resolve multiple publications of one cohort, changing denominators or patient-level measurements. Add an explicit observation model for those cases before calculating further estimates. No database migration or API write path is involved.

## Independent table extraction

From `backend/`, run the offline extractor against locally held copies. Use a new destination. Inspect the resulting diff before updating `data/trial_table_candidates.json`.

```sh
uv run python -m scripts.extract_trial_tables --karatay-pdf karatay.pdf --martin-text martin-table3.txt --output candidates.json
```

- [Gazi University PDF](https://avesis.gazi.edu.tr/yayin/84ff1c2a-8d90-4d99-9339-1f4a25c611b1/effects-of-acupuncture-treatment-on-fibromyalgia-symptoms-serotonin-and-substance-p-levels-a-randomized-sham-and-placebo-controlled-clinical-trial/document.pdf#page=6), page 6 of the file. The adapter checks the Karatay DOI, Table 1, three group headers and the ordered VAS rows before the tender point count. In this PDF, pypdf 6.5 reads the plus/minus sign as a 6 next to the standard deviation. Only this layout permits that encoding between fixed-precision scores.
- [Martin article indexed by Atrium Health](https://atriumhealth.org/documents/northeastinternalintegrative/research-library/fibromyalgia/symptomsimprovement.pdf#page=7), Table 3. Direct PDF retrieval failed. The input is the indexed text from the table title through the adjustment footnote inclusive, UTF-8 with LF line endings and a final newline, excluding index line markers. The adapter checks the four visit headings, repeated treatment and control columns and the SD note. It extracts the Pain row in the FIQ section before Fatigue, excluding MPI. The DOI and page for this excerpt come from source selection, not automatic document identification. The optional `--martin-pdf` path requires the same text layout on PDF page 7 and has not been verified on the original file.

The extractor reads neither the catalogue nor the review estimates. These two explicit layout mappings do not constitute a general PDF reader. Inputs stay outside Git. Each candidate records the SHA-256 of the supplied bytes and parser version. Index changes can affect the hash. Malformed or ambiguous layouts stop generation before writing any file.

The optional `extraction` field on a trial explanation compares the candidate against the returned catalogue revision. Publication, locator, outcome, instrument, arm and visit identities must line up. Each arm at each visit counts once. Exact equality of both mean and SD is required. Missing numbers remain missing and differences are visible even outside the selected contrast. Extraction never updates the catalogue or drives effect estimates. Agreement is a transcription check only. Both inputs can share errors and neither has human sign-off.

## Security: e2e stack exposed to the Internet (2026-12-02)

While screenshotting the redesign, `docker-compose.e2e.yml` was started on the
server with ports published on `0.0.0.0` (3001 Vite dev server, 8001 API with
test-only routes such as `/api/test/reset-database`, 5433 Postgres). At 19:23 UTC
a scanner exploited the Vite dev server (`import.meta.glob` option injection,
Vite 5.4.21) and ran code as root inside `hyphagraph-e2e-web`: in-memory
`/_sw_rpc` backdoor, attacker SSH key appended to the container's
`authorized_keys`, harvest of `.env` / cloud / AI credentials. The harvest
returned only `VITE_API_URL`. The container had no volumes and no Docker socket
and was removed; `/home/ubuntu/.ssh/authorized_keys` on the host does not
contain the attacker key (`ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIP5tzeQzmweqOAYb4as9E+qLHetux71IlzpWhlT3hHat`).

- [x] SEC-1 `docker-compose.e2e.yml`: publish 5433 / 8001 / 3001 on `127.0.0.1` only.
- [ ] SEC-2 Check as root that `/root/.ssh/authorized_keys` does not contain the
  key above and that `/etc/sudoers.d/` has no new `99-*` file (not readable
  without root from the session that found the incident).
- [ ] SEC-3 Check whether a Vite release fixes the `import.meta.glob` option
  injection and upgrade `frontend/package.json` (needs agreement: dependency
  change). Until then, never expose a Vite dev server without the edge Caddy and
  basic auth in front (dev.algiagraph.com already has both).

## Primary chronic pain guidance · 21 December 2026

Objective. Index adult French HAS and US guidance as traceable statements in
the reference graph. Use the existing source, revision and relation services
from a scoped import in `backend/scripts/` and a register in `backend/ingestion/`.
Assume the main primary pain families. Distinguish broader populations, society
guidance and regulatory opinions. No deployment, schema or scoring changes.

- [x] PAIN-G-1 Check original documents, locators, scope and duplicate sources.
- [x] PAIN-G-2 Validate the import on dev, apply to the reference graph and verify
  source links, current roles, passage matches, zero finding weight and a no-op rerun.

[Register and scope](docs/research/DOULEURS_CHRONIQUES.md). Dev rollback verified.
Reference batch `pain-guidance-2026-12` added 14 sources and reused PMID 35536143.
Read back 233 relations across 15 sources via the public API, with 514 roles,
233 matched passages, attributed revisions and no study votes. Fresh downloads
reproduced the bundle. No additions on replay. 56 targeted tests passed.
Automated indexing only. See the register for the limits of the selected texts.

- [x] PAIN-G-3 Extend the register with federal US guidance. Check issuer,
  population, recommendation strength and exact passages. Keep patient information
  separate from clinical guidelines and preserve the original 233 entries.
- [x] PAIN-G-4 Test the register, rehearse with rollback on both databases,
  apply the additions to the reference graph, verify public readback and replay,
  and update the French catalogue.

[Federal US index](docs/research/DOULEURS_CHRONIQUES_US.md). Added 80 statements
from eight federal documents, including 44 clinical guideline entries, 33 patient
information entries and three FDA safety instructions. Public API verification
preserved all previous IDs and digests. Cumulative totals are 313 relations,
23 sources, 760 roles and 313 exact matches, including 109 federal entries.
Fresh downloads reproduced the bundle, replay added nothing, and all 59 targeted
tests passed. The original automated review limitations still apply.

- [x] PAIN-G-5 Verify the eight international chronic pain references, select adult
  recommendations and map exact passages, source grades, populations and targets.
- [x] PAIN-G-6 Extend the register and test safe incremental inclusion of missing
  passages. Preserve prior source versions, all 313 relations and review decisions.
- [x] PAIN-G-7 Rehearse on dev and reference with rollback, apply once to the
  reference graph, verify live IDs, roles, anchors, zero votes and a no-op replay.
  Update the linked French catalogue. No deployment or scoring changes.
- [x] PAIN-G-8 Preserve the distinction between opioid use and opioid use disorder
  during entity matching. Revise only the two new affected roles and retest.

[International selection](docs/research/DOULEURS_CHRONIQUES_TRANSVERSALES.md).
250 additions from eight references, ten new source records and a CDC revision.
Public readback verified 563 current relations from 33 documents, 1,393 roles
and 563 matched spans. All 313 earlier IDs and digests were preserved. CDC 12
and HHS p. 46 1C received role revisions linking the diagnosis, with prior
revisions preserved. Replaying added nothing. 91 targeted tests passed.
Fresh downloads plus the HHS transcript reproduced the bundle. The HHS host
returned HTTP 403 to direct downloads, so the 22 selected passages were read
from the indexed official PDF. The register explains how to restore the
verified transcript. No deployment, no human clinical validation.

## Chronic pain meta-analyses · 21 December 2026

Objective and scope. Check the reference graph against PubMed for overlapping
chronic pain syndromes and commonly missed causes. Use `backend/ingestion/`,
the existing source and extraction services and a separate dev check. Leave
the workbench prototype, schema, scoring and historical decisions untouched.

Assume all years and languages. Keep a wider screening set separate from
indexed, relevant meta-analyses. Preserve overlapping topics, original
identifiers, abstracts, provenance, null results and conflicting claims.
Risks include false matches, retractions, double counting, incomplete abstracts,
cost of model calls and approving unrelated pending work.

Agents continuing PAIN-MA-25 can claim a batch in
[Parallel extraction assignments](#parallel-extraction-assignments).

- [x] PAIN-MA-1 [Search and screening register](backend/ingestion/pain_meta_20261221/README.md).
  Verified all 30 queries and 3,973 unique PubMed records. Matched 2,895 selected
  records to 2,895 distinct sources, including one DOI alias. Of these, 2,415
  carry a PubMed meta-analysis type and 480 are title-based candidates.
- [x] PAIN-MA-2 Dev rollback check and scoped import on algiagraph.com. Added
  2,744 documents, preserved 151 existing sources and restored 32 truncated
  abstracts by revision. Verified backup `hyphagraph-20261221T003231Z-pre-pain-ma.dump`.
  Corrected inline XML text handling and network review classification locally.
  No application deployment. No paid calls.
- [x] PAIN-MA-3 Initial extraction across 15 topics. Verified 81 new relations
  from 37 sources by exact passage, source ID, roles, direction and API readback.
  73 supporting, 7 neutral including one uncertain and 1 contradictory. Automatic
  checks only. The 17 previously eligible pending relations were untouched.
  87 focused tests passed. Local report and per-PMID queues in `.temp/pain-ma/`.
- [ ] PAIN-MA-4 `backend/ingestion/pain_meta_20261221/screening.csv:2` Complete
  eligibility review for the 480 candidates and the records outside selection,
  especially 719 secondary matches. Check full texts for unresolved cases and
  cross-check other databases before claiming comprehensive coverage.
- [ ] PAIN-MA-5 `backend/scripts/ingest.py:218` Only 184 selected sources have
  current relations (1,429 relations). Screen the 2,710 with no staged relation
  before extraction. Process by source ID and restrict admission to the new
  staged IDs. Reconcile residual and partial extractions, including the 147
  pending relations. PMID 22739992 already has five pending and none admitted.
  Check overlaps such as 27849389 and 23284879 before reusing trial results.
- [ ] PAIN-MA-6 `backend/app/llm/spend.py:13` Only Anthropic usage is metered.
  Before a paid bulk run, confirm the spending limit and account for every
  enabled provider, including retries, or use a provider-side hard limit.
- [x] PAIN-MA-7 Sol Medium subscription pilot on 10 previously unprocessed
  PubMed abstracts (2,834 words). Previewed in a rolled-back transaction and
  admitted 31 relations on algiagraph.com, including 4 neutral or uncertain.
  Verified all 31 source passages and spot-checked direction and source via
  the public API. The PAIN-MA-5 snapshot now has 2,701 sources without an
  admitted relation after this lot. No separately billed API calls. The
  account reported 36% weekly usage before and after the lot in the same
  turn, so exact consumption and projected throughput remain unmeasured.
  PMID and relation IDs are in `.temp/pain-ma/sol-pilot-relations.csv`.
- [x] PAIN-MA-8 Sol Medium lot of 30 abstracts (6,401 words). In the
  reference graph, 36 relations across 25 sources passed automated checks.
  Seven relations remain pending across five sources. Verified every source
  passage and read back a relation through the public API. The shared weekly
  meter read 36% before, 37% after drafting and 37% after verification.
  No separate API charge. The integer meter has no Sol-only breakdown.
  Source and extraction IDs are in `.temp/pain-ma/sol-large-relations.csv`.
- [x] PAIN-MA-9 Sol Medium lot of 50 abstracts. Staged 54 relations from
  48 sources (12,259 words). Admitted 49 across 44 sources, including 11
  neutral or uncertain, and left five pending. Verified all exact source
  passages and read back a neutral relation through the public API.
  PMID 28493226 reports guideline and review material. PMID 39993259 has
  a pooled point estimate outside its printed confidence interval. Neither
  produced relations in this lot. The shared meter stayed at 37% before
  drafting, after drafting and after verification. No separately billed
  API calls. Register in `.temp/pain-ma/sol-50-relations.csv`.
- [x] PAIN-MA-10 Screened 500 eligible PubMed abstracts with no staged or
  admitted relation (148,878 words). Sol Medium and conservative rules
  proposed 94 relations for 87 sources. Previewed in a rolled-back transaction,
  then admitted 29 relations for 28 sources. Seven relations are neutral.
  Verified all 94 exact passages and read back three relations through the
  public API. The shared meter read 37% before and 38% after extraction and
  verification. No separately billed API calls. The selection and relation
  registers are in `.temp/pain-ma/sol-500-queue.csv` and
  `.temp/pain-ma/sol-500-relations.csv`.
- [ ] PAIN-MA-11 Resolve the 65 pending relations from PAIN-MA-10 and read the
  413 abstracts with no staged relation more thoroughly. Of these, 390 had
  no sufficiently clear proposal during the rule-based pass, and 23 require
  more specific roles, full text or review-version reconciliation. These
  states do not establish an absence of evidence.
- [x] PAIN-MA-12 Screened 2,535 sources in five lots of 500 and one of 35.
  Staged 60 verified proposals across 57 sources and admitted 55 on 53 sources.
  Five proposals remain pending. The other abstracts require further reading,
  design confirmation or reconciliation of review versions. In particular,
  four reviews explicitly reported no pooling.
- [x] PAIN-MA-13 Reviewed and recorded decisions for all 78 proposals across
  69 sources initially in review. Admitted 10 unchanged proposals and nine
  corrected replacements. Closed 12 incorrectly attributed proposals and
  superseded nine originals. 47 proposals remain pending.
- [ ] PAIN-MA-14 The first pass has left 2,532 corpus sources without an
  admitted relation, including 43 with pending proposals. Continue source
  reading and resolve the remaining ambiguities. Use
  `.temp/pain-ma/sol-remaining-register.csv` for current per-source state and
  `.temp/pain-ma/sol-remaining-relations.csv` for exact passage and review
  checks. The public API readback and database verification confirmed 74
  new graph relations across 72 sources. The shared weekly meter read
  41% before the run and 42% after the first pass, admission and review.
  No separately billed API calls.
- [x] PAIN-MA-15 Sol Medium follow-up. Corrected and replaced 36 pending
  proposals, preserving original records and marking them superseded. Added
  25 relations from 21 additional publications. Verified 61 exact passages,
  including 16 neutral results, and read back four relations through the
  public API. The shared weekly meter moved from 43% to 44% with no separate
  API charges. Register and relation IDs are in
  `.temp/pain-ma/sol-followup-register.csv` and
  `.temp/pain-ma/sol-followup-relations.csv`.
- [ ] PAIN-MA-16 After PAIN-MA-34, 2,305 selected sources still lack an
  admitted relation. Continue reading the source queue and reconcile
  overlapping review versions and estimates requiring full text.
- [x] PAIN-MA-17 Admitted and verified 51 relations from 50 sources with Sol
  Medium, including five corrections to earlier proposals and one correction
  during this run. Preserved the six superseded proposals in the review
  history, checked exact source passages and read back three relations through
  the public API. The shared weekly meter moved from 44% to 45% without a
  separate API charge. See `.temp/pain-ma/sol-next-register.csv` and
  `.temp/pain-ma/sol-next-relations.csv`.
- [x] PAIN-MA-18 Screened 500 sources with Sol Medium and admitted 53 exact
  passages from 52 sources. Reviewed all 11 existing proposals, admitting
  seven replacements and rejecting two duplicates and one unsupported
  between-group contrast. Retained one proposal in review. Verified exact
  source passages for all 60 admissions and read back four relations through
  the public API. The shared weekly meter displayed 46% throughout the checks.
  See `.temp/pain-ma/sol-500-second-outcome.csv`,
  `.temp/pain-ma/sol-500-second-register.csv` and
  `.temp/pain-ma/sol-500-second-final.csv`.
- [ ] PAIN-MA-19 Resolve the remaining pelvic-pain proposal for PMID 39862640.
  The journal lists the pelvic-pain plot as Figure 1. Its public preview
  did not expose the plot values. Obtain the plot or a correction and check
  whether the reported p-value tests heterogeneity before admitting the contrast.
- [x] PAIN-MA-20 Screened 500 further sources with Sol Medium and admitted
  66 relations from 66 sources. Checked the exact passage for every
  admission and read four relations through the public API. The weekly
  Codex meter moved from 46% to 47%. See
  `.temp/pain-ma/sol-500-third-outcome.csv`,
  `.temp/pain-ma/sol-500-third-register.csv` and
  `.temp/pain-ma/sol-500-third-final.csv`.
- [x] PAIN-MA-21 Added 32 exact, distinct results from 19 sources that
  already had a relation in PAIN-MA-20. The 500-source lot now has 98
  admitted relations. See `.temp/pain-ma/sol-500-third-multi-register.csv`
  and `.temp/pain-ma/sol-500-third-multi-final.csv`.
- [ ] PAIN-MA-22 Continue the multi-outcome pass for the rest of the
  500-source lot. Verify distinct results, comparators and populations
  against their evidence passages, including neutral findings and harms.
  Covered within the corpus-wide review in PAIN-MA-25.
- [x] PAIN-MA-23 `backend/app/services/extraction_canonicalizer.py:97`
  Same-role findings with the same polarity were deduplicated across distinct
  populations, comparators and timeframes. Include applicability qualifiers
  in the claim identity used by both extraction and staging. All 40 targeted
  tests passed. The application code change has not been deployed.
- [x] PAIN-MA-24 Reconciled all 2,895 selected sources with current graph
  revisions and all staged proposals. At baseline 2,308 had no admitted
  relation, 375 had one, and 147 proposals across 55 sources were pending.
  Admitted 35 additional relations across the first 10 rechecked sources
  with Sol Medium and verified their passages and scopes. See
  `.temp/pain-ma/reprise-corpus-suivi.csv` and
  `.temp/pain-ma/reprise-01-verifie.csv`.
- [ ] PAIN-MA-25 `backend/ingestion/pain_meta_20261221/screening.csv:2`
  The presence of a relation does not establish extraction completeness.
  Recheck all selected sources for distinct results, including comparators,
  populations, timeframes, neutral findings and adverse events. Record the
  disposition of each result and whether a full text was checked. Review the
  remaining three pending geographic proposals in PAIN-MA-38 and prioritize the 2,224
  selected sources with zero admitted relations by full-text availability.
  The baseline queue is in `.temp/pain-ma/reprise-revue-tri.csv`. The
  2026-12-22 review admitted 42 exact-evidence relations from five sources,
  archived 38 superseded proposals and four coarser rTMS relations, and
  documented three deferrals pending the geographic IBS results table. The
  post-commit register is `.temp/pain-ma/revue-file01-verifie.csv`.
  The second 2026-12-22 review resolved 29 proposals across six sources,
  admitted 54 relations, archived four prior versions and verified 2,028
  admitted relations corpus-wide. See `.temp/pain-ma/revue-file02-verifie.csv`.
  The third 2026-12-22 review assessed all 79 remaining proposals across
  44 sources. It replaced 63 proposals, rejected 13, and kept three pending.
  It admitted 110 relations, archived 15 prior relations and verified a
  total of 2,123 admitted relations. See
  `.temp/pain-ma/revue-file03-verifie.csv` and
  `.temp/pain-ma/revue-file03-historique.csv`.
  The figure review admitted 66 verified numerical results, superseded 26
  prior qualitative relations and verified 2,163 active relations in the corpus.
  See `.temp/pain-ma/revue-file04-verifie.csv`.
  The first coverage batch admitted 75 relations from 10 previously uncovered
  sources, including primary and sensitivity results and distinct comparators.
  The post-commit check verified 2,238 active relations in the corpus. See
  `.temp/pain-ma/revue-file05-verifie.csv`.
  The second coverage batch admitted 79 relations from 10 previously
  uncovered sources and verified 2,317 active relations. The register
  `.temp/pain-ma/revue-file06-verifie.csv` records estimates and source
  revisions. Remaining results from these sources are tracked in PAIN-MA-42
  through PAIN-MA-45 and the corpus-wide review.
  The third coverage batch admitted 72 relations from 10 previously
  uncovered sources and verified 2,389 active relations. The register
  `.temp/pain-ma/revue-file07-verifie.csv` records estimates and source
  revisions. Remaining results are tracked in PAIN-MA-46 through PAIN-MA-51
  and the corpus-wide review.
  The fourth coverage batch admitted 100 relations from 10 previously
  uncovered sources and verified 2,489 active relations. The register
  `.temp/pain-ma/revue-file08-verifie.csv` records estimates and source
  revisions. Remaining results are tracked in PAIN-MA-52 through PAIN-MA-58
  and the corpus-wide review.
  The fifth coverage batch admitted 110 relations from 10 previously
  uncovered sources and verified 2,599 active relations. The register
  `.temp/pain-ma/revue-file09-verifie.csv` records estimates, scope and
  source revisions. Remaining results are tracked in PAIN-MA-59 through
  PAIN-MA-65 and the corpus-wide review.
  The sixth coverage batch admitted 67 relations from 10 previously
  uncovered sources and verified 2,666 active relations. The register
  `.temp/pain-ma/revue-file10-verifie.csv` records estimates, scope and
  source revisions. Remaining results are tracked in PAIN-MA-66 through
  PAIN-MA-69 and the corpus-wide review.
- [x] PAIN-MA-26 Audited all 2,895 selected sources and all 1,953 admitted
  relations against the current graph. Replayed strict validation for the
  1,907 linked proposals. Compared results manually for 12 sources and
  documented confirmed issues. See `.temp/pain-ma/audit-corpus-rapport.md`.
- [x] PAIN-MA-27 `.temp/pain-ma/audit-corpus-citations-a-revoir.csv:2`
  All 45 original relations with a citation absent from the source revisions
  were superseded by evidence-backed relations while preserving their
  historical records. The remaining admitted relation without a linked
  proposal has an exact quotation and is tracked in PAIN-MA-35.
- [ ] PAIN-MA-28 `.temp/pain-ma/audit-corpus-semantique.csv:2`
  Restore the confirmed omitted meta-analysis results and preserve their
  endpoint, timepoint, population and comparator. Recheck the quantitative
  passages flagged in `.temp/pain-ma/audit-corpus-passages-a-verifier.csv`
  as part of PAIN-MA-25.
- [ ] PAIN-MA-29 `backend/ingestion/pain_meta_20261221/screening.csv:8`
  For PMID 43194491, classify the neutral comparisons for serious adverse
  events and treatment discontinuation as safety outcomes with placebo
  rather than treatment effects on those outcomes.
- [x] PAIN-MA-30 Completed case-by-case source review of the 45 ungrounded
  citations identified in PAIN-MA-27. Confirmed all still active across seven
  sources and recorded source passages and proposed scope, comparator,
  safety-direction and relation-kind corrections. See
  `.temp/pain-ma/audit-45-citations-rapport.md`.
- [x] PAIN-MA-31 `.temp/pain-ma/audit-45-resultats-complementaires.csv:2`
  For PMID 39946383, represent the EHP-30 pain domain separately from pain
  intensity, add the neutral social-support and self-image outcomes, and
  reconcile the duplicated control-and-powerlessness and emotional-well-being
  estimates against the published forest plots.
- [x] PAIN-MA-32 Admitted 22 evidence-backed relations from nine audited
  sources. Marked eight superseded relations as duplicates without deleting
  their records, including five cases from PAIN-MA-27. Added the attributed
  CC BY 4.0 results excerpt for PMID 39946383 in a new source revision.
  Verified every new passage and four results through the public API.
  The corpus has 1,967 admitted relations, 2,305 sources without one, and
  147 pending proposals. See `.temp/pain-ma/audit-suite-verifie.csv`,
  `.temp/pain-ma/audit-suite-historique.csv` and
  `.temp/pain-ma/audit-suite-suivi-corpus.csv`.
- [x] PAIN-MA-33 Replaced 55 redundant or misclassified relations from
  four sources with 25 verified relations and preserved the old records.
  For the two Cochrane editions, kept pooled estimates, statistical effects
  and clinical interpretation distinct, and recorded that the editions
  share trials. Reclassified four study-level meta-regressions from the
  attributed open-access text in PMID 40747709 and consolidated the overall
  indirect active-treatment comparison in PMID 21199320. This addressed 29
  of the original citation issues. The graph has 1,937 admitted relations
  and 147 pending proposals. See `.temp/pain-ma/audit-snri-verifie.csv`,
  `.temp/pain-ma/audit-moderators-verifie.csv` and
  `.temp/pain-ma/audit-corrections-suivi-corpus.csv`.
- [x] PAIN-MA-34 Completed the remaining 11 ungrounded-citation corrections
  across three sources. Admitted 24 verified replacements or additions
  and archived 22 prior relations. Resolved one additional staged proposal
  as a contextual statement with an exact passage. Across the 1,940 admitted
  relations, 1,829 quotations are literal matches and 111 match after
  whitespace and Unicode normalization. See
  `.temp/pain-ma/audit-dernieres-verifie.csv`,
  `.temp/pain-ma/audit-dernieres-historique.csv` and
  `.temp/pain-ma/audit-citations-cloture-corpus.csv`.
- [x] PAIN-MA-35 `.temp/pain-ma/audit-corpus-validation-stricte.csv`
  The remaining unlinked admitted relation, PMID 29489029
  `6f49a890-405f-461e-888e-43ac2cde3d56`, attributed a pooled
  benefit–harm conclusion to one drug. The replacement explicitly applies
  to the duloxetine or milnacipran trial arms and links to the source passage.
- [ ] PAIN-MA-36 `backend/ingestion/pain_meta_20261221/screening.csv:423`
  PMID 41702296 now has the estimates and intervals for all 24 usual-care
  comparisons and all 14 other statistically significant network contrasts in
  Figures 4–6, including Education versus Flexibility Exercise. Reconcile the
  remaining nonsignificant contrasts against the league tables and verify the
  direct pairwise estimates and comparators in Appendices 10–11. Keep network
  estimates, direct pairwise estimates and SUCRA rankings distinguishable.
- [x] PAIN-MA-37 `backend/ingestion/pain_meta_20261221/screening.csv:2010`
  Integrated all 28 numerical FIQ estimates from Figure 3 of PMID 34813518,
  including the nonsignificant flexibility and mind–body subgroups. The
  laser estimate retains the published interval limit rounded to −0.00 and
  remains uncertain.
- [ ] PAIN-MA-38 `backend/ingestion/pain_meta_20261221/screening.csv:764`
  The abstract for PMID 40359286 names Japan, the United Kingdom and China
  but supplies no estimates or denominators by country. Obtain the article's
  geographic results table and verify the estimates and Rome criteria before
  admitting the three remaining staged proposals.
- [ ] PAIN-MA-39 `backend/ingestion/pain_meta_20261221/screening.csv:902`
  PMID 39862640 lists P values next to confidence intervals spanning zero
  for pelvic pain and dyspareunia. The extracted relations preserve the
  intervals and the reported nonsignificant pooled effects. Check the original
  forest plots to identify the tests those P values came from.
- [ ] PAIN-MA-40 `backend/ingestion/pain_meta_20261221/screening.csv:175`
  PMID 42498214 gives postoperative hormonal-suppression reoperation rates
  of 4.40% versus 11.23% in the abstract and 4.57% versus 7.53% alongside
  Figure 3. Both pairs are recorded with their locators. Reconcile the
  included study sets or report versions against Figure 3 and the supplement
  before using one set of rates as the definitive estimate.
- [ ] PAIN-MA-41 `backend/ingestion/pain_meta_20261221/screening.csv:51`
  PMID 42997859 implies a quality-of-life benefit versus habitual diet in
  the abstract conclusion, but the full Results give quality-of-life
  estimates only versus traditional dietary advice and non-NICE active
  diets. Verify whether the habitual-diet comparison was analysed before
  extracting it.
- [ ] PAIN-MA-42 `backend/ingestion/pain_meta_20261221/screening.csv:23`
  PMID 43111221 leaves the acupuncture comparators for the SDS and SAS
  effects ambiguous in the abstract. Read the network league tables and
  extract each intervention, comparator and scale only when independently
  identified. The BDI-II estimate versus placebo has already been checked.
- [ ] PAIN-MA-43 `backend/ingestion/pain_meta_20261221/screening.csv:26`
  PMID 43105063 has regimen-level ASAS40 and ASDAS-LDA estimates still to
  extract. Check the supplementary effect table and Figure 4 for each
  regimen's comparator, interval and study support.
- [ ] PAIN-MA-44 `backend/ingestion/pain_meta_20261221/screening.csv:86`
  PMID 42851751 has additional drug-by-outcome estimates in the BMJ
  supplements. Extract the remaining physical health, mental health and
  sleep findings by instrument, and complete the drug-level pain and safety
  comparisons with their certainty ratings and importance thresholds.
- [ ] PAIN-MA-45 `backend/ingestion/pain_meta_20261221/screening.csv:63`
  PMID 42930579 reports an exploratory study-level difference between
  myogenous and mixed TMD in short-term pain. Check the stratified effect
  intervals and retain the ecological scope and classification sensitivity.
- [ ] PAIN-MA-46 `backend/ingestion/pain_meta_20261221/screening.csv:56`
  PMID 42982894 includes chronic-only, component-level and follow-up
  comparisons beyond the immediate effects already extracted. Verify the
  distinct estimates and subgroup populations against Supplemental Data
  20 and 24, and check adverse-event reporting in Supplemental Data 21.
- [ ] PAIN-MA-47 `backend/ingestion/pain_meta_20261221/screening.csv:116`
  PMID 42715899 includes post-hoc cohorts and RCTs. Check the source cohorts
  contributing to each forest plot for shared participants, then extract
  the prespecified dose and time strata with their study counts and
  check Appendix 5 for exact safety intervals.
- [ ] PAIN-MA-48 `backend/ingestion/pain_meta_20261221/screening.csv:124`
  PMID 42688083 labels the standalone pain synthesis as single-session in
  the abstract, although Table 1 lists repeat-session protocols among the
  included studies. Keep the pooled finding scoped to standalone treatment,
  verify the session-specific comparisons, and extract the eligible
  psychological and tolerability findings from the narrative tables.
- [ ] PAIN-MA-49 `backend/ingestion/pain_meta_20261221/screening.csv:78`
  The abstract of PMID 42896655 gives pooled proportions and a functional
  score without confidence intervals. Check the published forest plots to
  add outcome-specific study counts, intervals and follow-up.
- [ ] PAIN-MA-50 `backend/ingestion/pain_meta_20261221/screening.csv:52`
  PMID 42997287 pooled three perioperative comparisons. Assess the
  separately reported outcomes in the narrative synthesis, checking cohort
  overlap and follow-up before extracting study-level comparisons.
- [ ] PAIN-MA-51 `backend/ingestion/pain_meta_20261221/screening.csv:82`
  The abstract of PMID 42877511 mentions improved quality of life without
  identifying its instrument or effect estimate. Verify the trial data in
  the supplementary material before extracting a quality-of-life relation,
  and check the regimen-specific subgroup estimates and comparators.
- [ ] PAIN-MA-52 `backend/ingestion/pain_meta_20261221/screening.csv:30`
  PMID 43086498 reports slightly different implantation RRs in the main
  results and ranking section. Figure 4 also repeats the same numerical
  estimates in the clinical pregnancy and live birth prose. Reconcile
  these against Figures 3 and 4 and Tables S3–S7 before extracting the
  unverified subtype live-birth estimate and remaining network contrasts.
- [ ] PAIN-MA-53 `backend/ingestion/pain_meta_20261221/screening.csv:69`
  PMID 42906371 has single-study adjusted reproductive results for MUSA
  features and separate feature counts in the recurrent pregnancy loss
  cohort. Check the original studies and enter those with the corresponding
  populations and denominators alongside the pooled results.
- [ ] PAIN-MA-54 `backend/ingestion/pain_meta_20261221/screening.csv:28`
  The abstract of PMID 43103602 identifies the sham comparator by the
  SATS node only. Verify its procedural definition and the additional
  sham-node contrasts in the full network tables.
- [ ] PAIN-MA-55 `backend/ingestion/pain_meta_20261221/screening.csv:79`
  The abstract of PMID 42892341 lists outcome improvements for combined
  exercise regimens without identifying the exact contrasts. Check the
  network tables for comparators, intervals and standalone interventions.
- [ ] PAIN-MA-56 `backend/ingestion/pain_meta_20261221/screening.csv:91`
  PMID 42830120 reports neutral perioperative results and phenotype
  subgroups without all effect intervals in the abstract. Verify the
  forest plots and the study-level handling of voiding dysfunction and
  surgical drainage.
- [ ] PAIN-MA-57 `backend/ingestion/pain_meta_20261221/screening.csv:99`
  The abstract of PMID 42785965 reports modelled exercise doses with
  overlapping uncertainty. Check dose-level estimates and adverse-event
  denominators across timeframes before extracting them.
- [ ] PAIN-MA-58 `backend/ingestion/pain_meta_20261221/screening.csv:108`
  PMID 42759302 states network-wide neutral outcomes but only reports
  selected significant estimates in the abstract. Read the league tables
  to recover exact modality-level contrasts, certainty and scale units.
- [ ] PAIN-MA-59 `backend/ingestion/pain_meta_20261221/screening.csv:172`
  PMID 42513306 reports pooled odds ratios of 2.46 and 2.74 in different
  sections. Reconcile this discrepancy and the different prevalence
  estimates shown in the abstract and study quality analysis before
  presenting a single population-level estimate.
- [ ] PAIN-MA-60 `backend/ingestion/pain_meta_20261221/screening.csv:174`
  PMID 42506083 describes a pooled malondialdehyde result in the abstract
  but cites one controlled study in the main results. Verify the number
  of contributing comparisons and exact salivary biomarker estimates
  from the forest plots and study tables.
- [ ] PAIN-MA-61 `backend/ingestion/pain_meta_20261221/screening.csv:179`
  PMID 42492835 reports a signal only for the four-year threshold in the
  non-radiographic subgroup. Extract the remaining subgroup interactions
  and treatment-specific flare estimates from the full tables.
- [ ] PAIN-MA-62 `backend/ingestion/pain_meta_20261221/screening.csv:184`
  The abstract of PMID 42478178 reports exercise modality rankings
  without the pairwise estimates. Recover the league-table contrasts and
  remaining subgroup-specific intervals before interpreting a ranking.
- [ ] PAIN-MA-63 `backend/ingestion/pain_meta_20261221/screening.csv:191`
  PMID 42463214 gives incompatible bounds for the facet-disability
  comparison against steroid injections in Table 2 and the results text.
  Verify the forest plot and original trial. Reconcile the abstract's
  clinical importance statement with the point estimates in Tables 2,
  3 and 5, and extract the remaining standard-care and safety contrasts.
- [ ] PAIN-MA-64 `backend/ingestion/pain_meta_20261221/screening.csv:192`
  PMID 42462840 reports aggregate comparator groups in the abstract.
  Check follow-up boundaries, exact kinesiophobia estimates and
  comparator-specific contrasts in the figures and annexes.
- [ ] PAIN-MA-65 `backend/ingestion/pain_meta_20261221/screening.csv:207`
  PMID 42398934 assigns different certainty ratings to physical quality
  of life in the prose and Table 3. Reconcile the ratings and review
  remaining league-table entries and exploratory AI-assisted cohorts.
- [ ] PAIN-MA-66 `backend/ingestion/pain_meta_20261221/screening.csv:209`
  PMID 42389825 pools several constructs and narrates psychological
  correlations across differently coded instruments. Verify the directions
  and effect estimates in the underlying studies before attaching signed
  findings for anxiety, depression or alexithymia.
- [ ] PAIN-MA-67 `backend/ingestion/pain_meta_20261221/screening.csv:197`
  The abstract of PMID 42432371 does not distinguish incident vertebral
  fractures from prevalent fractures in the pooled estimates. Check the
  forest plots and study eligibility for each outcome and the direct or
  indirect basis of the TNF versus IL-17 comparison.
- [ ] PAIN-MA-68 `backend/ingestion/pain_meta_20261221/screening.csv:176`
  PMID 42497406 combines comparative and noncomparative studies and the
  abstract reports group summaries. Verify denominators and distinct
  pooled comparisons before deriving adjusted or relative effects.
- [ ] PAIN-MA-69 `backend/ingestion/pain_meta_20261221/screening.csv:97`
  PMID 42790835 reports pooled symptom severity by intervention class
  but omits comparator-specific and quality-of-life estimates in the
  abstract. Review the full results before extracting those outcomes.
- [x] PAIN-MA-78 `.temp/pain-ma/PAIN-MA-70/disposition.csv:2` About 40
  PAIN-MA-70 results were deferred because the text, tables, figures or
  supplements disagree. Cases include the PLR and MPV plots in 42380851,
  study counts in 42368760 and an AMH estimate outside its interval in 42333302.
  Other cases are the heart-failure direction in 42322096, the dyspareunia
  interval in 42308873, MD 6.47 versus 6.45 in 42200541, and the AFC league table
  versus Figure 4 in 42164538. Obtain errata or authoritative values before admission.
  - Owner: Claude Code (Opus 5.5), Codex paused | Status: done | Claimed: 2026-12-22T21:02:03Z | Done: 2026-12-22T22:30Z
  - Reviewed all 365 deferrals from PAIN-MA-70 and PAIN-MA-72 to PAIN-MA-77. PubMed lists
    no erratum, retraction or comment for any of the 66 sources (2026-12-22). Four
    Claude sub-agents triaged the deferrals under fixed rules: R1 admits a rounding-only
    difference, R2 admits an estimate printed identically everywhere when only metadata
    differs. Quotes were checked as exact substrings, and Claude Code rechecked
    every admission. Outcome: 23 admitted, 17 closed with no result and 325 kept
    deferred (PAIN-MA-91). The 23 relations passed a clean strict preview, were
    committed under the ingestion lock and read back (14 supporting, 9 neutral),
    labelled `Claude Code (Opus 5.5) deferral review` with provider `anthropic`.
    Registers: `.temp/pain-ma/deferrals/decisions.csv` and `.temp/pain-ma/deferrals/verifie.csv`.
- [x] PAIN-MA-79 `.temp/pain-ma/PAIN-MA-70/verifie.csv:2` PAIN-MA-70 admitted
  36 single-cohort estimates from the 42322096 supplementary workbook. It
  also admitted 91 network league-table comparisons for 42164538, including a
  low-risk-of-bias sensitivity table. A further 90 narrative relations for 42308873 split
  one sentence by citation number. Check whether the inference engine double counts
  primary cohorts and indirect comparisons. Archive or reweight them via the
  graph-cleaning review if it does.
  Batches PAIN-MA-72 to PAIN-MA-77 average 556 relations per batch, against
  67 to 110 before PAIN-MA-70. A few sources dominate: 40454897 has 487,
  41640843 has 498, 42374337 has 288, 42620831 has 248 and 36593515 has 197.
  They add 213, 141 and 72 network league-table rows in batches 72, 75 and 76.
  Check per-source weighting in inference before admitting further batches of this size.
  - Owner: Claude Code (Opus 5.5), Codex paused | Status: done | Claimed: 2026-12-22T21:39:15Z | Done: 2026-12-22T21:54:37Z
  - No double counting. The claim inference (`backend/app/services/inference/claims.py`,
    `review_overlap.py`) gives one source one vote per claim. The vote's value is the mean
    of the distinct directions it reports, not of its row count. All reviews of a claim are
    pooled into one vote. The flagged rows (single cohorts, league tables, narrative splits)
    all carry `study_design: meta_analysis`, so they stay inside their review's vote.
    Volume only matters in that many neutral rows can turn a review's vote from supporting
    to mixed, which keeps the contradiction visible as intended. Guard test:
    `backend/tests/test_review_overlap_claims.py::test_relation_volume_of_one_review_adds_no_weight`.
    Caveat: relabelling such rows as primary designs would make them vote on their own.
- [x] PAIN-MA-80 `backend/app/services/extraction_review/materialization.py:165`
  `resolve_entity_or_compound` attaches new slugs to an existing entity or to the
  head of a compound that consolidation has split. Qualifiers that distinguish
  concepts are lost. In PAIN-MA-70 to PAIN-MA-77: `electroacupuncture` ->
  `acupuncture` (32), `serious-adverse-events` -> `adverse-events` (19),
  `aquatic-` and `land-based-aerobic-exercise` -> `aerobic-exercise`,
  `resistance-training` -> `exercise` (24), `pain-intensity` -> `pain` (412),
  `abdominal-pain` -> `pain` (47), `major-depression` -> `depression` and
  `analgesic` -> `analgesic-effects`. Relation scope keeps the detail, but the role links
  to a broader entity, which merges distinct interventions and outcomes. Fix: keep a
  distinct entity when the compound modifier changes the clinical meaning, or carry it
  as a role qualifier. Then re-link the affected roles through a reversible merge undo.
  Rows are in the `entity_resolution` column of each `verifie.csv`.
  - Owner: Claude Code (Opus 5.5), Codex paused | Status: done | Claimed: 2026-12-22T21:39:15Z | Done: 2026-12-22T21:54:37Z
  - Four causes, one defect. `pain-intensity` -> `pain` is the merge of 2026-12-02 (measure
    kept in `scope.outcome_measure`). `abdominal-`, `serious-`, `aquatic-` and `land-based-`
    compounds resolve by GC-4 with their qualifier written (`subgroup.*` scope keys, which are
    part of the claim identity: 47, 18, 12 and 25 relations). `usual-care` is a true synonym
    merge. The defect: alias terms that name a subtype. No resolution code changed.
  - Correction on the demo, owner-approved, after a rolled-back preview and a backup
    (`/srv/backups/hyphagraph/hyphagraph-20261222T215200Z-pre-pain-ma-80-subtypes.dump`):
    created electroacupuncture, laser-acupuncture, phytocannabinoids, major-depression,
    resistance-training and cluster-headache, with 'is a' links (plus migraine -> headache).
    Re-linked 104 roles whose extraction named the subtype (45, 1, 5, 1, 50 and 2); spans
    using EA, RT and STR were checked by hand. Moved 9 alias terms and removed 13 that had no
    subtype entity and no role. Refused 3 roles whose relation already holds both exercise
    and aerobic-exercise in the role. Script, register and undo:
    `.temp/pain-ma/PAIN-MA-80/subtypes.py`, `subtypes-register.json` (`subtypes.py undo`).
- [x] PAIN-MA-81 `.temp/pain-ma/PAIN-MA-72/disposition.csv:2` Batches
  PAIN-MA-72 to PAIN-MA-77 deferred results in 57 of 60 sources. Most of them involve
  disagreements between text, tables, figures and supplements, or undefined abbreviations.
  The 15 abstract-only sources have no full-text check. Resolve each deferral from its
  `disposition.csv`, plus `PAIN-MA-76/deferred-after-preview.csv`.
  - Owner: Claude Code (Opus 5.5), Codex paused | Status: done | Claimed: 2026-12-22T21:02:03Z | Done: 2026-12-22T22:30Z
  - Reviewed all 365 deferrals from PAIN-MA-70 and PAIN-MA-72 to PAIN-MA-77. PubMed lists
    no erratum, retraction or comment for any of the 66 sources (2026-12-22). Four
    Claude sub-agents triaged the deferrals under fixed rules: R1 admits a rounding-only
    difference, R2 admits an estimate printed identically everywhere when only metadata
    differs. Quotes were checked as exact substrings, and Claude Code rechecked
    every admission. Outcome: 23 admitted, 17 closed with no result and 325 kept
    deferred (PAIN-MA-91). The 23 relations passed a clean strict preview, were
    committed under the ingestion lock and read back (14 supporting, 9 neutral),
    labelled `Claude Code (Opus 5.5) deferral review` with provider `anthropic`.
    Registers: `.temp/pain-ma/deferrals/decisions.csv` and `.temp/pain-ma/deferrals/verifie.csv`.

- [ ] PAIN-MA-71-A `backend/ingestion/pain_meta_20261221/screening.csv:218`
  PMID 42367289 reports sonication energy in joules in the full text but
  appends a percentage sign in the abstract. Verify units and the remaining
  intraoperative and adverse-event comparisons against the figures and annexes.
- [ ] PAIN-MA-71-B `backend/ingestion/pain_meta_20261221/screening.csv:558`
  PMID 41206447 reports some confidence intervals outside 0–100%. Retain
  the published intervals as flagged estimates. Verify denominators and
  methods in the forest plots, and extract the distinct Table 6 subgroups
  and separately reported embolization cohort.
- [ ] PAIN-MA-71-C `.temp/pain-ma/PAIN-MA-71/disposition.csv:2`
  Check the five abstract-only sources for exact effect sizes and
  follow-up by outcome. The same register records remaining full-text
  checks, including treatment timepoints and trial-level outcomes.
- [x] PAIN-MA-90 `.temp/pain-ma/PAIN-MA-75/verifie.csv:2` PMID 42609299 reports
  conflicting contrasts. The Results text cites values that Supplementary League Table
  S5.1 places in other cells: it attributes Moxibustion+Cupping vs CT MD −1.05 (−2.07, −0.03)
  to the AA column, while the CT row prints −0.92 (−1.65, −0.19). The same pattern appears
  for VAS and CRP. PAIN-MA-75 admitted 180 relations from this source: 141 from League
  Tables S5.1 to S5.5 and 38 from the Results text. Decide whether to archive the
  contested relations through the graph-cleaning review, keeping a visible
  contradiction note, or to query the authors. See D125 to D219 in
  `.temp/pain-ma/deferrals/decisions.csv`.
  - Owner: Claude Code (Opus 5.5) | Status: done | Claimed: 2026-12-22T21:2xZ (approx.) | Done: 2026-12-22T21:33Z | Decision (user): archive with a visible note.
  - All 180 active relations of the source were archived under the ingestion lock, after a
    rolled-back preview and a demo backup
    (`/srv/backups/hyphagraph/hyphagraph-20261222T213034Z-pre-pain-ma-90-archive.dump`).
    Each one has `is_rejected` set and keeps its evidence and history. The current revision
    notes carry a `graph_cleaning` note giving the reason; the public API returns it on the
    relation detail. The same note is appended to the 180 staged extractions.
    `/api/relations/by-source/400096ed-…` now lists 0. To restore, clear `is_rejected` once
    the authors or an erratum settle the orientation. Script:
    `.temp/pain-ma/deferrals/archive-42609299.py`; log: `archive-42609299-commit.log`.
- [ ] PAIN-MA-91 `.temp/pain-ma/deferrals/decisions.csv:2` 325 deferred results remain
  unresolved. They involve real disagreements between text, tables, figures and
  supplements, impossible values, or material not available locally. Query the
  authors or journals for the main sources (42609299, 42404251, 42359248,
  42222640, 42164538) and check PubMed for errata again before re-review.
- [x] PAIN-MA-92 `.temp/pain-ma/PAIN-MA-80/aliases.jsonl:1` The alias audit found 82
  aliases longer than their entity's slug; only the clear subtypes were corrected (PAIN-MA-80).
  Needs a clinical decision: Traditional acupuncture, Clinical depression, dry-needling
  variants, Culture probiotics, Lactobacillus and Bifidobacterium probiotics, Morbid and
  Severe obesity, Adult women, Lumbar radiculopathy with sciatica, Health-related quality of
  life. Wrong compounds to remove: 'Analgesia and sedation' (sedation), 'Primary and
  secondary somatosensory cortex', 'Hearing and position impairment', 'Low-grade
  inflammation- and stress-related pathologies', 'Empowerment intervention', 'Other
  musculoskeletal disorders', 'Other progestins'. Also 'analgesic' on analgesic-effects (drug
  class vs effect, 4 roles). The audit's suffix rule misses non-suffix subtypes (it missed
  'resistance training' on exercise): extend it before closing.
  - Owner: Claude Code (Opus 5.5), Codex paused | Status: done | Claimed: 2026-12-22T22:03:41Z | Done: 2026-12-22T22:09:10Z
  - Widened the audit: instead of a slug-shape rule, counted the roles that extraction
    actually sent to an entity through each alias. 127 alias pairs redirected roles
    (`.temp/pain-ma/PAIN-MA-80/alias-impact.psv`). Most are true synonyms (spelling,
    abbreviation, drug name). Kept as synonyms: Traditional acupuncture, Clinical
    depression, dry-needling variants, probiotics variants, Adult women, sciatica, HRQoL,
    TMJ disorders, Dronabinol, FIQ-R, descending pain modulation.
  - Corrected on the demo after a rolled-back preview and a backup
    (`/srv/backups/hyphagraph/hyphagraph-20261222T220700Z-pre-pain-ma-92-aliases.dump`); 100
    roles re-linked, every quoted span checked:
    - to the existing entity: Chronic fatigue syndrome -> ME/CFS (34), Major depressive
      disorder -> major-depression (12), strength training -> resistance-training (2),
      physical activity -> physical-activity (1);
    - new subtypes with 'is a' links: semaglutide (12) and liraglutide (1) under
      glp-1-receptor-agonists (the alias sat on the hormone glp-1), vertigo (3) and
      lightheadedness (1) under dizziness;
    - new distinct concepts, no link: proprioception (3, was body-awareness), functional
      restoration (3, a programme, was functional-recovery), analgesics (6, drug class, was
      analgesic-effects);
    - outcomes per the outcome-concept policy: Pain relief (5) and Analgesia (3) -> pain with
      `outcome_measure` (was the intervention pain-management); functional outcomes -> function (14).
    Removed 10 wrong aliases with no role (the 7 compounds above, Morbid and Severe obesity).
    Refused 7 roles whose relation already holds both concepts in that role
    (exercise/physical-activity, acupuncture/dry-needling). Undo: `aliases92.py undo` with
    `aliases92-register.json`.
- [x] PAIN-MA-93 `.temp/pain-ma/PAIN-MA-72/remplacements.json:1` Harm findings in earlier
  batches use `associated_with` with the drug as the condition. Example: a lower adverse-event
  OR is drafted as `associated_with` with polarity supports, which reads as "the drug is
  associated with the harm". `backend/app/llm/prompts.py` requires `causes` for harms
  (`contradicts` when no difference is found) and `decreases_risk` or `increases_risk` for
  lower or higher odds. A rough scan finds about 217 candidates: PAIN-MA-72 (103), 73 (90),
  75 (7), 70 (6), 74 (5), 76 (3), 77 (3). Some may be true disease co-occurrences. Audit them
  precisely, then re-encode them through a reversible revision.
  - Owner: Claude Code (Opus 5.5), Codex paused | Status: done | Claimed: 2026-12-22T22:49:29Z | Done: 2026-12-22T22:55:48Z
  - Precise audit on the demo: 586 current `associated_with` relations from PAIN-MA batches have
    a treatment or drug entity as condition. 398 are harm findings and are re-encoded. Each one
    gets a new current revision: condition role renamed agent, a review note, and
    `created_with_llm` suffixed with PAIN-MA-93. The old revision stays in history.
    - Re-encoding: `causes` 393 (286 uncertain, 58 contradicts, 33 supports, 16 neutral) and
      `decreases_risk` 5 (biologics and cardiovascular events; paeony glucosides and
      gastrointestinal and liver events).
    - Rules: neutral or contradicting findings with a comparator become `contradicts`; neutral
      ones without a comparator stay neutral; uncertain raw counts stay uncertain; single-arm
      complications stay supports.
    - By batch: 72 (221), 73 (112), 75 (19), 74 (16), 77 (11), 70 (10), 76 (9).
  - Checks and records:
    - Rolled-back preview 398/0 refused, then commit under the ingestion lock.
    - Read back 398 with 0 mismatches. 160 readings re-warmed with no API error.
    - Backup: `hyphagraph-20261222T225316Z-pre-pain-ma-93-harms.dump`.
    - Script `.temp/pain-ma/PAIN-MA-93/reencode.py` (`undo < register.json` restores the old
      revisions); plan `plan.json`, register `register.json`, read-back `verifie.csv`.
  - Left as is:
    - 12 rows that are not harms (tDCS neurophysiology markers, dienogest pelvic pain, need
      for open joint surgery), listed in `left-as-is.json`; disease-as-condition associations
      are true co-occurrences and are out of scope.
    - The domain reading (`backend/app/services/inference/domains.py:42`) counts only
      `causes` and `increases_risk` as harms. The 5 `decreases_risk` rows (and those of
      PAIN-MA-82) therefore do not enter the adverse-events domain.
- [x] PAIN-MA-94 `.temp/pain-ma/PAIN-MA-93/candidates.jsonl:1` 176 treatment effects on non-harm
  outcomes are drafted as `associated_with` with the treatment as condition: anti-Mullerian
  hormone level 128 (ovarian reserve after endometrioma surgery), pain 22, maximum mouth
  opening 12, antral follicle count 8, and a few others. They read as co-occurrence rather than
  as an effect. Decide per outcome between `treats` (benefit) and `causes` or `decreases_risk`
  (a fall in ovarian reserve is a harm), then re-encode with `PAIN-MA-93/reencode.py`.
  - Owner: Claude Code (Opus 5.5), Codex paused | Status: done | Claimed: 2026-12-22T23:03:29Z | Done: 2026-12-22T23:07:41Z
  - 149 relations re-encoded with a new current revision (treatment as agent, review note, old
    revision kept), 27 archived:
    - Ovarian reserve after endometrioma surgery (AMH 128, antral follicle count 8): now `treats`;
      polarity recomputed from the mean-difference CI (51 supports, 81 neutral, 4 contradicts).
      The draft had 4 contradicting comparisons as supports (e.g. cystectomy vs cystectomy
      with sealants, MD -0.28); they are now `contradicts`.
    - Other effects (pain, mouth opening, efficacy, robotic laparoscopy): `treats`, draft
      polarity kept. Acupuncture transient pain (an adverse event): `causes`, uncertain.
      Fracture treatment and CRPS (non-significant risk factors): `causes`.
    - Archived with a visible `graph_cleaning` note (restore by clearing `is_rejected`):
      19 SUCRA or mean-rank rows; 8 heterogeneity, sensitivity, inconsistency,
      publication-bias or subgroup-difference tests (stellate ganglion block, TMD networks).
  - Checks and records:
    - Rolled-back preview 149/27/0 refused, demo backup
      `hyphagraph-20261222T230515Z-pre-pain-ma-94.dump`, commit under the ingestion lock.
    - Read back 176 with 0 mismatches. Readings re-warmed with no API error.
    - Corpus after: 6,516 active relations (27 fewer), 2,155 sources uncovered.
    - Script `.temp/pain-ma/PAIN-MA-94/reencode94.py` (`undo < register.json`); plan,
      register and `verifie.csv` in the same folder.
  - The AMH league table holds both orientations of some pairs (A vs B and B vs A). That
    double counting belongs to PAIN-MA-79's weighting question.
- [x] PAIN-MA-95 `backend/app/services/extraction_review/materialization.py` The demo has no
  `abdominal-pain` entity, so every `abdominal-pain` role resolves to the generic `pain` entity
  through the outcome base candidates. PAIN-MA-83 alone sent 28 roles there, and 107 current
  relations on `pain` mention abdominal pain in their scope. Abdominal pain is the core symptom
  of IBS, so the reading for IBS mixes it with any pain. Create `abdominal-pain` as a subtype of
  `pain` and re-link the roles drafted with that slug, as PAIN-MA-80 did with
  `.temp/pain-ma/PAIN-MA-80/subtypes.py`.
  - Owner: Claude Code (Opus 5.5), Codex paused | Status: done | Claimed: 2026-12-22T23:33:22Z | Done: 2026-12-22T23:36:40Z | Decision (user): correct it.
  - `abdominal-pain` now exists on the demo (category outcomes, display names "Abdominal pain"
    and "Douleur abdominale"), linked under `pain` as a manual "is a". 116 current roles drafted
    `abdominal-pain` were re-linked from `pain`, with 0 refused and 0 left on `pain`. New
    extractions resolve to it by exact slug.
  - Checks and records:
    - Rolled-back preview first, demo backup
      `hyphagraph-20261222T233430Z-pre-pain-ma-95.dump`, commit under the ingestion lock.
    - Readings re-warmed with no API error.
    - Script `.temp/pain-ma/PAIN-MA-95/subtypes95.py`, adapted from PAIN-MA-80 for a subtype
      without an alias (`undo < register.json`); plan and register in the same folder.
  - Roles drafted with other slugs whose scope mentions abdominal pain stay on `pain`. The 107
    relations counted earlier were a scope text match, not a drafted slug.

### Parallel extraction assignments

The last verified snapshot (`2026-12-27`, after PAIN-MA-294) contains 2,895
selected sources, 21,565 active relations, 566 sources with zero admitted
relations, and three geographic proposals awaiting evidence under PAIN-MA-38.
The snapshot is `.temp/pain-ma/PAIN-MA-294/corpus-after.jsonl`. All batches PAIN-MA-70 to PAIN-MA-77 are done. Use the live graph to confirm
eligibility before staging. PAIN-MA-25 tracks coverage of the whole corpus.

**Claim a task before starting.** Read the shared copy of this TODO. On the
task you take, replace `Owner: unassigned` with
`Owner: <agent or chat name> | Status: in progress | Claimed: <ISO date/time>`.
For an existing PAIN-MA follow-up without an owner line, add that line
directly below the item. Publish the claim to the shared copy and re-read it
before preparing the batch. Agents in separate checkouts use the same
shared TODO for claims. If a task or any of its canonical source IDs is
already claimed, pick another task. Record any PMID substitutions on the
same item before extraction.

**Review and verify.** Use Sol Medium and record the displayed weekly
Codex quota before and after the batch. The meter is shared across the
account. Keep scratch files under `.temp/pain-ma/<task ID>/`. Check the
full text and supplements when accessible, and label abstract-only evidence.
Record each distinct result with its source revision, exact evidence passage
or attributed table entry, population, outcome, comparator, timeframe,
estimate and uncertainty when reported. Preserve neutral results, harms,
and disagreements between sources. Record the disposition per PMID and
the exact reason for any deferral.

**Integrate the claimed batch.** Use the existing staging and strict
validation workflow. Run a rollback preview, then serialize writes to the
shared demo using the existing ingestion lock. Under the lock, recheck
current revisions, source eligibility, and duplicate claims. Limit
admission to this batch's staged IDs. Read back the committed relations
and check roles, evidence, scope, and counts for the batch. Refresh
corpus-wide totals from a live read to account for other batches.

**Update the task before handing it back.** Keep the owner on the item and
record the reviewed and deferred PMIDs, admitted relation count, verification
register path, and quota readings. Mark it `[x]` after its scoped work and
readback are complete, with unresolved findings linked as separate PAIN-MA
items. If blocked, record the blocker and which PMIDs remain. Keep
PAIN-MA-25 open while the corpus-wide review continues.

- [x] PAIN-MA-70 Review 10 endometriosis sources covering diagnosis,
  associated conditions, and symptom management.
  - Owner: Claude Code (Opus 5.5) driving Codex Sol Medium | Status: done | Claimed: 2026-12-22T18:58:34Z | Done: 2026-12-22T19:30Z
  - PMIDs: 42380851, 42368760, 42357874, 42333302, 42323960, 42322096,
    42308873, 42200541, 42189210, 42164538. All 10 were reviewed, with no substitutions.
  - Codex GPT-6.2 Sol Medium drafted 391 relations from 19:00 to 19:21 UTC.
    The weekly Codex meter read 56% before and 57% after. The meter is shared with
    other sessions, so the batch's own consumption is not isolated.
    Seven sources were read in full text with supplements. 42357874, 42323960 and
    42189210 are abstract-only and labelled as such in their notes.
  - Admitted all 391 relations on the demo under the ingestion lock after a
    rolled-back strict preview: 391 admitted, 0 pending, 0 archived. The 176 supporting,
    168 neutral and 47 uncertain results were preserved. Seven
    sources received a new revision with attributed full-text findings.
    Readback confirmed proposals, auto-verified relations, roles, scope, polarity
    and estimates. Synonym resolution remapped six roles to existing entities;
    see the `entity_resolution` column.
    The live corpus has 3,057 active relations, 2,234 uncovered sources and three pending proposals.
  - Register: `.temp/pain-ma/PAIN-MA-70/verifie.csv`. Deferrals:
    `.temp/pain-ma/PAIN-MA-70/disposition.csv` (PAIN-MA-78). The scope follow-up
    is PAIN-MA-79.
- [x] PAIN-MA-71 Review 10 adenomyosis sources covering treatment,
  reproductive outcomes, and associated conditions.
  - Owner: Codex (this chat, Sol Medium) | Status: complete | Claimed: 2026-12-22T19:26:15Z
  - Weekly Codex quota: 57% before and 57% after (shared account meter).
  - PMIDs: 42600685, 42367289, 42030756, 41987792, 41826089, 41813372,
    41491769, 41375589, 41327644, 41206447.
  - Verified 173 admitted relations across all ten PMIDs, including 42 neutral
    and 40 uncertain findings. Five full texts were checked. No new pending proposals.
  - Register: `.temp/pain-ma/PAIN-MA-71/verified.csv`. Source-by-source review
    and deferrals: `.temp/pain-ma/PAIN-MA-71/disposition.csv` (PAIN-MA-71-A to PAIN-MA-71-C).
- [x] PAIN-MA-72 Review 10 fibromyalgia sources covering interventions,
  sleep, and associated findings.
  - Owner: Claude Code (Opus 5.5) driving Codex Sol Medium | Status: done | Claimed: 2026-12-22T19:52:12Z | Done: 2026-12-22T20:50Z
  - PMIDs: 42620831, 41625751, 41457418, 41318845, 41086106, 40998936,
    40822360, 40454897, 40337423, 40272395.
  - Codex GPT-6.2 Sol Medium drafted six batches (72-77) in parallel from 19:53 to 20:22 UTC.
    The shared weekly Codex meter read 57% before and 59% after.
    Abstract-only: 41457418, 41318845. Other sources: full text and accessible supplements.
  - Admitted 866 relations (453 neutral, 214 uncertain, 171 supports, 26 contradicts, 2 mixed) under the ingestion lock after a clean strict
    preview, without any archive. Readback verified the proposals, auto-verified
    relations, roles, scope, polarity and estimates. Synonym resolution is recorded per
    row (PAIN-MA-80).
  - Register: `.temp/pain-ma/PAIN-MA-72/verifie.csv`. Deferrals by PMID:
    `.temp/pain-ma/PAIN-MA-72/disposition.csv` (PAIN-MA-81).
- [x] PAIN-MA-73 Review 10 irritable bowel syndrome sources covering
  pharmacologic, dietary, and behavioral interventions.
  - Owner: Claude Code (Opus 5.5) driving Codex Sol Medium | Status: done | Claimed: 2026-12-22T19:52:12Z | Done: 2026-12-22T20:50Z
  - PMIDs: 42934540, 42638824, 42572206, 42470701, 42362221, 42166786,
    42160924, 42038325, 41952894, 41948519.
  - Codex GPT-6.2 Sol Medium drafted six batches (72-77) in parallel from 19:53 to 20:22 UTC.
    The shared weekly Codex meter read 57% before and 59% after.
    Abstract-only: 42362221, 42160924. Other sources: full text and accessible supplements.
  - Admitted 472 relations (224 supports, 125 uncertain, 122 neutral, 1 contradicts) under the ingestion lock after a clean strict
    preview, without any archive. Readback verified the proposals, auto-verified
    relations, roles, scope, polarity and estimates. Synonym resolution is recorded per
    row (PAIN-MA-80).
  - Register: `.temp/pain-ma/PAIN-MA-73/verifie.csv`. Deferrals by PMID:
    `.temp/pain-ma/PAIN-MA-73/disposition.csv` (PAIN-MA-81).
- [x] PAIN-MA-74 Review 10 temporomandibular disorder sources covering
  diagnostic assessment and interventions.
  - Owner: Claude Code (Opus 5.5) driving Codex Sol Medium | Status: done | Claimed: 2026-12-22T19:52:12Z | Done: 2026-12-22T20:50Z
  - PMIDs: 42627224, 42380702, 42374337, 42365270, 42362085, 42332459,
    42306021, 42302358, 42220288, 42114934.
  - Codex GPT-6.2 Sol Medium drafted six batches (72-77) in parallel from 19:53 to 20:22 UTC.
    The shared weekly Codex meter read 57% before and 59% after.
    Abstract-only: 42627224, 42380702, 42362085, 42302358. Other sources: full text and accessible supplements.
  - Admitted 584 relations (349 neutral, 171 supports, 63 uncertain, 1 contradicts) under the ingestion lock after a clean strict
    preview, without any archive. Readback verified the proposals, auto-verified
    relations, roles, scope, polarity and estimates. Synonym resolution is recorded per
    row (PAIN-MA-80).
  - Register: `.temp/pain-ma/PAIN-MA-74/verifie.csv`. Deferrals by PMID:
    `.temp/pain-ma/PAIN-MA-74/disposition.csv` (PAIN-MA-81).
- [x] PAIN-MA-75 Review 10 axial spondyloarthritis sources covering
  disease activity, treatment, and assessment.
  - Owner: Claude Code (Opus 5.5) driving Codex Sol Medium | Status: done | Claimed: 2026-12-22T19:52:12Z | Done: 2026-12-22T20:50Z
  - PMIDs: 42609299, 42485861, 41971360, 41918741, 41833337, 41797767,
    41672949, 41640843, 41621467, 41607836.
  - Codex GPT-6.2 Sol Medium drafted six batches (72-77) in parallel from 19:53 to 20:22 UTC.
    The shared weekly Codex meter read 57% before and 59% after.
    Abstract-only: 41833337, 41672949. Other sources: full text and accessible supplements.
  - Admitted 801 relations (502 neutral, 195 supports, 103 uncertain, 1 contradicts) under the ingestion lock after a clean strict
    preview, without any archive. Readback verified the proposals, auto-verified
    relations, roles, scope, polarity and estimates. Synonym resolution is recorded per
    row (PAIN-MA-80).
  - Register: `.temp/pain-ma/PAIN-MA-75/verifie.csv`. Deferrals by PMID:
    `.temp/pain-ma/PAIN-MA-75/disposition.csv` (PAIN-MA-81).
- [x] PAIN-MA-76 Review 10 chronic low back pain sources covering
  conservative interventions and follow-up outcomes.
  - Owner: Claude Code (Opus 5.5) driving Codex Sol Medium | Status: done | Claimed: 2026-12-22T19:52:12Z | Done: 2026-12-22T20:50Z
  - PMIDs: 42676082, 42662494, 42404251, 42363558, 42359248, 42355985,
    42354622, 42222640, 42137906, 42113237.
  - Codex GPT-6.2 Sol Medium drafted six batches (72-77) in parallel from 19:53 to 20:22 UTC.
    The shared weekly Codex meter read 57% before and 59% after.
    Abstract-only: 42676082. Other sources: full text and accessible supplements.
  - Codex drafted 336. The strict preview held 13 agents that were anchored only by a
    two-letter abbreviation. Corrected eight anchors in 42662494 to `electroacupuncture`.
    Deferred five from 42355985 on the grounds that the abbreviations were undefined. That was
    wrong: the stored abstract does not define them, but the full text does (SM = spinal lumbar
    manipulation). The five were admitted in PAIN-MA-81 (D361 to D365).
  - Admitted 331 relations (160 neutral, 125 supports, 40 uncertain, 4 contradicts, 2 mixed) under the ingestion lock after a clean strict
    preview, without any archive. Readback verified the proposals, auto-verified
    relations, roles, scope, polarity and estimates. Synonym resolution is recorded per
    row (PAIN-MA-80).
  - Register: `.temp/pain-ma/PAIN-MA-76/verifie.csv`. Deferrals by PMID:
    `.temp/pain-ma/PAIN-MA-76/disposition.csv` (PAIN-MA-81).
- [x] PAIN-MA-77 Review 10 complex regional pain syndrome sources covering
  interventions, sensory testing, and associated findings.
  - Owner: Claude Code (Opus 5.5) driving Codex Sol Medium | Status: done | Claimed: 2026-12-22T19:52:12Z | Done: 2026-12-22T20:50Z
  - PMIDs: 42214577, 41996544, 39447383, 38805523, 37930043, 37693027,
    37209231, 36650605, 36593515, 36375180.
  - Codex GPT-6.2 Sol Medium drafted six batches (72-77) in parallel from 19:53 to 20:22 UTC.
    The shared weekly Codex meter read 57% before and 59% after.
    Abstract-only: 42214577, 41996544, 39447383, 37209231. Other sources: full text and accessible supplements.
  - Admitted 281 relations (214 supports, 56 neutral, 11 uncertain) under the ingestion lock after a clean strict
    preview, without any archive. Readback verified the proposals, auto-verified
    relations, roles, scope, polarity and estimates. Synonym resolution is recorded per
    row (PAIN-MA-80).
  - Register: `.temp/pain-ma/PAIN-MA-77/verifie.csv`. Deferrals by PMID:
    `.temp/pain-ma/PAIN-MA-77/disposition.csv` (PAIN-MA-81).

**Next batches (prepared 2026-12-22 by Claude Code).** These batches select uncovered sources
from `.temp/pain-ma/batch-tools/corpus-after-77.jsonl`, with no relation, no proposal and no
mention elsewhere in this TODO. Sources with a PMC full text come first (924 of the 2,149
candidates), most recent first. See `.temp/pain-ma/batch-tools/new-batches.json`. Settle PAIN-MA-79
(per-source volume, league tables, single-cohort rows) and PAIN-MA-80 (synonym resolution) before
admitting batches of the size of PAIN-MA-72 to PAIN-MA-77.
- [x] PAIN-MA-82 Review 10 endometriosis sources covering endometrioma and fertility treatment, hormonal and herbal therapy, environmental exposures, sleep and HPV.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-22T22:15:21Z | Done: 2026-12-22T22:41:11Z
  - Codex quota not applicable (Codex paused). Three Claude sub-agents drafted the batch under
    `.temp/pain-ma/PAIN-MA-82/BRIEF.md` (about 615k sub-agent tokens in all). Claude Code then
    reviewed it: dropped SUCRA rankings, per-study rows and non-endometriosis populations;
    renamed herbal network nodes `<preparation>-plus-conventional-therapy`; deferred 41754818
    adverse events (the Discussion contradicts Results 3.5); re-encoded 12 harm findings as
    `causes` or `decreases_risk` per `backend/app/llm/prompts.py`; marked 42 joined
    list quotes of 42210952 with `[…]`. Checks: every quote matches its source exactly (abstract
    or full text), estimates appear in their spans, local strict validation holds 0.
  - Admitted 135 of 135 after a clean rolled-back preview, under the ingestion lock; read back
    135 (88 supporting, 34 neutral, 7 contradicting, 6 uncertain). Labelled
    `Claude Code (Opus 5.5 sub-agents, pain-ma-82)`, provider `anthropic`. Full text for 8 of
    10 sources; 43042747 and 42746927 (Cochrane) are abstract only. Per-PMID deferrals:
    `.temp/pain-ma/PAIN-MA-82/disposition.csv`; register `verifie.csv`.
  - PMIDs: 43042747, 42746927, 42388459, 42210952, 42158187, 42151285,
    42056713, 42043164, 41993993, 41754818.
- [x] PAIN-MA-83 Review 10 irritable bowel syndrome sources covering brain imaging, H. pylori, markers, exercise, probiotics, CBT delivery and amitriptyline.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-22T23:10:51Z | Done: 2026-12-22T23:29:35Z
  - Codex quota not applicable. Three Claude sub-agents drafted under
    `.temp/pain-ma/PAIN-MA-83/BRIEF.md`, which now carries the encoding rules learned in
    PAIN-MA-82 to 94; they used about 606k tokens. Full text was read for all 10 sources
    (41736418 from the publisher PDF).
  - Claude Code review:
    - 4 within-group changes from baseline (41496023, no control arm) set to uncertain.
    - 7 exercise results (41756281) set to uncertain: significant with fixed effects, not
      with random effects.
    - 3 imaging null results about analysis paradigms (43009475) dropped.
    - Every quote checked against its source; strict local validation holds 0.
  - Admitted 186 of 186 after a clean rolled-back preview, under the ingestion lock, with a demo
    backup first (`hyphagraph-20261222T232456Z-pre-pain-ma-83.dump`). Read back 186: 78
    supporting, 82 neutral, 17 uncertain, 9 contradicting. Labelled
    `Claude Code (Opus 5.5 sub-agents, pain-ma-83)`, provider `anthropic`.
  - Many deferrals record text, table and figure disagreements, in particular 41756281 (signs,
    P values and SUCRA contradict each other), 41793943 and 41884124. See
    `.temp/pain-ma/PAIN-MA-83/disposition.csv`; register `verifie.csv`.
  - PMIDs: 43009475, 42147584, 41884124, 41793943, 41756281, 41736418,
    41682832, 41597541, 41505702, 41496023.
- [x] PAIN-MA-84 Review 10 axial spondyloarthritis sources covering genetics and biomarkers, TNF response, acupuncture, exercise, bDMARD tapering, sex differences and uveitis.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T03:20:29Z | Done: 2026-12-23T03:43:48Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-84/BRIEF.md`, about 629k
    tokens in all. The brief adds rules for within-arm changes, fixed vs random effects,
    diagnostic markers (`biomarker_for`) and genetic variants. Full text was read for all 10.
  - Claude Code review dropped 14 drafted relations as deferrals:
    - 41826342 TNF-alpha polymorphisms (all 7): allele counts impossible, OR direction
      contradicts the figure, single-study rows.
    - 41107884 CRP by sex (5): the sign contradicts the text.
    - 40621455 bimekizumab vs secukinumab: contradicted by the next sentence.
    - 41602985: one subgroup row with a reversed interval.
  - Admitted 195 of 195 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T033432Z-pre-pain-ma-84.dump`) and a clean rolled-back preview. Read
    back 195: 144 supporting, 45 neutral, 5 contradicting, 1 uncertain.
    - The first preview stopped on `assert len(source_ids)==10` because 41826342 ends with no
      relation. `batch-tools/run-claude.py` now accepts 1 to 10 sources; `check.py` still
      requires 10 disposition rows.
  - Entity resolution again stripped qualifiers: aquatic and land-based aerobic and stretching
    exercise resolved to `aerobic-exercise` and `stretching-exercise`, which merges network
    nodes. Following the PAIN-MA-80 policy, four subtypes now exist under those entities, with
    English and French names. 46 roles across batches were re-linked, 0 refused.
    - Backup: `hyphagraph-20261223T034128Z-pre-pain-ma-84-subtypes.dump`.
    - Script `PAIN-MA-84/subtypes/subtypes84.py` (`undo < register.json`).
  - Corpus after: 6,897 active relations, 2,136 sources uncovered. Readings re-warmed with no
    API error. Deferrals: `PAIN-MA-84/disposition.csv`; register `verifie.csv`.
  - PMIDs: 42305533, 42112340, 41826342, 41602985, 41321953, 41235077,
    41107884, 41001393, 40720479, 40621455.
- [x] PAIN-MA-85 Review 10 temporomandibular disorder sources covering muscle properties, drugs, arthrocentesis, injections, splints, self-management and prognosis.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T03:47:28Z | Done: 2026-12-23T04:04:55Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-85/BRIEF.md`, about 619k tokens
    in all. Full text was read for 9 sources; 41648698 (botulinum toxin) is embargoed, abstract
    only.
  - Claude Code review:
    - 51 prognostic factors (41760141) were drafted as `predicts` with polarity supports, which
      reads a protective factor as predicting pain. Re-encoded: worse course `increases_risk`,
      protective `decreases_risk`, non-significant `increases_risk` neutral. Four of them lose
      the TMD condition role, which their abstract span does not name; TMD stays in scope.
    - 25 pooled "pharmacological therapy" rows (42058481) set to uncertain: the pooled arms mix
      drug and non-drug interventions, so the orientation is unclear.
    - Every quote checked against the article or its supplement. Strict local validation
      holds 0.
  - Admitted 156 of 156 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T040028Z-pre-pain-ma-85.dump`) and a clean rolled-back preview. Read
    back 156: 76 neutral, 48 uncertain, 32 supporting.
  - Entity resolution sent `jaw-function` to the generic `function`. Following the PAIN-MA-80
    policy, `jaw-function` was created under `function`; 27 roles were re-linked, 0 refused.
    - Backup: `hyphagraph-20261223T040240Z-pre-pain-ma-85-subtypes.dump`.
    - Script: `PAIN-MA-85/subtypes/`.
  - Corpus after: 7,053 active relations, 2,126 sources uncovered. Readings re-warmed with no
    API error. Deferrals: `PAIN-MA-85/disposition.csv`; register `verifie.csv`.
  - PMIDs: 42174574, 42058481, 42046845, 42016156, 42010612, 41924677,
    41858088, 41816993, 41760141, 41648698.
- [x] PAIN-MA-86 Review 10 chronic low back pain sources covering assistive devices, core training, yoga, Tai Chi, aquatic exercise, brain stimulation and mood.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T04:21:46Z | Done: 2026-12-23T04:48:00Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-86/BRIEF.md`, about 640k tokens
    in all. Full text was read for 9 sources; 42680183 (Cochrane, lumbar supports) is embargoed,
    abstract only.
  - Claude Code review:
    - 42088229 spans first joined a drafter's own reading of the Figure 6 image to the league
      row. They were redrafted to quote only the published league tables; figure values sit in
      the notes.
    - 41896883 tDCS over the DLPFC -> disability set to uncertain: the CI excludes 0 but the
      Results text calls it not significant (p = 0.53).
    - `chronic-nonspecific-low-back-pain` rewritten to the existing
      `chronic-non-specific-low-back-pain` (32 roles).
    - Every quote checked against the article or its supplement. Strict local validation
      holds 0.
  - Admitted 99 of 99 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T044258Z-pre-pain-ma-86.dump`) and a clean rolled-back preview. Read
    back 99: 65 supporting, 23 neutral, 11 uncertain.
  - Entity resolution sent `aquatic-exercise` and `land-based-exercise` (separate nodes of the
    41704683 network) to `exercise`. Following the PAIN-MA-80 policy, both were created under
    `exercise`; 31 roles from this and earlier batches were re-linked, 0 refused.
    - Backup: `hyphagraph-20261223T044543Z-pre-pain-ma-86-subtypes.dump`.
    - Script: `PAIN-MA-86/subtypes/`.
  - Corpus after: 7,152 active relations, 2,116 sources uncovered. Readings re-warmed with no
    API error. Deferrals: `PAIN-MA-86/disposition.csv`; register `verifie.csv`.
  - PMIDs: 42680183, 42089060, 42088229, 42058410, 41971670, 41896883,
    41804330, 41757298, 41704683, 41625548.
- [x] PAIN-MA-87 Review 10 fibromyalgia sources covering physiotherapy, exercise adherence, balneotherapy, CBT and ACT, complementary medicine, sleep apnea and caregivers.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T04:50:43Z | Done: 2026-12-23T05:04:18Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-87/BRIEF.md`, about 580k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review:
    - 12 pooled prevalences of fibromyalgia in sleep apnea (38831795) were drafted as
      `associated_with` uncertain, following a wrong rule in the brief. Re-encoded as
      `prevalence_in` supports, as `backend/app/llm/prompts.py` and PAIN-MA-77/82 do; the
      brief is corrected for the next batches.
    - 37410542 (digital health, low back pain): its single result was deferred. The text
      calls it a mean difference, the figure a standardised difference. The source has no
      relation.
    - Two 37538942 results that the text calls maintained or effective, while the CI includes
      0, set to uncertain.
    - `fiq-total-score` rewritten to the existing `fibromyalgia-impact-questionnaire`
      (18 roles).
    - Every quote checked against the article or its supplement. Strict local validation
      holds 0.
  - Admitted 153 of 153 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T050031Z-pre-pain-ma-87.dump`) and a clean rolled-back preview. Read
    back 153: 94 supporting, 44 neutral, 14 uncertain, 1 contradicting.
  - Entity resolution only merged synonyms (`massage`, `tender-point-count`, `mixed-exercise`
    -> `combined-exercise`); no subtype was needed.
  - Corpus after: 7,305 active relations, 2,107 sources uncovered. Readings re-warmed with no
    API error. Deferrals: `PAIN-MA-87/disposition.csv`; register `verifie.csv`.
  - PMIDs: 39457724, 39346498, 39100274, 39008110, 38860694, 38831795,
    38344332, 38268732, 37538942, 37410542.
- [x] PAIN-MA-88 Review 10 bladder pain and chronic prostatitis sources covering intravesical therapies, PRP, stem cells, shock waves, acupuncture and drugs.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T13:15:04Z | Done: 2026-12-23T13:36:50Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-88/BRIEF.md`, about 680k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review:
    - 42928807 (mesenchymal stem cells) is a meta-analysis of rat models; its 45 relations gave
      the species only in scope. Each now has an explicit population role `rat-models`, as
      `backend/app/llm/prompts.py` requires for animal populations.
    - 38658949 instillation class -> pain set to uncertain: the forest plot is significant,
      the paper's Table 1 is not.
    - Every quote checked against the article or its supplement. Strict local validation
      holds 0.
  - The first preview stopped without writing: the added population role had no entity entry
    in the batch, so the relation stayed pending. Fixed in `PAIN-MA-88/merge.py`.
    `batch-tools/run-claude.py` now reports the staged status, score and flags when a
    replacement cannot be materialized.
  - Admitted 177 of 177 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T132957Z-pre-pain-ma-88.dump`) and a clean rolled-back preview. Read
    back 177: 126 supporting, 29 uncertain, 21 neutral, 1 contradicting.
  - Entity resolution only merged synonyms. `traditional-chinese-medicine` (41302342) is a new
    entity next to `traditional-chinese-herbal-medicine`; it is kept, since the review's TCM
    class is broader than herbal medicine.
  - Corpus after: 7,482 active relations, 2,097 sources uncovered. Readings re-warmed with no
    API error. Deferrals: `PAIN-MA-88/disposition.csv`; register `verifie.csv`.
  - PMIDs: 42928807, 42294361, 41940881, 41858811, 41682952, 41403738,
    41302342, 40693196, 40303921, 38658949.
- [x] PAIN-MA-89 Review 10 ME/CFS sources covering CBT, exercise, traditional Chinese therapies, NK-cell cytotoxicity, depression and fatigue severity.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T13:51:52Z | Done: 2026-12-23T14:07:46Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-89/BRIEF.md`, about 630k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 34 results set to uncertain:
    - 41244870: 12 results whose "Cohen's d" values (up to 12.18) look like mislabelled mean
      differences.
    - 41356241: 14 results whose text prints MD where Methods and forest plots use SMD, and
      where one implausible trial drives the subgroups.
    - 39981187: 5 Xiaoyao San scores with no stated direction of subtraction.
    - 42219745: two results where text and CI disagree, plus one modelled component
      combination.
    - Where a note would pass 500 characters, the reason is kept in `disposition.csv`.
  - Deferrals:
    - 38831460: 17 pooled baseline fatigue levels drafted as `other`, with no comparison. The
      source has no relation.
    - 41994440: cupping -> sleep quality, SMD in the abstract vs MD in the table.
  - The first preview held 4 Xiaoyao San subgroup rows as existing claims: alone vs add-on
    was only in `co_intervention`, which is not part of the claim identity. Fixed with a
    `subgroup.agent.co_intervention` key.
  - Admitted 151 of 151 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T140232Z-pre-pain-ma-89.dump`) and a clean rolled-back preview. Read
    back 151: 83 supporting, 36 uncertain, 26 neutral, 6 contradicting.
  - Entity resolution only merged synonyms; no subtype was needed.
  - Corpus after: 7,633 active relations, 2,088 sources uncovered. Readings re-warmed with no
    API error. Deferrals: `PAIN-MA-89/disposition.csv`; register `verifie.csv`.
  - PMIDs: 42219745, 41994440, 41467182, 41356241, 41244870, 40904577,
    39981187, 39483457, 38831460, 38228869.

**Next batches (prepared 2026-12-23 by Claude Code, after PAIN-MA-89).** Selected from
`.temp/pain-ma/PAIN-MA-89/corpus-after.jsonl`: sources with no relation, no proposal and no
mention elsewhere in this TODO (2,069 of 2,088 uncovered), with a PMC full text (844), grouped
by condition and most recent first. Two methodology-only papers (41464810, 41467479) and one
cross-batch duplicate were swapped for the next candidate. List:
`.temp/pain-ma/batch-tools/new-batches-96.json`; candidates: `uncovered-after-89.json`. Codex is
paused: drafting follows the PAIN-MA-82 to PAIN-MA-89 protocol (three Claude sub-agents, then
Claude Code review), unless Codex resumes.
- [x] PAIN-MA-96 Review 10 endometriosis sources covering non-drug interventions, miRNA and machine-learning diagnosis, reproductive outcomes, VEGF-directed drugs, antioxidants, mental health, oral GnRH antagonists, herbal medicine and ovarian clear cell carcinoma.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T19:52:01Z | Done: 2026-12-23T20:20:07Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-96/BRIEF.md`, about 620k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 8 results set to uncertain:
    - 41743446: 7 network results with SMDs of 3.4 to 4.5 (pelvic pain, quality of life),
      implausible for an SMD, where the league-table footnote states the opposite orientation.
    - 41306462: LDL/HDL ratio, "change from baseline" in the text vs a placebo-controlled plot.
  - Deferrals (all in `disposition.csv`):
    - 41403592 (mental health): whole source. The forest plots enter RRs and prevalences as
      log-HR, and the pooled RRs disagree with the text's own logRR. The source has no relation.
    - 41244554: early-stage overall survival, whose estimate lies outside its own interval.
    - 41462252: chronic pelvic pain by risk of bias (text and Table 2 disagree), and vitamin D
      for pelvic pain (estimate outside its interval).
    - 41668890: curcumin lesion size and cetrorelix lesion number (SMD in the abstract vs MD
      in the results), plus intervals not centred on their estimates.
    - 41306462: dysmenorrhea on the mB&B score (text repeats the NRS values, the figure differs).
    - 41742182: DOR and post-test probability, which differ between Results and Discussion.
  - The first preview held 11 machine-learning validation-set rows (41675639) as existing
    claims: training vs validation was only in `dataset`, which is not part of the claim
    identity. Fixed with a `subgroup.biomarker.dataset` key.
  - Admitted 179 of 179 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T201312Z-pre-pain-ma-96.dump`) and a clean rolled-back preview. Read
    back 179: 105 supporting, 62 neutral, 11 uncertain, 1 contradicting.
  - Entity resolution only merged a synonym (pre-eclampsia -> preeclampsia); no subtype was
    needed. The machine-learning imaging models target `ovarian-endometrioma` (the three
    imaging studies separated endometriotic cysts from other ovarian lesions).
  - Corpus after: 7,812 active relations, 2,079 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-96/verifie.csv`.
  - PMIDs: 41743446, 41742182, 41684928, 41675639, 41668890, 41462252, 41403592, 41306462, 41268238,
    41244554.
- [x] PAIN-MA-97 Review 10 irritable bowel syndrome sources covering global and student prevalence, gut flora, chromogranin A, immune status, Si Shen Wan, allergic rhinitis, drug safety, antidepressants and acupoint application.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T20:23:51Z | Done: 2026-12-23T20:39:53Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-97/BRIEF.md`, about 580k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 10 results set to uncertain:
    - 40511506: allergic rhinitis and IBS, both directions; the abstract attaches each OR to the
      opposite direction from the full text and forest plots.
    - 40903688: TNF-alpha, PLR and fecal calprotectin (a summary sentence says p > 0.05 against
      plots at p < 0.00001), and IL-10 (SMD vs MD label).
    - 40994804: three significant chromogranin A density results; the abstract says higher in IBS,
      Table 2 and the Discussion say lower, and the duodenum SMD is -12.08.
    - 40471839: plecanatide RR not significant while its NNH is.
  - Deferred at review: 10 number-needed-to-harm rows (40471839) that restate the RR comparison
    for the same drug (double counting).
  - Deferrals by the drafters (all in `disposition.csv`):
    - 40190543 (acupoint application): whole source; its only pooled result prints an interval
      that excludes its own estimate, with mixed controls. The source has no relation.
    - 40903688: IL-6 (upper bound contradicts the p value) and sensitivity estimates.
    - 40994804: the abstract's "higher CgA density" claim with no matching estimate.
    - Plus single-study rows, moderator tests and sensitivity analyses.
  - Admitted 120 of 120 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T203609Z-pre-pain-ma-97.dump`) and a clean rolled-back preview at the first
    attempt. Read back 120: 81 supporting, 23 uncertain, 13 neutral, 3 contradicting.
  - Entity resolution merged nothing; no subtype was needed. New entities include the five gut
    genus abundances, `chromogranin-a-cell-density`, `medical-students`, `allergic-rhinitis` and the
    three Si Shen Wan regimens.
  - Corpus after: 7,932 active relations, 2,070 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-97/verifie.csv`.
  - PMIDs: 41488823, 41473163, 41112576, 40994804, 40903688, 40529486, 40511506, 40471839, 40371198,
    40190543.
- [x] PAIN-MA-98 Review 10 temporomandibular disorder sources covering AI diagnosis on MRI and in management, intra-articular injections, arthrocentesis irrigants, injectable PRF, disc repositioning surgery, needling, splints, conservative care and global prevalence.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T20:46:36Z | Done: 2026-12-23T21:00:50Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-98/BRIEF.md`, about 630k tokens
    in all. Full text was read for all 10 sources.
  - Three sources fully deferred by the drafters, accepted at review (no relation):
    - 41620618 (AI on MRI): the per-model inputs contradict Table 2, and the pooled sensitivity
      and specificity (0.399) contradict the authors' conclusion.
    - 41089095 (conservative vs minimally invasive): the forest plots contradict their captions
      and the Methods, and no included trial has an inactive control.
    - 41091278 (stabilization splints): SMD 0.75 in the text and tables, a risk-ratio plot in
      Figure 2.
  - Claude Code review, 3 results set to uncertain: 41050332 (AI diagnosis, untraceable pooled
    inputs mixing detection with severity grading), 41366348 (an SMD written as "2.46 mm") and
    41375631 (ozonated water, identical 1-month and 3-6-month VAS columns). Six per-arm
    descriptive means from 41375631 were deferred (no pooled model or comparison).
  - Other deferrals (all in `disposition.csv`): estimates outside their own interval, abstract vs
    league-table disagreements in 41311854 and 41436108, SUCRA rankings, single studies.
  - Admitted 73 of 73 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T205714Z-pre-pain-ma-98.dump`) and a clean rolled-back preview at the first
    attempt. Read back 73: 48 supporting, 19 neutral, 6 uncertain.
  - Entity resolution: temporomandibular-disorders -> temporomandibular-disorder (65, a plural),
    pain-intensity -> pain (17, the merge of 2026-12-02, measure kept in scope) and
    cognitive-behavioral-therapy -> cognitive-behavioural-therapy (1). No subtype was needed.
  - Corpus after: 8,005 active relations, 2,063 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-98/verifie.csv`.
  - PMIDs: 41620618, 41050332, 41436108, 41375631, 41366348, 41331805, 41311854, 41091278, 41089095,
    41070533.
- [x] PAIN-MA-99 Review 10 axial spondyloarthritis sources covering acupuncture, thoracolumbar fractures, bimekizumab safety, non-drug interventions, sex differences, upadacitinib, TNF/IL-17/JAK inhibitors, diabetes and cost-effectiveness.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T21:27:41Z | Done: 2026-12-23T21:47:36Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-99/BRIEF.md`, about 680k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 29 results set to uncertain:
    - 39966910 (upadacitinib): all 23; Table 1 lists three duplicated arm pairs (one matching an
      nr-axSpA trial) and the patient totals disagree, so the pools may double-count.
    - 39657601: etanercept adverse events, whose direction depends on an unstated league-table
      orientation.
    - 40183114 (BASMI, abstract significant vs table interval), 40419885 (thoracic mobility only
      after excluding a trial), 40312373 (bed rest direction from a SUCRA sentence), 39261370
      (pooled diabetes prevalence 7.0% below every study's 9-16%), 39649224 (fasting glucose
      labelled beta and OR).
  - Deferred at review: the 5 ASAS20 network rows of 39657601 (zero-width intervals, broken
    network) and one complications row of 40312373 with no comparator. 39989255 response rows
    were re-encoded with `male-sex` as condition, matching their men-vs-women ORs.
  - Kept as drafted: 80 bimekizumab long-term safety rates (40194794, axSpA and PsA), all
    polarity uncertain (open-label, no comparator).
  - Whole-source deferral: 39155381 (cost-effectiveness model, no pooled clinical estimate).
  - Admitted 273 of 273 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T214140Z-pre-pain-ma-99.dump`) and a clean rolled-back preview at the first
    attempt. Read back 273: 109 uncertain, 102 supporting, 49 neutral, 13 contradicting.
  - Entity resolution: c-reactive-protein -> crp (18), serious-adverse-events -> adverse-events
    (14, `subgroup.target.severity` = serious written), pain-intensity -> pain (7), and single
    synonyms (type-2-diabetes, back-pain, neutrophil-count, hospital-length-of-stay).
  - Corpus after: 8,278 active relations, 2,054 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-99/verifie.csv`.
  - PMIDs: 40419885, 40312373, 40194794, 40183114, 39989255, 39966910, 39657601, 39649224, 39261370,
    39155381.
- [x] PAIN-MA-100 Review 10 low back pain sources covering rehabilitation versus fusion, spinal manipulation, active and passive physical therapy, pain neuroscience education, loaded resistance training, multifidus and paraspinal muscles, virtual reality and core training.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T21:48:35Z | Done: 2026-12-23T22:05:12Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-100/BRIEF.md`, about 680k tokens
    in all. Full text was read for 9 sources; 41494147 (Cochrane, spinal manipulation) is under
    embargo until 2027-01-06, so its 8 relations rest on the abstract, and very-low-certainty
    results are uncertain as in PAIN-MA-86.
  - Claude Code review, 10 results set to uncertain: 41178988 SF-36 PCS 6.07 (SMD in text, MD in
    Fig 8A, not significant in sensitivity analysis), and all 9 of 41204536 (virtual reality:
    Methods state SMD, Results report MD; duration subgroups fixed-effect at I2 94%).
  - Drafters' deferrals accepted: text-vs-figure bound or sign mismatches (41178988 Pilates and
    ODI rows, 41356326 headline pain at end of treatment, 41042338 RMQ and implausible network
    SMDs) and abstract-vs-text mismatches in 41769568 (ODI, back pain, overall outcome; only leg
    pain drafted). Restorative neurostimulation (41224648) is within-arm change only: uncertain.
  - Admitted 75 of 75 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T220139Z-pre-pain-ma-100.dump`) and a clean rolled-back preview at the
    first attempt. Read back 75: 34 supporting, 23 uncertain, 18 neutral.
  - Entity resolution: pain-intensity -> pain (18), spinal-manipulative-therapy ->
    spinal-manipulation (8; the review also covers mobilisation, noted in scope), spelling
    pain-catastrophizing (2), crp (1), serious-adverse-events -> adverse-events (1), and
    leg-pain -> pain (1 neutral relation; "Leg pain, VAS" stays in the outcome measure; no subtype
    created for a single relation).
  - Corpus after: 8,353 active relations, 2,044 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-100/verifie.csv`.
  - PMIDs: 41769568, 41494147, 41042338, 41440522, 41356326, 41224648, 41204536, 41178988, 41156116,
    41148279.
- [x] PAIN-MA-101 Review 10 fibromyalgia sources covering eating and swallowing problems, traditional Chinese medicine, voxel-based morphometry, exercise dose and type, telerehabilitation, vitamin D, tDCS and endocannabinoids.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T22:07:15Z | Done: 2026-12-23T22:24:18Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-101/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 17 results set to uncertain: 14 network contrasts of 36444171 (FIQ, sleep,
    depression, anxiety labelled SMD with values 1.9 to 12, likely raw scale points); 37123268
    movement-techniques pain (the Discussion says yoga and tai chi were not significant);
    36381652 pooled plasma OEA (interval starts at 0.00); 37347255 GERD prevalence (cited
    studies and n = 760 match neither study in Table 4).
  - Drafters' deferrals accepted: 36248603 head-to-head cells (caption orientation contradicts the
    text) and rankings; 36444171 pool-based aerobic anxiety (CI bound sign differs); 37123268
    overall pain SMD (point outside the printed interval); vitamin D SF-36 role physical and
    bodily pain (text says no improvement, intervals exclude 0). Vitamin D SF-36 and BDI rows come
    from uncontrolled cohorts: uncertain as drafted.
  - Admitted 137 of 137 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T222043Z-pre-pain-ma-101.dump`) and a clean rolled-back preview at the
    first attempt. Read back 137: 81 supporting, 30 neutral, 26 uncertain.
  - Entity resolution: pain-intensity -> pain (26), tender-point-count -> tender-points (5), and
    single synonyms (social-function, health-status for SF-36 general health, spelling
    pain-catastrophising). No qualifier lost; no subtype needed.
  - Corpus after: 8,490 active relations, 2,034 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-101/verifie.csv`.
  - PMIDs: 37347255, 37325034, 37229427, 37123268, 37097721, 37048833, 36444171, 36435660, 36381652,
    36248603.
- [x] PAIN-MA-102 Review 10 chronic pelvic pain sources covering urologic pain flares, catastrophizing, alpha-blocker and Chinese medicine combinations, acupuncture, oral drugs, pentosan polysulfate, shock waves and bladder pain syndrome interventions.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T22:27:44Z | Done: 2026-12-23T22:47:54Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-102/BRIEF.md`, about 735k tokens
    in all. Full text was read for all 10 sources (Cochrane 32734597 from the Aberdeen repository
    version of record; 35706494 supplement eTable 5 from the publisher).
  - Claude Code review, 30 results set to uncertain: all 26 drafted cells of 34911370 (ESWT vs
    acupuncture network; arm labels swapped between text and Table 2, points outside intervals,
    lost minus signs; 18 further cells already deferred by the drafter); 2 NIH-category subgroups
    of 33532304 printed without interval; 2 adverse-event rows of 35706494 that the authors call
    higher risk while the credible interval includes 1.
  - Drafters' deferrals accepted: 38109700 flare review whole (pooled strategies with no nameable
    agent, unstated sign convention; trigger proportions deferred); 37079509 clinical effective
    rate (negative values labelled OR); 32734597 PPS cure abstract typo (0.14 outside its interval)
    and single-trial pairwise rows; 35706494 doxazosin and DIT total-score intervals that differ
    between abstract, text and eTable 5; 36506258 pain vs sham (abstract vs Results).
  - Admitted 353 of 353 under the ingestion lock, after a demo backup
    (`hyphagraph-20261223T224211Z-pre-pain-ma-102.dump`) and a clean rolled-back preview at the
    first attempt. Read back 353: 222 neutral (mostly network contrasts vs placebo), 80
    supporting, 33 uncertain, 18 contradicting.
  - Entity resolution: only pain-intensity -> pain (34). Network nodes were mapped by the drafter
    to their single agent where every trial used it (e.g. antidepressants -> amitriptyline),
    recorded in each note.
  - Corpus after: 8,843 active relations, 2,025 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-102/verifie.csv`.
  - PMIDs: 38109700, 37752879, 37079509, 36506258, 35706494, 35677571, 34911370, 34040523, 33532304,
    32734597.
- [x] PAIN-MA-103 Review 10 ME/CFS sources covering viral infection, urinary biomarkers, acylcarnitine, objective sleep, COVID-19, long COVID prevalence, fitness, Chinese herbal medicine, acupuncture and moxibustion and cognition.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T23:16:33Z | Done: 2026-12-23T23:36:28Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-103/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 3 results set to uncertain: 36264901 peak lactate (Z = 3.44 printed with
    p = 0.00001) and voluntary activation (interval crosses 0 while the text calls it lower);
    36274177 ME/CFS prevalence in long COVID 45.2% (included studies measured persistent
    fatigue, not diagnosed ME/CFS). Drafted uncertain: three reaction-time domains of 35140252
    (authors say heterogeneity prevents a conclusion), HHV-6 antibody OR with lower bound 1.00,
    raw adverse-reaction rates of acupuncture and moxibustion.
  - Drafters' deferrals accepted: 35945779 response-rate cells whose text and Table 1A bounds
    differ and Tables 1B-1D (undocumented scale); 36249791 NK cells vs placebo (copied row);
    37898798 merged parvovirus B19 OR and XMRV rows (text contradicts table and figure); 35140252
    WAIS-R vocabulary (misprinted bound); 36948138 adolescent sleep latency and efficiency
    (abstract contradicts text and Table 1); 36264901 muscle mass and single-diagnosis estimates.
  - Admitted 259 of 259 under the ingestion lock, after a demo backup (`hyphagraph-20261223T233154Z-pre-pain-ma-103.dump`) and a clean
    rolled-back preview at the first attempt. Read back 259: 153 supporting, 95 neutral,
    9 uncertain, 2 contradicting.
  - Entity resolution: only severe-covid-19 -> covid-19 (1 neutral MR relation; "severe" stays in
    the exposure text of the scope; no subtype created for a single null result). New slugs for
    the cognition domains, sleep measures, viral infections and fitness outcomes.
  - Corpus after: 9,102 active relations, 2,015 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-103/verifie.csv`.
  - PMIDs: 37898798, 37408028, 37337273, 36948138, 36767803, 36274177, 36264901, 36249791, 35945779,
    35140252.
- [x] PAIN-MA-104 Review 10 migraine sources covering pediatric acute drugs, episodic versus chronic migraine, microglial receptors, anti-CGRP antibodies with medication overuse, Alzheimer's disease, neck pain, temporomandibular disorders, placebo response, occipital nerve block and periodontitis.
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T23:17:18Z | Done: 2026-12-23T23:40:19Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-104/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources (42529232 supplement not reachable).
  - Claude Code review, 12 results set to uncertain: 9 rows of 41760096 (anti-CGRP antibodies in
    chronic migraine with medication overuse: mean differences of about -0.3 days and HIT-6
    points, implausible as raw differences); 41439318 migraine -> TMD after a post-hoc exclusion
    (same event counts in both directions); both MR rows of 41581199 (study-design figure shows
    other exposures; outcome GWAS size differs between text and Table 1). Deferred at review:
    4 rows of 42529232 that state significance with no estimate.
  - Drafters' deferrals accepted: 41366588 (placebo response, figure-only values) and 42363048
    (spectrum analysis, no comparative estimate) whole; 42529232 adverse-event values swapped
    between text and Table 2; 41287059 headache days vs pulsed radiofrequency contradicted by the
    Discussion; 41581199 IVW upper limits that differ from the figure; 41517515 mouth opening
    (point outside its interval).
  - Admitted 77 of 77 under the ingestion lock, after a demo backup (`hyphagraph-20261223T233607Z-pre-pain-ma-104.dump`) and a clean
    rolled-back preview at the first attempt. Read back 77: 33 supporting, 17 uncertain,
    15 contradicting, 12 neutral.
  - Entity resolution: monthly-migraine-days -> migraine (3) and monthly-headache-days ->
    headache (3), with the measure kept in the outcome scope; temporomandibular-disorder plural
    (5); pain-intensity -> pain (4).
  - Corpus after: 9,179 active relations, 2,007 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-104/verifie.csv`.
  - PMIDs: 42529232, 42363048, 42045826, 41760096, 41581199, 41517515, 41439318, 41366588, 41287059,
    41123006.

**Next batches (prepared 2026-12-24 by Claude Code, after PAIN-MA-102).** Selected from
`.temp/pain-ma/PAIN-MA-102/corpus-after.jsonl`: sources with no relation, no proposal and no
mention elsewhere in this TODO (1,977 of 2,025 uncovered, 752 with a PMC full text), grouped by
condition from their titles and most recent first; this round takes PMC full texts only. List
with titles: `.temp/pain-ma/batch-tools/new-batches-105.json`; grouping:
`uncovered-after-102.json` (script `batch-tools/cut-batches.py`). The user asked on 2026-12-24 to
drain the corpus without a go-ahead between batches; same protocol as PAIN-MA-96 to 104.
- [x] PAIN-MA-105 Review 10 endometriosis sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T23:34:10Z | Done: 2026-12-23T23:50:56Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-105/BRIEF.md`, about 740k tokens
    in all. Full text was read for all 10 sources (the Cochrane progestagen review 41065045 from
    the PMC HTML after its embargo lifted; single-study Cochrane analyses outside the
    summary-of-findings tables deferred as per-study results).
  - Claude Code review, 60 results set to uncertain: all 25 relugolix EHP-30 rows of 41089279
    (doses, time points and extension phases of the same trials share control arms, so
    participants are counted more than once); Cochrane analysis 10.1.3 (97% dysmenorrhoea rate
    with GnRH agonists); vitamin E side effects of 40851946 (SMD in text, odds ratios in the
    figure); BMI-category risk of 40748500 (fixed-effect OR at I2 98.4%, studies in opposite
    directions); five gene-expression rows of 40698088 (comparator tissue never named); all
    pooled rows of 41011167 and 41234925 (effect measure named differently in text and figures).
  - Drafters' deferrals accepted: 40766070 whole (diagnostic-delay SMDs with no defined
    comparison, mostly from qualitative studies, as PAIN-MA-96 41403592); obese OR and total
    oocytes of 40748500 (abstract differs from Results and figure); C7, SERPINA5 and KIT of
    40698088 (text, abstract and figure disagree); overall VAS of 41179906 (p and interval
    differ between abstract, Results and Discussion); dyspareunia and vitamin D MDA of 40851946.
  - Admitted 181 of 181 under the ingestion lock, after a demo backup (`hyphagraph-20261223T234838Z-pre-pain-ma-105.dump`) and a clean
    rolled-back preview at the first attempt. Read back 181: 63 uncertain, 62 supporting,
    33 neutral, 23 contradicting.
  - Entity resolution: pain-intensity -> pain (6), ca-125-level -> ca-125 (2),
    malondialdehyde-level -> malondialdehyde (2), physical-health-related-quality-of-life ->
    physical-quality-of-life (2), general-health -> health-status (1), and mood-change -> mood
    (3, Cochrane side-effect rows; "mood changes" stays in the outcome scope).
  - Corpus after: 9,360 active relations, 1,998 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-105/verifie.csv`.
  - PMIDs: 41234925, 41220042, 41179906, 41089279, 41065045, 41011167, 40851946, 40766070, 40748500, 40698088.
- [x] PAIN-MA-106 Review 10 endometriosis sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T23:40:24Z | Done: 2026-12-23T23:54:20Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-106/BRIEF.md`, about 580k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 11 results set to uncertain: dietary supplements and SF-12 mental
    component of 40288359 (abstract says little to no improvement, Discussion labels it PCS);
    long-COVID prevalence of 40375203 (no interval); both Shannon-index rows of 40400684 (forest
    plot study labels do not match Table 2); both fecal-microbiota machine-learning AUCs of
    40428846 (no interval, genera selected and tested on the same samples); all five rows of
    40674550 (abstract, Results and Discussion give opposite directions for the same odds
    ratios, and two bounds are garbled).
  - Drafters' deferrals accepted: pain catastrophizing of 40288359 (point outside its interval);
    pain and health profile of 40580241 (sign and interval conflicts); dysmenorrhoea of 40573240
    (abstract, text and Table 3 disagree); Simpson and Chao indices of 40400684 (SMD in text, MD
    in figures); the significant results of 40674550.
  - Admitted 70 of 70 under the ingestion lock, after a demo backup (`hyphagraph-20261223T235046Z-pre-pain-ma-106.dump`) and a clean
    rolled-back preview at the first attempt. Read back 70: 28 neutral, 21 supporting,
    12 uncertain, 9 contradicting.
  - Entity resolution: synonyms only (sf-12 mental component, hospital length of stay, CA-125).
  - Corpus after: 9,430 active relations, 1,988 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-106/verifie.csv`.
  - PMIDs: 40674550, 40580241, 40573240, 40438397, 40428846, 40400684, 40375203, 40352216, 40297931, 40288359.
- [x] PAIN-MA-107 Review 10 endometriosis sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T23:48:40Z | Done: 2026-12-24T00:00:29Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-107/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 23 results set to uncertain: acupuncture-related therapies on VAS of
    40019501 (the network SUCRA ranks conventional treatment first); all seven oxidative-stress
    rows of 40228263 (Table 2 does not match the pooled studies, two included studies have
    identical arms); AMH at four time points of 39890644 (within-arm changes point the opposite
    way to the between-group differences); seven continuous GI-score rows of 39962770 (printed as
    odds ratios with negative values); three crude prevalences and the fixed-effect OR of
    40246293 (aggregates of case series and case reports). Deferred at review: body
    electroacupuncture of 40019501 (upper bound differs between abstract and text).
  - Drafters' deferrals accepted: 39796277 whole (no per-gene estimate, ranking only); catgut and
    moxa-stick nodes of 40019501 (text, abstract and league table disagree); SF-12 of 40273491
    (text and figure differ); the main network estimates of 40221832 (image only) and its
    untreated subgroup (two outcomes print identical odds ratios); the TVS vs MRI difference of
    40166065 (p values only).
  - Admitted 52 of 52 under the ingestion lock, after a demo backup (`hyphagraph-20261223T235859Z-pre-pain-ma-107.dump`) and a clean
    rolled-back preview at the first attempt. Read back 52: 24 uncertain, 13 neutral,
    9 supporting, 6 contradicting.
  - Entity resolution: increased-stool-frequency -> stool-frequency (1, the "more than 3 stools a
    day" threshold stays in the outcome scope), pain-intensity -> pain (2), vitamin-e-level ->
    vitamin-e (1), pain-catastrophizing spelling (1).
  - Corpus after: 9,482 active relations, 1,979 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-107/verifie.csv`.
  - PMIDs: 40273491, 40246293, 40228263, 40221832, 40166065, 40102483, 40019501, 39962770, 39890644, 39796277.
- [x] PAIN-MA-108 Review 10 irritable bowel syndrome and functional gut sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T23:49:30Z | Done: 2026-12-24T00:14:11Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-108/BRIEF.md`, about 690k tokens
    in all. Full text was read for all 10 sources, with the supplements of 39768453, 39166955
    and 39777150.
  - Claude Code review, 28 results set to uncertain: SDS, IBS-SSS and relapse of 39560589 (the
    direction rests on reading arm values as reductions; relapse labelled MD but an odds ratio
    in the figure); network stool frequency and consistency of 39768453 (intervals reach 0.0
    while called significant); six ROSE-010 rows of 40134805 (two pooled reports look like the
    same trial counted twice); triglycerides and the four subtype metabolic-syndrome rows of
    40126935 (all significant while the overall estimate is not; implausibly narrow interval);
    the ten GWAS loci of 39166955 (the per-cohort supplementary table contradicts its own
    Direction column); both microbiota machine-learning AUCs of 39777150.
  - Drafters' deferrals accepted: 39687489 whole (pooled FA estimate printed as -88, outside its
    own interval, and called non-significant while the figure interval excludes 0); oral-capsule
    response of 39289768; SAS and overall response of 39560589; the leave-one-out headline values
    and abstract systolic MD of 40126935; the delta-AUC of 39166955; the 26 genera and diversity
    results of 39777150 (figure only, contradictory text).
  - Admitted 171 of 171 under the ingestion lock, after a demo backup (`hyphagraph-20261224T001004Z-pre-pain-ma-108.dump`) and a clean
    rolled-back preview at the first attempt. Read back 171: 84 supporting, 56 neutral,
    31 uncertain.
  - Entity resolution: major-depressive-disorder -> major-depression (2), waist-circumference ->
    waist-size (1), and moderate- and severe-depressive-episode -> depressive-episode (1 each,
    genetic-correlation rows of 39166955; the severity stays in the span and scope, but the three
    phenotypes now share one target entity).
  - Corpus after: 9,653 active relations, 1,970 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-108/verifie.csv`.
  - PMIDs: 42147929, 40134805, 40126935, 39777150, 39768453, 39687489, 39669195, 39560589, 39289768, 39166955.
- [x] PAIN-MA-109 Review 10 irritable bowel syndrome and functional gut sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-23T23:58:57Z | Done: 2026-12-24T00:17:06Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-109/BRIEF.md`, about 710k tokens
    in all. Full text was read for all 10 sources (supplements of 38892659 and 38568932; the
    38643935 supplement could not be downloaded).
  - Drafters marked uncertain: all continuous league-table cells of 38669363 (SMDs up to 36.9),
    GFD on abdominal pain of 38024368 (upper bound printed -0.00), the low-FODMAP and FMT effects
    on faecal SCFAs of 38892659 (before/after studies pooled with RCTs), FMT IBS-SSS and IBS-QoL
    of 38970007 (mean differences labelled SMD), two implausible SDS subgroups of 38835657.
  - Claude Code review, 26 more set to uncertain: the ten total-effective-rate cells of 38669363
    (league-table orientation never stated); five FMT subgroup rows of 38970007 (the overall
    "RR" is a risk difference in the figure; Rome IV RR 16.48 does not fit the arm counts);
    probiotic combinations on IBS-QoL of 38999862 (sign convention conflicts with the scale);
    seven metabolite MR rows of 38568932 (null FinnGen replication, nothing survives correction);
    the polygenic-risk-score and angina/ischaemic-heart-disease rows of 38643935 (no interval).
  - Drafters' deferrals accepted: the recurrence table of 38669363 (cannot be oriented
    consistently); two 38186470 rows (text and figure differ from the GRADE table); the network
    FMT rows of 38999862 (text and Table 1 disagree); 52-week global improvement of 38970007
    (abstract RR differs from the text's risk difference); 1-palmitoylglycerophosphocholine of
    38568932 (the text gives it another metabolite's estimate).
  - Admitted 182 of 182 under the ingestion lock, after a demo backup (`hyphagraph-20261224T001509Z-pre-pain-ma-109.dump`) and a clean
    rolled-back preview at the first attempt. Read back 182: 79 uncertain, 61 supporting,
    36 neutral, 6 contradicting. Entity resolution: no merges.
  - Corpus after: 9,835 active relations, 1,960 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-109/verifie.csv`.
  - PMIDs: 38999862, 38970007, 38892659, 38835657, 38669363, 38643935, 38568932, 38439604, 38186470, 38024368.
- [x] PAIN-MA-110 Review 10 irritable bowel syndrome and functional gut sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T00:10:06Z | Done: 2026-12-24T00:26:49Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-110/BRIEF.md`, about 660k tokens
    in all. Full text was read for all 10 sources (the Cochrane review 36799531 from the PMC page;
    the 37942144 supplement for its network tables).
  - Claude Code review, 21 results set to uncertain: five FMT subgroup rows of 37834010 (Table 5
    labels them RR, the text OR); fifteen quality-of-life subgroup rows of 37565634 (the same
    column holds SMDs of 6.45-6.58 and contradicts the text's ranking by genus); coffee intake
    of 38004138 (the fixed-effect estimate rests on one study with 98% of participants).
    Drafters had already marked uncertain the abdominal-pain and bloating nodes of 37686889
    (values up to -41.8 labelled SMD), the HADS total row, the raw adverse-event counts, and the
    random-versus-fixed strain subgroups of 36799531.
  - Drafters' deferrals accepted: colonoscopy subgroup and adverse events of 36902512; overall OR
    of 37247177 (text 2.9, figure 3.577); frozen FMT of 37834010 (p 0.04 vs 0.004); probiotic
    pain severity of 36799531 (participant count differs); Rome IV and abdominal-discomfort rows
    of 37565634; IBS-QOL and bloating nodes of 37686889 (text and tables disagree); the
    any-intake coffee estimate of 38004138 (point on its own bound); the duplicated Fusiform_L
    row of 37942144.
  - Admitted 197 of 197 under the ingestion lock, after a demo backup (`hyphagraph-20261224T002231Z-pre-pain-ma-110.dump`) and a clean
    rolled-back preview at the first attempt. Read back 197: 96 supporting, 55 neutral,
    41 uncertain, 5 contradicting.
  - Entity resolution: pain-frequency -> pain (3, Cochrane paediatric rows; frequency stays in
    the outcome scope), pain-intensity -> pain (3), serious-adverse-events -> adverse-events (1).
  - Corpus after: 10,032 active relations, 1,950 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-110/verifie.csv`.
  - PMIDs: 38004138, 37942144, 37834010, 37686889, 37685480, 37565634, 37247177, 36902512, 36871131, 36799531.
- [x] PAIN-MA-111 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T00:15:07Z | Done: 2026-12-24T00:32:19Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-111/BRIEF.md`, about 660k tokens
    in all. Full text was read for all 10 sources, with the supplements of 37942485, 37947318,
    38875227 and 38370336.
  - Drafters marked uncertain: all 24 infection incidence rates of 37714666 (no comparator) and
    all 22 WPAI rows of 38035757 (within-arm changes, no between-arm test).
  - Claude Code review, 45 more set to uncertain: anti-TNF antibodies vs IL-17 inhibitors on
    TEAEs of 37942485 (lower bound exactly 1.00) and its seven ASDAS inactive-disease cells
    (supplement triangle inferred from the legend order); all 32 cells of Table S21 of 37947318
    (outcome columns assigned by counting slots around NA entries); four left-ventricular rows
    of 38708932 (fixed-effect forest plots at I2 59-87% while the Methods announce random
    effects); female sex and diagnostic delay of 38248792 (significant only after removing two
    outlier studies).
  - Drafters' deferrals accepted: ASAS-PR cell of S21 in 37947318 (excludes 1 while the text
    says no difference); two WPAI rows of 38035757 (point outside or on its interval); RMSSD,
    overall HRV, LF/HF and BASDAI rows of 38318588 (text, abstract and figure disagree); DISH
    prevalence of 38370336; revision surgery and mortality of 38240317 (direction errors);
    the all-study and swapped subgroup rows of 38248792.
  - Admitted 225 of 225 under the ingestion lock, after a demo backup (`hyphagraph-20261224T003021Z-pre-pain-ma-111.dump`) and a clean
    rolled-back preview at the first attempt. Read back 225: 91 uncertain, 63 neutral,
    56 supporting, 15 contradicting.
  - Entity resolution: serious-adverse-events -> adverse-events (8, bimekizumab safety table;
    "serious" stays in the span and outcome scope), vertebral-fracture plural (1).
  - Corpus after: 10,257 active relations, 1,940 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-111/verifie.csv`.
  - PMIDs: 38875227, 38708932, 38370336, 38318588, 38248792, 38240317, 38035757, 37947318, 37942485, 37714666.
- [x] PAIN-MA-112 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T00:22:32Z | Done: 2026-12-24T00:36:32Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-112/BRIEF.md`, about 610k tokens
    in all. Full text was read for all 10 sources.
  - Drafters marked uncertain: the implausible ASDAS and SPARCC SMDs (-5.8 to -9.3) of 36974243
    and postoperative SVA of 37209071 (fixed effects at I2 91%).
  - Claude Code review, 19 more set to uncertain: the six NNT-only subgroup rows of 37551049 (no
    interval; pooled RRs only in figures); five complication rows of 37209071 (labelled MD while
    the Methods pool odds ratios); baseline CRP and MRI activity change of 37336841 (abstract and
    Results read the direction of improvement oppositely); three BMD-to-AS MR rows and the AS-to-
    heel-BMD weighted-median row of 37359532 (only suggestive under the authors' threshold; a
    discounted secondary method); the CRP 10 mg/L or less DKK-1 subgroup of 37503346 (one study
    counted in both subgroups, I2 98%).
  - Drafters' deferrals accepted: overall VAS and 12-week ESR of 36936924 (table and text
    disagree); SPARCC Q2W of 36974243 (point outside its interval, I2 printed 917%); the
    CRP-negative MRI-negative subgroup of 37551049 (study count differs); the abstract SVA claim
    of 37209071; HLA-B27 RR of 37527250 (IBD population, inconsistent figure).
  - Admitted 126 of 126 under the ingestion lock, after a demo backup (`hyphagraph-20261224T003218Z-pre-pain-ma-112.dump`) and a clean
    rolled-back preview at the first attempt. Read back 126: 83 supporting, 25 uncertain,
    15 neutral, 3 contradicting.
  - Entity resolution: c-reactive-protein -> crp (12), visual-analogue-scale-score ->
    visual-analog-scale (2; the iguratimod review never says what its VAS measures),
    serious-adverse-events -> adverse-events (2, severity kept in span and scope).
  - Corpus after: 10,383 active relations, 1,930 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-112/verifie.csv`.
  - PMIDs: 37551049, 37527250, 37503346, 37359532, 37336841, 37256218, 37209071, 36974243, 36936924, 36923085.
- [x] PAIN-MA-113 Review 10 low back pain sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T00:30:20Z | Done: 2026-12-24T00:40:22Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-113/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources (40236984 from the PMC page, not open access).
  - Claude Code review, 12 results set to uncertain: tanezumab 10 mg pain at 1 week of 40959499
    and somatic cell therapy ODI of 40999526 (p values far smaller than the intervals allow);
    anxiety and three control-type subgroups of 40432621 (sign taken from the authors' wording;
    p values that do not fit the intervals); left middle occipital ALFF of 39975971 (voxel count
    and cluster breakdown shifted from another row); the trial-size subgroups and 2004 cumulative
    estimate of 40132821 (post hoc thresholds from the same data; abstract-only value).
  - Drafters' deferrals accepted: several 40520315 contrasts (text and league table disagree);
    core and spinal stability pain of 40361738 (text and figure differ); Qigong vs passive pain
    and vs active disability of 40530198 (sign of the upper bound differs); home-exercise pain of
    40941446 (g vs MD); depression of 40432621; tanezumab 10 mg at 16 weeks of 40959499 (copies
    the 2-week values with another p); lumbar flexion and walking time of 40236984.
  - Admitted 123 of 123 under the ingestion lock, after a demo backup (`hyphagraph-20261224T003840Z-pre-pain-ma-113.dump`) and a clean
    rolled-back preview at the first attempt. Read back 123: 85 supporting, 18 neutral,
    12 uncertain, 8 contradicting.
  - Entity resolution: pain-intensity -> pain (64, the intended merge), serious-adverse-events ->
    adverse-events (3, severity kept in span and scope).
  - Corpus after: 10,506 active relations, 1,920 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-113/verifie.csv`.
  - PMIDs: 40999526, 40959499, 40941446, 40530198, 40520315, 40432621, 40361738, 40236984, 40132821, 39975971.
- [x] PAIN-MA-114 Review 10 low back pain sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T00:32:23Z | Done: 2026-12-24T00:46:33Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-114/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources (39383118 from the PMC page).
  - Claude Code review: 38773302 node estimates set uncertain (comparator inferred from figure
    images); the 11 acupuncture response-rate cells of 39350218 set uncertain (league-table
    orientation inferred, one table duplicates another, many text claims contradict cells);
    respiratory muscle training and CoP path length of 38892764 set uncertain (longer path labelled
    as favourable); mixed TENS disability at 1 month of 38979440 deferred (sentence says pain); all
    7 meta-regression slopes of 39293716 deferred as in PAIN-MA-101 (source stays uncovered).
  - Drafters' deferrals accepted: most of 39350218 (recovery, VAS, JOA copied from VAS, ODI);
    balance, NPRS, PILE and SF-36 of 38541865; Ai Chi and 'other' schools of 38980862; McKenzie
    intermediate-term pain of 39383118 (text and Table 2 differ).
  - Admitted 80 of 80 under the ingestion lock, after a demo backup (`hyphagraph-20261224T004302Z-pre-pain-ma-114.dump`) and a clean
    rolled-back preview at the first attempt. Read back 80: 35 supporting, 23 neutral, 22 uncertain.
  - Entity resolution: pain-intensity -> pain (26), mckenzie-method -> mckenzie-therapy (22),
    therapeutic-exercise -> exercise-therapy (1).
  - Corpus after: 10,586 active relations, 1,911 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-114/verifie.csv`.
  - PMIDs: 39383118, 39350218, 39293716, 38980862, 38979440, 38892764, 38773302, 38739907, 38638928, 38541865.
- [x] PAIN-MA-115 Review 10 low back pain sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T00:38:38Z | Done: 2026-12-24T12:05:48Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-115/BRIEF.md`; groups b and c were
    stopped at the usage limit and redrafted, about 600k tokens in all. Full text was read for all
    10 sources, with the supplements of 37960716 and 38026467.
  - Claude Code review, 48 results set to uncertain: the 31 exercise network cells of 38035307
    (text says SMD, league-table caption says mean difference); 8 Table 3 cells of 38505505 (league
    orientation inferred from layout); CBT social participation at 6 months of 37960716 (labelled
    MD while the Methods pool SMDs); the remaining 8 hydrotherapy rows of 38026467 (forest plots
    enter trials twice or six times and label disability rows as VAS). The dry-needling overview
    38157883 was deferred in full (no meta-analysis; earlier reviews re-reported).
  - Drafters' deferrals accepted: stretching of 38035307 (point outside interval); pain vs minimal
    intervention of 38068539 (text and table differ); immediate TSK of 38407948; RMDQ rows of
    38222804; two corticosteroid-vs-lidocaine cells of 38505505; depression after treatment of
    37960716; several hydrotherapy subgroups of 38026467.
  - The local quote check flagged two 37962085 spans; both are verbatim in the live abstract
    (checked by hand), the checker only looks for post-locator text in the full-text files.
  - Admitted 107 of 107 under the ingestion lock, after a demo backup (`hyphagraph-20261224T120354Z-pre-pain-ma-115.dump`) and a clean
    rolled-back preview at the first attempt. Read back 107: 57 uncertain, 27 neutral,
    21 supporting, 2 contradicting.
  - Entity resolution: pain-intensity -> pain (56) and synonyms: cognitive-behavioural-therapy (4),
    analgesic-use (2), combined-exercise (2), mckenzie-therapy (2), treatment-as-usual (2),
    antibiotics (1), corticosteroid-injections (3).
  - Corpus after: 10,750 active relations, 1,892 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-115/verifie.csv`.
  - PMIDs: 38505505, 38470617, 38407948, 38222804, 38157883, 38068539, 38035307, 38026467, 37962085, 37960716.
- [x] PAIN-MA-116 Review 10 temporomandibular and orofacial sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T00:43:01Z | Done: 2026-12-24T12:03:48Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-116/BRIEF.md`; the first run was
    stopped at the usage limit and all three groups were redrafted, about 550k tokens in all. Full
    text was read for all 10 sources, with the correction of 40136587 and the supplement of 40898240.
  - Claude Code review, 12 results set to uncertain: prolotherapy vs autologous blood of 40136587
    (abstract and figure signs opposite); overall PRP pain and opening of 40181345 (all follow-ups
    pooled, patients counted several times); i-PRF between-group pain of 40914979 (comparator named
    differently in the Results); duloxetine of 40775766 (Cohen's d labelled mean); two splint rows of
    40721772 (abstract and text p values differ); the indirect splint cell of 40898240 (unlabelled
    metric); sEMG impact index of 40077027 (fixed effect at I2 77%); age odds ratio of 40295246
    (text prints p 0.307). Joint sounds of 40181345 deferred (figure reuses one trial's VAS data).
  - Drafters' deferrals accepted: VAS and jaw mobility vs placebo of 40136587; i-PRF alone VAS of
    40914979 (mouth-opening values pooled as VAS); leave-one-out pain-free opening of 40721772; the
    70-79 prevalence row, imaging subgroups and mean ages of 40295246; biofeedback cells of 40898240
    (figure image only).
  - Admitted 57 of 57 under the ingestion lock, after a demo backup (`hyphagraph-20261224T120152Z-pre-pain-ma-116.dump`) and a clean
    rolled-back preview at the first attempt. Read back 57: 24 supporting, 16 uncertain,
    14 neutral, 3 contradicting.
  - Entity resolution: temporomandibular-disorders -> temporomandibular-disorder (4),
    pain-intensity -> pain (12).
  - Corpus after: 10,643 active relations, 1,901 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-116/verifie.csv`.
  - PMIDs: 41036244, 40914979, 40898240, 40775766, 40721772, 40533828, 40295246, 40181345, 40136587, 40077027.
- [x] PAIN-MA-117 Review 10 temporomandibular and orofacial sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:01:52Z | Done: 2026-12-24T12:12:44Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-117/BRIEF.md`, about 545k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 12 results set to uncertain: nine arthrocentesis network rows of 39294620
    (Methods pool SMDs, Results label MD, signs change between time points); temporalis pressure
    pain threshold of 39788572 (direction only from the Discussion); smoking and TMD pain of 39252210
    (named WMD, SMD and OR in different places); impaired oral health-related quality of life of
    39410591 (event undefined, caption says SMD). The tinnitus review 39020483 and the ultrasonography
    review 39023186 were deferred in full (incoherent pools; no reference standard).
  - Drafters' deferrals accepted: tenoxicam ranges of 39064095; range of motion at 1-6 months of
    39124823; two 39294620 points outside their intervals; the 1-week saline value of 39518752; four
    39788572 results whose abstract and text intervals differ.
  - Admitted 49 of 49 under the ingestion lock, after a demo backup (`hyphagraph-20261224T121122Z-pre-pain-ma-117.dump`) and a clean
    rolled-back preview at the first attempt. Read back 49: 22 uncertain, 13 supporting,
    12 neutral, 2 contradicting.
  - Entity resolution: temporomandibular-disorders -> temporomandibular-disorder (18),
    pain-intensity -> pain (20), tobacco-smoking -> smoking (1), oral-health-related-quality-of-life
    -> health-related-quality-of-life (2; the "oral" qualifier now lives only in span and scope;
    an oral-health subtype would restore it).
  - Corpus after: 10,799 active relations, 1,884 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-117/verifie.csv`.
  - PMIDs: 39788572, 39518752, 39410591, 39294620, 39252210, 39239079, 39124823, 39064095, 39023186, 39020483.
- [x] PAIN-MA-118 Review 10 fibromyalgia sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:09:34Z | Done: 2026-12-24T12:28:20Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-118/BRIEF.md`, about 590k tokens
    in all. Full text was read for all 10 sources, with the supplement of 34875034.
  - Claude Code review, 113 results set to uncertain: the 87 rTMS subgroup cells of 34682790 (no
    trial counts per cell; one value repeated across outcomes); manual and electroacupuncture pain
    subgroups of 35140516 (p values look swapped); the 18 COMT SNP rows of 34875034 (phenotype named
    three ways; risk allele and direction unstated); tactile thresholds of 35295451 and the six-minute
    walk of 35341042 (no interval in the text); three active-vs-sham TMS rows of 35845034 (umbrella
    agent over partial pools).
  - Drafters' deferrals accepted: tender points and HDRS rows of 34682790 (text and table differ),
    its seven repeated -0.736 cells and seven cells identical to the total; low-frequency FIQ of
    35624957; sleep after treatment of 35140516 (table row copies stiffness); depression vs no
    intervention of 34834518; passive/active ideation and the Lan HR of 34867495; the anxiety effect
    of 35051402 (estimate on its own bound; erratum 36428115 unread).
  - Admitted 191 of 191 under the ingestion lock, after a demo backup (`hyphagraph-20261224T122424Z-pre-pain-ma-118.dump`) and a clean
    rolled-back preview at the first attempt. Read back 191: 115 uncertain, 58 supporting,
    17 neutral, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (31), mcgill-pain-questionnaire-score ->
    mcgill-pain-questionnaire (12), tender-point-count -> tender-points (9).
  - Corpus after: 11,062 active relations, 1,865 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-118/verifie.csv`.
  - PMIDs: 35845034, 35624957, 35341042, 35295451, 35140516, 35051402, 34875034, 34867495, 34834518, 34682790.
- [x] PAIN-MA-119 Review 10 fibromyalgia sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:11:22Z | Done: 2026-12-24T12:23:24Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-119/BRIEF.md`, about 530k tokens
    in all. Full text was read for all 10 sources (33104162 from the PMC page; its supplement and
    that of 32555018 sit behind a bot check and were not read).
  - Claude Code review: the post hoc before/after-2011 split of 31534469 set to uncertain (2); no
    other change. The 0.94 vs 0.946 dynamic balance value of 33467458 read as table truncation.
  - Drafters' deferrals accepted: pain vs SA-AP of 31534469 (point outside its text interval); five
    2-week and 6-month rows of 33916744 (text and Table 4 disagree); figure-only therapy rows of
    33104162; functional balance of 33266511; four active-comparator rows of 34270606 (text and
    table disagree); eyes-open sway area of 33467458 (Z printed as upper bound); both pooled
    estimates of 33182522 (outside their intervals), so that source stays uncovered.
  - Admitted 72 of 72 under the ingestion lock, after a demo backup (`hyphagraph-20261224T122202Z-pre-pain-ma-119.dump`) and a clean
    rolled-back preview at the first attempt. Read back 72: 58 supporting, 12 neutral, 2 uncertain.
  - Entity resolution: cognitive-behavioural-therapy (1), tender-point-count -> tender-points (2).
  - Corpus after: 10,871 active relations, 1,875 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-119/verifie.csv`.
  - PMIDs: 34270606, 34140802, 33916744, 33467458, 33266511, 33182522, 33104162, 32555018, 31534469, 30787631.
- [x] PAIN-MA-120 Review 10 migraine and headache sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:22:01Z | Done: 2026-12-24T12:41:04Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-120/BRIEF.md`, about 670k tokens
    in all. Full text was read for all 10 sources (the NIHR HTA report from the journals library,
    since NCBI Bookshelf asked for a CAPTCHA, which was not attempted).
  - Claude Code review, 20 more set to uncertain: three atogepant rows of 40898163 (ratios labelled
    'MD'); hypertension, tolerability and acceptability of 39800953 (the antibody pool includes two
    gepant trials); nine single-trial NNT/NNH rows of 39022494 (several of its cells lie outside
    their intervals); three greater occipital nerve block rows of 39244547 (MD in the Methods, SMD
    in the Results); male sex and onset age of 40968706 (orientation not stated, sign contradicts
    the means).
  - Sources left without relations: 40329276 (pooled estimate only in a figure, fixed and random
    effects disagree).
  - Drafters' deferrals accepted: overall TEAE and UTI rows of 39030528; atogepant migraine-type
    subgroups of 40898163; erenumab subgroup tests of 40134001; total adverse events of 39800953;
    four HTA nodes of 39365169 (text and league table differ) and its SAE table; second-month GONB
    rows of 39244547; figure-only TRPV1 meta-analysis of 39105976.
  - The 39022494 spans append a definition line after a newline; `batch-tools/quotes.py` now
    splits appended lines on newlines as well as on ` […] `, which cleared 15 false failures.
  - Admitted 222 of 222 under the ingestion lock, after a demo backup (`hyphagraph-20261224T123631Z-pre-pain-ma-120.dump`) and a clean
    rolled-back preview at the first attempt. Read back 222: 109 supporting, 62 contradicting,
    29 uncertain, 22 neutral.
  - Entity resolution: monthly-migraine-days -> migraine (23), monthly-headache-days -> headache
    (11), serious-adverse-events -> adverse-events (10; seriousness kept in the outcome measure),
    headache intensity and frequency -> headache, pain-intensity -> pain.
  - Corpus after: 11,407 active relations, 1,849 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-120/verifie.csv`.
  - PMIDs: 40968706, 40898163, 40329276, 40134001, 39800953, 39365169, 39244547, 39105976, 39030528, 39022494.
- [x] PAIN-MA-121 Review 10 migraine and headache sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:24:23Z | Done: 2026-12-24T12:36:39Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-121/BRIEF.md`, about 640k tokens
    in all. Full text was read for all 10 sources, with the supplements of 38247409 and 38057728.
  - Claude Code review, 12 more set to uncertain: four anti-CGRP network rows of 38247409 (the
    supplement's league tables come from another model run); overall rTMS pain and attack frequency
    of 36504667 (one control arm counted twice); six aura-subgroup grey-matter rows of 36316871
    (Table 6 repeats cluster values and swaps subgroups). Drafters had set uncertain the four
    within-arm onabotulinumtoxinA rows of 36081276 and two topiramate rows of 38057728.
  - Sources left without relations: 37235366 (estimates only in a figure), 37193973 (medians and
    moderators), 38053051 (cost-effectiveness model).
  - Drafters' deferrals accepted: galcanezumab 120 mg and eptinezumab 300 mg of 38247409 (text and
    supplement differ); LDLPFC attack frequency of 36504667; MIDAS and single-study HIT-6/MSQ of
    36081276; three 38057728 cells (text, supplement and table differ); fMRI rows of 36316871.
  - Admitted 123 of 123 under the ingestion lock, after a demo backup (`hyphagraph-20261224T123412Z-pre-pain-ma-121.dump`) and a clean
    rolled-back preview at the first attempt. Read back 123: 86 supporting, 18 uncertain,
    17 neutral, 2 contradicting.
  - Entity resolution: monthly-headache-days -> headache (10), monthly-migraine-days -> migraine
    (11), migraine-frequency -> migraine (27), pain-intensity -> pain (3). As in PAIN-MA-104, the
    day-count outcomes merge into the disease entity and keep the measure only in span and scope;
    a monthly-migraine-days outcome entity would restore the distinction.
  - Corpus after: 11,185 active relations, 1,858 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-121/verifie.csv`.
  - PMIDs: 38247409, 38110000, 38057728, 38053051, 37814223, 37235366, 37193973, 36504667, 36316871, 36081276.
- [x] PAIN-MA-122 Review 10 chronic pelvic pain sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:34:10Z | Done: 2026-12-24T12:48:03Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-122/BRIEF.md`, about 620k tokens
    in all. Full text was read for all 10 sources.
  - 29372565 and 29757454 are Cochrane CD012551 pub2 and pub3 with identical analysis rows (pub3
    changed only GRADE wording); relations are drafted once under pub3 and pub2 is recorded as a
    superseded duplicate with no relations.
  - Claude Code review, 15 more set to uncertain: four BoNT/A rows of 27624897 (trial counts differ
    between text and table); eight BoNT/A SMDs of 31480323 (no interval printed); Analysis 22.1 of
    29757454 (sensitivity analysis the authors adopt as headline, kept beside Analysis 2.1); its
    TENS pain row (pooled only in the text); the UPOINT psychosocial proportion of 32420154
    (labelled SMD).
  - Sources left without relations: 26590137 (per-study effect sizes only), 31261537 (protocol),
    29372565 (superseded duplicate).
  - Drafters' deferrals accepted: Cochrane analyses 1.4.2, 2.7, 5.1-5.3, 9.3 and comparison 11 of
    29757454; four network cells of 27759111 (text and table differ); urinary subscore of 31032268;
    single-group means of 32420154.
  - Admitted 120 of 120 under the ingestion lock, after a demo backup (`hyphagraph-20261224T124636Z-pre-pain-ma-122.dump`) and a clean
    rolled-back preview at the first attempt. Read back 120: 51 supporting, 34 neutral,
    29 uncertain, 6 contradicting.
  - Entity resolution: pain-intensity -> pain (2), increased-post-void-residual-volume ->
    post-void-residual-volume (2).
  - Corpus after: 11,527 active relations, 1,842 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-122/verifie.csv`.
  - PMIDs: 32420154, 31480323, 31261537, 31032268, 29757454, 29372565, 27759111, 27624897, 27462520, 26590137.
- [x] PAIN-MA-123 Review 10 ME/CFS sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:41:11Z | Done: 2026-12-24T12:56:56Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-123/BRIEF.md`, about 535k tokens
    in all. Full text was read for 8 sources; Cochrane CD003200 rests on its abstract (PMC serves
    only the abstract; the full text sat behind bot verification, which was not attempted).
  - 27995604 and 28444695 are CD003200 pub6 and pub7 with an identical abstract and unchanged
    conclusions; relations are drafted once under pub7 and pub6 is recorded as a superseded
    duplicate with no relations.
  - Claude Code review, 6 more set to uncertain: exercise vs passive control fatigue MD -6.06 on a
    0-11 scale (more than half the range); the HHV-6 second analysis of 34348314 (the 11 datasets
    are chosen without explanation and drop every high-OR dataset; the 17-dataset rows stay, so
    both remain visible); four sex-specific prevalences of 34361987 (no interval printed).
  - Sources left without relations: 33374291 (synthesis without meta-analysis), 27995604
    (superseded duplicate).
  - Drafters' deferrals accepted: four network contrasts of 28335756 (reciprocal cells disagree);
    effective rate vs drugs of 34804182; resting HR, HRV and mental-task rows of 31651868 (text,
    abstract and figures differ); peak workload at Test 1 of 33327624 (garbled cell); the ACE CpG
    probes of 34341773.
  - Admitted 72 of 72 under the ingestion lock, after a demo backup (`hyphagraph-20261224T125525Z-pre-pain-ma-123.dump`) and a clean
    rolled-back preview at the first attempt. Read back 72: 47 supporting, 14 neutral,
    9 uncertain, 2 contradicting.
  - Entity resolution: daily-average-heart-rate -> heart-rate (1).
  - Corpus after: 11,599 active relations, 1,834 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-123/verifie.csv`.
  - PMIDs: 34804182, 34361987, 34348314, 34341773, 33374291, 33327624, 31651868, 28444695, 28335756, 27995604.
- [x] PAIN-MA-124 Review 10 complex regional pain syndrome and chronic pain sources with PMC full text (titles in `new-batches-105.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:48:15Z | Done: 2026-12-24T13:03:24Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-124/BRIEF.md` (new CRPS specifics
    written for this batch), about 620k tokens in all. Full text was read for all 10 sources.
  - Claude Code review: 20 cytokine rows of 23267031 dropped (the text prints no pooled estimate;
    the SMDs exist only in forest-plot images, several 'pooled' results are single studies, and
    the figures cite references outside the stated included set). 5 more set to uncertain: two
    graded motor imagery long-term rows of 26905470 (abstract and results attribute them to
    different trial sets); the corpus callosum 'grey matter' cluster of 36009176; two crude CRPS
    frequencies of 28691512 (no meta-analysis, no interval).
  - Single-trial Cochrane estimates are drafted only where the review grades them (SoF rows or
    GRADE statements); the 23633371 overview keeps only estimates it computes itself.
  - Sources left without relations: 23267031 (figure-only estimates), 36355456 (reporting-quality
    study of histopathology articles).
  - Drafters' deferrals accepted: LASB vs placebo and Lim 2007 of 27467116; two physiotherapy rows
    of 26905470 (estimate outside interval); re-reported estimates of 23633371; unlabelled
    clusters and meta-regression of 36009176; meta-regression slopes of 34833449; two rows of
    35814357 (text and table differ).
  - Admitted 75 of 75 under the ingestion lock, after a demo backup (`hyphagraph-20261224T125916Z-pre-pain-ma-124.dump`) and a clean
    rolled-back preview at the first attempt. Read back 75: 49 supporting, 14 neutral,
    9 uncertain, 3 contradicting. Readings re-warmed afterwards with 0 API errors.
  - Entity resolution: ultrasound-guided-stellate-ganglion-block -> stellate-ganglion-block (2;
    the image-guided vs non-guided contrast stays in span and scope), physiotherapy ->
    physical-therapy, spasticity-severity -> spasticity, temporomandibular-disorders -> singular.
  - Corpus after: 11,674 active relations, 1,826 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-124/verifie.csv`.
  - PMIDs: 36355456, 36009176, 34833449, 28691512, 27467116, 26905470, 23633371, 23267031, 35814357, 24336429.

**Next batches (prepared 2026-12-24 by Claude Code, after PAIN-MA-123).** Selected from
`.temp/pain-ma/PAIN-MA-123/corpus-after.jsonl` with `batch-tools/cut-batches-123.py`: sources with no
relation, no proposal and no mention elsewhere in this TODO (1,777 of 1,834 uncovered, 552 with a
PMC full text), grouped by condition from their titles, most recent first, PMC full texts only.
List with titles: `.temp/pain-ma/batch-tools/new-batches-125.json`; grouping:
`uncovered-after-123.json`. Same protocol as PAIN-MA-96 to 124; qualitative syntheses and
methodological studies are expected to be deferred whole at drafting.
- [x] PAIN-MA-125 Review 10 endometriosis sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:57:49Z | Done: 2026-12-24T13:09:46Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-125/BRIEF.md`, about 565k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review: four narrative rows of 39200818 dropped (neurolysis quality of life;
    neuromodulation pain, anxiety and quality of life: effects stated with no estimate). 4 more set
    to uncertain: estradiol, pain, MMP and cyst diameter of 39654212 (a p value that does not fit
    its interval; trial and participant counts that differ between text and Table 1).
  - Sources left without relations: 39598079 (network estimates only in figure images), 39440568
    (qualitative meta-synthesis), 39061077 (per-study accuracy ranges only).
  - Drafters' deferrals accepted: stage subgroups of 39544239 (Results and Discussion differ); the
    3/11 complication share of 39200818; benign-cyst AMH at 1 and 6 months and all antral follicle
    counts of 39145875 (text contradicts the figures); pelvic pain, dyschezia and dyspareunia of
    38989166.
  - Admitted 48 of 48 under the ingestion lock, after a demo backup (`hyphagraph-20261224T130800Z-pre-pain-ma-125.dump`) and a clean
    rolled-back preview at the first attempt. Read back 48: 20 uncertain, 13 supporting,
    11 neutral, 4 contradicting.
  - Entity resolution: pain-intensity -> pain (2), ca-125-level -> ca-125 (1).
  - Corpus after: 11,722 active relations, 1,819 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-125/verifie.csv`.
  - PMIDs: 39654212, 39598079, 39544239, 39440568, 39331336, 39200818, 39145875, 39067674, 39061077, 38989166.
- [x] PAIN-MA-126 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T12:59:15Z | Done: 2026-12-24T13:15:45Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-126/BRIEF.md`, about 620k tokens
    in all. Full text was read for 9 sources; 36578611 rests on its abstract (the publisher
    withholds the XML; bot checks were not attempted).
  - Claude Code review, 17 rows dropped: seven figure-only efficacy nodes of 36277191 (a statement
    of significance with the estimate only in a figure image); ten placebo-arm adverse-event rows of
    36606047 (as prevalence_in on IBS they would read as symptom prevalence in IBS; several lack an
    interval). 22 more set to uncertain: 14 network response-rate contrasts of 36620677 (orientation
    inferred, outcome labelled SMD but a risk ratio); three global-symptom rows of 36277191 (its sign
    conventions contradict each other and its headline claim contradicts its league table); five
    study-feature subgroups of 36405622 (risk of bias, donor definition, donor diversity).
  - All seven trials of 36405622 are also in 36110348; the two FMT reviews are not independent
    evidence and each note names the shared trials.
  - Drafters' deferrals accepted: zero- and negative-bounded subgroup proportions of 36606047;
    respondents, 1-month QOL and abdominal pain of 36110348 (text and figures differ); IBS-SSS SMD of
    36405622 (estimate outside its interval); pain of 36362745 (sign differs); stool frequency vs
    placebo of 36091782; four unmarked HAMD cells of 36620677.
  - Admitted 119 of 119 under the ingestion lock, after a demo backup (`hyphagraph-20261224T131405Z-pre-pain-ma-126.dump`) and a clean
    rolled-back preview at the first attempt. Read back 119: 53 uncertain, 39 supporting,
    22 neutral, 5 contradicting.
  - Entity resolution: perceived-stress -> stress (2), pain-intensity -> pain (1). Open point:
    `ibs-d` and `diarrhea-predominant-irritable-bowel-syndrome` both exist as entities and should be
    merged as aliases.
  - Corpus after: 11,841 active relations, 1,809 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-126/verifie.csv`.
  - PMIDs: 36620677, 36606047, 36578611, 36502789, 36405622, 36362745, 36277191, 36121467, 36110348, 36091782.
- [x] PAIN-MA-127 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:07:59Z | Done: 2026-12-24T13:21:19Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-127/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review: ten MR-Egger and weighted-median rows of 35910198 dropped (robustness checks;
    the IVW estimate is kept, as in PAIN-MA-103 and 112). 9 more set to uncertain: two IVW rows of
    35910198 on UK Biobank and Neale Lab outcomes (effect scale not stated); CRP with tripterygium
    alone and four GRADE-profile pools of 35281463 (regimen label conflict; pools from a table whose
    counts and values are inconsistent); two supervised physiotherapy vs usual care rows of 35052296
    (abstract and Results give different participant counts).
  - Sources left without relations: 35907948 (psychometric properties only).
  - Drafters' deferrals accepted: adalimumab injection-site reactions of 36865909; single-study and
    duplicated continent subgroups of 36401455; the Caucasian 25OHD subgroup of 36091702; the
    leave-one-out headline RR of 35910198; tofacitinib ASAS40 and the drug-level SAE row of 35845959
    (text and tables differ); two Table 3 pools of 35281463; BASMI, pain and ASQoL rows of 35052296
    (p values contradict intervals).
  - Admitted 154 of 154 under the ingestion lock, after a demo backup (`hyphagraph-20261224T131931Z-pre-pain-ma-127.dump`) and a clean
    rolled-back preview at the first attempt. Read back 154: 72 supporting, 43 neutral,
    29 contradicting, 10 uncertain.
  - Entity resolution: serious-adverse-events -> adverse-events (13; seriousness kept in the outcome
    measure), c-reactive-protein -> crp (6), serum-25-hydroxyvitamin-d -> item-25-hydroxyvitamin-d (6).
  - Corpus after: 11,995 active relations, 1,800 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-127/verifie.csv`.
  - PMIDs: 36865909, 36401455, 36091702, 35910198, 35907948, 35845959, 35817017, 35281463, 35052296, 34788902.
- [x] PAIN-MA-128 Review 10 low back pain sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:14:04Z | Done: 2026-12-24T13:27:29Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-128/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources (37801776 from the PMC page, outside the
    open-access subset).
  - Claude Code review, 16 rows set to uncertain: three interferential-current disability rows of
    37801776 (scale 0-10 in the text, RMDQ 0-24 in Table 1; TENS trial count differs); twelve
    non-specific vs specific chronic LBP rows of 37581384 (the authors call the split a sensitivity
    analysis; kept beside the main pooled odds ratios); the acupuncture plus non-drug disability row of
    37637183 (stated studies and participants do not fit Table 1). Five more were uncertain at
    drafting (37512079 pools counting the same participants twice, kinesiophobia SMD above 3).
  - 37672270 keeps the direct SATS-vs-waiting-list function row beside the significant network
    estimate, so the disagreement stays visible.
  - Drafters' deferrals accepted: IC vs TENS pain and the manual-therapy and add-on rows of 37801776
    (text and Table 1 differ in measure, sign or values); the unweighted MD of 37744192; three
    37637183 rows where text, table and abstract differ; league cells and SUCRA of 37755380 and
    37672270; long-term PNE and kinesiophobia subgroups of 37512079 (no estimate); single-study
    results of 37510796 and 37374242.
  - Admitted 118 of 118 under the ingestion lock, after a demo backup (`hyphagraph-20261224T132552Z-pre-pain-ma-128.dump`) and a clean
    rolled-back preview at the first attempt. Read back 118: 71 supporting, 21 uncertain,
    20 neutral, 6 contradicting.
  - Entity resolution: pain-intensity -> pain (25), analgesic-medication-use -> analgesic-use (3),
    cognitive-behavioral-therapy -> cognitive-behavioural-therapy (2). Open point:
    `mind-body-therapy` (new, 37755380) may duplicate `mind-body-exercise`.
  - Corpus after: 12,113 active relations, 1,790 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-128/verifie.csv`.
  - PMIDs: 37801776, 37755380, 37752526, 37744192, 37672270, 37637183, 37581384, 37512079, 37510796, 37374242.
- [x] PAIN-MA-129 Review 10 temporomandibular disorder sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:19:30Z | Done: 2026-12-24T13:32:14Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-129/BRIEF.md`, about 560k tokens
    in all. Full text was read for all 10 sources (38970385 from the PMC page, outside the
    open-access subset).
  - Claude Code review, 15 rows set to uncertain: twelve accuracy rows of 38970385 split by examiner
    calibration (a study-feature moderator); the two acupuncture and laser-acupuncture vs sham rows of
    38308258 (efficacy event undefined, arm sizes differ between table and figure); long-term TMJ
    clicking of 38263554 (the Conclusion states the opposite direction to the Results and figure).
    Three more were uncertain at drafting: 38483856 pain at 1 and 3 months (the authors call them
    non-significant by quoting heterogeneity p values while the intervals exclude 0) and 38989167
    pain at 12 weeks (upper bound 0.00).
  - The two botulinum reviews (38989167, 38483856) share Guarda-Nardini 2008, Patel 2017 and the
    Jadhao/Sewane trial; the notes name them.
  - Sources left without relations: 38431574 (no accuracy measure; undefined risk ratio),
    38218874 (a within-arm change pooled across four drugs, text and figure differ), 38202113
    (nothing pooled).
  - Drafters' deferrals accepted: figure-only totals across time points of 38989167 and 38483856;
    38483856 6-month pain and adverse events (text and figure differ); the both-calibrated rows of
    38970385; map-only and untested comparisons of 38592227; short-term TMJ pain of 38263554 (three
    different estimates); within-sample odds ratios of 38424599.
  - Admitted 48 of 48 under the ingestion lock, after a demo backup (`hyphagraph-20261224T133057Z-pre-pain-ma-129.dump`) and a clean
    rolled-back preview at the first attempt. Read back 48: 22 supporting, 18 uncertain, 8 neutral.
  - Entity resolution: temporomandibular-disorders -> temporomandibular-disorder (17),
    pain-intensity -> pain (6), masticatory-muscle-pain -> masticatory-muscle-myalgia (1).
  - Corpus after: 12,161 active relations, 1,783 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-129/verifie.csv`.
  - PMIDs: 38989167, 38970385, 38592227, 38483856, 38431574, 38424599, 38308258, 38263554, 38218874, 38202113.
- [x] PAIN-MA-130 Review 10 fibromyalgia sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:25:50Z | Done: 2026-12-24T13:37:04Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-130/BRIEF.md`, about 555k tokens
    in all. Full text was read for 8 sources; the two Cochrane reviews (28990665, 28950401) rest on
    their abstracts (full texts behind bot checks, not attempted). `batch-tools/quotes.py` now also
    checks spans against the stored abstract.
  - Claude Code review, 29 rows dropped: 27 proportion-of-contextual-effect rows of 29264793 (a
    ratio of placebo-arm to treatment-arm improvement, not an effect against a comparator; as
    placebo-treats rows they would read as placebo efficacy; the source stays without relations);
    two within-arm TENS rows of 28990665. One more set to uncertain: WBV vs control withdrawals of
    28950401 (trial count differs within the abstract; absolute and relative estimates disagree).
    The 28299460 within-placebo-arm effect sizes and three single-study TENS rows were uncertain at
    drafting.
  - Drafters' deferrals accepted: thermal therapy on tender points of 30402199 (text and figure
    intervals differ); sensitivity analyses of 29788461 and 29388512; the primary pain effect of
    28299460 (abstract and table differ) and its determinants (moderators; text and table differ);
    WBV withdrawals vs other exercise of 28950401 (negative RR bound); vitamin D deficiency ORs of
    28453534 (negative odds ratios).
  - Admitted 59 of 59 under the ingestion lock, after a demo backup (`hyphagraph-20261224T133545Z-pre-pain-ma-130.dump`) and a clean
    rolled-back preview at the first attempt. Read back 59: 27 supporting, 19 neutral,
    12 uncertain, 1 contradicting.
  - Entity resolution: vitamin and mineral levels -> vitamin-c, vitamin-e, vitamin-d, calcium,
    magnesium (12; level vs supplementation stays in the scope), pain-intensity -> pain (6),
    thermal-therapy -> heat-therapy (4), tender-point-count -> tender-points (2), das28 -> das-28
    (1), leg-pain -> pain (1). Open point: serum levels share entities with the supplements; a
    dedicated level entity would keep them apart.
  - Corpus after: 12,220 active relations, 1,774 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-130/verifie.csv`.
  - PMIDs: 30402199, 30364046, 29788461, 29388512, 29264793, 29123619, 28990665, 28950401, 28453534, 28299460.
- [x] PAIN-MA-131 Review 10 migraine and headache sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:30:56Z | Done: 2026-12-24T13:46:33Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-131/BRIEF.md`, about 650k tokens
    in all. Full text was read for all 10 sources (34580838 from the PMC page, outside the
    open-access subset).
  - Claude Code review, 39 rows set to uncertain: 30 efficacy rows of 34093199 (the Fig. 1 footnote
    says a positive SMD favours treatment while the text and axis read negative SMDs as benefit,
    and three abstract estimates appear nowhere in the body; its adverse-event risk ratios are
    unaffected); five eptinezumab 300 vs 100 mg rows of 33676408 (dose orientation not stated);
    four galcanezumab monthly-migraine-day rows of 32006159 (intervals appear computed from
    standard errors entered as SDs). Twelve more were uncertain at drafting: within-patient and
    single-arm rows of 36006191 and 33789668, implausible SMDs of 35184742 and 34093199, and
    eptinezumab monthly migraine days of 33676408 (MD vs SMD label).
  - The eptinezumab, fremanezumab and galcanezumab reviews pool the same phase 3 trials as other
    corpus reviews; the notes name them. Doses stay in subgroup keys in group c while groups a and
    b and PAIN-MA-121 use dose-specific slugs.
  - Drafters' deferrals accepted: head-to-head league cells and eTable-only arms of 35184742 and
    34580838; abstract estimates of 34093199 that differ from the body; abstract-vs-body
    differences of 33789668; text-vs-table differences of 32508742 (intervals, risk ratios,
    p values); responder rates, total adverse events, antibodies, injection-site pain and back pain
    of 32006159 (text, abstract and corrected figure differ); the alternative BoNTA weighting of
    34130525.
  - Admitted 227 of 227 under the ingestion lock, after a demo backup (`hyphagraph-20261224T134415Z-pre-pain-ma-131.dump`) and a clean
    rolled-back preview at the first attempt. Read back 227: 111 supporting, 51 uncertain,
    40 contradicting, 25 neutral.
  - Entity resolution: monthly-migraine-days -> migraine (55), monthly-headache-days -> headache
    (15), pain-intensity -> pain (9), serious-adverse-events -> adverse-events (4),
    major-depressive-disorder -> major-depression (2), headache-intensity -> headache (2),
    right-noninvasive-vagus-nerve-stimulation -> noninvasive-vagus-nerve-stimulation (2). The
    migraine-days merge into the disease entity is the open point already noted for PAIN-MA-119.
  - Corpus after: 12,447 active relations, 1,764 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-131/verifie.csv`.
  - PMIDs: 36006191, 35184742, 34580838, 34136641, 34130525, 34093199, 33789668, 33676408, 32508742, 32006159.
- [x] PAIN-MA-132 Review 10 mixed-topic (other conditions in the corpus) sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:35:55Z | Done: 2026-12-24T13:49:28Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-132/BRIEF.md` (a mixed-topic brief
    written for this batch), about 565k tokens in all. Full text was read for 9 sources; 37946467
    rests on its abstract (publisher withholds the XML; bot checks not attempted).
  - Claude Code review, 23 rows set to uncertain: three WHO-region subgroups of 40456878 (values
    matched to regions only by list order); four dienogest adverse-event rows of 40312882 (two
    trials carry identical counts across outcomes); fourteen UK Biobank and meta-analysis rows of
    37576957 (linear-scale effects, low power, partly duplicating each other); four probiotic rows
    of 36197181 (the article says pooling was inappropriate yet prints pooled estimates over mixed
    populations). Eight more were uncertain at drafting (within-arm joint-space changes of
    40818265, a suggestive-only MR result of 37675772, and one more).
  - Sources left without relations: 38181261 (pooled sensitivity and specificity differ between
    abstract and Results), 37946467 (abstract only, no estimates).
  - Drafters' deferrals accepted: the low back pain MR result of 37675772 (point estimate outside
    its interval); MR-Egger and weighted-median estimates of 37675772 and 37576957; dienogest
    discontinuation of 40312882 (outcome definitions conflict); figure-only league cells of
    36869313; the TNF-alpha biomarker claim of 37373082 (no accuracy measure).
  - Admitted 53 of 53 under the ingestion lock, after a demo backup (`hyphagraph-20261224T134806Z-pre-pain-ma-132.dump`) and a clean
    rolled-back preview at the first attempt. Read back 53: 31 uncertain, 15 supporting,
    5 neutral, 2 contradicting. No entity was resolved to another slug. Open point:
    `educational-attainment` (new) may duplicate `educational-level`, and `stabilisation-splint`
    (new) sits beside `full-hard-stabilisation-splint`.
  - Corpus after: 12,500 active relations, 1,756 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-132/verifie.csv`.
  - PMIDs: 40818265, 40456878, 40312882, 38181261, 37946467, 37675772, 37576957, 37373082, 36869313, 36197181.
- [x] PAIN-MA-133 Review 10 endometriosis sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:44:13Z | Done: 2026-12-24T13:57:50Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-133/BRIEF.md`, about 535k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 14 rows set to uncertain: pre-eclampsia and hypertensive disorders of
    38926850 (fixed effect at I2 = 67%; a post-exclusion estimate after swapped arms in the
    8-study pool); five adenomyosis rows of 38893013 (odds ratio in the text, mean difference in the
    figures; the comparator mixes placebo with active drugs); the all-autoantibody pool of 38853493;
    three vitamin C and E rows of 38820340 (two pooled trials have identical arms, probably one trial
    counted twice); the adjuvant GnRH agonist pregnancy rate of 38575880 (subgroups and their
    recombination contradict the overall estimate); two lymphadenectomy rows of 38445439 (an
    overfitted Cox model on 44 patients from case reports). Two more were uncertain at drafting.
  - Drafters' deferrals accepted: BV categories and all subgroups of 38976704 (text, figures and
    Table 5 differ); the 8-study hypertensive-disorders pool and the pre-eclampsia sensitivity
    estimate of 38926850; non-significant arms of 38893013 (no estimate); Table 2 subgroups and
    leave-one-out of 38575880; leave-one-out reversals of 38699387 (noted beside the primary
    estimates); sensitivity analyses of 38733102; time to pregnancy of 38575880 was drafted
    uncertain (a negative risk ratio).
  - Admitted 52 of 52 under the ingestion lock, after a demo backup (`hyphagraph-20261224T135622Z-pre-pain-ma-133.dump`) and a clean
    rolled-back preview at the first attempt. Read back 52: 16 supporting, 16 uncertain,
    12 neutral, 8 contradicting.
  - Entity resolution: length-of-hospital-stay -> hospital-length-of-stay (1),
    pre-eclampsia -> preeclampsia (1).
  - Corpus after: 12,552 active relations, 1,746 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-133/verifie.csv`.
  - PMIDs: 38976704, 38926850, 38893013, 38853493, 38820340, 38753180, 38733102, 38699387, 38575880, 38445439.
- [x] PAIN-MA-134 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:48:05Z | Done: 2026-12-24T14:00:29Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-134/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources (the Cochrane review 35766861 from its PMC page,
    which loaded without a bot check).
  - Claude Code review, 20 rows set to uncertain: the IBS-SSS estimate of 36017012 (computed after
    excluding one trial, the only one printed); the 'adjusted' OR of 36013502 (exclusion of studies
    by author-defined confounders) and its 13 subgroups by region, setting, criteria, detection
    method and design (study-feature moderators); healthy-diet and gluten-free nodes of 35879058
    (no interval); yoga vs walking IBS-QOL of 35766861 (MD 53.45, above half the scale); two
    probiotic duration subgroups of 35745212 (membership inferred from trial durations). Two more
    were uncertain at drafting.
  - 35719141 pools the same seven FMT trials as 36405622 and 36110348 (PAIN-MA-126); the notes name
    them. 35716771 risk factors rest mostly on case-control studies.
  - Drafters' deferrals accepted: the post-exclusion scale subgroup of 36017012; single-study rows of
    36013502; the trial's own results in 35942522 (only the pooled meta-analysis drafted);
    control-diet nodes of 35879058; sensitivity analyses of 35766861, 35758349 and 35745212 (the
    probiotic ones reverse the primary results; noted); the double-counting totals of 35766861.
  - Admitted 93 of 93 under the ingestion lock, after a demo backup (`hyphagraph-20261224T135858Z-pre-pain-ma-134.dump`) and a clean
    rolled-back preview at the first attempt. Read back 93: 36 neutral, 32 supporting,
    22 uncertain, 3 contradicting.
  - Entity resolution: somatic-symptom-score -> somatic-symptoms (1).
  - Corpus after: 12,645 active relations, 1,736 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-134/verifie.csv`.
  - PMIDs: 36017012, 36013502, 35942522, 35879058, 35766861, 35758349, 35745212, 35728042, 35719141, 35716771.
- [x] PAIN-MA-135 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:56:20Z | Done: 2026-12-24T16:37:03Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-135/BRIEF.md`, about 570k tokens
    in all; two groups stopped at the usage limit and were resumed. Full text was read for all
    10 sources (34349398 from its PMC HTML page, the XML having no body).
  - Claude Code review, 8 rows set to uncertain: overall allele and Caucasian homozygote rows of
    34349398 (pooled OR below 1 while the authors read an increased risk); the RANKL/OPG ratio of
    34663371 (the abstract calls it about the same as controls); the single-article Spanish
    subgroup of 34447765; the cohort-study AV-block subgroup of 33992063 (study-design moderator);
    Tfh level of 34295337 (3 studies, sensitivity wording contradicts the estimate); single-RCT
    netakimab and bimekizumab rows of 33432451. Five crude per-arm uveitis rates of 34271991
    were dropped (no comparison test).
  - Drafters' deferrals accepted: text, table and figure disagreements (TNF-alpha -308 Mixed and
    Asian rows, serum OPG, disease-duration subgroups, ultrasound AUC and accuracy values, CD4+,
    Th17 and Treg overall levels, ixekizumab serious adverse events); figure-only league-table
    cells; methodological strata; sensitivity and leave-one-out analyses; per-study rows.
  - Admitted 126 of 126 under the ingestion lock, after a demo backup (`hyphagraph-20261224T163510Z-pre-pain-ma-135.dump`) and a clean
    rolled-back preview at the first attempt. Read back 126: 66 supporting, 35 neutral,
    15 uncertain, 10 contradicting.
  - Entity resolution: c-reactive-protein -> crp (4); serious-adverse-events -> adverse-events
    (3, seriousness kept as the subgroup key, as in PAIN-MA-99). New slugs to watch:
    anterior-uveitis beside uveitis, active-ankylosing-spondylitis beside
    spondyloarthritis-disease-activity, five infection-type slugs.
  - Corpus after: 12,771 active relations, 1,726 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-135/verifie.csv`.
  - PMIDs: 34745144, 34663371, 34447765, 34349398, 34295337, 34271991, 33992063, 33950988, 33432451, 33382842.
- [x] PAIN-MA-136 Review 10 low back pain sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T13:58:57Z | Done: 2026-12-24T16:38:47Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-136/BRIEF.md`, about 590k tokens
    in all; two groups stopped at the usage limit and were resumed. Full text was read for all
    10 sources.
  - Claude Code review, 18 rows set to uncertain: ESWT ODI rows of 37355623 (the Results call the
    negative WMD an increase; P values differ); PRP rows of 37183000 (intervals only in the forest
    plots, Methods describe risk ratios); firm-surface body sway of 37193730 (the Discussion cites
    other values); pairwise tai chi and qigong vs usual care of 36466167 (trial counts differ from
    Table 1); all four MET rows of 36169931 (19, 21 and 22 RCTs in different places); CFT mean
    differences of 35597961 (Table 3 labels them SMDs). Six more were uncertain at drafting
    (Pilates within-group changes, sit-and-reach).
  - 37132207 and 36833545 (Pilates) share seven trials, and 36466167 shares three more with
    36833545; the notes name them.
  - Drafters' deferrals accepted: text, table and figure disagreements (MET chronic pain and
    control rows, PNF RMDQ, Pilates vs qigong function, yoga function pairwise); figure-only
    subgroups; moderator tests; sensitivity and leave-one-out analyses; opioid subgroup of
    36425870 (unreadable supplement table); per-study rows.
  - Admitted 118 of 118 under the ingestion lock, after a demo backup (`hyphagraph-20261224T163655Z-pre-pain-ma-136.dump`) and a clean
    rolled-back preview at the first attempt. Read back 118: 57 supporting, 36 neutral,
    24 uncertain, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (39); pharmacotherapy -> pharmacological-intervention
    (11); and single synonym merges (physical quality of life, health status, social function,
    adverse events with seriousness kept as subgroup key).
  - Corpus after: 12,889 active relations, 1,716 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-136/verifie.csv`.
  - PMIDs: 37355623, 37193730, 37183000, 37132207, 36833545, 36475107, 36466167, 36425870, 36169931, 35597961.
- [x] PAIN-MA-137 Review 10 temporomandibular disorder sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T16:30:25Z | Done: 2026-12-24T16:44:18Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-137/BRIEF.md`, about 505k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 31 rows set to uncertain: the nine deep dry needling network rows of
    37924127 (the effect measure is labelled MD, SMD and OR in different places); both orthodontic
    rows of 37645665 (fixed effect at I2 87-88%, no untreated group in most studies); obesity vs
    normal weight (no interval in the text) and BMI >= 25 vs < 25 (mislabelled in the abstract) of
    37644424; 18 HA/PRP/PRF network cells of 37633896 at the time points with a significant
    design-by-treatment inconsistency test. Three were uncertain at drafting (magnesium sulfate
    SMD -5.81, both ARS odds ratios without a defined contrast).
  - Dropped: the bite-splint posture RR of 37048735 (undefined event, estimate off-centre in its
    interval) and six MR-Egger or weighted-median rows of 37550788 (IVW kept). 37048735 and
    36836198 (no pooled estimate) stay without relation.
  - Drafters' deferrals accepted: figure-only network comparisons; SUCRA and the MT vs CT cell of
    37924127 (text and conclusions disagree); single-study subgroups of 37645665; per-study rows;
    the combined MR analysis shown only as a figure; heterogeneity and publication-bias tests.
  - Admitted 60 of 60 under the ingestion lock, after a demo backup (`hyphagraph-20261224T164248Z-pre-pain-ma-137.dump`) and a clean
    rolled-back preview at the first attempt. Read back 60: 34 uncertain, 18 neutral,
    8 supporting.
  - Entity resolution: pain-intensity -> pain (28). New slugs to watch: overweight-or-obesity,
    orthodontic-treatment beside orthodontic-treatment-history, deep-dry-needling beside
    dry-needling, tmj-disc-displacement-without-reduction.
  - Corpus after: 12,949 active relations, 1,708 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-137/verifie.csv`.
  - PMIDs: 38103150, 38021532, 37924127, 37645665, 37644424, 37633896, 37550788, 37048735, 36836829, 36836198.
- [x] PAIN-MA-138 Review 10 fibromyalgia sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T16:38:54Z | Done: 2026-12-24T16:59:44Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-138/BRIEF.md`, about 630k tokens
    in all. Full text was read for 8 sources; the Cochrane reviews 25350761 (aquatic exercise) and
    24771480 (gabapentin) are drafted from their abstracts, the full texts sitting behind bot
    checks that the drafter did not pass. 24771480 is superseded by CD007938.pub4 (PMID 28597471),
    and the carbamazepine and lamotrigine reviews contain no fibromyalgia study: their relations
    are on neuropathic conditions only.
  - Claude Code review, 8 rows set to uncertain: both VBM clusters of 28105430 (six vs seven
    studies); quetiapine >= 30% pain relief of 27251337 (lower bound 0.00 with P = 0.04); two
    mind-body rows of 25856658 (SMD/MD label clash, interval copied from another row); the pooled
    and single-study carbamazepine rows of 24719027; resistance vs flexibility pain of 24362925
    (Summary of findings says not significant). Ten narrative quetiapine vs amitriptyline rows of
    27251337 were dropped (per-arm values and P values, no effect estimate).
  - Drafters' deferrals accepted: text, table and Summary of findings disagreements (mind-body,
    resistance training, carbamazepine NNH, COMT Mixed heterozygote); estimates outside their own
    intervals; figure-only supplements; sensitivity and HWE strata; single-study results.
  - Admitted 185 of 185 under the ingestion lock, after a demo backup (`hyphagraph-20261224T165708Z-pre-pain-ma-138.dump`) and a clean
    rolled-back preview at the first attempt. Read back 185: 77 neutral, 74 supporting,
    20 uncertain, 14 contradicting.
  - Entity resolution: tender-point-count -> tender-points (13); neuropathic-pain ->
    neuropathic-pain-conditions (4); and single synonym merges (drowsiness, physical power,
    physical function, sleep disturbances, lack-of-efficacy withdrawal, adverse events with
    seriousness kept as subgroup key).
  - Corpus after: 13,259 active relations, 1,688 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-138/verifie.csv`.
  - PMIDs: 28105430, 27251337, 25856658, 25674213, 25350761, 25000940, 24771480, 24719027, 24362925, 24297457.
- [x] PAIN-MA-139 Review 10 migraine and headache sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T16:44:23Z | Done: 2026-12-24T16:57:30Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-139/BRIEF.md`, about 560k tokens
    in all. Full text was read for 8 sources; the two Cochrane SSRI/SNRI reviews (25931277,
    25829028) are drafted from their abstracts, the full texts sitting behind bot checks that the
    drafter did not pass.
  - Claude Code review, 28 rows set to uncertain: the eight rows of the journal summary 31315864
    (same analyses as the Cochrane review 29939406, with numbers that differ in places); the eight
    spinal manipulation rows of 30973196 (headline analysis after a post hoc exclusion, a priori
    analysis at I2 93.8%); the TMS overall OR of 28831756 (undefined response, mixed acute and
    preventive trials, one BoNT-A comparator); the eight VBM clusters of 26064347 (study and patient
    counts differ within the article); pre-obese men of 25903159 (upper bound 1.00 with P = 0.040);
    two SSRI rows of 25931277 (SSRI label covering an SNRI trial; orientation inferred).
  - Drafters' deferrals accepted: the PREEMPT-only sensitivity estimate (-2.0 migraine days);
    text and table disagreements; Comparison 4 totals counting one trial twice; the unpooled
    routine-care comparison of 27092807; a VBM cluster with conflicting Brodmann areas; the
    broad-criteria underweight row with an implausible P; single-trial results; heterogeneity tests.
  - Admitted 125 of 125 under the ingestion lock, after a demo backup (`hyphagraph-20261224T165517Z-pre-pain-ma-139.dump`) and a clean
    rolled-back preview at the first attempt. Read back 125: 42 supporting, 29 uncertain,
    27 neutral, 27 contradicting.
  - Entity resolution: monthly-migraine-days -> migraine (9) and monthly-headache-days,
    headache-frequency, headache-intensity -> headache (10), as in earlier migraine batches;
    analgesic-medication-use -> analgesic-use (4); transcranial-magnetic-stimulation -> tms (2).
    New slugs to watch: tension-type-headache beside chronic-tension-type-headache, ssris-or-snris.
  - Corpus after: 13,074 active relations, 1,698 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-139/verifie.csv`.
  - PMIDs: 31315864, 30973196, 29939406, 28831756, 27092807, 26064347, 25931277, 25903159, 25829028, 25793740.
- [x] PAIN-MA-140 Review 10 mixed-topic (other conditions in the corpus) sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T16:56:25Z | Done: 2026-12-24T17:09:48Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-140/BRIEF.md` (mixed-batch brief
    adapted from PAIN-MA-132), about 520k tokens in all. Full text was read for all 10 sources.
  - Claude Code review, 5 rows set to uncertain: the indication and drug IBD incidence rates of
    32459816 (best- or worst-case scenario inferred; the article defines the scenarios both ways).
    Four more were uncertain at drafting (RA ESR SMD -3.09 of 35979355, two MTHFR rows with a bound
    at 1.00, the within-arm FMA odds ratio of 35241050).
  - Dropped: six FMT harm rows of 33345703 (raw counts or percentages pooled across indications,
    no test). 33811041 (diet-microbiome coefficients without intervals), 31725647 (NMA contrasts
    printed as intervals only, orientation contradicting the text) and 26352601 (gene-expression
    screen with p-values only) stay without relation.
  - The MTHFR notes of 35686035 record that leave-one-out analyses overturn the psoriasis and
    Behcet findings.
  - Drafters' deferrals accepted: figure-only modifier and histotype estimates of 35867953; a UC
    remission/response label conflict; the FMA sensitivity headline (OR 0.54); single-trial
    narratives; study-quality strata; per-study rows.
  - Admitted 108 of 108 under the ingestion lock, after a demo backup (`hyphagraph-20261224T170712Z-pre-pain-ma-140.dump`) and a clean
    rolled-back preview at the first attempt. Read back 108: 48 neutral, 44 supporting,
    9 uncertain, 7 contradicting.
  - Entity resolution: c-reactive-protein -> crp (2); das28 -> das-28 (1). New slugs to watch:
    curcumin-or-curcuma-longa-extract beside curcumin, mthfr-rs1801133 and mthfr-rs1801131,
    frequent-aspirin-use, generic clinical-remission and endoscopic-remission.
  - Corpus after: 13,367 active relations, 1,681 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-140/verifie.csv`.
  - PMIDs: 36154313, 35979355, 35867953, 35686035, 35241050, 33811041, 33345703, 32459816, 31725647, 26352601.
- [x] PAIN-MA-141 Review 10 endometriosis sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T16:59:51Z | Done: 2026-12-24T17:16:06Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-141/BRIEF.md`, about 585k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 18 rows set to uncertain: the 13 acupuncture rows of 38033648 (331 vs 371
    participants; two other rows of the review print estimates outside their intervals); the
    sclerotherapy pregnancy rate of 37763762 (abstract direction contradicts the OR); the BDNF
    blood-only estimate of 38218833 (called a sensitivity analysis); blood loss and complications
    of 38115379 (every result labelled MD without unit); the vitamin D mean difference of 38276241
    (only the interval is printed). Two more were uncertain at drafting (operation and hospital
    time of 38115379).
  - Dropped: the per-study adverse-event range of 38033648 (no control, no test). 38029775
    (no pooling) and 37763762's single-arm rates add nothing; 38029775 stays without relation.
  - 38115379 and 38062181 share seven studies, six of them also in 38753180 (PAIN-MA-133);
    38294811 published-study and registry results overlap through Kamath 2022. The notes say so.
  - Drafters' deferrals accepted: the RA cohort estimate of 38395801 (abstract 2.18 vs text and
    figure 1.89); figure-only MR and subtotals; text and figure disagreements in 38115379;
    estimates outside their intervals in 38062181 and 38033648; supplement-only subgroups;
    sensitivity analyses; per-study rows.
  - Admitted 64 of 64 under the ingestion lock, after a demo backup (`hyphagraph-20261224T171411Z-pre-pain-ma-141.dump`) and a clean
    rolled-back preview at the first attempt. Read back 64: 21 supporting, 20 uncertain,
    17 neutral, 6 contradicting.
  - Entity resolution: two synonym merges (hospital length of stay, 25-hydroxyvitamin D). New slugs
    to watch: endometriosis-associated-ovarian-cancer and ovarian-cancer-arising-in-endometriosis
    beside endometriosis-associated-ovarian-malignancy, sjogren-syndrome beside sicca-syndrome,
    operating-room-time.
  - Corpus after: 13,431 active relations, 1,672 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-141/verifie.csv`.
  - PMIDs: 38438776, 38395801, 38294811, 38276241, 38218833, 38115379, 38062181, 38033648, 38029775, 37763762.
- [x] PAIN-MA-142 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T17:07:16Z | Done: 2026-12-24T17:26:33Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-142/BRIEF.md`, about 635k tokens
    in all. Full text was read for all 10 sources (35678794 from the publisher PDF).
  - Claude Code review, 68 rows set to uncertain: the 32 eluxadoline-vs-antispasmodic league-table
    rows of 35281934 (orientation not stated in the caption); in 35433498 the symptom-relief ORs of
    60.7 and 15.6, inconsistency-model estimates, treatment-length subgroups and a bound printed
    -0.00; the Table 2 score estimates of 35355730 (labelled mean differences with credible
    intervals against SMDs in the methods) and its single Bacillus trial (136 vs 108
    participants); the nine colorectal-cancer estimates of 35308554 (risk ratio vs HR labels, 6 vs
    5 studies); the Bifidobacterium SMD of 35678794 (heterogeneity judged too high to merge); the
    IBS-SSS estimate of 35631213 (p differs between text and figure); identical vomiting and
    weight-loss rows of 35385602; the cohort subgroup of 34630293. More were uncertain at drafting
    (before-after estimates of the IBD low-FODMAP review, single-arm metronidazole, SMDs above 3).
  - Dropped: two raw adverse-event count rows of 35355730.
  - The three probiotic reviews (35433498, 35355730, 34712929) share many trials; every note names
    them.
  - Drafters' deferrals accepted: text and table disagreements in 35385602 and 35281934; an
    S. cerevisiae node label contradicting Table 1; a positive low-FODMAP SMD contradicting the
    claim; a low-FODMAP RR called insignificant with an interval excluding 1; figure-only
    estimates; sensitivity analyses; NNT and risk differences re-expressing the RRs; rankings;
    per-study rows.
  - Admitted 153 of 153 under the ingestion lock, after a demo backup (`hyphagraph-20261224T172247Z-pre-pain-ma-142.dump`) and a clean
    rolled-back preview at the first attempt. Read back 153: 91 uncertain, 48 supporting,
    11 neutral, 3 contradicting.
  - Entity resolution: parkinson-disease -> parkinsons-disease (5); gastrointestinal-symptoms ->
    gastrointestinal-issues (1). New slugs to watch: eluxadoline dose nodes beside eluxadoline,
    species-level probiotic nodes beside strain slugs, colonic-spirochetosis, colonic-polyps beside
    colorectal-polyps, stool-frequency-and-consistency.
  - Corpus after: 13,584 active relations, 1,662 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-142/verifie.csv`.
  - PMIDs: 35678794, 35631213, 35433498, 35385602, 35355730, 35308554, 35281934, 34712929, 34630293, 34539813.
- [x] PAIN-MA-143 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T17:14:16Z | Done: 2026-12-24T17:43:34Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-143/BRIEF.md`, about 590k tokens
    in all. Full text was read for all 10 sources (33001775 from the PMC web page).
  - Claude Code review, 16 rows set to uncertain: the six estimates of 33001775 (OR in the text,
    risk difference in the figure captions; follow-up 6 or 16 weeks); in 33170493 the single-study
    rows (TNF inhibitors and all events, heart failure, MACE) and naproxen and diclofenac (outcome
    named differently in sentence and heading); the sinomenine total effective rate of 32508948
    (pooled study count not stated). The 105 ixekizumab incidence rates of 32449924 were uncertain
    at drafting (single-arm rates per 100 patient-years, each indication its own condition, as for
    the bimekizumab rates of PAIN-MA-99), as was the GPR finger-floor distance of 32825373.
  - 33192173 and 33001775 share MEASURE 1 to 3; the notes say so. The 32449924 erratum (PMID
    34549772) is already in the PMC text.
  - Drafters' deferrals accepted: an ASAS40 estimate outside its interval; abstract and results
    numbers that differ in 33170493; text and table prevalences that differ in 33053193; IBD
    rates that differ between abstract and table in 32449924; figure-only estimates; single-study
    P values; sensitivity analyses; per-study rows.
  - Admitted 223 of 223 under the ingestion lock, after a demo backup (`hyphagraph-20261224T173651Z-pre-pain-ma-143.dump`) and a clean
    rolled-back preview at the first attempt. Read back 223: 122 uncertain, 78 supporting,
    13 neutral, 10 contradicting.
  - Entity resolution: serious-adverse-events -> adverse-events (3, seriousness kept as a subgroup
    key); nonfatal-myocardial-infarction and nonfatal-stroke -> hyphenated forms (3 each);
    c-reactive-protein -> crp (2); parkinson-disease -> parkinsons-disease (1). New slugs to watch:
    juvenile and undifferentiated spondyloarthritis forms, plaque-psoriasis, iritis and
    iridocyclitis beside uveitis, stroke-or-transient-ischemic-attack, solid-cancer.
  - Corpus after: 13,807 active relations, 1,652 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-143/verifie.csv`.
  - PMIDs: 33192173, 33170493, 33053193, 33001775, 32868451, 32825373, 32664053, 32617106, 32508948, 32449924.
- [x] PAIN-MA-144 Review 10 low back pain sources with PMC full text (titles in `new-batches-125.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T17:16:14Z | Done: 2026-12-24T17:47:39Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-144/BRIEF.md`, about 605k tokens
    in all. Full text was read for all 10 sources (35509875 from the PMC web page).
  - Claude Code review, 41 rows set to uncertain: in the BMJ network meta-analysis 35354560,
    function at short and mid term and pain at short term (network inconsistency at those time
    points) and a lopsided interval; in 35345623 self-efficacy and 12-month disability (text and
    table disagree); the three MBSR-vs-CBT rows of 35010319 (one trial compares MBCT with
    cognitive therapy); all nine parasagittal epidural rows of 35295439 (study lists differ
    between text and figures; fixed-effect pools at I2 up to 98%); the RMDQ rows of 35509875
    (post values and change scores pooled); the 1-month ODI of 34840977 (called uncertain by the
    authors); all twelve virtual-reality rows of 34831562 (multi-arm trials re-use one VR arm);
    two GPR disability rows of 34830609 (abstract, GRADE table and figures disagree); the
    radiofrequency-vs-sham row of 34531682 (sham trial list unclear).
  - 35345623 and 35010319 share nine trials; 34840977 overlaps the ESWT review 37355623
    (PAIN-MA-136). The notes say so.
  - Drafters' deferrals accepted: an overall VR disability estimate outside its interval; GPR
    estimates that differ between abstract, GRADE table and figures; text values outside their
    intervals in 35345623 and 35010319; a compliance OR without stated direction; sensitivity
    analyses; estimates only in figures or supplements; per-study rows.
  - Admitted 92 of 92 under the ingestion lock, after a demo backup (`hyphagraph-20261224T174309Z-pre-pain-ma-144.dump`) and a clean
    rolled-back preview at the first attempt. Read back 92: 45 uncertain, 27 supporting,
    20 neutral.
  - Entity resolution: pain-intensity -> pain (47, the December merge);
    cognitive-behavioral-therapy -> cognitive-behavioural-therapy (20); horse-riding-simulator ->
    plural (1). New slugs to watch: the physiotherapy-care combination nodes, pain-education,
    fear-avoidance beside fear-avoidance-beliefs, mindfulness-based-stress-reduction,
    chronic-radicular-low-back-pain, parasagittal-interlaminar-epidural-steroid-injection.
  - Corpus after: 13,899 active relations, 1,642 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-144/verifie.csv`.
  - PMIDs: 35509875, 35354560, 35345623, 35295439, 35010319, 34889291, 34840977, 34831562, 34830609, 34531682.

**Next batches (prepared 2026-12-24 by Claude Code, after PAIN-MA-141).** Selected from
`.temp/pain-ma/PAIN-MA-141/corpus-after.jsonl` with `batch-tools/cut-batches-141.py`: sources with no
relation, no proposal, no mention elsewhere in this TODO and not already listed in
`new-batches-125.json`, PMC full texts only (352), grouped by condition from their titles, most
recent first. The last five batches mix the small topics (pelvic pain, ME/CFS, migraine, RA, other).
List with titles: `.temp/pain-ma/batch-tools/new-batches-145.json`. Same protocol as PAIN-MA-96 to 141.
About 1,320 uncovered sources have no PMC full text and are not batched yet.
- [x] PAIN-MA-145 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T17:26:56Z | Done: 2026-12-24T18:04:32Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-145/BRIEF.md`, about 605k tokens
    in all. Full text was read for all 10 sources (Additional file 1 of 37226166 from Europe PMC).
  - Claude Code review, 32 rows set to uncertain: three effective-rate rows of 37543781 (the
    sentence attaches the ORs to the wrong comparators); a concurrent-endometriosis miscarriage
    row of 37078454 (sample described inconsistently); in 36897132 the adjuvant-therapy subgroups
    (17 studies against 12), a proportion with a negative lower bound and the 24-month analysis
    (called a sensitivity analysis); all ten GnRH antagonist harm rows of 36656435 (estimates
    matched to drugs by list order); all five p53 rs1042522 rows of 36438681 (allele ORs
    contradict genotype ORs and are not reciprocal). Ten more were uncertain at drafting
    (fixed/random IVW disagreements in 37226166, model disagreements, a bound at 1.00).
  - Low-birth-weight and preterm-birth in 37475152 denote the woman's own birth; the notes say so.
  - Drafters' deferrals accepted: league-table intervals that differ from the text in 37543781;
    an overall recurrence rate printed 15.2% and 15.4% in 36897132; degenerate discontinuation
    estimates and figure-only pain results in 36656435; a breast-cancer case-control estimate
    outside its interval in 36401252; a cure rate that differs between text and figure legend in
    36386543; weighted-median and MR-Egger estimates; sensitivity analyses; methodological strata;
    per-study rows.
  - Admitted 145 of 145 under the ingestion lock, after a demo backup (`hyphagraph-20261224T175928Z-pre-pain-ma-145.dump`) and a clean
    rolled-back preview at the first attempt. Read back 145: 62 supporting, 42 uncertain,
    41 neutral.
  - Entity resolution: no alias merge. New slugs to watch: levonorgestrel-intrauterine-system
    beside levonorgestrel-releasing-intrauterine-system, endometriosis sub-phenotype slugs,
    plasma coagulation-factor slugs, tp53-rs1042522, elagolix, linzagolix, asp1707.
  - Corpus after: 14,044 active relations, 1,632 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-145/verifie.csv`.
  - PMIDs: 37543781, 37475152, 37226166, 37078454, 36897132, 36656435, 36617195, 36438681, 36401252, 36386543.
- [x] PAIN-MA-146 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T17:43:52Z | Done: 2026-12-24T18:04:37Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-146/BRIEF.md`, about 615k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 29 rows set to uncertain: in 34371973 the Table 2 subgroups by study
    features (subtype mix, duration, instrument, control type; two intervals cross zero though the
    text says all stayed significant); in 34385918 the pinaverium relief row (p does not fit the
    interval) and the IBS-D adverse-event row (more participants than the whole comparison); in
    34358238 the bloating rate (one trial compares a synbiotic with inulin) and the author-defined
    standard abdominal pain (re-uses the pain-score trials); breath-test subgroups of 34190027;
    study-feature subgroups of 34049374; in 33960587 the resveratrol symptom estimate and the
    adverse-event OR (orientation unclear). More were uncertain at drafting (34358263 "SMD" cells
    that behave like ratios).
  - Dropped: the probiotic IBS-QoL estimate of 34441793 (printed outside its interval; 34441793
    stays without relation) and three crude IBS-subtype proportions of 34049374 without interval.
  - All 10 RCTs of 34490319 are among the 22 of 34371973; 34385918 shares 7 trials with 34358263,
    with control arms described differently. The notes say so.
  - Drafters' deferrals accepted: text and GRADE table disagreements in 34490319; a malformed
    interval in 34371973; text and league-table bounds that differ in 34358263; ramosetron values
    that differ between results and discussion in 34276193; estimates outside their intervals in
    34190027 and 33960587; outlier-excluded and sensitivity analyses; figure-only subgroups;
    per-study rows.
  - Admitted 119 of 119 under the ingestion lock, after a demo backup (`hyphagraph-20261224T180116Z-pre-pain-ma-146.dump`) and a clean
    rolled-back preview at the first attempt. Read back 119: 57 supporting, 41 uncertain,
    16 neutral, 5 contradicting.
  - Entity resolution: gastrointestinal-symptoms -> gastrointestinal-issues (7); abdominal-pain-
    frequency -> abdominal-pain (2; frequency stays in span and scope); c-reactive-protein -> crp;
    malondialdehyde-level -> malondialdehyde. New slugs to watch: non-constipated-irritable-bowel-
    syndrome, abdominal-pain-or-discomfort, methane-positive-small-intestinal-bacterial-
    overgrowth, post-infection-irritable-bowel-syndrome, Chinese herbal therapy nodes.
  - Corpus after: 14,163 active relations, 1,623 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-146/verifie.csv`.
  - PMIDs: 34490319, 34441793, 34385918, 34371973, 34358263, 34358238, 34276193, 34190027, 34049374, 33960587.
- [x] PAIN-MA-147 Review 10 low back pain sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T17:47:57Z | Done: 2026-12-24T18:05:43Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-147/BRIEF.md`, about 670k tokens
    in all. Full text was read for all 10 sources (33306198 and 32773288 from the PMC web page; the
    33186277 supplement through the Europe PMC supplementary-files service).
  - Claude Code review, 11 rows set to uncertain: the seven MiSpEx rows of 32971921 (no interval in
    the text; intervals only in figures); in 34349845 the minor adverse-event OR (one trial in
    effect) and the etanercept rows (participant counts differ); the acupoint-injection pain
    estimate of 33193795 (two trials with different comparators). Two PCRT rows of 33683497 with a
    bound at 0.00 were uncertain at drafting.
  - Dropped: the two within-arm pre-post effect sizes of 33037280 (no control, no interval);
    33037280 stays without relation.
  - The SMT main effects of 33186277 come from supplement eTable 10 and may duplicate the IPD
    project's companion article; the note says so. Its moderator interactions are deferred.
  - Drafters' deferrals accepted: single-trial comparator subgroups with inconsistent P values in
    34395477; a pooled value equal to a single trial and text and table disagreements in 34349845;
    a TENS estimate called significant with an interval including zero in 33306198; an
    effective-rate interval that differs between abstract and results in 33193795; text and table
    disagreements in 33683497 and 32870936; dose-response coefficients; sensitivity analyses;
    per-study rows.
  - Admitted 118 of 118 under the ingestion lock, after a demo backup (`hyphagraph-20261224T180303Z-pre-pain-ma-147.dump`) and a clean
    rolled-back preview at the first attempt. Read back 118: 51 supporting, 49 neutral,
    13 uncertain, 5 contradicting.
  - Entity resolution: pain-intensity -> pain (38); spinal-manipulative-therapy ->
    spinal-manipulation (8); mckenzie-method -> mckenzie-therapy (4);
    physical-health-related-quality-of-life -> physical-quality-of-life (4); serious- and
    minor-adverse-events -> adverse-events (1 each, severity kept in scope). New slugs to watch:
    myofascial-release, characteristic-pain-intensity, intradiscal therapy slugs,
    posterior-chain-resistance-training.
  - Corpus after: 14,281 active relations, 1,614 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-147/verifie.csv`.
  - PMIDs: 34395477, 34349845, 33683497, 33306198, 33193795, 33186277, 33037280, 32971921, 32870936, 32773288.
- [x] PAIN-MA-148 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T17:57:26Z | Done: 2026-12-24T18:15:42Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-148/BRIEF.md`, about 605k tokens
    in all. Full text was read for all 10 sources (the 32107666 supplement through the Europe PMC
    supplementary-files service).
  - Claude Code review, 34 rows set to uncertain: all 23 Treg rows of 32149142 (text, tables and
    abstract disagree in many places); in 32256790 the NSAID class rows (a range of six per-drug
    network estimates, not one pooled estimate); in 32107666 two golimumab IV cells that lose
    significance in the other model and a unitless CRP difference; in 31803500 the age-at-onset,
    BASFI and ASQoL rows (called similar in the text, small significant differences in the table),
    ASDAS-CRP and physician global assessment (interval reaching zero) and an asymmetric
    MRI-sacroiliitis RR.
  - 32149142 and 31772947 share at least nine primary studies, including Wu 2011 (PMID 21338515),
    retracted, which both reference lists mark; the six IL-17 trials of 32398096 are all in
    32107666, and MEASURE 1-4 also in PAIN-MA-143 reviews. The notes say so.
  - Drafters' deferrals accepted: text and supplement disagreements in 32107666; per-drug values
    only in figures in 32256790; overall Treg estimates outside their intervals and a CD4+
    direction opposite to the abstract in 32149142; single-study anxiety incidence in 32159073; a
    low risk-of-bias sensitivity analysis and inconsistent rescaled estimates in 31960614;
    estimates outside their intervals in 31803500; design-only sensitivity analyses; per-study rows.
  - Admitted 132 of 132 under the ingestion lock, after a demo backup (`hyphagraph-20261224T181335Z-pre-pain-ma-148.dump`) and a clean
    rolled-back preview at the first attempt. Read back 132: 55 supporting, 37 neutral,
    35 uncertain, 5 contradicting.
  - Entity resolution: pain-intensity -> pain (3); home-based-exercise-program -> exercise (4,
    control role; the comparator scope keeps "Home-based exercise programme"); c-reactive-protein
    -> crp (2); back-pain-intensity -> back-pain; serious-adverse-events -> adverse-events
    (severity kept in scope). New slugs to watch: supervised-exercise-program,
    intravenous-golimumab, tnf-inhibitor-naive, overweight-or-obesity, r-axSpA characteristic
    slugs of 31803500.
  - Corpus after: 14,413 active relations, 1,604 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-148/verifie.csv`.
  - PMIDs: 32434828, 32398096, 32256790, 32159073, 32149142, 32107666, 32080122, 31960614, 31803500, 31772947.
- [x] PAIN-MA-149 Review 10 temporomandibular disorder sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:04:46Z | Done: 2026-12-24T18:17:30Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-149/BRIEF.md`, about 500k tokens
    in all. Full text was read for 7 sources; 36703686, the Cochrane review 35951347 and 35813786
    were abstract-only (PMC body withheld behind a bot check, which was not passed).
  - Claude Code review, 8 rows set to uncertain: the four ozone rows of 36571381 (arthrocentesis
    arm sizes do not match the listed trials; discussion and conclusion disagree on mouth
    opening); the two distress-vs-control rows of 35951347 (one study of 101 participants); the
    two between-group stem-cell rows of 36078117 (unweighted means of three study-level
    differences, no interval, mixed controls). Within-arm pre-post rows were uncertain at drafting.
  - Dropped: the only relation of 35877320 (the sagittal-angle grouping mixes non-TMD studies; unit
    named differently in text and figure). 35877320, 35813786, 36703686 and 36359466 stay without
    relation.
  - In 36138607 the effect sizes are normal disc position minus displacement, opposite to the
    authors' reading; the neutral rows say so and the two significant measures are deferred.
  - Drafters' deferrals accepted: a controlled anxiety SMD whose lower bound changes sign between
    text and table in 36832144; unlabelled pooled MDs in 36703686; overall changes presented as
    subgroup differences in 36359466; irreproducible means and differing regression equations in
    36078117; a disability SMD outside its interval in 35951347; text and figure contradictions in
    35877320; an odds ratio with no interval in 35813786; single-study subgroups; sensitivity
    analyses; per-study rows.
  - Admitted 32 of 32 under the ingestion lock, after a demo backup (`hyphagraph-20261224T181538Z-pre-pain-ma-149.dump`) and a clean
    rolled-back preview at the first attempt. Read back 32: 14 neutral, 13 uncertain, 5 supporting.
  - Entity resolution: cognitive-behavioral-therapy -> cognitive-behavioural-therapy (11);
    pain-intensity -> pain (6); psychological-distress -> psychological-issues (4; the measure
    stays in span and scope). New slugs to watch: interventions-for-temporomandibular-disorders,
    transdermal-ozone-therapy, cephalometric measure slugs.
  - Corpus after: 14,445 active relations, 1,598 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-149/verifie.csv`.
  - PMIDs: 36832144, 36703686, 36601241, 36571381, 36359466, 36138607, 36078117, 35951347, 35877320, 35813786.
- [x] PAIN-MA-150 Review 10 fibromyalgia sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:12:57Z | Done: 2026-12-24T18:29:20Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-150/BRIEF.md`, about 660k tokens
    in all. Full text was read for all 10 sources (the six Cochrane reviews from their PMC web
    pages, as PMC withholds their XML).
  - Claude Code review, 67 rows set to uncertain: in the Cochrane CBT review 24018611 the subgroups
    by type of control, delivery mode and age (25 rows); in the Cochrane acupuncture review
    23728665 the single-trial comparisons, the sham-type subgroups, the adverse-event RR (counts
    differ across sections) and an electro-acupuncture well-being row whose text direction
    contradicts the SMD; in the MAOI review 22513976 the single-study rows (the 89-patient
    adverse-event analysis labelled MAOIs, the pirlindole and moclobemide comparisons). More were
    uncertain at drafting (within-arm biofeedback and CAM-exercise changes).
  - Dropped: rows with only arm proportions or counts and no effect estimate (MAOI review, lacosamide
    fibromyalgia study of 22336864) and a narrative adverse-event count of 23569397.
  - 23996081 included no fibromyalgia trial; its harm rows pool painful diabetic neuropathy and
    lumbar radiculopathy, named in scope. The pregabalin PGIC rows of the overview 24217986
    re-report the Cochrane pregabalin review (Moore 2009); the notes say so.
  - Drafters' deferrals accepted: three intervals for one estimate and operant rows where text and
    table disagree in 24018611; transposed pain-reduction outcomes in 24217986; a misprinted
    interval and an implausible SMD in 24082911; single-study long-term qigong results in 24288564;
    estimates outside their intervals and text and footnote disagreements in 23728665; no pooled
    topiramate efficacy in 23996081; an RR excluding 1 against a text of no difference in 22336864;
    an intention-to-treat estimate outside its interval in 22046512; sensitivity analyses;
    per-study rows.
  - Admitted 224 of 224 under the ingestion lock, after a demo backup (`hyphagraph-20261224T182707Z-pre-pain-ma-150.dump`) and a clean
    rolled-back preview at the first attempt. Read back 224: 82 uncertain, 65 neutral,
    61 supporting, 16 contradicting.
  - Entity resolution: cognitive-behavioural-therapies (39) and cognitive-behavioral-therapy (15)
    -> cognitive-behavioural-therapy (the CBT-type subgroup key keeps traditional CBT apart from the
    umbrella); pain-intensity -> pain (38); tender-point-count -> tender-points (17);
    sleep-disturbance -> sleep-disturbances (5); withdrawal-due-to-lack-of-efficacy ->
    lack-of-efficacy-withdrawal (4); serious-adverse-events -> adverse-events (4, severity in scope);
    analgesic-medication-use -> analgesic-use (2). New slugs to watch: emg-biofeedback,
    eeg-biofeedback, operant-behavioural-therapy, self-management-education, negative-mood,
    pain-self-efficacy, monoamine-oxidase-inhibitors, pirlindole, moclobemide, lacosamide.
  - Corpus after: 14,669 active relations, 1,588 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-150/verifie.csv`.
  - PMIDs: 24288564, 24217986, 24082911, 24018611, 23996081, 23728665, 23569397, 22513976, 22336864, 22046512.
- [x] PAIN-MA-151 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:15:50Z | Done: 2026-12-24T18:31:01Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-151/BRIEF.md`, about 550k tokens
    in all. Full text was read for 9 sources; 35472084 was abstract-only (bot check not passed).
  - Claude Code review, 27 rows set to uncertain: in 35433452 the region and adjustment subgroups
    (study features; the tables label the hazard ratios as odds ratios); in 35250579 the CA-125 SMD
    (model named differently in methods and results) and the treatment-duration subgroups; all five
    uterine artery embolization rows of 36248948 (study counts per outcome differ between Table 1
    and the text); two pandemic-impact proportions of 36361745 with asymmetric intervals; the
    current/former alcohol category of 36352037 (one study); low-fat dairy (bound on 1.00) and
    legumes (no study lists the exposure) in 36138433. The mucinous IVW estimate of 35492879 was
    uncertain at drafting (weighted median null).
  - 35492879 genetic correlations are drafted for both LDSC and HDL, the method kept in scope. The
    alcohol and food reviews share Trabert 2011 and Parazzini 2004, and several datasets come from
    the Nurses' Health Study II; the notes say so. 35464885 stays without relation (rank
    aggregation, no effect estimates).
  - Drafters' deferrals accepted: a total effective rate printed with P < 0.05 although its interval
    includes 1 in 36248948; an infrequent-intake estimate carried over from 2013 in 36352037;
    weighted-median and MR-Egger estimates and per-locus rows; a study count that does not add up
    in 35433452; an unweighted prevalence in 35289968; a duration claim contradicted by its own
    estimates in 35250579; sensitivity analyses; per-study rows.
  - Admitted 87 of 87 under the ingestion lock, after a demo backup (`hyphagraph-20261224T182917Z-pre-pain-ma-151.dump`) and a clean
    rolled-back preview at the first attempt. Read back 87: 37 supporting, 28 uncertain,
    20 neutral, 2 contradicting.
  - Entity resolution: ca-125-level -> ca-125 (2); moderate-alcohol-consumption ->
    alcohol-consumption (1, intake level kept in scope). New slugs to watch: food-intake slugs of
    36138433, alcohol timing slugs, sliding-sign-transvaginal-ultrasound,
    pouch-of-douglas-obliteration, bowel-endometriosis, pandemic-impact slugs of 36361745.
  - Corpus after: 14,756 active relations, 1,579 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-151/verifie.csv`.
  - PMIDs: 36361745, 36352037, 36248948, 36138433, 35492879, 35472084, 35464885, 35433452, 35289968, 35250579.
- [x] PAIN-MA-152 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:26:00Z | Done: 2026-12-24T18:39:16Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-152/BRIEF.md`, about 595k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 50 rows set to uncertain: all efficacy rows of the network meta-analysis
    33244207 (league tables with many internal inconsistencies, orientation inferred from the
    text); the anti-H. pylori remission OR of 33206753 (non-randomised, partly retrospective
    studies, control undescribed); the ten prevalence rows of 33413140 (intervals only in figures);
    subgroups by duration, dose, region and diagnostic criteria in 32317962, 32190365 and 32272678;
    single rows with an implausibly narrow interval, an unstated recording length, an asymmetric
    interval, a P that does not fit its interval, or participant counts that differ.
  - 26 of the 27 probiotic trials of 32190365 are also in 32317962; the two reviews disagree on
    abdominal pain and both are kept so the contradiction stays visible.
  - Drafters' deferrals accepted: a sign difference and a malformed bound in 33413140; a recovery
    bound that differs between text and table in 33354220; HRV measures only in figures in
    33346998; league cells flagged significant with intervals crossing the null in 33244207;
    estimates outside their intervals and single-trial subgroups in 32317962 and 32190365;
    outlier-excluded and sensitivity analyses; per-study rows.
  - Admitted 154 of 154 under the ingestion lock, after a demo backup (`hyphagraph-20261224T183715Z-pre-pain-ma-152.dump`) and a clean
    rolled-back preview (a first merge stopped on a malformed decision index, fixed). Read back
    154: 53 uncertain, 49 neutral, 47 supporting, 5 contradicting.
  - Entity resolution: cognitive-behavioral-therapy -> cognitive-behavioural-therapy (4). New slugs
    to watch: catgut-embedding combination slugs, routine-pharmacotherapy,
    anti-helicobacter-pylori-therapy, body-based-therapy, energy-healing-therapy,
    single-strain-probiotics, heart-rate-variability-rmssd.
  - Corpus after: 14,910 active relations, 1,569 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-152/verifie.csv`.
  - PMIDs: 33413140, 33407171, 33354220, 33346998, 33244207, 33206753, 32961342, 32317962, 32272678, 32190365.
- [x] PAIN-MA-153 Review 10 low back pain sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:29:28Z | Done: 2026-12-24T18:43:28Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-153/BRIEF.md`, about 565k tokens
    in all. Full text was read for all 10 sources (32623724 and 29970367 from their PMC web pages).
  - Claude Code review, 32 rows set to uncertain: all mindful-exercise rows of 31072005 (pooled
    after removing comparisons blamed for funnel asymmetry); the study-design subgroups of
    31653249; the spa therapy MDs of 31517832 (sign never stated, orientation inferred from the
    text); the motor-control exercise rows of 31940397 (abstract P values do not fit the Z
    statistics; double-counted shared arms); the single-trial responder row of 32623724. Mislabelled
    SMDs of 32000392 were uncertain at drafting.
  - Dropped: raw or zero adverse-event counts without a test (32623724, 31517832, 31072005).
    32694993 stays without relation (every pooled analysis mixes six osteoarthritis trials with the
    single low back pain trial).
  - 30867144 pools 21 trials also in the IPD review 33186277 (PAIN-MA-147); 29764423 re-expresses
    the Kamper 2014 Cochrane comparison in MID units. The notes say so.
  - Drafters' deferrals accepted: a negative odds ratio and P values that differ between abstract
    and text in 32000392; figure-only subgroups in 31940397; a Schober result printed with
    P < .00001 against its interval in 31517832; an allocation-concealment estimate outside its
    interval in 31072005; moderator analyses in 31653249; single-study rows and outlier-excluded
    analyses in 30867144 and 29970367; an SMD re-analysis duplicating Cochrane in 29764423;
    per-study rows.
  - Admitted 93 of 93 under the ingestion lock, after a demo backup (`hyphagraph-20261224T184059Z-pre-pain-ma-153.dump`) and a clean
    rolled-back preview at the first attempt. Read back 93: 35 uncertain, 26 neutral,
    24 supporting, 8 contradicting.
  - Entity resolution: pain-intensity -> pain (28); spinal-manipulative-therapy ->
    spinal-manipulation (19); gabapentinoid -> gabapentinoids (3); leg-pain -> pain (1, the leg
    site stays in span and scope); back-pain-intensity -> back-pain; serious-adverse-events ->
    adverse-events (severity in scope). New slugs to watch: topping-off-technique,
    adjacent-segment-disease slugs, hvla-spinal-manipulation, lumbar-radicular-pain,
    multidisciplinary-biopsychosocial-rehabilitation, spa-therapy, work-factor slugs of 31653249.
  - Corpus after: 15,003 active relations, 1,560 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-153/verifie.csv`.
  - PMIDs: 32694993, 32623724, 32000392, 31940397, 31653249, 31517832, 31072005, 30867144, 29970367, 29764423.
- [x] PAIN-MA-154 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:35:56Z | Done: 2026-12-24T18:50:42Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-154/BRIEF.md`, about 555k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 20 rows set to uncertain: in 30941036 the total glucosides of paeony
    duration subgroups (study feature) and dose subgroups (high or low inferred from sentence
    order); the race, BASDAI and anti-TNF strata of 30089757 (study-level averages); the Asian
    rs4333130 OR of 30255098 (data not shown); the vertebral-fracture OR of 29390254 (intervals
    symmetric on the OR scale); the crude pooled serious-infection RRs of 29042938 (alternative
    pooling beside the primary estimate). The secukinumab pooled safety rates of 31046809 have no
    comparator and were uncertain at drafting; its three conditions are kept apart.
  - Dropped: raw Table 2 adverse-event counts of 30941036 without a test.
  - The NMA 29335342 shares trials with 32107666 (PAIN-MA-148); its 12-week infliximab superiority
    and 24-week null are both kept so the contradiction stays visible.
  - Drafters' deferrals accepted: an overall LMP2 OR called significant with an interval including
    1 in 31702633; a malformed rs30187 interval in 30461632; a morning-stiffness interval that
    differs between abstract and results and an ESR estimate outside its interval in 30941036;
    post-marketing reports in 31046809; an rs4333130 estimate equal to its own bound in 30255098;
    register-only estimates in 30076155; an adalimumab estimate outside its interval and a
    golimumab AS estimate without AS trials in 29042938; an open-label-excluded sensitivity
    analysis in 29335342; per-study rows.
  - Admitted 187 of 187 under the ingestion lock, after a demo backup (`hyphagraph-20261224T184739Z-pre-pain-ma-154.dump`) and a clean
    rolled-back preview at the first attempt. Read back 187: 87 uncertain, 61 supporting,
    21 neutral, 18 contradicting.
  - Entity resolution: c-reactive-protein -> crp (14); serious-adverse-events -> adverse-events (3,
    severity in scope); vertebral-fracture -> vertebral-fractures. New slugs to watch:
    infliximab-dyyb, carotid-intima-media-thickness, lmp2-cfoi-polymorphism, erap1 and antxr2 SNP
    slugs, work-instability, fracture, hip-fracture.
  - Corpus after: 15,190 active relations, 1,550 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-154/verifie.csv`.
  - PMIDs: 31702633, 31046809, 30941036, 30461632, 30255098, 30089757, 30076155, 29390254, 29335342, 29042938.
- [x] PAIN-MA-155 Review 10 temporomandibular disorder sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:40:26Z | Done: 2026-12-24T18:50:45Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-155/BRIEF.md`, about 520k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 14 rows set to uncertain: the laser mouth-opening row of 35107512 (unit
    named differently in text and chart; mixed comparators); the GaAlAs rows of 34967349 (reduced
    trial sets after dropping heterogeneous trials); the warm-needle rows of 34873409 (arms
    apparently counted twice); in 33409363 the capsaicin row (participant counts differ) and two
    single-study ointment and cannabidiol rows; the neck-versus-jaw disability row of 32872670
    (labelled SMD but pooled from correlations); the prolotherapy pain row of 34282199 (study count
    differs between abstract and analysis); the global quality-of-life row of 33691709 (lopsided
    interval).
  - Dropped: two descriptive within-arm manual-therapy rows of 33114236. 33114236 and 34306537 (a
    pooled MD outside its own interval) stay without relation. The three laser reviews pool
    disjoint trial sets.
  - Drafters' deferrals accepted: a pain estimate called significant with an interval including 0
    in 34967349; sensitivity values that do not match in 34873409; VAS and mouth-opening values that
    differ between text, figures and abstract in 34202292; estimates outside their intervals for
    topical NSAIDs, Theraflex and Ping On in 33409363; narrative syntheses in 32872670;
    single-trial comparisons; per-study rows.
  - Admitted 22 of 22 under the ingestion lock, after a demo backup (`hyphagraph-20261224T184905Z-pre-pain-ma-155.dump`) and a clean
    rolled-back preview at the first attempt. Read back 22: 15 uncertain, 4 neutral, 3 supporting.
  - Entity resolution: pain-intensity -> pain (4); oral-health-related-quality-of-life ->
    health-related-quality-of-life (4; OHIP stays in span and scope, worth a subtype later);
    topical-cannabidiol -> cannabidiol (route in scope). New slugs to watch:
    low-level-gaalas-laser-therapy, warm-acupuncture, neck-disability, jaw-disability,
    craniocervical-position, cervical-spine-alignment, topical-capsaicin, ping-on-ointment.
  - Corpus after: 15,212 active relations, 1,542 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-155/verifie.csv`.
  - PMIDs: 35107512, 34967349, 34873409, 34306537, 34282199, 34202292, 33691709, 33409363, 33114236, 32872670.
- [x] PAIN-MA-156 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:47:43Z | Done: 2026-12-24T19:53:18Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-156/BRIEF.md`, about 575k tokens
    in all (two groups were cut by the usage limit and resumed). Full text was read for all 10
    sources.
  - Claude Code review, 17 rows set to uncertain: the seven continuous HIFU plus GnRH-agonist rows
    of 34485218 (the text says the combination is better, but the figures put the control on the
    positive side; the pooled lesion volume counts the same trials at two time points); in
    34901283 the rows printed only after heterogeneous studies were removed, and the progesterone
    row (a lower level counted as a benefit for a progestin); the three 2D imaging sub-analysis
    rows of 34869918. The within-group AMH changes of 34755503 and three dairy estimates with an
    upper bound of exactly 1.00 in 34368211 were uncertain at drafting.
  - 35176781 (every pooled before-after estimate printed twice with conflicting values or signs) and
    34630638 (SF-36 values labelled OR and prevalence at once, some negative) stay without
    relation. The dairy review 34368211 rests partly on two Nurses' Health Study II publications
    also in 36138433 (PAIN-MA-151). The assisted-reproduction rows of 35203599 concern pregnant
    women in general, with that population in scope.
  - Drafters' deferrals accepted: single-study estimates in 35203685 and 35203599; overall imaging
    rows restated with other values and a specificity outside its interval in 34869918; a
    laser-ablation direction contradicted by the discussion and a suture interval differing
    between table and text in 34755503; sensitivity analyses in 34684458; ice-cream, skim-milk and
    yogurt estimates differing between text and figure in 34368211; per-study rows.
  - Admitted 71 of 71 under the ingestion lock, after a demo backup (`hyphagraph-20261224T194704Z-pre-pain-ma-156.dump`) and a clean
    rolled-back preview at the first attempt. Read back 71: 35 supporting, 24 uncertain,
    12 neutral.
  - Entity resolution: placenta-accreta-spectrum-disorder -> placenta-accreta-spectrum (5);
    ca-125-level -> ca-125 (2). New slugs to watch: hifu-plus-gnrh-agonist,
    letrozole-plus-dydrogesterone, caffeine-intake, butter-intake, whole-milk-intake,
    instrumental-delivery, non-deep-endometriosis, assisted-reproductive-technology,
    frozen-embryo-transfer, two-dimensional imaging slugs, endometrioma-bipolar-ablation.
  - Corpus after: 15,283 active relations, 1,534 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-156/verifie.csv`.
  - PMIDs: 35203685, 35203599, 35176781, 34901283, 34869918, 34755503, 34684458, 34630638, 34485218, 34368211.
- [x] PAIN-MA-157 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T18:50:53Z | Done: 2026-12-24T19:53:22Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-157/BRIEF.md`, about 620k tokens
    in all (all three groups were cut by the usage limit and resumed). Full text was read for all
    10 sources; the biofeedback Cochrane review 31713856 from its free PMC page.
  - Claude Code review, 22 rows set to uncertain: the single-trial comparisons of 31713856; the
    5-HTTLPR Mongoloid and IL6 Rome III subgroups of 31615448; the mesalazine adverse-event row of
    31305414 (labelled SMD, computed from counts); the dose subgroups and the five star-shaped
    network contrasts of 31277101 (no direct comparisons, risk ratios near 7 against 1.3
    pairwise); the Rome II and III anti-tTG subgroups of 31191832; the two leave-one-out
    general-acupoint subgroups of 31110553.
  - Dropped: two zero-event adverse-event rows of 31713856.
  - The FMT review 31662860 pools five RCTs that are all in later FMT reviews (PAIN-MA-108, 109,
    110, 126, 134). In 31272255 the Hardy-Weinberg-restricted 5-HTTLPR rows are deferred, which
    removes the review's headline finding; random- and fixed-effects disagreements were uncertain
    at drafting.
  - Drafters' deferrals accepted: a trait-anxiety interval differing between text and table in
    31713856; a 12-week IBS-SSS interval with swapped bounds in 31662860; duplicated or asymmetric
    SNP rows in 31615448; a malformed IBS-D bound in 31272255; celiac subgroups labelled differently
    in table and discussion and Marsh stages summing to 120% in 31191832; a distension subgroup
    whose P contradicts its interval in 31110553; single-trial and per-study rows.
  - Admitted 147 of 147 under the ingestion lock, after a demo backup (`hyphagraph-20261224T195021Z-pre-pain-ma-157.dump`) and a clean
    rolled-back preview at the first attempt. Read back 147: 72 neutral, 43 supporting,
    32 uncertain.
  - Entity resolution: no merges. New slugs to watch: probiotic-protocol-duo, -pro and -f19 (DUO is
    probably the existing probiotic-mixture-duolac-7-strain), slc6a4-5-httlpr and the IL10, IL6,
    IL23R, TNFSF15 and GNB3 SNP slugs, heart-rate-variability-biofeedback,
    electrocutaneous-biofeedback, celiac-disease, mucosal-immune-cell-count, restricted-diet.
  - Corpus after: 15,430 active relations, 1,524 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-157/verifie.csv`.
  - PMIDs: 31713856, 31662860, 31615448, 31602169, 31305414, 31277101, 31272255, 31191832, 31110553, 30762787.
- [x] PAIN-MA-158 Review 10 low back pain sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T19:43:41Z | Done: 2026-12-24T20:00:51Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-158/BRIEF.md`, about 555k tokens
    in all. Full text was read for 9 sources (the back-school and radiofrequency Cochrane reviews
    from their free PMC pages); the NSAID Cochrane review 26863524 was read from the abstract only
    (full text behind bot checks).
  - Claude Code review, 23 rows set to uncertain: the eight back-school rows of 27257858 (no
    confidence interval in the text); the laser subgroups by pain duration, dose and acupuncture use
    in 27207675; the thrust-manipulation 3- and 6-month rows of 29371112 (data not shown); the
    auricular acupressure rows of 28804504 that may count two identical trials twice; a single-trial
    back-school row of 28770974; an asymmetric laser ODI interval in 26667480; two facet-joint
    radiofrequency rows of 26495910 whose participant counts differ between text and table.
  - 28809936 keeps only harm rows (its gabapentin pain estimate lies outside its interval; its
    pregabalin pain estimate is labelled MD in text and SMD in table). The NSAID pain estimate of
    26863524 is deferred: the live February 2016 abstract (MD -3.30) differs from the amended
    August 2016 abstract (-6.97), so the stored source text may be the pre-amendment version.
  - Overlaps noted: 29371112 with 30867144 and 33186277; 28809936 with 29970367; the back-school
    reviews 28770974 and 27257858; the laser reviews 27207675 and 26667480; the radiofrequency
    review 26495910 (2015) with its 2025 update 42463214.
  - Drafters' deferrals accepted: back-school rows whose summary table and text disagree; misprinted
    laser subgroup intervals; flexion results whose P contradicts the interval; a pain-drawing AUC
    inconsistent with its likelihood ratios; radiofrequency rows whose abstract, text and table
    disagree; single-trial and per-study rows.
  - Admitted 76 of 76 under the ingestion lock, after a demo backup (`hyphagraph-20261224T195918Z-pre-pain-ma-158.dump`) and a clean
    rolled-back preview at the first attempt. Read back 76: 26 neutral, 24 supporting,
    24 uncertain, 2 contradicting.
  - Entity resolution: pain-intensity -> pain (34); spinal-manipulative-therapy ->
    spinal-manipulation (2); psychological-distress -> psychological-issues (1, worth checking).
    New slugs to watch: spinal-mobilization, auricular-acupressure, improvement-rate,
    difficulty-with-mentation, visual-disturbance, qualitative-pain-drawing,
    lumbar-extension-range-of-motion. chronic-non-specific-low-back-pain and
    chronic-nonspecific-low-back-pain look like duplicate entities.
  - Corpus after: 15,506 active relations, 1,514 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-158/verifie.csv`.
  - PMIDs: 29371112, 28809936, 28804504, 28770974, 27257858, 27207675, 26863524, 26667480, 26644701, 26495910.
- [x] PAIN-MA-159 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T19:53:30Z | Done: 2026-12-24T20:10:43Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-159/BRIEF.md`, about 550k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 39 rows set to uncertain: the twelve ASAS rows of the industry-funded network
    meta-analysis 27747581 (comparator of the odds-ratio column inferred); the infliximab rows of
    27667027 (two infliximab trials with identical baseline data, probably one trial counted
    twice); the follow-up and region subgroups of the undifferentiated SpA progression rate in
    28121944; the ERAP1 rs30187 European and Asian rows (study counts differ between text and
    table) and rs27044 rows (text claims significance the table does not show) of 28901420.
  - The rs27434 Asian result of 28901420 (G minor allele, OR 0.76) and the East Asian result of
    30461632 (PAIN-MA-154, A vs G, OR 1.143) use opposite allele orientations; both stay visible.
    In 27917334 the three significant overall TNF-alpha -857 models are deferred (the discussion
    restates them with other values). The two TNF-inhibitor network meta-analyses share about ten
    trials with each other, 29335342 (PAIN-MA-154) and 32107666 (PAIN-MA-148). 27578555 pools
    mixed spondyloarthritis, psoriatic and Crohn's disease patients, in scope.
  - Drafters' deferrals accepted: single-study PTPN22 rs2476601 rows; in-silico predictions; a
    Caucasian TNF-alpha -857 estimate outside its interval; sclerostin sensitivity analyses; a
    three-threshold single-study estimate and cumulative analyses without intervals in 27578555;
    cost per responder and rankings; per-study rows.
  - Admitted 124 of 124 under the ingestion lock, after a demo backup (`hyphagraph-20261224T200651Z-pre-pain-ma-159.dump`) and a clean
    rolled-back preview at the first attempt. Read back 124: 49 supporting, 41 uncertain,
    18 neutral, 16 contradicting.
  - Entity resolution: serious-adverse-events -> adverse-events (9, severity in scope). New slugs to
    watch: ten erap1 SNP slugs, four mefv slugs, ptpn22 slugs, tnf-alpha-857-c-t-polymorphism,
    serum-sclerostin, progression-to-ankylosing-spondylitis,
    secukinumab-150-mg-with-loading-dose.
  - Corpus after: 15,630 active relations, 1,504 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-159/verifie.csv`.
  - PMIDs: 28901420, 28800602, 28640088, 28555069, 28553652, 28121944, 27917334, 27747581, 27667027, 27578555.
- [x] PAIN-MA-160 Review 10 temporomandibular disorder sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T19:59:17Z | Done: 2026-12-24T20:10:48Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-160/BRIEF.md`, about 525k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 40 rows set to uncertain: in the laser review 29861802 the dosage and
    follow-up subgroups and all change-from-baseline rows (sign convention never stated); in
    29455373 the ultrasonography subgroups by technique, transducer frequency and centre; in the
    oral-splint review 32364348 a 1-month row whose P contradicts its interval and two rows pooling
    the same patients across time points; the three rows of 30123299 (no interval, unit or model);
    in 28166255 the subgroups by RDC/TMD use; in 27823980 three probable single-trial subgroups and
    a pain-frequency row whose population label differs between text and table.
  - Oral splints were significantly worse than control at 3, 6 and 12 months in 32364348, while
    28166255 finds no long-term difference; both stay visible. 30285469 stays without relation
    (pooled accuracy only in a figure image). The ultrasonography reviews 29455373, 29420457 and
    30285469 share primary studies; the splint reviews 32364348, 28166255 and 27823980 overlap. The
    GWAS 28081371 contributes only its two-cohort replication meta-analysis.
  - Drafters' deferrals accepted: a dysfunction P differing between text and abstract in 30123299; a
    disc-displacement PPV differing between text and abstract in 29420457; a mouth-opening direction
    the text contradicts and a depression estimate outside its interval in 28166255; an SGCA P
    differing between text and table and discovery-cohort rows in 28081371; function subgroups only
    in a supplement in 29861802; per-study rows.
  - Admitted 91 of 91 under the ingestion lock, after a demo backup (`hyphagraph-20261224T200849Z-pre-pain-ma-160.dump`) and a clean
    rolled-back preview at the first attempt. Read back 91: 42 uncertain, 30 supporting,
    16 neutral, 3 contradicting.
  - Entity resolution: pain-intensity -> pain (32); pain-frequency -> pain (1, frequency in scope);
    pain-reduction -> analgesic-effects (1). New slugs to watch: nonsurgical-management,
    masticatory-muscle-tenderness, temporomandibular-joint-tenderness, bahcc1-rs1531554,
    rxfp2-rs60249166 (the article prints RXP2), maximum-passive-mouth-opening.
  - Corpus after: 15,721 active relations, 1,495 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-160/verifie.csv`.
  - PMIDs: 32364348, 30285469, 30146108, 30123299, 29861802, 29455373, 29420457, 28166255, 28081371, 27823980.
- [x] PAIN-MA-161 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T20:08:21Z | Done: 2026-12-24T20:24:53Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-161/BRIEF.md`, about 600k tokens
    in all. Full text was read for all 10 sources (the two Cochrane reviews from their free PMC
    pages).
  - Claude Code review, 20 rows set to uncertain: the MBzP odds ratio of 34227050 (exposure contrast
    not stated); the ELEMI prevalences of 34053382 (study count differs between abstract and
    results; some prevalences simulated from mean scores); a dienogest VAS row of 33898487 whose Z
    and P do not fit its interval; two SGA rows of 33572322 (a 92% CI; an estimate identical to one
    register study); the miscarriage subgroups by study design and diagnostic method in 33490243;
    in the Cochrane review 33206374 the postsurgical AFS row and five rows printed only in a PMC
    full text (25 trials) that differs from the stored abstract (26 trials).
  - 33398505 stays without relation (pooled estimates only in figure images; the rest single
    studies). The pregnancy reviews 33572322 and 33490243 share outcomes with 35203685 and 35203599
    (PAIN-MA-156) over different study sets.
  - Drafters' deferrals accepted: a chronic pelvic pain prevalence with an upper bound above 100%;
    phthalate estimates only in figures; dienogest total rows pooling two comparators and
    adverse-event estimates whose P contradicts the interval; version-dependent estimates of
    33206374; an EHP-30 estimate differing between abstract and text in 33095458; single-study and
    per-study rows.
  - Admitted 99 of 99 under the ingestion lock, after a demo backup (`hyphagraph-20261224T202057Z-pre-pain-ma-161.dump`) and a clean
    rolled-back preview at the first attempt. Read back 99: 38 neutral, 31 supporting,
    24 uncertain, 6 contradicting.
  - Entity resolution: postsurgical-hormonal-suppression -> hormonal-suppression (5; timing in
    scope, worth a subtype later); pain-intensity and overall-pain -> pain (7); pre-eclampsia ->
    preeclampsia (2); anxiety-symptoms -> anxiety (2); ca-125-level -> ca-125;
    sf-12-mental-component-score -> sf-12-mental-component. New slugs to watch: eight phthalate
    slugs, high-quality-embryo-rate, cleavage-rate, embryo-formation-rate,
    presurgical-hormonal-suppression, laparoscopic-ablation-or-excision, helium-thermal-coagulator,
    superficial-peritoneal-endometriosis, early-miscarriage, late-miscarriage.
  - Corpus after: 15,820 active relations, 1,486 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-161/verifie.csv`.
  - PMIDs: 34228822, 34227050, 34150804, 34053382, 33898487, 33572322, 33490243, 33398505, 33206374, 33095458.
- [x] PAIN-MA-162 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T20:10:57Z | Done: 2026-12-24T20:24:56Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-162/BRIEF.md`, about 540k tokens
    in all. Full text was read for all 10 sources (30069978 from its NIH author manuscript).
  - Claude Code review, 39 rows set to uncertain: the Tongxieyaofang rows of 30723513 (methods say
    RR, results print OR); eleven single-trial rows of the acupuncture overview 30719074; the
    lactose dose and test subgroups of 30560578; the depression-severity subgroups by country,
    criteria, setting and HAM-D version of 30263003; the curcumin row of 30248988 (pooled trial set
    unclear; combination products); the aloe vera treatment-period subgroups of 30153721; all seven
    network rows of 29977312 (abstract and results disagree on trial count, patient count and
    framework; acupuncture estimates indirect only). Negative "odds ratios" for anxiety and
    depression scales in 30633208 and HAM-D factor SMDs above 3 were uncertain at drafting.
  - In 30069978 four VSL#3 results are deferred because the abstract and the results print them with
    opposite signs or other intervals; the Rome I row of 30263003 is deferred (the discussion
    contradicts the table); the network odds ratios of 30719074 exist only in a figure.
  - Drafters' deferrals accepted: secondary Tongxieyaofang outcomes without estimates; the FM dose
    subgroup test; rankings and heterogeneity-corrected estimates in 29977312; an aloe vera
    sensitivity analysis; per-study rows.
  - Admitted 76 of 76 under the ingestion lock, after a demo backup (`hyphagraph-20261224T202252Z-pre-pain-ma-162.dump`) and a clean
    rolled-back preview at the first attempt. Read back 76: 49 uncertain, 20 supporting,
    5 neutral, 2 contradicting.
  - Entity resolution: no merges. New slugs to watch: lactose-maldigestion, lactose-intolerance,
    self-reported-lactose-intolerance, four hamd factor slugs, periorbital-acupuncture,
    catgut-embedding-plus-trimebutine-maleate, manual-acupuncture-plus-geshanxiaoyao-formula,
    flupentixol-melitracen-plus-pinaverium-bromide.
  - Corpus after: 15,896 active relations, 1,476 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-162/verifie.csv`.
  - PMIDs: 30723513, 30719074, 30654773, 30633208, 30560578, 30263003, 30248988, 30153721, 30069978, 29977312.
- [x] PAIN-MA-163 Review 10 low back pain sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T20:20:55Z | Done: 2026-12-24T20:31:33Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-163/BRIEF.md`, about 580k tokens
    in all. Full text was read for 9 sources (the Cochrane massage, Pilates and opioid reviews from
    their free PMC pages); the Cochrane MBR review 25180773 was read from its abstract only.
  - Claude Code review, 42 rows set to uncertain: the acute massage rows of 26329399 (one trial);
    every between-group row of the epidural review 26316704 (one trial apparently counted three
    times, P values copied across paragraphs); TCM rows of 25710765 with inferred or unstated time
    points, a row not robust in sensitivity analysis and qigong rows without a sign convention; the
    six Cochrane rows of 25180773, which duplicate the BMJ version 25694111 of the same review; the
    Pilates rows of 24346291 (same trials as the Cochrane review 26133923; table SDs look like
    standard errors); a buprenorphine responder row and the opioids-versus-antidepressants row of
    23983011 (flupirtine among the comparators). Epidural within-arm changes were uncertain at
    drafting.
  - 25955090 stays without relation (correlations between disability instruments only).
  - Drafters' deferrals accepted: epidural opioid-intake comparisons whose P values contradict the
    estimates; Pilates rows whose bounds or direction differ between sections; TCM rows whose
    abstract and body differ; sling-exercise long-term rows resting on one trial; buprenorphine
    pain estimates that differ between text, table and abstract; single-trial and per-study rows.
  - Admitted 137 of 137 under the ingestion lock, after a demo backup (`hyphagraph-20261224T202950Z-pre-pain-ma-163.dump`) and a clean
    rolled-back preview at the first attempt. Read back 137: 62 uncertain, 50 supporting,
    22 neutral, 3 contradicting.
  - Entity resolution: pain-intensity -> pain (51); massage -> massage-therapy (12);
    non-specific-low-back-pain -> nonspecific-low-back-pain (12); somnolence -> drowsiness (3);
    spinal-surgery -> spine-surgery; body-weight-change -> body-weight. New slugs to watch:
    acupressure, chinese-manipulation, acupuncture-plus-usual-care, acute-low-back-pain,
    work-status, strong-opioids, transdermal-buprenorphine, loss-of-appetite,
    pain-relief-of-30-percent-or-moderate-improvement, epidural-local-anesthetic(-with-steroid),
    chronic-low-back-pain-due-to-lumbar-spinal-stenosis, opioid-intake, total-relief-time.
  - Corpus after: 16,033 active relations, 1,467 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-163/verifie.csv`.
  - PMIDs: 26329399, 26316704, 26133923, 25955090, 25710765, 25694111, 25180773, 24919119, 24346291, 23983011.
- [x] PAIN-MA-164 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T20:25:02Z | Done: 2026-12-24T20:37:50Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-164/BRIEF.md`, about 600k tokens
    in all. Full text was read for 9 sources (the Cochrane TNF-inhibitor review from its free PMC
    page); the Cochrane NSAID review 26186173 was read from its abstract only.
  - Claude Code review, 35 rows set to uncertain: two adalimumab secondary-outcome rows of the
    biologic network meta-analysis 26986130 (authors discount secondary outcomes); a PWO-versus-PSO
    osteotomy row whose direction comes from a figure; the male-sex predictor rows of 26509050
    (coding not stated); the between-class, indomethacin and naproxen rows of 26186173 (reference
    class not stated, not robust, direction read from wording); two IL-23R rows of 25922796 that
    lose significance when one study is left out, and its ethnicity subgroups; the class-effect
    serious adverse-event row (16 versus 15 studies) and every single-trial row of 25887212.
  - The TNF-inhibitor reviews 26986130 and 25887212 overlap 27747581, 27667027, 29335342 and
    32107666; the two NSAID reviews share trials without duplicating relations. The DKK-1 result
    of 27103566 conflicts with 37503346 (PAIN-MA-112), kept visible.
  - Drafters' deferrals accepted: rows with misprinted upper limits in 26509050; NSAID estimates
    only in figures or an inaccessible supplement; an osteotomy blood-loss interval differing
    between abstract and results; a golimumab MRI row and a low-dose infliximab row whose values
    differ within 25887212; leave-one-out analyses; per-study rows.
  - Admitted 125 of 125 under the ingestion lock, after a demo backup (`hyphagraph-20261224T203603Z-pre-pain-ma-164.dump`) and a clean
    rolled-back preview at the first attempt. Read back 125: 49 supporting, 36 uncertain,
    26 neutral, 14 contradicting.
  - Entity resolution: serious-adverse-events -> adverse-events (9, seriousness kept as subgroup
    key); pain-intensity -> pain (7); c-reactive-protein -> crp. New slugs to watch:
    infliximab-5-mg-kg, infliximab-3-mg-kg, three osteotomy slugs, kyphosis-correction,
    il23r-rs7517847, il23r-rs2201841, asspimri-activity-score, eleven IIEF and FSFI domain slugs,
    acr20/50/70-response, indomethacin, neurological-adverse-events.
  - Corpus after: 16,158 active relations, 1,457 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-164/verifie.csv`.
  - PMIDs: 27103566, 26986130, 26801999, 26683943, 26509050, 26248636, 26186173, 25922796, 25887212, 25780459.
- [x] PAIN-MA-165 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T20:31:39Z | Done: 2026-12-24T20:49:51Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-165/BRIEF.md`, about 550k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 29 rows set to uncertain: the binary IVF outcomes of 32979078 (effect
    measure named both OR and RR; one row cites a non-included study); a transrectal-ultrasound
    accuracy row of 32855690 (DOR interval inconsistent with its likelihood ratios); the
    continued-treatment cohort subgroup of 32558987 (comparator not stated); the overall row of
    32430756 (P 0.451 in the abstract, <0.001 in the text) and its subgroups by study features;
    the presacral neurectomy design subgroups of 32327689 (authors call them sensitivity analyses);
    the xCell score rows of 31941945 (no effect size); the NAT2 ethnicity strata and a G590A row
    whose P differs between text and table in 31881062. AMH rows of 32972380 were uncertain at
    drafting (within-group levels).
  - Every continuous outcome of 32979078, including its headline oocyte result, is deferred: the
    printed intervals are reversed or exclude their estimates. 33020832 and 32558987 share trials
    with the Cochrane review 33206374 (PAIN-MA-161).
  - Drafters' deferrals accepted: an AMH baseline misprinted in the abstract; a stage I-IV age row
    with conflicting P values; supplementary-only network estimates; per-cell immune differences
    without effect sizes; a NAT2 row whose interval differs from the stored abstract; sensitivity
    analyses and per-study rows.
  - Admitted 119 of 119 under the ingestion lock, after a demo backup (`hyphagraph-20261224T204615Z-pre-pain-ma-165.dump`) and a clean
    rolled-back preview at the first attempt. Read back 119: 49 neutral, 33 supporting,
    32 uncertain, 5 contradicting.
  - Entity resolution: postsurgical-hormonal-suppression -> hormonal-suppression (5);
    pain-intensity -> pain. New slugs to watch: combined-hormonal-contraceptives,
    cyclic-oral-contraceptives, continuous-oral-contraceptives, gnrh-agonist-plus-lng-ius,
    gnrh-agonist-plus-oral-contraceptives, age-at-surgery, presacral-neurectomy,
    midline-pain-treatment-failure, physical-examination, transrectal-ultrasound,
    ovarian-stimulation-duration, xcell scores, five nat2 slugs.
  - Corpus after: 16,277 active relations, 1,447 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-165/verifie.csv`.
  - PMIDs: 33020832, 32979078, 32972380, 32855690, 32558987, 32430756, 32327689, 32113479, 31941945, 31881062.
- [x] PAIN-MA-166 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T20:37:55Z | Done: 2026-12-24T20:49:53Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-166/BRIEF.md`, about 555k tokens
    in all. Full text was read for all 10 sources.
  - Claude Code review, 104 rows set to uncertain: the 40 Asian and Caucasian strata of the GNB3
    C825T rows of 29416810 and the 14 ethnicity strata of the HTR3A/HTR3E rows of 29245992; twelve
    linaclotide-versus-plecanatide meta-regression rows of 29380823 (no interval, numerator not
    stated); three TCM rows of 29253850 (comparator inferred or counts differ between text and
    tables); the low-FODMAP between-group row of 28806407 (post-diet values pooled across mixed
    designs); 27 subgroup rows of 28672433 by region, criteria, questionnaire and subtype; the
    subpopulation rows of the manufacturer-sponsored yeast analysis 28127207 (the abstract labels
    a stool result as ITT).
  - 29408906 overlaps the Tongxie review 30723513 (PAIN-MA-162); 28672433 shares trials with
    33413140 (PAIN-MA-152). 29380823 also reports chronic idiopathic constipation, kept under its
    own condition.
  - Drafters' deferrals accepted: a Tongxie distention row whose P contradicts its interval; a TCM
    stool-form row whose interval differs between text and table; a BDI depression subgroup and a
    CHM global row differing between text and table; ramosetron sensitivity analyses; per-study
    rows.
  - Admitted 199 of 199 under the ingestion lock, after a demo backup (`hyphagraph-20261224T204756Z-pre-pain-ma-166.dump`) and a clean
    rolled-back preview at the first attempt. Read back 199: 107 uncertain, 68 supporting,
    23 neutral, 1 contradicting.
  - Entity resolution: no merges. New slugs to watch: modified-tongxie-yaofang,
    discontinuation-due-to-diarrhea, hard-stool, htr3a-rs1062613, htr3e-rs62625044,
    standard-ibs-diet, saccharomyces-cerevisiae-cncm-i-3856,
    abdominal-pain-or-discomfort-response, two kidney/liver-spleen herbal therapy slugs,
    rectal-pain-threshold, rectal-defecation-threshold. ibs-d and ibs-c coexist with the longer
    diarrhea- and constipation-predominant slugs: worth reconciling.
  - Corpus after: 16,476 active relations, 1,437 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-166/verifie.csv`.
  - PMIDs: 29416810, 29408906, 29380823, 29310568, 29253850, 29245992, 28806407, 28672433, 28127207, 27547226.
- [x] PAIN-MA-167 Review 10 low back pain sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T20:49:59Z | Done: 2026-12-24T21:04:26Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-167/BRIEF.md`, about 585k tokens
    in all. Full text was read for all 10 sources (the Cochrane reviews from their free PMC pages).
  - Claude Code review, 24 rows set to uncertain and 13 dropped: three duloxetine rows restricted
    to patients not taking NSAIDs (23686477); eleven single-study rows and seven low-risk-of-bias
    subset rows of the Cochrane spinal manipulation review 21328304; three antidepressant rows of
    18253994 printed only in an amended full-text version that adds trials. Dropped: the yoga
    adverse-event raw count (9/401, no control) and the twelve prognosis rows of 22586331 indexed
    on time since pain onset (extrapolated); its twelve rows on time since study entry stay
    uncertain as natural-course levels without comparator.
  - 23505524 (methodological), 18646078 (no pooling possible) and 18797937 (no meta-analysis
    performed) stay without relation.
  - Drafters' deferrals accepted: yoga follow-up rows whose abstract swaps pain and disability;
    duloxetine class-versus-placebo estimates only in a figure; SMT and behavioural rows whose sign
    or significance differs between text and tables; an antidepressant overall pain SMD that
    differs between versions; single-trial and per-study rows.
  - Admitted 117 of 117 under the ingestion lock, after a demo backup (`hyphagraph-20261224T210006Z-pre-pain-ma-167.dump`) and a clean
    rolled-back preview at the first attempt. Read back 117: 61 neutral, 38 uncertain,
    18 supporting.
  - Entity resolution: pain-intensity -> pain (60); spinal-manipulative-therapy ->
    spinal-manipulation (23); perceived-recovery -> recovery (5). New slugs to watch:
    scheduled-opioids, non-scheduled-opioids, persistent-low-back-pain,
    spinal-manipulative-therapy-plus-other-intervention, progressive-relaxation,
    respondent-therapy, combined-behavioural-therapy, generic-functional-status,
    lumbar-flexion-range-of-motion.
  - Corpus after: 16,593 active relations, 1,430 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-167/verifie.csv`.
  - PMIDs: 23894731, 23686477, 23505524, 22586331, 21328304, 20614428, 18797937, 18646078, 18425909, 18253994.
- [x] PAIN-MA-168 Review 10 axial spondyloarthritis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T20:50:01Z | Done: 2026-12-24T21:04:28Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-168/BRIEF.md`, about 600k tokens
    in all. Full text was read for 9 sources (Cochrane sulfasalazine and methotrexate reviews from
    their free PMC pages); the Cochrane physiotherapy review 18254008 was read from its abstract
    only.
  - Claude Code review, 94 rows set to uncertain: a sulfasalazine chest-expansion row (loses
    significance when one trial is excluded) and a single-trial serious adverse-event row
    (25427435); three etanercept-versus-sulfasalazine rows of 25289064 resting on the ASCEND trial
    already recorded from 25887212; all 27 ANTXR2 rows of 25169729 (no interval); 39 within-arm and
    correlation rows of the post hoc golimumab haemoglobin analysis 23838027; the twelve
    single-trial rows of the Cochrane methotrexate review 23450553; four 16q22 variant rows of
    19854717 without intervals; the seven abstract-only physiotherapy rows. The adalimumab safety
    rates of 22562972 were uncertain at drafting (no comparator; six indications kept apart).
  - 25688367 stays without relation (rank products only). The biologic reviews 25289064 and
    24832835 overlap 25887212 and the TNF-inhibitor network meta-analyses.
  - Drafters' deferrals accepted: sulfasalazine withdrawals differing between text and
    summary-of-findings table; biosimilar head-to-head odds ratios only in figures; a golimumab
    median outside its IQR and a negative P value; methotrexate rows with an asymmetric interval or
    contradictory direction; zero-event safety cells; per-study rows.
  - Admitted 213 of 213 under the ingestion lock, after a demo backup (`hyphagraph-20261224T210139Z-pre-pain-ma-168.dump`) and a clean
    rolled-back preview at the first attempt. Read back 213: 160 uncertain, 32 supporting,
    16 neutral, 5 contradicting.
  - Entity resolution: hemoglobin-level -> hemoglobin (42); serious-* -> base slugs for
    opportunistic infections, non-melanoma skin cancer and adverse events (15, seriousness in
    scope); c-reactive-protein -> crp (6); home-based-exercise-program -> exercise (2); and three
    single merges. New slugs to watch: eight antxr2 variant slugs, morning-stiffness-severity,
    asas50-response, asas70-response, anemia-of-inflammation, das28-crp, composite-index-response,
    supervised-group-physiotherapy, malignancies-excluding-lymphoma-and-nmsc.
  - Corpus after: 16,806 active relations, 1,421 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-168/verifie.csv`.
  - PMIDs: 25688367, 25427435, 25289064, 25169729, 24832835, 23838027, 23450553, 22562972, 19854717, 18254008.
- [x] PAIN-MA-169 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:00:05Z | Done: 2026-12-24T21:15:37Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-169/BRIEF.md`, about 630k tokens
    in all. Full text was read for all 10 sources (the Cochrane GnRH-agonist review from its free
    PMC page).
  - Claude Code review, 49 rows set to uncertain: the eleven univariate log diagnostic odds ratios
    of the deep-endometriosis imaging review 31861142 (pooled "with descriptive purpose"); three
    live-birth rows of the Cochrane GnRH-agonist review 31747470 (one unpublished trial); thirty
    region, design and setting subgroups of the phthalate review 31574938 and four
    treatment-length subgroups of the Guizhi Fuling add-on review 31415429; the MRI row of
    30964888, whose abstract prints the transvaginal sensitivity and specificity for MRI.
  - 31574938 contradicts 34227050 (PAIN-MA-161) on MBzP (OR 0.976 null versus 0.75 protective):
    both stay visible. 30239732 overlaps the pregnancy reviews of PAIN-MA-156 and 161 with shared
    slugs; 31861142 shares studies with 32855690 and 30964888.
  - Drafters' deferrals accepted: MRI sensitivity and specificity copied from TVS in the abstract;
    a GnRH multiple-pregnancy interval differing between tables; single-study autoimmune and
    obstetric rows; Mendelian randomization estimates without intervals; phthalate sensitivity
    analyses only in figures; imaging rows outside their interval or duplicated across study sets;
    per-study rows.
  - Admitted 150 of 150 under the ingestion lock, after a demo backup (`hyphagraph-20261224T211345Z-pre-pain-ma-169.dump`) and a clean
    rolled-back preview at the first attempt. Read back 150: 53 uncertain, 50 supporting,
    32 neutral, 15 contradicting.
  - Entity resolution: pre-eclampsia -> preeclampsia (3). New slugs to watch:
    rectal-endoscopy-sonography, pouch-of-douglas-endometriosis,
    long-term-gnrh-agonist-pretreatment-before-ivf (next to gnrh-agonist-pretreatment-before-ivf),
    ivf-complications, ovarian-hyperstimulation-syndrome, premature-luteinization,
    fetal-abnormality, endometrioma-surgery-plus-art,
    endometrioma-aspiration-sclerotherapy-plus-art, monoethyl-phthalate,
    guizhi-fuling-pill-capsule-plus-mifepristone, autoimmune-thyroid-disorder,
    induction-of-labor, preterm-premature-rupture-of-membranes, low-apgar-score, nicu-admission,
    neonatal-death.
  - Corpus after: 17,004 active relations, 1,403 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-169/verifie.csv`.
  - PMIDs: 31861142, 31747470, 31649266, 31607791, 31574938, 31416144, 31415429, 31260048, 30964888, 30239732.
- [x] PAIN-MA-170 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:00:08Z | Done: 2026-12-24T21:07:42Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-170/BRIEF.md`, about 460k tokens
    in all. Full text was read for 8 sources; the probiotic review 25780308 and the GNB3 review
    24876757 were read from their abstracts only (PDF-only articles behind bot checks, not passed).
  - Claude Code review, 23 rows set to uncertain: the study-design subgroups of the IBS-bipolar
    review 27537599; the probiotic subgroups by type, dose and duration of 27296254; two
    single-trial rifaximin distention rows of 26825893; the eight Table 3 subgroups of the
    psychological-therapy review 25802514 (trial counts not printed); the four GNB3 rows of
    24876757, whose seven studies are very likely all inside 29416810 (PAIN-MA-166). The rifaximin
    adverse-event odds ratios were uncertain at drafting (implausibly narrow intervals).
  - 27293460 (moxibustion; estimates only in figures, P values differing between abstract and
    results) and 26652749 (a protocol without results) stay without relation.
  - Drafters' deferrals accepted: the main rifaximin end-of-treatment row (its printed interval
    excludes its estimate); a probiotic long-duration interval copied from the overall row;
    quality-of-life subgroups labelled RR with negative bounds; a probiotic distension SMD outside
    its interval; a lactoferrin likelihood ratio differing between abstract and results;
    meta-regression slopes; per-study rows.
  - Admitted 48 of 48 under the ingestion lock, after a demo backup (`hyphagraph-20261224T210630Z-pre-pain-ma-170.dump`) and a clean
    rolled-back preview at the first attempt. Read back 48: 27 uncertain, 17 supporting,
    4 neutral.
  - Entity resolution: cognitive-behavioral-therapy -> cognitive-behavioural-therapy (2). New slugs
    to watch: shugan-jianpi-zhixie-therapy (next to shugan-jianpi-therapy),
    psychotherapy-other-than-cbt, fecal-lactoferrin.
  - Corpus after: 16,854 active relations, 1,413 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-170/verifie.csv`.
  - PMIDs: 27537599, 27296254, 27293460, 26825893, 26652749, 25853241, 25802514, 25780308, 25002150, 24876757.
- [x] PAIN-MA-171 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:07:48Z | Done: 2026-12-24T21:19:27Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-171/BRIEF.md`, about 545k tokens
    in all. Full text was read for 9 sources (the Cochrane oral-contraceptive review from its free
    PMC page); the Cochrane progesterone receptor modulator review 28742263 was read from its
    abstract only (reCAPTCHA not passed).
  - Claude Code review, 12 rows set to uncertain: the nine rows of 28701212 (estimates repeated
    from four earlier meta-analyses, reference numbers differing between text and table); the
    LINC01279 fold change of 30106115 (scale not stated); the serum ICAM-1 accuracy of 30075598
    (14 studies in the results versus 9 elsewhere); the oral-contraceptive VAS row of 29786828
    (two trials in the row, one in its footnote). The mifepristone amenorrhea and hot-flush rates
    were uncertain at drafting.
  - 29113136 (in-sample classifier performance) and 28668150 (medians across single arms) stay
    without relation.
  - Drafters' deferrals accepted: three contradictory Cochrane oral-contraceptive rows; an
    endometrioma odds ratio with a negative lower bound; Rossi 2016 "odds ratios" that are
    negative; a gestrinone dyspareunia score without signs; Bushen Huoxue adverse-event counts
    contradicting their denominators; ICAM-1 subgroups only in a table image; single-trial
    Cochrane analyses; per-study rows.
  - Admitted 48 of 48 under the ingestion lock, after a demo backup (`hyphagraph-20261224T211807Z-pre-pain-ma-171.dump`) and a clean
    rolled-back preview at the first attempt. Read back 48: 16 neutral, 14 supporting,
    14 uncertain, 4 contradicting.
  - Entity resolution: nothing merged. New slugs to watch: linc01279, serum-icam-1,
    bushen-huoxue-prescription, hirsutism, decreased-breast-size, spotting-or-bleeding.
  - Corpus after: 17,248 active relations, 1,385 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-171/verifie.csv`.
  - PMIDs: 30127709, 30106115, 30075598, 29786828, 29344847, 29333184, 29113136, 28742263, 28701212, 28668150.
- [x] PAIN-MA-172 Review 10 irritable bowel syndrome sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:07:50Z | Done: 2026-12-24T21:19:25Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-172/BRIEF.md`, about 520k tokens
    in all. Full text was read for 9 sources (the acupuncture review 24587665 from its PMC HTML
    page); the IL-10 review 24409078 was read from its abstract only (bot checks not passed).
  - Claude Code review, 117 rows set to uncertain: the 71 ethnic-stratum rows of the 5-HTTLPR
    review 24512255 and the fifteen region subgroups of the SLC6A4 review 24069428 (the two
    reviews overlap); the renzapride row with an asymmetric upper bound 1.239; the acupuncture row
    of 24587665 (relative risk, odds ratio and "relative risk (OR)" in different places; mixed
    controls called placebo); the three IL-10 rows of 24409078 (the article labels -1082 A/G as
    rs1800870, and both opposite contrasts fall below 1); four single-trial moxibustion
    comparisons of 24088418; the 22 rows of the rectal-distension ALE meta-analysis 20696168
    (convergence values, not effect sizes). Eight nominal-only 5-HTTLPR contrasts and the
    one-year hypnotherapy pain row were uncertain at drafting.
  - Drafters' deferrals accepted: an IL-10 estimate outside its interval; a 5-HTTLPR row whose
    interval and P value disagree; single-study ethnic strata; a recessive interval differing
    between abstract and text; a renzapride Discussion sentence contradicting the abstract; an
    abstract sex-difference estimate with no matching table row; moxibustion sensitivity
    analyses; per-study rows.
  - Admitted 196 of 196 under the ingestion lock, after a demo backup (`hyphagraph-20261224T211625Z-pre-pain-ma-172.dump`) and a clean
    rolled-back preview at the first attempt. Read back 196: 121 uncertain, 45 neutral,
    24 supporting, 6 contradicting.
  - Entity resolution: increased-stool-frequency -> stool-frequency (2); withdrawals ->
    withdrawal (1). New slugs to watch: renzapride, il10-rs1800870 (possibly rs1800896), fifteen
    `*-rectal-distension-activation` region slugs, abdominal-pain-relieved-by-defecation,
    abdominal-pain-with-change-in-stool-frequency, abdominal-pain-with-change-in-stool-form,
    infrequent-stools, loose-or-watery-stools.
  - Corpus after: 17,200 active relations, 1,393 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-172/verifie.csv`.
  - PMIDs: 24840368, 24701208, 24587665, 24512255, 24409078, 24088418, 24069428, 22371720, 20696168, 20662786.
- [x] PAIN-MA-173 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:16:24Z | Done: 2026-12-24T21:34:18Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-173/BRIEF.md`, about 525k tokens
    in all. Full text was read for 8 sources; the CYP1A1 review 27525656 and the adenomyosis
    sonography review 27433212 were read from their abstracts only (bot checks not passed) and
    stay without relation, since neither abstract prints an estimate.
  - Claude Code review, 39 rows set to uncertain: eight GWAS rows of 28537267 that miss
    genome-wide significance; the eight PTPN22 rows of 28444099 (its ten pooled data sets reuse
    the same cases and controls); the Dan'e-fukang recurrence row (abstract contradicts the
    results) and three mifepristone comparisons (some trials combined the extract with
    mifepristone) of 28337228; design and region subgroups of the BMI review 28159926 and the
    region subgroups of 27854255; the highest-level row (category label differs) and four
    case- and control-selection subgroups of the physical-activity review 27749551. Two
    cystectomy rows labelled WMD but implausibly small were uncertain at drafting.
  - Drafters' deferrals accepted: cystectomy bounds differing between abstract, table and text
    (one interval excluding its estimate); a tubal-ligation odds ratio printed four ways; a
    physical-activity bound differing between abstract and results; a GWAS table only as an image;
    sensitivity analyses; single-study strata; per-study rows.
  - Admitted 82 of 82 under the ingestion lock, after a demo backup (`hyphagraph-20261224T213010Z-pre-pain-ma-173.dump`) and a clean
    rolled-back preview at the first attempt. Read back 82: 41 uncertain, 29 supporting,
    9 neutral, 3 contradicting.
  - Entity resolution: ca-125-level -> ca-125 (1). New slugs to watch: dominant-follicles, fifteen
    endometriosis GWAS variant slugs (wnt4-rs12037376 and others), ptpn22-rs2476601,
    dane-fukang-soft-extract, epithelial-ovarian-cancer, hysterectomy, tubal-ligation,
    recent-physical-activity, highest-level-recent-physical-activity,
    adolescent-physical-activity.
  - Corpus after: 17,390 active relations, 1,367 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-173/verifie.csv`.
  - PMIDs: 28574993, 28537267, 28534014, 28444099, 28337228, 28159926, 27854255, 27749551, 27525656, 27433212.
- [x] PAIN-MA-174 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:16:26Z | Done: 2026-12-24T21:26:24Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-174/BRIEF.md`, about 520k tokens
    in all. Full text was read for 7 sources (the two Cochrane biomarker reviews from their free
    PMC pages); the Cochrane imaging review 26919512 and the AhR and VEGF reviews 26101050 and
    25573961 were read from their abstracts only (reCAPTCHA not passed).
  - Claude Code review, 28 rows set to uncertain: the 18 ethnicity, control-source and quality
    subgroups of the GST review 27168783; both menstrual-cycle-length rows of 26945395 (reference
    category never stated; the Discussion calls the short-cycle association inverse); three
    control-type subgroups of the smoking review 25534211; the PCB-endometriosis odds ratio of
    26512648 (off-centre in its interval; four studies pooled but six listed); four Asian MMP-9
    subgroups of 26171166. The AhRR dominant odds ratio was uncertain at drafting.
  - The four Cochrane imaging rows of 26919512 share primary studies with 31861142, 30964888 and
    32855690; its site-level estimates need the full text.
  - Drafters' deferrals accepted: GSTT1 and combined GST estimates differing between text and
    table; a high-quality GST row copying the overall estimate; CYP19 sensitivity 0.77 versus 0.78;
    single-study biomarker and genotype rows; sensitivity restrictions; abstract statements
    without estimates; per-study rows.
  - Admitted 60 of 60 under the ingestion lock, after a demo backup (`hyphagraph-20261224T212445Z-pre-pain-ma-174.dump`) and a clean
    rolled-back preview at the first attempt. Read back 60: 29 uncertain, 16 neutral,
    15 supporting.
  - Entity resolution: ca-125-level -> ca-125 (6); moderate-current-smoking -> current-smoking (1,
    intensity kept in scope). New slugs to watch: ca-19-9-level, gstm1-null-genotype,
    gstt1-null-genotype, gstm1-gstt1-double-null-genotype,
    menstrual-cycle-length-27-days-or-shorter, menstrual-cycle-length-29-days-or-longer,
    former-smoking, heavy-current-smoking, pgp-9-5-endometrial-nerve-fibre-density,
    mmp-9-1562c-t, mmp-2-735c-t, ahrr-pro185ala-polymorphism, vegf-405g-c-polymorphism.
  - Corpus after: 17,308 active relations, 1,375 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-174/verifie.csv`.
  - PMIDs: 27168783, 27132058, 27094925, 26945395, 26919512, 26512648, 26171166, 26101050, 25573961, 25534211.
- [x] PAIN-MA-175 Review 10 endometriosis sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:26:31Z | Done: 2026-12-24T21:49:35Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-175/BRIEF.md`, about 630k tokens
    in all. Full text was read for all 10 sources (the IL1A article and both Cochrane reviews from
    their PMC HTML pages).
  - Claude Code review, 233 rows set to uncertain: all 93 rows of the 2012 Cochrane progestagen
    review 22419284, superseded by its 2025 update 41065045 (PAIN-MA-105), so the same trials
    would otherwise count twice; 76 table subgroups of the ovarian cancer review 24518590 (design,
    assessment, quality, adjustment; two significant survival subgroups contradict the text); 36
    ethnicity, sample-size, quality and control-source subgroups of the ER-beta and GST reviews
    25257822 and 25208225; twenty single-trial Chinese herbal medicine rows of 22592712 and four
    per-trial dienogest rows of 22515510; four menarche subsets of 22728052 that the authors
    present as sensitivity analyses.
  - 25208225 overlaps 27168783 (PAIN-MA-174); the GWAS loci of 24676469 and 23104006 overlap
    28537267 (PAIN-MA-173) with different index SNPs; 24518590 shares studies with 27854255.
  - Drafters' deferrals accepted: GWAS rows whose text and table differ; an infertility recessive
    odds ratio differing between text and table; a herbal dysmenorrhoea row filed under another
    comparison; progestagen rows outside their interval or with conflicting direction; conflicting
    common-language effect sizes; single-study strata; per-study rows.
  - Admitted 313 of 313 under the ingestion lock, after a demo backup (`hyphagraph-20261224T214617Z-pre-pain-ma-175.dump`) and a clean
    rolled-back preview at the first attempt. Read back 313: 234 uncertain, 59 supporting,
    20 neutral.
  - Entity resolution: pain-intensity -> pain (2); faintness -> dizziness, mood-change -> mood
    (1 each). New slugs to watch: eight il1a variant slugs, esr2-rs4986938, esr2-rs1256049, nine
    GWAS variant slugs, figo-stage-i-ii, histologic-grade-1, nulliparity,
    optimal-debulking-surgery, nei-yi-wan-oral, nei-yi-wan-oral-plus-herbal-enema,
    medroxyprogesterone-acetate, dydrogesterone, endometriosis-symptom-score and fourteen
    side-effect slugs.
  - Corpus after: 17,818 active relations, 1,347 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-175/verifie.csv`.
  - PMIDs: 25336714, 25257822, 25208225, 24676469, 24518590, 23104006, 22728052, 22592712, 22515510, 22419284.
- [x] PAIN-MA-176 Review 10 mixed-topic sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:26:33Z | Done: 2026-12-24T21:49:30Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-176/BRIEF.md` (mixed brief
    adapted from PAIN-MA-132), about 595k tokens in all. Full text was read for all 10 sources
    (two TMD and HSD17B1 articles from their PMC HTML pages; the exercise-anxiety review from its
    published correction of Table 4).
  - Claude Code review, 38 rows set to uncertain: twelve osteoarthritis Table 2 rows of the
    curcumin review 35935936 (one MD column header covers standardised differences and risk
    ratios; 29 versus 30 RCTs); five region subgroups of the arthritis-stroke review 33725018;
    sixteen moderator subgroups of the ME/CFS exercise review 27187093 (study features,
    unadjusted for nesting); five Asian HSD17B1 rows of 26261478. Three rheumatoid rows with SMD
    above 3, four CBCT voxel-size subgroups without intervals and two orofacial-pain rows (tests
    on counts of studies) were uncertain at drafting.
  - Drafters' deferrals accepted: overall curcumin estimates pooling unlike comparators; an
    asymmetric curcumin CRP interval; arthritis-type estimates only in a figure; a duplicated
    Asia cell; uncorrected exercise intervals; a TMD upper bound 45.06 versus 45.08; a urinary
    NGF before-after row; single-study rows.
  - Admitted 115 of 115 under the ingestion lock, after a demo backup (`hyphagraph-20261224T214402Z-pre-pain-ma-176.dump`) and a clean
    rolled-back preview at the first attempt. Read back 115: 48 uncertain, 45 supporting,
    21 neutral, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (11); das28 -> das-28, c-reactive-protein -> crp,
    malondialdehyde-level -> malondialdehyde (1 each). New slugs to watch: tender-joint-count,
    swollen-joint-count, rheumatoid-factor, arthritis-and-other-rheumatic-diseases,
    maximal-oxygen-uptake, cone-beam-computed-tomography, tmj-osseous-defects,
    post-exercise-fatigue, posture-correction-exercise, jaw-exercise, jaw-and-neck-exercise,
    manual-therapy-plus-exercise, active-mouth-opening, hsd17b1-rs605059,
    interpositional-arthroplasty, temporomandibular-joint-reankylosis,
    trigeminal-neuropathic-pain.
  - Corpus after: 17,505 active relations, 1,357 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-176/verifie.csv`.
  - PMIDs: 35935936, 33725018, 29455165, 27708375, 27187093, 26294683, 26261478, 26010224, 25181532, 24759798.
- [x] PAIN-MA-177 Review 10 mixed-topic sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:49:42Z | Done: 2026-12-24T22:19:54Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-177/BRIEF.md` (mixed brief
    adapted from PAIN-MA-176), about 590k tokens in all. Full text was read for 9 sources (the
    GnRH Cochrane review from its PMC HTML page); the TMJ clinical-test review 23449757 was
    drafted from its abstract (scanned PDF behind a bot check, not passed).
  - Claude Code review, 134 rows set to uncertain: 69 tiredness-subgroup rows of the duloxetine
    pooled analysis 20630058 (arm-level changes from baseline with significance stars, no
    between-group interval, subgroups by a baseline feature); 55 single-trial data-table rows of
    the 2010 Cochrane GnRH-analogue review 21154398; three CYP2C19-region meta-analysis rows of
    21497341 (P values differ between text and table); three alpha-blocker subscore rows of the
    CP/CPPS review 22870266 (the abstract denies a benefit the intervals and Discussion show);
    the single-trial detrusor-overactivity pain row of 24376550; three TMJ test rows of 23449757
    (two tests print identical ratios and intervals). Rows with SMD above 3 (semen parameters),
    within-arm pregabalin work changes and discovery-only GWAS rows were uncertain at drafting.
  - 23144446 (IL-6 blockade) stays without relation: its pooled estimates are only in a
    forest-plot image. 21154398 is superseded by the 2023 Cochrane overview 37341141, which is
    not in the corpus. Plasma IL-6, the headline of the cytokine review 22034969, is deferred
    (the text says higher in fibromyalgia, the tabulated means are lower).
  - Drafters' deferrals accepted: text and table disagreeing; estimates outside their interval;
    single-trial results; interaction tests; forest-plot-only values; allele coding not stated.
  - Admitted 218 of 218 under the ingestion lock, after a demo backup (`hyphagraph-20261224T221340Z-pre-pain-ma-177.dump`) and a clean
    rolled-back preview at the first attempt. Read back 218: 157 uncertain, 33 neutral,
    21 supporting, 7 contradicting.
  - Entity resolution: pain-intensity -> pain (9); general-health -> health-status,
    social-functioning -> social-function, sleep-disturbance -> sleep-disturbances (3 each);
    mood-change -> mood, interleukin-6 -> il-6 (1 each). New slugs to watch: five semen-parameter
    slugs, storage-lower-urinary-tract-symptoms, bladder-pain, detrusor-overactivity,
    mandibular-deflection, two TMJ test-cluster slugs, days-of-work-missed, work-interference,
    eight rs slugs, nafarelin, buserelin, intranasal-gnrh-agonist, revised-afs-score,
    morning-tiredness and eleven side-effect slugs.
  - Corpus after: 18,139 active relations, 1,329 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-177/verifie.csv`.
  - PMIDs: 24743301, 24376550, 23449757, 23144446, 22870266, 22034969, 21639874, 21497341, 21154398, 20630058.
- [x] PAIN-MA-178 Review 10 mixed-topic sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T21:49:45Z | Done: 2026-12-24T22:09:08Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-178/BRIEF.md` (mixed brief
    adapted from PAIN-MA-176), about 590k tokens in all. Full text was read for all 10 sources
    (the TCM, mebeverine and IBS psychological-treatment reviews from their PMC HTML pages).
  - Claude Code review, 30 rows set to uncertain: the eighteen Table 4 pain subgroups of the
    aerobic-exercise review 20459730 (exercise type, combination, duration, frequency, total
    minutes, intensity, control type); all twelve rows of the 2009 Cochrane acupuncture review for
    tension-type headache 19160338, whose 2016 update 27092807 is already admitted (PAIN-MA-139),
    so the same trials would otherwise count twice. Seven rows were uncertain at drafting (fixed
    and random effects disagreeing for sham acupuncture, raw adverse-event counts without a test,
    bounds at the null, a fixed-effect re-analysis on an unvalidated outcome).
  - 19706292 stays without relation (measurement properties of IBS endpoints, no treatment
    estimate). The probiotic review 19220890 keeps its dichotomous and continuous pools apart
    because they disagree for pain, flatulence and bloating.
  - Drafters' deferrals accepted: values differing between abstract, table and text; rows
    repeated across tables; intervals printed three ways; single trials; derived percentages;
    sensitivity analyses.
  - Admitted 103 of 103 under the ingestion lock, after a demo backup (`hyphagraph-20261224T220422Z-pre-pain-ma-178.dump`) and a clean
    rolled-back preview at the first attempt. Read back 103: 39 supporting, 37 uncertain,
    26 neutral, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (23); cognitive-behavioral-therapy ->
    cognitive-behavioural-therapy (8); headache-intensity, monthly-headache-days and headache-score
    -> headache (7); analgesic-medication-use -> analgesic-use (2); tender-point-count ->
    tender-points (1). New slugs to watch: combined-land-and-water-aerobic-exercise,
    physical-fitness, symptom-relapse, acupuncture-with-cupping, interpersonal-psychotherapy,
    relaxation-or-stress-management, bran, hyoscine.
  - Corpus after: 17,921 active relations, 1,338 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-178/verifie.csv`.
  - PMIDs: 20459730, 20423209, 20406476, 20128021, 19706292, 19590596, 19220890, 19160338, 19160286, 19008265.
- [x] PAIN-MA-179 Review 10 mixed-topic sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T22:09:19Z | Done: 2026-12-26T15:34:30Z
  - Three Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-179/BRIEF.md` (mixed brief adapted
    from PAIN-MA-176), about 680k tokens in all. The session ended mid-draft on 2026-12-24 and the
    sub-agents were resumed on 2026-12-26. Full text was read for 9 sources (most from PMC HTML
    pages); the 2008 Cochrane NSAID review 18253976 was abstract only (PMC page behind a
    reCAPTCHA, not passed) and stays without relation (no estimates in the abstract; its 2016
    chronic-pain split 26863524 is admitted, PAIN-MA-158).
  - Claude Code review, 116 rows set to uncertain: all 73 rows of three Cochrane reviews whose
    later versions are admitted (16437491 by 31747470, PAIN-MA-169, whose pregnancy result
    contradicts this one; 16034851 by 34580864; 15674876 by 33306198, PAIN-MA-147), so the same
    trials would otherwise count twice; fifteen sex-composition, duration and study-population
    subgroups of the 5-HT3 antagonist review 18242143; eight Comparison 5 subgroups and five
    clinical-response rows (orientation of OR below 1 inferred) of the CBT review for chronic
    fatigue 18646067; six moderator rows of the fibromyalgia level-of-care review 18627602; the six
    rows of the 2007 Cochrane exercise review 17943797 (values only in the 2008-amended PMC
    version, whose headline results differ from the abstract); both rows of the surgery review
    17119962 (erratum PMC2899070 not read, behind a browser check); one resiniferatoxin row of
    17943887 (study counts differ).
  - Drafters' deferrals accepted: text and table disagreeing; estimates outside their interval;
    single trials; interaction ratios; malformed tables; sensitivity analyses.
  - Admitted 165 of 165 under the ingestion lock, after a demo backup (`hyphagraph-20261226T153101Z-pre-pain-ma-179.dump`) and a clean
    rolled-back preview at the first attempt. Read back 165: 117 uncertain, 35 supporting,
    12 neutral, 1 contradicting.
  - Entity resolution: cognitive-behavioral-therapy -> cognitive-behavioural-therapy (37);
    pain-intensity -> pain (3); tender-point-count -> tender-points, psychological-distress ->
    psychological-issues (2 each; the second alias is broad, to watch). New slugs to watch:
    fibromyalgia-treatment-interventions, anxiety-depression-symptoms, global-function,
    non-pharmacological-therapy, 5-ht3-receptor-antagonists,
    non-constipated-irritable-bowel-syndrome, ischemic-colitis, acute-non-specific-low-back-pain,
    instillation-pain, instillation-intolerance, hematuria.
  - Corpus after: 18,340 active relations, 1,318 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-179/verifie.csv`.
  - PMIDs: 18646067, 18627602, 18253976, 18242143, 17943887, 17943797, 17119962, 16437491, 16034851, 15674876.
- [x] PAIN-MA-180 Review 2 mixed-topic sources with PMC full text (titles in `new-batches-145.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-24T22:09:27Z | Done: 2026-12-26T15:29:29Z
  - One Claude sub-agent drafted under `.temp/pain-ma/PAIN-MA-180/BRIEF.md` (mixed brief adapted
    from PAIN-MA-176), about 200k tokens. Full text was read for both sources from their PMC HTML
    pages (the efetch XML withholds the body). The session ended mid-draft on 2026-12-24 and the
    sub-agent was resumed on 2026-12-26; it re-ran its pack and the strict validator.
  - Claude Code review, 25 rows set to uncertain: all 13 rows of the 2004 Cochrane review on pre-
    and post-operative medical therapy 15266496, whose 2020 update 33206374 is already admitted
    (PAIN-MA-161), so the same trials would otherwise count twice (the PMC page is also a 2011
    amendment while `document_text` holds the 2004 abstract); twelve single-trial rows of the GnRH
    bone-density review 14583930.
  - Drafters' deferrals accepted: abstract and data table giving competing values (two headline
    bone-density rows); totals not selected; placeholder estimates; sensitivity analyses;
    within-arm changes.
  - Tooling: `export.py`, `start.sh` and `check.py` now accept batches of fewer than ten sources;
    this batch's `merge.py` reads group a only.
  - Admitted 36 of 36 under the ingestion lock, after a demo backup (`hyphagraph-20261226T152752Z-pre-pain-ma-180.dump`) and a clean
    rolled-back preview at the first attempt. Read back 36: 25 uncertain, 7 supporting,
    4 contradicting.
  - Entity resolution: postsurgical-hormonal-suppression -> hormonal-suppression (11). New slug to
    watch: gnrh-agonist-plus-hrt-add-back.
  - Corpus after: 18,175 active relations, 1,327 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-180/verifie.csv`.
  - PMIDs: 15266496, 14583930.

**Next batches (prepared 2026-12-26 by Claude Code, after PAIN-MA-178).** Selected from
`.temp/pain-ma/PAIN-MA-177/corpus-after.jsonl` with `batch-tools/cut-batches-178.py` and
`batch-tools/cut-batches-181.py`: of the 1,225 sources with no relation, no proposal and no mention
elsewhere in this TODO, none has a PMC full text. These 40 batches take the 400 most recent by PMID,
grouped by condition; topic leftovers go to the last five mixed batches. Drafters read the
publisher's free full text where it is open, otherwise the abstract, and every relation drafted
from an abstract says so in its notes. List with titles: `.temp/pain-ma/batch-tools/new-batches-181.json`.
The remaining 825 older sources are not batched yet.
- [x] PAIN-MA-181 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T15:26:18Z | Done: 2026-12-26T15:41:31Z
  - First batch without PMC full text. Three Claude sub-agents drafted under
    `.temp/pain-ma/PAIN-MA-181/BRIEF.md` (endometriosis brief whose step 1 asks for the publisher's
    free text or else the abstract, with "abstract only" in every note), about 370k tokens in all.
    Europe PMC lists none of the ten as open access. Only 41761808 had a free full text (the
    publisher's PDF); the other nine were drafted from their abstracts (Elsevier, Karger and
    Minerva pages behind subscriptions or bot checks, not passed; the AJRH page returned an empty
    body).
  - Three sources stay without relation: 42102910 (estimates printed without intervals),
    41979432 (directions only, and the conclusion contradicts the results) and 41587722 (rankings
    and statements of no difference only).
  - Claude Code review, 1 row set to uncertain: the adverse-reaction row of the goserelin review
    41761808 (study counts differ within the article; P<0.00001 does not fit the interval). Its
    three hormone rows (missing units, implausibly narrow intervals, abstract direction contrary
    to the results) and the seven within-arm bone-density rows of 41855532 were uncertain at
    drafting. The goserelin stage subgroups are deferred (the mild row repeats the overall
    estimates).
  - Drafters' deferrals accepted: estimates printed without interval; directions only; narrative
    claims; rankings; results not in the abstract.
  - Admitted 30 of 30 under the ingestion lock, after a demo backup (`hyphagraph-20261226T153735Z-pre-pain-ma-181.dump`) and a clean
    rolled-back preview at the first attempt. Read back 30: 11 uncertain, 9 neutral,
    7 supporting, 3 contradicting.
  - Entity resolution: pain-intensity -> pain (1). New slugs to watch: four cause-specific
    mortality slugs, gnrh-agonist-with-add-back, leuprolide-with-add-back,
    goserelin-with-add-back, goserelin, primary-endometriosis-surgery,
    pregnancy-per-embryo-transfer.
  - Corpus after: 18,370 active relations, 1,311 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-181/verifie.csv`.
  - PMIDs: 42127730, 42102910, 41979432, 41855532, 41761808, 41758738, 41702301, 41665881, 41587722, 41447907.
- [x] PAIN-MA-182 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T15:31:09Z | Done: 2026-12-26T15:47:53Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-182/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 250k tokens in all. All ten sources are abstract only: Europe PMC lists
    none as open access, the Elsevier, Wiley, Taylor & Francis and Springer pages are subscription
    only, and the RBMO free PDF sat behind a Cloudflare check (not passed).
  - Six sources stay without relation: 41338448 (descriptive pooled means, one bound above the
    scale maximum, bare P values), 41317188 (accuracy without intervals), 41135726 (no estimates),
    41005283 and 40923654 (rankings only), 40907337 (per-arm rates without intervals).
  - Claude Code review: rows kept as drafted. Four were uncertain at drafting: the two LNG-IUS rows
    of 41017486 (comparator not stated), the telomerase row (SMD above 3) and the hOGG1 row (lower
    bound 1.00) of 40905409. The single-arm postoperative and pregnancy rates of 41419079 and
    41380833 are encoded as prevalence_in.
  - Drafters' deferrals accepted: descriptive pooled means; estimates without interval; bare P
    values; rankings; results not in the abstract.
  - Admitted 18 of 18 under the ingestion lock, after a demo backup (`hyphagraph-20261226T154417Z-pre-pain-ma-182.dump`) and a clean
    rolled-back preview at the first attempt. Read back 18: 14 supporting, 4 uncertain.
  - Entity resolution: pain-intensity -> pain (1). New slugs to watch:
    thoracic-endometriosis-syndrome, pneumothorax-recurrence, prolonged-air-leak, 8-ohdg-level,
    telomerase-activity, htert-level, hogg1-rs1052133, xrcc4-rs6869366.
  - Corpus after: 18,388 active relations, 1,307 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-182/verifie.csv`.
  - PMIDs: 41419079, 41380833, 41338448, 41317188, 41135726, 41017486, 41005283, 40923654, 40907337, 40905409.
- [x] PAIN-MA-183 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T15:31:13Z | Done: 2026-12-26T15:53:04Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-183/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 255k tokens in all. All ten sources are abstract only (Europe PMC lists
    none as open access; Elsevier and Springer pages are subscription only).
  - Four sources stay without relation: 40609302 (correlations described without values),
    40517509 (bare P values and rankings; the abstract calls drugs superior to placebo at
    P 0.31-0.64), 40686153 (bibliometric evidence map) and 40675251 (no estimates).
  - Claude Code review, 1 row set to uncertain: the pain-improvement row of the
    central-sensitization review 40721059 (a risk ratio on "changes in pain scores" whose
    dichotomous outcome is not defined). Four were uncertain at drafting: three stage-comparison
    coagulation rows of 40745408 (reference stage not stated) and the pooled adverse-event rate of
    the virtual-reality review 40581284 (single-arm proportion). The thrombin-time stage row is
    deferred (interval includes 0 while P = 0.037).
  - Drafters' deferrals accepted: estimates without interval; bare P values; rankings; ranges
    across studies; within-group before/after changes; results not in the abstract.
  - Admitted 20 of 20 under the ingestion lock, after a demo backup (`hyphagraph-20261226T154936Z-pre-pain-ma-183.dump`) and a clean
    rolled-back preview at the first attempt. Read back 20: 15 supporting, 5 uncertain.
  - Entity resolution: pain-improvement -> pain (1; the row keeps "changes in pain scores" in its
    measure). New slugs to watch: isthmocele, uterine-scar-endometriosis,
    immersive-virtual-reality, fibrinogen, d-dimer, prothrombin-time, thrombin-time,
    central-sensitization, cardiac-arrhythmia.
  - Corpus after: 18,408 active relations, 1,301 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-183/verifie.csv`.
  - PMIDs: 40774414, 40745408, 40721059, 40686153, 40675251, 40623663, 40609302, 40581284, 40517509, 40450807.
- [x] PAIN-MA-184 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T15:44:25Z | Done: 2026-12-26T16:04:53Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-184/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 300k tokens in all. Nine sources are abstract only (Europe PMC lists none
    as open access; publisher pages subscription only, Taylor & Francis returned 403);
    40237269 was read from the journal's free HTML.
  - Two sources stay without relation: 40440796 (no estimates) and 40024324 (no pooled estimate).
  - Claude Code review, 4 rows set to uncertain: three endometrioma-size rows of 39829175 (SMDs
    printed with a ng/mL unit) and the total-cholesterol row of the lipid review 40343766 (the
    same estimate printed with P 0.003 and P 0.030). Five were uncertain at drafting: three
    within-arm AMH changes after cystectomy (40179834) and two Sanjie Zhentong response rows of
    39929398 (risk ratios near 5, one without a measure label). The natural-pregnancy result of
    40237269 and the Clavien-Dindo grade II row of 40418406 are deferred (P values contradicting
    their intervals).
  - Drafters' deferrals accepted: estimates without interval; P values contradicting the
    interval; rankings; process measures (surgical technique frequencies); results not in the
    abstract.
  - Admitted 34 of 34 under the ingestion lock, after a demo backup (`hyphagraph-20261226T160104Z-pre-pain-ma-184.dump`) and a clean
    rolled-back preview at the first attempt. Read back 34: 13 supporting, 9 uncertain,
    6 neutral, 6 contradicting.
  - Entity resolution: pain-intensity -> pain (2); length-of-hospital-stay ->
    hospital-length-of-stay (1). New slugs to watch: three Clavien-Dindo grade slugs,
    leuprolide-plus-combined-oral-contraceptives, endometrial-polyps, embryonic-arrest,
    dane-fukang-plaster-plus-conventional-therapy,
    sanjie-zhentong-capsule-plus-conventional-therapy.
  - Corpus after: 18,442 active relations, 1,293 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-184/verifie.csv`.
  - PMIDs: 40440796, 40418406, 40373315, 40343766, 40237269, 40179834, 40024324, 39946760, 39929398, 39829175.
- [x] PAIN-MA-185 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T15:44:34Z | Done: 2026-12-26T16:08:53Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-185/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 270k tokens in all. All ten sources are abstract only (Europe PMC lists
    none as open access; Elsevier, Springer and Wiley pages are subscription only).
  - Four sources stay without relation: 39754909 (within-arm change without interval), 39692186
    (statements of significance only), 39648811 (rankings only) and 39098538 (recurrence rates
    without intervals).
  - Claude Code review, 10 rows set to uncertain: four rows of the adenomyosis GnRHa review
    39116480 (reciprocal odds ratios whose orientation is inferred from the wording); three rows
    of the elagolix review 39096881 (same trials as 36656435, PAIN-MA-145, so they would
    otherwise count twice); two own-cohort rows of 39688600 (a single cohort that also enters
    the matching pooled estimate); the chronic-endometritis row of 39821822 (erratum PMID
    39885001 not read). The two GnRH-antagonist rows of 39098266 were uncertain at drafting
    (negative values labelled odds ratios). The depression correlates of 39236356 are encoded
    within women with endometriosis (endometriosis in population scope).
  - Drafters' deferrals accepted: estimates without interval; within-arm changes; statements of
    significance only; rankings; results not in the abstract.
  - Admitted 17 of 17 under the ingestion lock, after a demo backup (`hyphagraph-20261226T160523Z-pre-pain-ma-185.dump`) and a clean
    rolled-back preview at the first attempt. Read back 17: 12 uncertain, 5 supporting.
  - Entity resolution: serious-adverse-events -> adverse-events (1). New slugs to watch:
    endometriosis-associated-pain, rumination, illness-perceptions-low-control.
  - Corpus after: 18,459 active relations, 1,287 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-185/verifie.csv`.
  - PMIDs: 39821822, 39754909, 39692186, 39688600, 39648811, 39236356, 39116480, 39098538, 39098266, 39096881.
- [x] PAIN-MA-186 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:01:14Z | Done: 2026-12-26T16:16:24Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-186/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 280k tokens in all. All ten sources are abstract only (Europe PMC lists
    none as open access; ScienceDirect returned a bot check for 39004475, and Springer returned
    503 for the 38509401 correction).
  - Three sources stay without relation: 39032312 (no estimates), 38696910 (accuracy without
    intervals) and 38551430 (I-squared values only; its Methods keep an unedited template
    placeholder).
  - Claude Code review, 9 rows set to uncertain: three dysmenorrhea and menorrhagia rows of the
    HIFU review 39004475 (the outcome of the risk ratio is not stated; below 1 on an effective
    rate would favour the comparator, against the text); four comparative rows of the
    ablation-versus-cystectomy review 38509401 (correction PMID 38570438 not read); two AMH
    decline-rate rows of 38504428 (sign opposite to the stated direction). Six were uncertain at
    drafting: the low TVS sensitivity row of 38797608, two within-arm AMH changes of 38509401 and
    three full-laparoscopic subgroup rows of 38679194 (arm not named).
  - Drafters' deferrals accepted: estimates without interval; bare P values; statements of
    significance only; sample descriptions; results not in the abstract.
  - Admitted 32 of 32 under the ingestion lock, after a demo backup (`hyphagraph-20261226T161415Z-pre-pain-ma-186.dump`) and a clean
    rolled-back preview at the first attempt. Read back 32: 15 uncertain, 8 supporting,
    7 neutral, 2 contradicting.
  - Entity resolution: length-of-hospital-stay -> hospital-length-of-stay (2). New slugs to
    watch: hifu-plus-lng-ius, menorrhagia (beside menstrual-blood-loss), top-quality-embryos
    (beside good-quality-embryos), blastulation-rate, ivf-cycle-cancellation,
    ovarian-sensitivity-index, natural-orifice-specimen-extraction, vasopressin-injection,
    endometrioma-ablation.
  - Corpus after: 18,491 active relations, 1,280 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-186/verifie.csv`.
  - PMIDs: 39032312, 39004475, 38943812, 38797608, 38696910, 38679194, 38576336, 38551430, 38509401, 38504428.
- [x] PAIN-MA-187 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:01:27Z | Done: 2026-12-26T16:19:10Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-187/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 340k tokens in all. Nine sources are abstract only (Europe PMC lists none
    as open access; ScienceDirect and SSRN returned bot checks); 38134610 was read from the CC BY
    version of record deposited at Amsterdam UMC.
  - Two sources stay without relation: 38065008 (rates without intervals) and 38064608 (no
    estimates).
  - Claude Code review, 9 rows set to uncertain: the IL-23 row of 38428575 (sign inferred); the
    WNT4 row of 38354602 (the result names "rs7521092"; reference genotype not stated); the
    single-study live-birth row of dienogest versus GnRH agonist in 38176680; the
    combined-versus-surgery pain row of 38134610 (no interval, value does not match the slopes);
    the five supporting rows of the cardiovascular review 37856152 (largely the same cohorts as
    40450807, PAIN-MA-183). Fourteen were uncertain at drafting: 13 within-group pain slopes of
    38134610 and the endometrioma-volume change of 38190884.
  - Not drafted but worth knowing: in the surgery-before-IVF review 38168857 the sensitivity
    analysis without high-risk studies gives a significantly lower live-birth rate with surgery
    (0.53, 0.33-0.86), against the neutral main estimate that was admitted.
  - Drafters' deferrals accepted: estimates without interval; sensitivity analyses; table typos
    and a mislabelled abstract comparison; results not in the abstract.
  - Admitted 38 of 38 under the ingestion lock, after a demo backup (`hyphagraph-20261226T161617Z-pre-pain-ma-187.dump`) and a clean
    rolled-back preview at the first attempt. Read back 38: 23 uncertain, 7 supporting,
    7 neutral, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (4); peripheral-artery-disease ->
    peripheral-arterial-disease (1). New slugs to watch: interleukin-1-receptor-antagonist,
    interleukin-23, hormonal-suppression-of-endometriosis, endometrioma-volume,
    long-term-dienogest-pretreatment-before-ivf, ongoing-pregnancy, early-pregnancy-loss,
    endometrioma-hormonal-medication, endometrioma-surgery-plus-medication,
    disease-specific-survival, histologic-grade-2-or-3.
  - Corpus after: 18,529 active relations, 1,272 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-187/verifie.csv`.
  - PMIDs: 38428575, 38354602, 38190884, 38176680, 38168857, 38134610, 38065008, 38064608, 37856152, 37678989.
- [x] PAIN-MA-188 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:12:35Z | Done: 2026-12-26T16:30:24Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-188/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 300k tokens in all. Nine sources are abstract only (none in PMC;
    ScienceDirect, fertstert.org and the Lisbon repository returned bot checks); 36847868 was
    drafted from the CC BY Research Square preprint that Europe PMC links.
  - Three sources stay without relation: 37120704 (no estimates), 36948440 (narrative synthesis)
    and 36840769 (negative values labelled risk ratios, no intervals).
  - Claude Code review, 23 rows set to uncertain: the 21 rows of the rectal-endometriosis
    surgery review 36847868 (drafted from the preprint; the Springer version of record could
    not be checked and none of the values is in the PubMed abstract) and the two cardiovascular
    rows of 37075537 (largely the same cohorts as 40450807, PAIN-MA-183, and 37856152,
    PAIN-MA-187). Seven were uncertain at drafting: the tissue NGF row of 37678988 (SMD above 3,
    unstable) and six HIFU combination rows of 36965889 (regimen pair, sign and scale not
    stated).
  - Not drafted but worth knowing: 37075537 also reports a lower cardiovascular mortality with
    endometriosis (HR 0.55, 0.47-0.65) from a single study, opposite to its pooled incidence
    results.
  - Drafters' deferrals accepted: estimates without interval; single studies; an internally
    inconsistent length-of-stay result; baseline comparability; results not in the abstract.
  - Admitted 42 of 42 under the ingestion lock, after a demo backup (`hyphagraph-20261226T162833Z-pre-pain-ma-188.dump`) and a clean
    rolled-back preview at the first attempt. Read back 42: 30 uncertain, 12 supporting.
  - Entity resolution: length-of-hospital-stay -> hospital-length-of-stay (2). New slugs to
    watch: gynaecological-conditions, tnf-alpha-rs1799964, ifn-gamma-a13-allele,
    il10-rs1800872, nonexcisional-adenomyosis-treatment, hifu-plus-gnrh-agonist-plus-lng-ius,
    conservative-colorectal-surgery, rectal-disc-excision, stoma-formation, postoperative-leak,
    pelvic-abscess, rectovaginal-fistula, rectal-stenosis.
  - Corpus after: 18,586 active relations, 1,259 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-188/verifie.csv`.
  - PMIDs: 37678988, 37675797, 37295065, 37120704, 37075537, 36972750, 36965889, 36948440, 36847868, 36840769.
- [x] PAIN-MA-189 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:12:45Z | Done: 2026-12-26T16:25:52Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-189/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 240k tokens in all. All ten sources are abstract only (Europe PMC lists
    none as open access).
  - Four sources stay without relation: 36528440 (per-study accuracy only), 36503998 (rankings
    only), 36434439 (no estimates; comparators pooled) and 36268633 (pooled rates without
    intervals; single-centre series).
  - Claude Code review, 7 rows set to uncertain: three rows of the dienogest-pretreatment review
    36739867 (control group not defined; likely shares studies with 38176680, PAIN-MA-187); the
    live-birth row of the ultra-long protocol review 36690299 (the abstract calls a higher
    fertilization ratio an adverse effect, so the orientation is unclear); the antral-follicle
    row of 36334993 (likely shares studies with 38509401, PAIN-MA-186); the two bowel-function
    rows of 36184064 (orientation inferred from the wording). Three were uncertain at drafting:
    the fertilization row of 36690299 and two within-arm AMH changes of 36334993. The
    sensitivity analysis of 36403695 is deferred.
  - Drafters' deferrals accepted: estimates without interval; rankings; per-study values;
    sensitivity analyses; results not in the abstract.
  - Admitted 15 of 15 under the ingestion lock, after a demo backup (`hyphagraph-20261226T162308Z-pre-pain-ma-189.dump`) and a clean
    rolled-back preview at the first attempt. Read back 15: 10 uncertain, 3 supporting,
    2 neutral.
  - Entity resolution: pre-eclampsia -> preeclampsia (1); increased-stool-frequency ->
    stool-frequency (1; "frequent bowel movements" stays in the row's measure). New slugs to
    watch: breastfeeding, ingesting-human-breast-milk.
  - Corpus after: 18,544 active relations, 1,266 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-189/verifie.csv`.
  - PMIDs: 36739867, 36690299, 36528440, 36503998, 36434439, 36403695, 36334993, 36282195, 36268633, 36184064.
- [x] PAIN-MA-190 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:21:09Z | Done: 2026-12-26T16:32:23Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-190/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 230k tokens in all. All ten sources are abstract only (Europe PMC lists
    none as open access).
  - Five sources stay without relation: 42034508 (its only pooled SMD has no named outcome while
    the conclusion claims an effect), 41968833 (narrative), 41813453 (accuracy without
    intervals), 41591807 (SMDs with threshold P values only) and 41420455 (no estimates).
  - Claude Code review, 2 rows set to uncertain: the anterior-repositioning-splint pain row of
    42827079 (sign convention not stated; the two other comparisons in the same sentence print
    intervals that seem to have lost minus signs) and the evening salivary-cortisol row of
    41677029 (lower bound printed as -0.00). Two were uncertain at drafting: the
    photobiomodulation rows of 41251874 (comparator not named).
  - Drafters' deferrals accepted: estimates without interval; threshold P values; garbled
    intervals; rankings; sensitivity analyses; narrative.
  - Admitted 7 of 7 under the ingestion lock, after a demo backup (`hyphagraph-20261226T163018Z-pre-pain-ma-190.dump`) and a clean
    rolled-back preview at the first attempt. Read back 7: 4 uncertain, 3 supporting.
  - Entity resolution: pain-intensity -> pain (1). No new slug of note (salivary-cortisol keeps
    its sampling time as a subgroup key).
  - Corpus after: 18,593 active relations, 1,254 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-190/verifie.csv`.
  - PMIDs: 42827079, 42053559, 42034508, 41968833, 41874803, 41813453, 41677029, 41591807, 41420455, 41251874.
- [x] PAIN-MA-191 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:21:21Z | Done: 2026-12-26T16:34:50Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-191/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 270k tokens in all. Nine sources are abstract only (Europe PMC lists none
    as open access); 40707237 was read from the CC BY-NC full text on J-STAGE.
  - Three sources stay without relation: 40645839 (bare P values), 40598875 (narrative) and
    40393844 (within-group changes without intervals).
  - Claude Code review, 3 rows set to uncertain: the occlusal-adjustment rows of 40866158 (the
    abstract calls an odds ratio below 1 "higher odds of pain mitigation", so the orientation is
    unclear). Twenty-two were uncertain at drafting: two orthognathic-surgery rows of 41152065
    (comparator not stated, likely preoperative status), two arthrocentesis rows of 41091224
    (comparison not stated), four neck-therapy rows of 40825527 (control arms not described) and
    the 14 mandibular-advancement rows of 40707237 (before/after data presented as with versus
    without a device). The patient-specific implant row of 40695666 rests on an exact P value
    without interval.
  - Drafters' deferrals accepted: bare P values; subgroup-difference tests; inconsistent
    absolute effects; within-group changes; narrative.
  - Admitted 31 of 31 under the ingestion lock, after a demo backup (`hyphagraph-20261226T163211Z-pre-pain-ma-191.dump`) and a clean
    rolled-back preview at the first attempt. Read back 31: 25 uncertain, 5 supporting,
    1 neutral.
  - Entity resolution: pain-intensity -> pain (3); jaw-pain -> pain (1; "jaw pain" stays in the
    row's measure). New slugs to watch: orthognathic-surgery, dentofacial-disharmony,
    arthrocentesis-alone-or-with-adjuvants, occlusal-adjustment, facial-pain,
    neck-manipulation-or-therapeutic-exercise, neck-manipulation-plus-neck-exercise,
    masticatory-muscle-pressure-pain-threshold, mandibular-advancement-device,
    obstructive-sleep-apnea (beside obstructive-sleep-apnea-hypopnea-syndrome),
    patient-specific-temporomandibular-joint-implants,
    total-alloplastic-temporomandibular-joint-replacement, transient-facial-nerve-injury,
    permanent-sensory-changes, persistent-postoperative-pain.
  - Corpus after: 18,624 active relations, 1,247 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-191/verifie.csv`.
  - PMIDs: 41152065, 41091224, 40866158, 40825527, 40707237, 40695666, 40645839, 40598875, 40393844, 40263055.
- [x] PAIN-MA-192 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:28:46Z | Done: 2026-12-26T16:41:41Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-192/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 280k tokens in all. Eight sources are abstract only (none in PMC); the two
    J Prosthodont Res network meta-analyses 39284729 and 39756891 were read from their CC BY-NC
    full texts on J-STAGE.
  - Four sources stay without relation: 39764930 (no estimates), 39473029 (no estimates),
    39290041 (no intervals or exact P values) and 39286939 (ranking only).
  - Claude Code review, 5 rows set to uncertain: two COMT rs165774 rows of 40107000 (control
    group not stated); the TENS-versus-placebo pain row and two analgesic rows of 39284729
    (indirect estimates that the authors present "only as references"). Six were uncertain at
    drafting: four analgesic rows of 39284729 with SMD above 3, the clicking row of 39893122
    (comparator not stated) and the ear-symptom row of 39543916 (within-group change).
  - Deferred with reasons: the 12-month values of 39756891 (the text attributes to saline
    comparisons that the league-table figures give against hyaluronic acid, and the abstract's
    long-term values appear nowhere else); two pain cells of 39284729 where text and Table 1
    disagree; its 28 non-significant head-to-head cells. The group-b deferral reasons first said
    Unpaywall found no open copy; Unpaywall returned no record, and the reasons were corrected.
  - Admitted 36 of 36 under the ingestion lock, after a demo backup (`hyphagraph-20261226T163917Z-pre-pain-ma-192.dump`) and a clean
    rolled-back preview at the first attempt. Read back 36: 20 neutral, 11 uncertain,
    4 supporting, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (18); analgesic -> analgesics (7); massage ->
    massage-therapy (2); cognitive-behavioral-therapy -> cognitive-behavioural-therapy (1). New
    slugs to watch: comt-rs165774, otologic-symptoms, self-exercise,
    arthrocentesis-with-occlusal-splint.
  - Corpus after: 18,680 active relations, 1,234 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-192/verifie.csv`.
  - PMIDs: 40107000, 39893122, 39764930, 39756891, 39543916, 39473029, 39400257, 39290041, 39286939, 39284729.
- [x] PAIN-MA-193 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:28:52Z | Done: 2026-12-26T16:37:14Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-193/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 220k tokens in all. All ten sources are abstract only (Europe PMC lists
    none as open access; ScienceDirect returned a bot check for 38943858).
  - Three sources stay without relation: 38943858 (its row was dropped, see below), 38616535 (no
    estimates) and 38461514 (significance stated without estimates).
  - Claude Code review, 1 row dropped: the pooled gene-polymorphism odds ratio of 38943858 (no
    gene, variant or genetic model named, so the exposure is not an identifiable entity). Two
    were uncertain at drafting: the high-intensity laser rows of 39112804 (comparator not named).
    The glucosamine rows of 38867545 rest on exact P values without intervals.
  - Drafters' deferrals accepted: estimates without interval; rankings; per-study ranges;
    appraisal statements; narrative.
  - Admitted 20 of 20 under the ingestion lock, after a demo backup (`hyphagraph-20261226T163459Z-pre-pain-ma-193.dump`) and a clean
    rolled-back preview at the first attempt. Read back 20: 16 supporting, 2 neutral,
    2 uncertain.
  - Entity resolution: pain-intensity -> pain (9). New slugs to watch:
    high-intensity-laser-therapy,
    arthrocentesis-with-platelet-rich-plasma-or-platelet-rich-fibrin,
    deep-learning-temporomandibular-disorder-diagnosis, cervical-rehabilitation-interventions,
    cervical-manual-therapy-with-or-without-neck-exercise.
  - Corpus after: 18,644 active relations, 1,240 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-193/verifie.csv`.
  - PMIDs: 39112804, 39097521, 39007230, 38943858, 38867545, 38757865, 38648000, 38616535, 38461514, 38454576.
- [x] PAIN-MA-194 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:33:57Z | Done: 2026-12-26T16:45:59Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-194/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 260k tokens in all. Nine sources are abstract only (none in PMC; Wiley,
    IJOMS and bmj.com links returned bot checks); the BMJ network meta-analysis 38101924 was read
    from its CC BY-NC published version in the Geneva repository (archive-ouverte.unige.ch).
  - Four sources stay without relation: 38395688 (directions only), 37517977 (its rows were
    dropped, see below), 37802670 and 37635375 (no estimates).
  - Claude Code review, 12 rows set to uncertain and 2 dropped. Uncertain: the 12 rows of
    38101924 (a second erratum, PMID 42951279, could not be read). Dropped: the two discopexy
    rows of 37517977 ("ranged from 15.5 to 41.6 mm" may be extremes across studies; before
    versus after surgery without interval). Six were uncertain at drafting: the LightGBM
    accuracy row of 38430334 (identical sensitivity and specificity), two laser-acupuncture rows
    of 38374226 (SMD above 3, signs against the wording, comparator not stated; likely overlap
    with 38648000, PAIN-MA-193) and three botulinum-toxin rows of 38151884.
  - Drafters' deferrals accepted: estimates without interval; rankings; figure values with lost
    minus signs; low-certainty rows; per-study ranges; narrative.
  - Admitted 25 of 25 under the ingestion lock, after a demo backup (`hyphagraph-20261226T164427Z-pre-pain-ma-194.dump`) and a clean
    rolled-back preview at the first attempt. Read back 25: 18 uncertain, 7 supporting.
  - Entity resolution: pain-intensity -> pain (12); cognitive-behavioral-therapy ->
    cognitive-behavioural-therapy (1); usual-care -> treatment-as-usual (1). New slugs to watch:
    three machine-learning diagnosis slugs, masseter-muscle-electrical-activity, occlusal-force,
    temporomandibular-joint-prosthesis-survival, chronic-temporomandibular-disorder,
    cognitive-behavioral-therapy-augmented-with-biofeedback-or-relaxation,
    therapist-assisted-jaw-mobilization (beside temporomandibular-joint-mobilization),
    manual-trigger-point-therapy, supervised-postural-exercise, three supervised jaw-exercise
    slugs, manipulation-therapy-temporomandibular.
  - Corpus after: 18,728 active relations, 1,222 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-194/verifie.csv`.
  - PMIDs: 38430334, 38395688, 38374226, 38151884, 38101924, 38071499, 37802670, 37743593, 37635375, 37517977.
- [x] PAIN-MA-195 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:34:01Z | Done: 2026-12-26T16:44:32Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-195/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 245k tokens in all. Nine sources are abstract only (none in PMC; Wiley's
    free links returned bot checks, nature.com and Springer returned 503); 37286515 was read from
    the CC BY-NC full text on J-STAGE.
  - Four sources stay without relation: 37199992 (no estimates), 37162279 (crude proportions
    without a pooled ratio), 37078711 (significance stated without estimates) and 37076407
    (accuracy without intervals).
  - Claude Code review, 3 rows set to uncertain: the bruxism rows of 37474733 (its "both types"
    estimate lies outside its own interval and all odds-ratio intervals are symmetric on the
    linear scale). Four were uncertain at drafting: the within-arm changes of 37286515.
  - Drafters' deferrals accepted: crude proportions; estimates without interval or outside their
    interval; baseline checks; narrative.
  - Admitted 23 of 23 under the ingestion lock, after a demo backup (`hyphagraph-20261226T164305Z-pre-pain-ma-195.dump`) and a clean
    rolled-back preview at the first attempt. Read back 23: 11 supporting, 7 uncertain,
    5 neutral.
  - Entity resolution: pain-intensity -> pain (4); oral-health-related-quality-of-life ->
    health-related-quality-of-life (1; OHIP-14 stays in the row's measure). New slugs to watch:
    awake-bruxism, sleep-bruxism, temporomandibular-disorder-symptoms,
    temporomandibular-joint-inflammatory-disorders, stabilisation-splint-plus-physiotherapy,
    physiotherapy-manual-therapy-and-counseling, pregnancy.
  - Corpus after: 18,703 active relations, 1,228 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-195/verifie.csv`.
  - PMIDs: 37474733, 37329463, 37300526, 37286515, 37199992, 37162279, 37078711, 37076407, 37021601, 36997006.
- [x] PAIN-MA-196 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:41:57Z | Done: 2026-12-26T16:51:21Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-196/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 260k tokens in all. Nine sources are abstract only (none in PMC; the CC BY
    publisher page of 35752530 returned a bot check); 36263523 was read from its accepted
    manuscript (CC BY-NC-ND, Universidad de Jaén repository), not the SAGE version of record.
  - Four sources stay without relation: 36263978 (no estimates), 35986738 (no estimates),
    35811261 (no intervals) and 35803786 (rankings only).
  - Claude Code review, 16 rows set to uncertain: the 14 rows of 36263523 whose values appear only
    in the accepted manuscript (its abstract already labels one shared estimate differently), and
    the two arthroplasty mouth-opening rows of 35906111 (the same abstract prints a recurrence
    estimate outside its interval, risk differences in mm and odds ratios below 1 described as
    higher odds). Three were uncertain at drafting: the rehabilitative-intervention row of
    36148997 and the dermis-fat and reankylosis rows of 35906111.
  - The total-joint-replacement complication rates of 36494246 differ from those of 40263055
    (PAIN-MA-191; facial nerve 7.8% versus 24.1%); both stay visible.
  - Drafters' deferrals accepted: estimates without interval or outside their interval;
    manuscript-abstract conflicts; rankings; appraisal statements; narrative.
  - Admitted 36 of 36 under the ingestion lock, after a demo backup (`hyphagraph-20261226T164926Z-pre-pain-ma-196.dump`) and a clean
    rolled-back preview at the first attempt. Read back 36: 19 uncertain, 14 supporting,
    3 neutral.
  - Entity resolution: pain-intensity -> pain (8). New slugs to watch:
    facial-nerve-paresis-or-paralysis, sensory-alterations, heterotopic-bone-formation,
    exercise-therapy-plus-splints, exercise-therapy-plus-counselling-education,
    exercise-therapy-plus-co-intervention, temporomandibular-joint-prosthesis (beside
    total-alloplastic-temporomandibular-joint-replacement), two history-of-condylar-fracture
    slugs, dermis-fat-graft-interpositional-arthroplasty.
  - Corpus after: 18,764 active relations, 1,216 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-196/verifie.csv`.
  - PMIDs: 36732095, 36494246, 36263978, 36263523, 36148997, 35986738, 35906111, 35811261, 35803786, 35752530.
- [x] PAIN-MA-197 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:42:04Z | Done: 2026-12-26T16:53:10Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-197/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 300k tokens in all. Eight sources are abstract only (none in PMC; jospt.org,
    ScienceDirect and SAGE returned bot checks, including the open pages of 42002161 and
    41643247); 41005108 and 40763906 were read from repository PDFs (Vigo, CC BY; Cádiz,
    CC BY-NC-ND).
  - One source stays without relation: 41823894 (no estimates).
  - Claude Code review, 2 rows set to uncertain: the muscle-fitness row of 42002161 (lower bound
    printed as -0.00) and the perceived-change row of 40763906 (a negative effect is said to
    favour the intervention, yet the main instrument scores higher as better). Ten were uncertain
    at drafting: the eight TCM network rows of 42105098 (reference node not named; two SMDs above
    3) and the two diaphragm rows of 41662208 (comparator not stated).
  - Drafters' deferrals accepted: estimates without interval; rankings; sensitivity analyses;
    the all-studies quality-of-life result of 40763906 (text and Table 3 disagree on whether its
    interval crosses 0); per-review rows of the umbrella review; narrative.
  - Admitted 45 of 45 under the ingestion lock, after a demo backup (`hyphagraph-20261226T165117Z-pre-pain-ma-197.dump`) and a clean
    rolled-back preview at the first attempt. Read back 45: 24 supporting, 12 uncertain,
    9 neutral.
  - Entity resolution: pain-intensity -> pain (16); traditional-chinese-exercises ->
    traditional-chinese-exercise (1). New slugs to watch: muscle-fitness,
    diaphragm-focused-interventions, cognitive-functional-therapy-plus-biofeedback,
    pain-neuroscience-education-plus-exercise, multidisciplinary-intervention-including-exercise
    (beside multidisciplinary-treatment), stress, perceived-change.
  - Corpus after: 18,809 active relations, 1,207 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-197/verifie.csv`.
  - PMIDs: 42105098, 42002161, 41823894, 41662208, 41643247, 41476427, 41275581, 41005108, 40965964, 40763906.
- [x] PAIN-MA-198 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:48:32Z | Done: 2026-12-26T17:09:22Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-198/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 320k tokens in all. Nine sources are abstract only (none in PMC; Pure,
    jpain.org, ScienceDirect, BMJ and LWW pages returned bot checks); 40311262 was read from its
    accepted manuscript in the Ghent repository, not the version of record.
  - Four sources stay without relation: 40739731 (rankings and SMDs without interval), 40403861
    (ALE regions without statistics), 40101974 (no estimates) and 39812312 (GWAS loci without
    effect estimates).
  - Claude Code review, 16 rows set to uncertain: the eight long-term rows of 40449512 (comparator
    mixes placebo, adjuvant, no intervention and usual care), the five cognition rows of 40562264
    judged as worse performance (orientation taken from the authors' wording; the same abstract
    prints an attention estimate far from its interval's midpoint), the long-term disability row
    of 40266700 (interval includes 0, yet the conclusion calls it clinically relevant) and two
    cupping-variant rows of 40127849 (interval errors elsewhere in the same abstract). Thirteen
    were uncertain at drafting: the nine within-group muscle-structure rows of 40311262 (values
    read from rendered figures), the two basivertebral-nerve rows of 40229490 (single-arm
    baselines pooled as controls) and two cupping rows (direction not stated).
  - Drafters' deferrals accepted: estimates without interval or outside their interval; rankings;
    single-study subgroups; GWAS loci; narrative.
  - Admitted 34 of 34 under the ingestion lock, after a demo backup (`hyphagraph-20261226T170429Z-pre-pain-ma-198.dump`) and a clean
    rolled-back preview at the first attempt. Read back 34: 29 uncertain, 5 neutral.
  - Entity resolution: pain-intensity -> pain (9); cognitive-behavioral-therapy ->
    cognitive-behavioural-therapy (2). New slugs to watch: global-cognition (beside
    cognitive-function), memory, perception, multifidus-muscle-thickness,
    quadratus-lumborum-cross-sectional-area,
    motor-control-stabilization-lumbar-strengthening-exercise, individual-patient-education,
    basivertebral-and-sinuvertebral-nerve-radiofrequency-ablation,
    minimum-negative-pressure-cupping-therapy, air-circulating-cupping-therapy.
  - Corpus after: 18,843 active relations, 1,201 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-198/verifie.csv`.
  - PMIDs: 40739731, 40562264, 40449512, 40403861, 40311262, 40266700, 40229490, 40127849, 40101974, 39812312.
- [x] PAIN-MA-199 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T16:48:36Z | Done: 2026-12-26T17:09:30Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-199/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 300k tokens in all. Nine sources are abstract only (none in PMC;
    tandfonline, ScienceDirect, Wiley, LWW and jospt.org pages and two repositories returned bot
    checks); 39688822 was read from the free version of record on painphysicianjournal.com.
  - One source stays without relation: 38307195 (grey-matter directions without statistics).
  - Claude Code review, 11 rows set to uncertain: the eight controlled rows of 39688822 (the same
    article prints a 24-month pain interval crossing 0 with P = 0.009 and a single-arm interval
    that contradicts its P value), the 12-month disability row of 38876697 (upper bound at 0.00)
    and the medication and usual-care rows of the cupping review 38184285 (implausible d = 5.49
    in the same abstract; trials likely shared with 40127849, PAIN-MA-198). Thirty-two were
    uncertain at drafting: single-arm changes, unstated comparators, an SMD above 3 and an
    exercise-dose row without a reference node.
  - Drafters' deferrals accepted: estimates without interval or with an interval contradicting
    the P value; derived predictions; moderator tests; rankings; narrative.
  - Admitted 50 of 50 under the ingestion lock, after a demo backup (`hyphagraph-20261226T170656Z-pre-pain-ma-199.dump`) and a clean
    rolled-back preview at the first attempt. Read back 50: 43 uncertain, 7 neutral.
  - Entity resolution: pain-intensity -> pain (27); physical-health-related-quality-of-life ->
    physical-quality-of-life (1). New slugs to watch: medial-branch-stimulation (beside
    restorative-neurostimulation), physiotherapist-led-cognitive-behavioural-interventions,
    physical-interventions-targeting-pronated-feet, dry-cupping-therapy, wet-cupping-therapy,
    sensory-and-emotional-pain, digital-self-management-intervention.
  - Corpus after: 18,893 active relations, 1,192 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-199/verifie.csv`.
  - PMIDs: 39688822, 39453301, 39320283, 38876697, 38457134, 38433468, 38307195, 38184285, 38085630, 38071425.
- [x] PAIN-MA-200 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:00:59Z | Done: 2026-12-26T17:15:02Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-200/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 305k tokens in all. Eight sources are abstract only (none in PMC; LWW,
    jospt.org, tandfonline and a repository returned bot checks; the UNSW copies are submitted
    versions). 37140287 was read from the free version of record on europeanreview.org;
    36912214 from its accepted manuscript in the UEA repository.
  - Two sources stay without relation: 37942696 (no estimates) and 37104694 (P thresholds only).
  - Claude Code review, 16 rows set to uncertain: the mixed-exercise pain row of 37464184 (MD
    -50.33 on an unnamed scale; malformed interval in the same abstract), the four pain
    neuroscience education rows of 37395152 (estimates matched to arms by sentence order), the
    three odds-ratio rows of 37140287 (each pool mixes discography, saline, lidocaine and
    non-Modic comparators that the scrambled Table I does not resolve) and the eight Pilates rows
    of 36912214 (values only in the accepted manuscript). Three were uncertain at drafting.
  - Correction during review: my first note wrongly said the serious-adverse-event row of
    37140287 should not read as contradicting; the brief codes a non-significant harm result as
    contradicts. The note was fixed and the batch re-merged and re-validated before admission.
  - Drafters' deferrals accepted: estimates without interval or outside their interval; the
    self-assessed improvement odds ratio of 37140287 (abstract and Results disagree on the
    comparison); unnamed outcomes; per-study rows; narrative.
  - Admitted 26 of 26 under the ingestion lock, after a demo backup (`hyphagraph-20261226T171307Z-pre-pain-ma-200.dump`) and a clean
    rolled-back preview at the first attempt. Read back 26: 19 uncertain, 4 supporting,
    3 neutral.
  - Entity resolution: pain-intensity -> pain (12); serious-adverse-events -> adverse-events (1;
    seriousness stays in the subgroup key); mixed-exercise -> combined-exercise (1). New slugs to
    watch: opioid-acetaminophen-combination, pain-neuroscience-education-plus-physiotherapy,
    chronic-low-back-pain-with-modic-type-1-changes, additional-care-for-chronic-low-back-pain.
  - Corpus after: 18,919 active relations, 1,184 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-200/verifie.csv`.
  - PMIDs: 37942696, 37464184, 37432388, 37395152, 37171950, 37161890, 37140287, 37104694, 36912214, 36812100.
- [x] PAIN-MA-201 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:01:10Z | Done: 2026-12-26T17:16:50Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-201/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 340k tokens in all. Five sources are abstract only (none in PMC; jospt.org,
    Wiley, jpain.org and ScienceDirect returned bot checks). Four were read as versions of record:
    36504248 (Porto repository, labelled submitted version by Unpaywall), 36076626 (Ovid open
    page), 35879124 (the JMPT site, rendered by the sub-agent in the built-in browser without
    login or bot check; later sub-agents are told not to use the browser) and 35633383 (Aarhus
    repository, CC BY).
  - One source stays without relation: 36076626 (activation foci without a control contrast).
  - Claude Code review, 24 rows set to uncertain: the seven PCBI rows of 36565010 (follow-up and
    function instrument not defined), the pain row of 36805590 (comparator not restated), the
    three favourable motor-control rows of 35879124 (text and Table 2 disagree on the
    transversus abdominis results), the five individualized-exercise rows of 35914641 (an
    off-centre and a duplicated estimate in the same abstract), both MBSR rows of 35779457 (the
    abstract calls the 6-month result significant although its interval crosses 0) and the six
    spinal manipulation rows of 35633383 (other estimates in the article are off-centre or
    contradict the text).
  - Drafters' deferrals accepted: the tanezumab RMDQ result of 36542785 (interval and P value
    inconsistent); estimates outside or off-centre in their interval; text-table conflicts;
    composites; sensitivity analyses; moderators; narrative.
  - Admitted 38 of 38 under the ingestion lock, after a demo backup (`hyphagraph-20261226T171456Z-pre-pain-ma-201.dump`) and a clean
    rolled-back preview at the first attempt. Read back 38: 24 uncertain, 8 supporting,
    4 neutral, 2 contradicting (tanezumab adverse events versus placebo).
  - Entity resolution: pain-intensity -> pain (15); spinal-manipulative-therapy ->
    spinal-manipulation (6); serious-adverse-events -> adverse-events (1). New slugs to watch:
    sleep (beside sleep-quality), trunk-focused-exercise-program,
    low-dosed-primary-care-biopsychosocial-intervention, delayed-memory, individualized-exercise,
    internal-oblique-muscle-thickness, external-oblique-muscle-thickness.
  - Corpus after: 18,957 active relations, 1,175 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-201/verifie.csv`.
  - PMIDs: 36805590, 36645193, 36565010, 36542785, 36504248, 36076626, 35914641, 35879124, 35779457, 35633383.
- [x] PAIN-MA-202 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:13:55Z | Done: 2026-12-26T17:27:28Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-202/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 350k tokens in all. Eight sources are abstract only (none in PMC;
    ScienceDirect, gastrojournal.org, tandfonline and a repository returned bot checks).
    41453098 was read as the version of record on jgld.ro; 41077057 from its accepted manuscript
    in the White Rose repository.
  - Three sources stay without relation: 41604554 (point estimates without interval), 41453098
    (network estimates only in figure images) and 40929652 (SUCRA only).
  - Claude Code review, 31 rows set to uncertain: the three favourable FMT rows of 42162772
    (per-protocol and study-feature subgroups while ITT is not significant), the GI-infection
    antibiotic row of 41860116 (sensitivity analysis), the two moxibustion rows of 41707883
    (orientation inferred), the 18 rows of 41077057 whose values appear only in the accepted
    manuscript, and the seven tenapanor rows of 41342330 (an abdominal-pain estimate that does
    not fit its interval in the same abstract). The 15 abstract-confirmed rows of 41077057 keep
    their polarity.
  - Correction during review: my first check flagged all 33 rows of 41077057 as manuscript-only,
    because the abstract prints decimals with a middle dot; after normalising, 18 were. The batch
    was re-merged and re-validated before admission.
  - Drafters' deferrals accepted: estimates without interval or not fitting it; figure-only
    network estimates; rankings; ranges across studies; narrative.
  - Admitted 54 of 54 under the ingestion lock, after a demo backup (`hyphagraph-20261226T172509Z-pre-pain-ma-202.dump`) and a clean
    rolled-back preview at the first attempt. Read back 54: 32 uncertain, 20 supporting,
    1 neutral, 1 contradicting.
  - Entity resolution: cognitive-behavioral-therapy -> cognitive-behavioural-therapy (3). New
    slugs to watch: hypnotherapy (beside gut-directed-hypnotherapy), abdominal-cramping,
    abdominal-discomfort, abdominal-fullness, natural-fruits, inulin-based-composite-foods and
    eleven behavioural-therapy network nodes of 41077057 (for example
    minimal-contact-disease-self-management, digital-gut-directed-hypnotherapy, stress-management).
  - Corpus after: 19,037 active relations, 1,161 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-202/verifie.csv`.
  - PMIDs: 42162772, 41860116, 41707883, 41604554, 41453098, 41401051, 41342330, 41217200, 41077057, 40929652.
- [x] PAIN-MA-203 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:13:59Z | Done: 2026-12-26T17:23:59Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-203/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 280k tokens in all. Nine sources are abstract only (none in PMC;
    tandfonline returned a bot check; a Research Square preprint was not used); 39854263 was read
    from the free version of record on advances.umw.edu.pl.
  - Three sources stay without relation: 40715773 (no estimates), 39998756 (its only row was
    dropped, see below) and 39576289 (no estimates).
  - Claude Code review, 9 rows set to uncertain and 1 dropped. Dropped: the sham-moxibustion row
    of 39998756 (MD -260 on a 0-500 scale with no stated reference arm). Uncertain: the two
    delivery-subgroup rows and the pain row of the hypnotherapy review 40179285, the four vitamin D
    rows of 39854263 (adverse events pooled as fewer with vitamin D, I2 and chi2 disagree, trials
    likely shared with 39235428) and the two favourable low-FODMAP plus gluten-free rows of
    39407084 (off-centre interval and negative risk ratios in the same abstract). Eight were
    uncertain at drafting.
  - Drafters' deferrals accepted: estimates without interval or off-centre; significance claims
    contradicted by the interval; negative ratios; vote counts; narrative.
  - Admitted 26 of 26 under the ingestion lock, after a demo backup (`hyphagraph-20261226T172158Z-pre-pain-ma-203.dump`) and a clean
    rolled-back preview at the first attempt. Read back 26: 17 uncertain, 6 neutral,
    3 supporting.
  - Entity resolution: serum-25-hydroxyvitamin-d -> item-25-hydroxyvitamin-d (2);
    gastrointestinal-symptoms -> gastrointestinal-issues (2). New slugs to watch:
    probiotics-plus-trimebutine, compound-lactobacillus-plus-trimebutine,
    low-fodmap-plus-gluten-free-diet.
  - Corpus after: 18,983 active relations, 1,168 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-203/verifie.csv`.
  - PMIDs: 40735813, 40715773, 40358469, 40179285, 39998756, 39854263, 39780334, 39576289, 39407084, 39235428.
- [x] PAIN-MA-204 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:25:08Z | Done: 2026-12-26T17:39:30Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-204/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 290k tokens in all. Seven sources are abstract only (none in PMC;
    ScienceDirect returned a 403). 38777133 (King's College repository) and 38754307 (ARBOR,
    CC BY) were read as versions of record; 39013599 from its accepted manuscript (White Rose).
  - One source stays without relation: 38199885 (no estimates).
  - Claude Code review, 57 rows set to uncertain: the 27 rows of 39013599 whose point estimates
    appear only in the accepted manuscript (the published abstract prints point estimates
    without intervals; the 17 rows whose point estimate it prints keep their polarity), the
    favourable network rows of 38777133 (trials likely shared with 41077057, PAIN-MA-202, same
    group), two favourable low-FODMAP rows of 38754307 (its abstract contradicts two other
    estimates), the rows of 38711328 and 38661391 (comparator not stated), five probiotic rows of
    38479936 (a text-estimate contradiction in the same abstract; study-feature subgroups) and
    five post-COVID rows of 38047738 (labels paired to values by order).
  - Correction during review: my first check flagged all 44 rows of 39013599 because the abstract
    prints no intervals; the rule was narrowed to the point estimate and the batch re-merged and
    re-validated before admission.
  - Drafters' deferrals accepted: estimates without interval; abstract-estimate conflicts;
    sensitivity analyses; supplement-only results; narrative.
  - Admitted 84 of 84 under the ingestion lock, after a demo backup (`hyphagraph-20261226T173726Z-pre-pain-ma-204.dump`) and a clean
    rolled-back preview at the first attempt. Read back 84: 59 uncertain, 22 supporting,
    2 neutral, 1 contradicting.
  - Entity resolution: moderate-covid-19 -> covid-19 and severe-covid-19 -> covid-19 (1 each;
    the severity qualifier must be checked in those rows' scope); cognitive-behavioral-therapy ->
    cognitive-behavioural-therapy (2). New slugs to watch: post-infection-functional-dyspepsia,
    pathogen-infection slugs (parasitic, proteobacteria, enterobacteriaceae, campylobacter),
    diarrhea-duration-over-3-weeks, hospitalization, eight delivery-qualified brain-gut therapy
    slugs of 38777133, depression-or-anxiety, procalcitonin, mild-covid-19.
  - Corpus after: 19,142 active relations, 1,144 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-204/verifie.csv`.
  - PMIDs: 39013599, 38777133, 38754307, 38711328, 38661391, 38479936, 38253876, 38199885, 38199049, 38047738.
- [x] PAIN-MA-205 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:25:15Z | Done: 2026-12-26T17:33:10Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-205/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 230k tokens in all. Nine sources are abstract only (none in PMC; Wiley,
    tandfonline and a repository returned bot checks); 36573039 was read as the version of
    record in the Aalborg repository (CC BY).
  - Two sources stay without relation: 37328079 (rankings only) and 36649166 (both pooled
    estimates lie outside or contradict their intervals).
  - Claude Code review, 8 rows set to uncertain: the two psychological-treatment rows of 37341454
    (meta-regression effects adjusted for assessment duration), the prospective-cohort row of
    37038318 (a subset restriction while the all-studies odds ratios are not significant; cohorts
    likely overlap 38047738), the C4 and FGF19 rows of 36867517 (an estimate outside its interval
    in the same abstract) and three subgroup rows of 36573039 (overall estimate differs between
    text and figure legend). Three were uncertain at drafting.
  - Drafters' deferrals accepted: modelled predictive values; estimates without interval or
    outside it; the overall rectal-sensitivity estimate of 36573039 (text-figure conflict);
    rankings; moderators; narrative.
  - Admitted 21 of 21 under the ingestion lock, after a demo backup (`hyphagraph-20261226T173139Z-pre-pain-ma-205.dump`) and a clean
    rolled-back preview at the first attempt. Read back 21: 11 uncertain, 7 supporting,
    3 neutral.
  - Entity resolution: no merges. New slugs to watch: exposure-therapy,
    serum-7alpha-hydroxy-4-cholesten-3-one, serum-fibroblast-growth-factor-19,
    60g-fecal-microbiota-transplantation-via-duodenoscope.
  - Corpus after: 19,058 active relations, 1,153 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-205/verifie.csv`.
  - PMIDs: 37823411, 37341454, 37328079, 37068773, 37038318, 36867517, 36719820, 36656484, 36649166, 36573039.
- [x] PAIN-MA-206 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:37:25Z | Done: 2026-12-26T17:51:32Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-206/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 230k tokens in all. Nine sources are abstract only (none in PMC; OUP, a
    repository and ScienceDirect returned bot checks; a Research Square preprint was not used).
    40644616 was read as the version of record (Leiden University repository).
  - Six sources stay without relation: 41448991 (meta-regression slopes with bare P values),
    41165594 (ranges across studies), 41092313 (accuracy without intervals), 41084233 (bare P
    values), 41075136 (GWAS loci without effect estimates) and 40681097 (bare P values).
  - Claude Code review, 7 rows set to uncertain: the two AUC rows of 41553631 (diagnostic task and
    reference standard not stated), three favourable fixation rows of 40921017 (hospital-stay units
    not printed; a blood-loss difference of 1.52 implausible in the same abstract) and the two
    symptom-duration subgroup rows of 40644616 (text and Table 2 disagree on several ratios).
  - Drafters' deferrals accepted: bare P values, ranges, estimates without interval, text-table
    conflicts, GWAS loci, narrative.
  - Admitted 15 of 15 under the ingestion lock, after a demo backup (`hyphagraph-20261226T174641Z-pre-pain-ma-206.dump`) and a clean
    rolled-back preview at the first attempt. Read back 15: 8 uncertain, 7 neutral.
  - Entity resolution: length-of-hospital-stay -> hospital-length-of-stay (1). New slugs to watch:
    mri-based-machine-learning-models, x-ray-deep-learning-models,
    minimally-invasive-spinal-fixation (may overlap percutaneous-posterior-fixation),
    tnf-inhibitor-biosimilars, shorter-symptom-duration.
  - Corpus after: 19,157 active relations, 1,140 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-206/verifie.csv`.
  - PMIDs: 41553631, 41448991, 41165594, 41092313, 41084233, 41075136, 40921017, 40681097, 40644616, 40418343.
- [x] PAIN-MA-207 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:37:30Z | Done: 2026-12-26T17:54:38Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-207/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 210k tokens in all. All ten sources are abstract only (none in PMC; the
    open PDF of 38942347 returned a bot check).
  - Four sources stay without relation: 40010328 (rankings only), 39951225 (proportions without
    interval), 39388256 and 38874670 (no estimates).
  - Claude Code review, 6 rows set to uncertain: the placebo and adalimumab malignancy rows of
    39625246 (time point inferred from the preceding sentence) and the four upadacitinib rows of
    39162272 (the same SELECT-AXIS trials underlie upadacitinib rows admitted in PAIN-MA-99).
  - Drafters' deferrals accepted: rankings, vote counts, proportions without interval, unclear
    comparisons (the ASIA odds ratio of 40234285), narrative.
  - Admitted 25 of 25 under the ingestion lock, after a demo backup (`hyphagraph-20261226T174958Z-pre-pain-ma-207.dump`) and a clean
    rolled-back preview at the first attempt. Read back 25: 13 supporting, 8 uncertain,
    3 neutral, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (1, the December merge), parkinson-disease ->
    parkinsons-disease (1). New slugs to watch: circulating-sclerostin (next to serum-sclerostin),
    thoracic-level-fixation-and-decompression, neurodegenerative-diseases.
  - Corpus after: 19,182 active relations, 1,134 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-207/verifie.csv`.
  - PMIDs: 40389051, 40234285, 40010328, 39951225, 39625246, 39447692, 39388256, 39162272, 38942347, 38874670.
- [x] PAIN-MA-208 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:50:00Z | Done: 2026-12-26T18:03:54Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-208/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 240k tokens in all. Nine sources are abstract only (none in PMC; an
    accepted manuscript on ScienceDirect returned a 403). 38116697 was read as the version of
    record (King's College London repository, CC BY).
  - Three sources stay without relation: 38824212 (single-group utility values), 37814094 and
    36738959 (no estimates).
  - Claude Code review, 11 rows set to uncertain: the six sex and age rows of 38317498 (female odds
    ratio interval symmetric on the linear scale; age cut-offs and contrasts not stated), the
    12-16-week TNF-inhibitor SPARCC row of 38158505 (bound printed "- 2, 34"), the anti-IL-17
    uveitis row of 38116697 (significant only in the main analysis) and the three Duhuo Jisheng
    rows of 36809734 (six other estimates in the same abstract lie outside their intervals).
  - Drafters' deferrals accepted: single-group values, subgroup-difference tests, estimates outside
    their intervals, no estimates, narrative.
  - Admitted 35 of 35 under the ingestion lock, after a demo backup (`hyphagraph-20261226T180203Z-pre-pain-ma-208.dump`) and a clean
    rolled-back preview at the first attempt. Read back 35: 15 uncertain, 15 supporting,
    4 contradicting, 1 neutral. Entity resolution merged nothing.
  - New slugs to watch: cancer and seven cancer types, younger-age (also in
    `subgroup.condition.age`), hdl-cholesterol, duhuo-jisheng-decoction-plus-western-medicine,
    thoracic-mobility (kept apart from chest-expansion).
  - Corpus after: 19,217 active relations, 1,127 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-208/verifie.csv`.
  - PMIDs: 38830028, 38824212, 38317498, 38158505, 38116697, 38042364, 37814094, 36826790, 36809734, 36738959.
- [x] PAIN-MA-209 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T17:50:10Z | Done: 2026-12-26T18:05:43Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-209/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 240k tokens in all. Seven sources are abstract only; 40153322, 40153319
    (publisher PDFs) and 38447702 (University of Zaragoza repository) were read as versions of record.
  - Two sources stay without relation: 42776321 (trial-registration counts) and 39004771 (group SMDs
    with no between-group test).
  - Claude Code review, 11 rows set to uncertain: every favourable COMT row of 40153322 (Table II
    prints an allele odds ratio outside its interval; the text denies a significant row), the
    original-data subgroup of 40153319, the aquatic-exercise anxiety row of 39799663, the two
    favourable rows of 39451074 (interventions pooled; an SMD of -3.01 in the same abstract) and the
    two favourable ERP rows of 38447702 (bounds near the null; malformed coefficient nearby).
  - Admitted 44 of 44 under the ingestion lock, after a demo backup (`hyphagraph-20261226T180348Z-pre-pain-ma-209.dump`) and a clean
    rolled-back preview at the first attempt. Read back 44: 23 neutral, 16 uncertain, 5 supporting.
  - Entity resolution: pain-intensity -> pain (1), sleep-disturbance -> sleep-disturbances (2),
    cognitive-behavioral-therapy -> cognitive-behavioural-therapy (1), usual-care ->
    treatment-as-usual (1). New slugs to watch: mindfulness-based-therapy, education-therapy,
    fibromyalgia-treatments, circulating-insulin-like-growth-factor-1, ERP component slugs.
  - Corpus after: 19,261 active relations, 1,119 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-209/verifie.csv`.
  - PMIDs: 42776321, 40153322, 40153319, 39799663, 39451074, 39225326, 39051168, 39004771, 38447702, 38387108.
- [x] PAIN-MA-210 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T18:02:03Z | Done: 2026-12-26T20:23:34Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-210/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 215k tokens in all. Nine sources are abstract only (none in PMC;
    ScienceDirect returned bot pages; a Lirias CAPTCHA and an Anubis check were not passed).
    38244445 was read as the version of record (University of Zaragoza repository).
  - Three sources stay without relation: 38382420, 37535560 and 37460329 (no estimates).
  - Claude Code review, 11 rows set to uncertain: three home-based exercise rows of 37909314 (SMDs
    without intervals; sign coding differs between comparisons), four traditional Chinese exercise
    rows of 37813823 (control group not specified), the favourable sleep rows of the umbrella
    review 37229847 (primary trials overlap admitted reviews) and the dropout prevalence of 37331421
    (trim-and-fill adjusted). 38244445 reports within-group changes only (already uncertain).
  - Drafters' deferrals accepted: estimates off their interval midpoints, duplicated subgroup
    values, threshold P values, single-group means, narrative.
  - Admitted 23 of 23 under the ingestion lock, after a demo backup (`hyphagraph-20261226T202216Z-pre-pain-ma-210.dump`) and a clean
    rolled-back preview at the first attempt. Read back 23: 19 uncertain, 3 neutral, 1 supporting.
  - Entity resolution: traditional-chinese-exercises -> traditional-chinese-exercise (7) and
    home-based-exercise-program -> exercise (2). The second loses the home-based qualifier from the
    agent of the two 37909314 rows versus no exercise (it survives only in the population text and
    no `subgroup.*` key carries it): added to PAIN-MA-221. New slugs to watch:
    pro-inflammatory-biomarkers, center-based-exercise, combined-exercise, sedentary-behaviour.
  - Corpus after: 19,284 active relations, 1,112 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-210/verifie.csv`.
  - PMIDs: 38382420, 38244445, 38211633, 37909314, 37813823, 37535560, 37460329, 37331421, 37229847, 37211677.
- [x] PAIN-MA-211 Review 10 other-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:22:15Z | Done: 2026-12-26T20:28:36Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-211/BRIEF.md` (mixed brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 235k tokens in all. Eight sources are
    abstract only (none in PMC; ScienceDirect, Bristol, SSRN and a Cloudflare-protected repository
    answered 403 or a challenge). 42543134 (ETH repository) and 41201237 (publisher PDF) were read
    as versions of record.
  - Five sources stay without relation: 42612723 (model-validation results), 41354355 (classifier
    accuracy without interval), 41139434 (an odds ratio far from its interval midpoint; merged
    comparators), 41048178 (mean differences without interval) and 40145613 (prevalences without
    interval; a vote count).
  - Claude Code review, 13 rows set to uncertain: the favourable outcome-level rows of 42543134 (the
    authors harmonised effect direction, not checkable per outcome; domain-level rows keep their
    polarity) and the favourable adjuvant rows of 42202873 (SMDs of 2.1 to 3.1 in the same abstract).
  - Drafters' deferrals accepted: model comparisons, crude counts, restriction analyses, Table 2
    cells of 42543134 split by PDF extraction (could be added from the PDF), estimates off their
    interval midpoints, narrative.
  - Admitted 46 of 46 under the ingestion lock, after a demo backup (`hyphagraph-20261226T202723Z-pre-pain-ma-211.dump`) and a clean
    rolled-back preview at the first attempt. Read back 46: 20 supporting, 14 uncertain, 12 neutral.
  - Entity resolution: pain-intensity -> pain (2). New slugs to watch: musculoskeletal-pain, five
    domain slugs (psychological-, sensory-, motor-, brain-, tissue-measures), knee-osteoarthritis,
    hyaluronic-acid (next to intra-articular-hyaluronic-acid), bile-acid-sequestrants,
    revision-surgery, arthrocentesis-with-platelet-rich-fibrin-and-splint.
  - Corpus after: 19,356 active relations, 1,103 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-211/verifie.csv`.
  - PMIDs: 42612723, 42543134, 42202873, 42049179, 41354355, 41201237, 41139434, 41090475, 41048178, 40145613.
- [x] PAIN-MA-212 Review 10 other-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:22:17Z | Done: 2026-12-26T20:26:54Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-212/BRIEF.md` (mixed brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 205k tokens in all. All ten sources are
    abstract only (none in PMC; ScienceDirect, Taylor & Francis and the Erasmus repository returned
    bot checks).
  - Six sources stay without relation: 38631972 (estimates outside their intervals, comparators not
    stated), 38406841, 38064310, 37821655 and 37350485 (no estimates), 38198235 (shares without
    interval).
  - Claude Code review, 7 rows set to uncertain: the six favourable exposure rows of 38640992 (the
    abstract's conclusion contradicts three of its own intervals; effect measure and exposure
    contrast not stated) and the mouth-opening row of 38702202 (an SMD printed in mm; mostly
    observational studies). The six PRP versus hyaluronic acid rows of 37923134 kept as drafted.
  - Admitted 26 of 26 under the ingestion lock, after a demo backup (`hyphagraph-20261226T202546Z-pre-pain-ma-212.dump`) and a clean
    rolled-back preview at the first attempt. Read back 26: 18 neutral, 7 uncertain, 1 supporting.
  - Entity resolution: pain-intensity -> pain (3, the December merge; the timeframe stays in
    `subgroup.target.timeframe`). New slugs to watch: cadmium-exposure, lead-exposure.
  - Corpus after: 19,310 active relations, 1,108 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-212/verifie.csv`.
  - PMIDs: 39016670, 38702202, 38640992, 38631972, 38406841, 38198235, 38064310, 37923134, 37821655, 37350485.
- [x] PAIN-MA-213 Review 10 migraine sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:25:47Z | Done: 2026-12-26T20:31:44Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-213/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 240k tokens in all. Nine sources are abstract only (none in PMC; SAGE,
    Springer Nature and the Erasmus repository returned block pages). 40246358 was read as the
    version of record (Amsterdam UMC repository, CC BY).
  - Two sources stay without relation: 41329694 (estimates with threshold P values and no
    comparator) and 41232995 (placebo proportions without interval).
  - Claude Code review, 10 rows set to uncertain: the botulinum toxin, dropout and discontinuation
    rows of 42081823 (comparator implied by a preceding sentence), the nausea row of 42024209
    (p = 0.05) and the six MIDAS grade IV prevalence rows of 41105531 (values matched to frequency
    groups by a 'respectively' sentence).
  - Drafters' deferrals accepted: estimates without interval, text-interval contradictions (three
    rows of 40312780), descriptive pooled means, rankings, narrative.
  - Admitted 48 of 48 under the ingestion lock, after a demo backup (`hyphagraph-20261226T203011Z-pre-pain-ma-213.dump`) and a clean
    rolled-back preview at the first attempt. Read back 48: 26 uncertain, 15 supporting, 6 neutral,
    1 contradicting.
  - Entity resolution, the established December merges (every row keeps its measure in
    `outcome_measure`): monthly-migraine-days -> migraine (14), monthly-headache-days -> headache
    (2), headache-intensity / -frequency -> headache (3), abdominal-pain-frequency ->
    abdominal-pain (5), cognitive-behavioral-therapy -> cognitive-behavioural-therapy (2),
    physiotherapy -> physical-therapy (1). New slugs to watch: angiotensin-receptor-blockers,
    rimegepant, migraine-specific-quality-of-life, low- and high-frequency-episodic-migraine,
    migraine-disability-assessment-grade-iv, monthly-migraine-days-50-percent-response, buspirone.
  - Corpus after: 19,404 active relations, 1,095 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-213/verifie.csv`.
  - PMIDs: 42213459, 42081823, 42024209, 41721358, 41329694, 41232995, 41105531, 41026450, 40312780, 40246358.
- [x] PAIN-MA-214 Review 10 migraine sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:25:49Z | Done: 2026-12-26T20:32:44Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-214/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 240k tokens in all. Eight sources are abstract only (none in PMC; SAGE
    returned bot checks). 39506371 (Cambridge publisher PDF, corrected version) and 37735140 (IMR
    Press HTML) were read as versions of record.
  - One source stays without relation: 39982105 (descriptive rates by sex).
  - Claude Code review, 18 rows set to uncertain: the favourable Table 3 rows of the Canadian
    Headache Society guideline 39506371 (values assigned to columns by header order in flattened PDF
    text; its trials are those of admitted anti-CGRP reviews). Its contradicting adverse-event rows
    keep their polarity. Rows already uncertain from drafting: fatty-acid supplementation of
    39823374 (comparator not stated), topiramate RR 50 of 38910144, fremanezumab and erenumab of
    37278480, manual therapy headache days of 37735140 (SMD above 3).
  - Drafters' deferrals accepted: single-study rows, duplicate metrics (responder odds ratios),
    descriptive rates, rankings, narrative.
  - Admitted 47 of 47 under the ingestion lock, after a demo backup (`hyphagraph-20261226T203127Z-pre-pain-ma-214.dump`) and a clean
    rolled-back preview at the first attempt. Read back 47: 27 uncertain, 10 supporting,
    8 contradicting, 2 neutral.
  - Entity resolution, the established December merges (measure kept in `outcome_measure`):
    monthly-migraine-days -> migraine (10), headache-intensity / -frequency -> headache (3),
    monthly-headache-days -> headache (1). New slugs to watch: fatty-acid-supplementation,
    blood-pacap-levels, wearing-off-effect, raphe-nuclei-hypoechogenicity, fremanezumab-monthly and
    erenumab-140-mg (dose also in `subgroup.agent.dose`).
  - Corpus after: 19,451 active relations, 1,086 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-214/verifie.csv`.
  - PMIDs: 39982105, 39823374, 39506371, 38910144, 38659322, 38564060, 37735140, 37278480, 36924253, 36415025.
- [x] PAIN-MA-215 Review 10 chronic pelvic pain sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:30:10Z | Done: 2026-12-26T20:35:49Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-215/BRIEF.md` (no-PMC brief as in
    PAIN-MA-181), about 215k tokens in all. All ten sources are abstract only (none in PMC;
    Springer Nature, ScienceDirect, OUP and Wiley returned block pages).
  - Three sources stay without relation: 40787872 (network contrasts given only as P < 0.05),
    40169407 (no point estimate) and 38847290 (bare P values).
  - Claude Code review, 5 rows set to uncertain: the two favourable shockwave rows of 42275556 (sham
    and active comparators pooled), the two electroacupuncture rows of 40783857 (alone and combined
    arms pooled) and the satisfaction-rate row of 38979850 (outcome mapped to global response by
    assumption). Pre-post rows of 40205912 and 40910759 were already uncertain.
  - Drafters' deferrals accepted: subgroup-difference tests, meta-regression on data source, bare P
    values, unnamed factors, narrative.
  - Admitted 30 of 30 under the ingestion lock, after a demo backup (`hyphagraph-20261226T203434Z-pre-pain-ma-215.dump`) and a clean
    rolled-back preview at the first attempt. Read back 30: 16 supporting, 14 uncertain.
  - Entity resolution: pain-intensity -> pain (3). New slugs to watch: erectile-function,
    sacral-neuromodulation-conversion-to-permanent-implant, recurrent-urinary-tract-infection,
    recurrent-vulvovaginal-candidiasis, systemic-inflammation, allergy-or-atopy,
    monoclonal-antibody-therapies.
  - Corpus after: 19,481 active relations, 1,079 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-215/verifie.csv`.
  - PMIDs: 42370978, 42275556, 41874314, 40910759, 40787872, 40783857, 40205912, 40169407, 38979850, 38847290.
- [x] PAIN-MA-216 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:34:33Z | Done: 2026-12-26T20:41:35Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-216/BRIEF.md` (mixed brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all. Nine sources are
    abstract only (none in PMC; ScienceDirect, Wiley and two repositories returned 403 or a bot
    challenge). 37927223 was read as the version of record (Cambridge, CC BY).
  - Six sources stay without relation: 38970879, 38016575, 41504224, 42026257 (no estimates),
    37183395 (Mendelian randomization without estimates) and 37082791 (bare P values, rankings).
  - Claude Code review, 9 rows set to uncertain: the favourable moderator-subgroup rows of 37927223
    (CBT for ME/CFS; its Table 3 relative risks point the other way from the text; the three main
    effects keep their polarity) and the acceptance and commitment therapy fatigue row of 37270911
    (upper bound -0.01; cancer and fibromyalgia trials pooled).
  - Admitted 18 of 18 under the ingestion lock, after a demo backup (`hyphagraph-20261226T203932Z-pre-pain-ma-216.dump`) and a clean
    rolled-back preview at the first attempt. Read back 18: 10 uncertain, 7 supporting, 1 neutral.
  - Entity resolution: cognitive-behavioral-therapy -> cognitive-behavioural-therapy (12). New slugs
    to watch: meeting-physical-activity-recommendation, chronic-health-condition.
  - Corpus after: 19,499 active relations, 1,075 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-216/verifie.csv`.
  - PMIDs: 42026257, 41504224, 38970879, 38016575, 37927223, 37608090, 37270911, 37186016, 37183395, 37082791.
- [x] PAIN-MA-217 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:34:36Z | Done: 2026-12-26T20:41:36Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-217/BRIEF.md` (mixed brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all. Eight sources are
    abstract only (none in PMC; Springer, ScienceDirect and two repositories returned errors or bot
    checks). 36286762 was read as the version of record (Ter Arkh publisher PDF).
  - Three sources stay without relation: 37043967 (Hedges g without interval), 36943763 and
    36893318 (no estimates or inexact P).
  - Claude Code review, 6 rows set to uncertain: the acupuncture and spinal manipulation rows of
    36400393 (timeframe not stated) and the four regional prevalence rows of 36286762 (diagnostic
    criteria of the regional pools assumed). Exercise rows of 36369692 and resistance training rows
    of 36326999 were already uncertain (comparator not stated).
  - Admitted 25 of 25 under the ingestion lock, after a demo backup (`hyphagraph-20261226T204024Z-pre-pain-ma-217.dump`) and a clean
    rolled-back preview at the first attempt. Read back 25: 13 uncertain, 10 supporting, 2 neutral.
  - Entity resolution: pain-intensity -> pain (3). New slugs to watch: functional-capacity,
    ibs-symptom-severity (next to ibs-symptom-severity-score),
    combined-anterior-posterior-cervical-approach, ankylosing-spondylitis-cervical-fracture.
  - Corpus after: 19,524 active relations, 1,068 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-217/verifie.csv`.
  - PMIDs: 37043967, 36943763, 36893318, 36471652, 36400905, 36400393, 36369692, 36326999, 36286762, 36257872.
- [x] PAIN-MA-218 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:39:31Z | Done: 2026-12-26T20:46:47Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-218/BRIEF.md` (mixed brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the four favourable acupuncture rows of 36153458 (two other estimates in the abstract lie outside their intervals or contradict their P values) and the two alarm-symptom rows of 36168183 (pooled risk differences larger than the crude prevalence gaps the abstract prints). The catamenial pneumothorax recurrence of 36179536 and the laser vaporization rows of 36175684 are kept. 36219129 (narrative review) stays without relation.
  - group b: set to uncertain the 6-month arthrocentesis pain row of 36084892 (not stable on sensitivity analysis), the adverse-event row of 36068035 (fewer adverse events with the drug add-on than with surgery alone) and the two vitamin D receptor rows of 35999389 (other genetic-model contrasts in the abstract are mislabelled). 36098600 (narrative) and 36005834 (undefined measures) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC; Unpaywall closed or no record for all). Drafters' deferrals accepted: see disposition.csv (raw counts, estimates outside their intervals, mislabelled genetic contrasts, undefined measures, narrative). Retraction status of 36068035 checked in Europe PMC on 2026-12-26: none recorded.
  - Admitted 23 of 23 under the ingestion lock, after a demo backup (`hyphagraph-20261226T204349Z-pre-pain-ma-218.dump`) and a clean
    rolled-back preview at the first attempt. Read back 23: 13 uncertain, 5 supporting, 5 neutral.
  - Entity resolution: temporomandibular-disorders -> temporomandibular-disorder (5), pain-intensity -> pain (3). New slugs to watch: catamenial-pneumothorax, laser-vaporization, alarm-symptoms, drug-therapy-after-laparoscopic-surgery, vdr-bsmi-rs1544410, vdr-taqi-rs731236.
  - Corpus after: 19,547 active relations, 1,061 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-218/verifie.csv`.
  - PMIDs: 36219129, 36179536, 36175684, 36168183, 36153458, 36098600, 36084892, 36068035, 36005834, 35999389.
- [x] PAIN-MA-219 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:39:34Z | Done: 2026-12-26T20:46:48Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-219/BRIEF.md` (mixed brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the favourable Th17 and interleukin rows of 35960483 (SMDs of 3.5 to 7.7 elsewhere in the same abstract). The lupus row of 35915351 is kept. 35947146 (mean differences without interval), 35905901 (bare P values) and 35864762 (scoping review, version of record read; no pooled estimates) stay without relation.
  - group b: set to uncertain the two registry-cohort rows of 35777821 (the authors' own BSRBR-AS cohort, not a pooled estimate) and the postprandial distress and Americas prevalence rows of 35830045 (version of record, SciELO; intervals printed differently in abstract, text and table). Rows of 35848115 and 35796820 were already uncertain (comparator not named; reversed sign convention). 35798855 (no estimates) stays without relation; the Wageningen and VU copies of 35848115 returned 403.
  - Eight sources are abstract only (Europe PMC lists none in PMC; two copies returned 403). Drafters' deferrals accepted: see disposition.csv (estimates without interval, estimates off their interval midpoints, sensitivity analyses by design, bare P values, per-study narrative).
  - Admitted 29 of 29 under the ingestion lock, after a demo backup (`hyphagraph-20261226T204443Z-pre-pain-ma-219.dump`) and a clean
    rolled-back preview at the first attempt. Read back 29: 21 uncertain, 5 supporting, 2 neutral, 1 contradicting.
  - Entity resolution: none. New slugs to watch: th17-cell-proportion, interleukin-17, interleukin-21, children-and-adolescents, functional-constipation, postprandial-distress-syndrome, functional-gastrointestinal-disorders, complementary-and-alternative-medical-exercise.
  - Corpus after: 19,576 active relations, 1,055 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-219/verifie.csv`.
  - PMIDs: 35960483, 35947146, 35915351, 35905901, 35864762, 35848115, 35830045, 35798855, 35796820, 35777821.
- [x] PAIN-MA-220 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-181.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:39:35Z | Done: 2026-12-26T20:46:50Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-220/BRIEF.md` (mixed brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the supplement pain row of 35642461 (comparator not named; direction from wording), the two favourable rTMS rows of 35636518 (a subgroup estimate in the same abstract contradicts its P value; the APMR PDF returned a bot check) and the at-least-3-months subgroup of 35675616. 35718532 (rankings only) stays without relation.
  - group b: set to uncertain the favourable thalidomide rows of 35635651 (control treatment not described). The e-health rows of 35532971 are kept as neutral (the open repository file holds only the abstract and references of the version of record). 35588467 (significance contradicts P), 35583389 (bare P values) and 35531738 (rankings) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC; an APMR PDF returned a bot check; Unpaywall returned no record for two Chinese-language DOIs). Drafters' deferrals accepted: see disposition.csv (rankings, raw proportions, internally inconsistent subgroup tests, bare P values, narrative).
  - Admitted 22 of 22 under the ingestion lock, after a demo backup (`hyphagraph-20261226T204537Z-pre-pain-ma-220.dump`) and a clean
    rolled-back preview at the first attempt. Read back 22: 10 neutral, 10 uncertain, 1 supporting, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (3), gastrointestinal-symptoms -> gastrointestinal-issues (1). New slugs to watch: androgenic-side-effects, e-health-intervention, back-specific-functional-status.
  - Corpus after: 19,598 active relations, 1,049 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-220/verifie.csv`.
  - PMIDs: 35718532, 35675616, 35642461, 35641437, 35636518, 35635651, 35588467, 35583389, 35532971, 35531738.
- [ ] PAIN-MA-221 Restore the COVID-19 severity lost by entity resolution in PAIN-MA-204 (source 38047738).
  - Problem: entity resolution merged `moderate-covid-19` and `severe-covid-19` into `covid-19`. The
    two disease-activity relations of 38047738 (RR 1.19 and 1.30 for IBS) now have the same agent and
    identical scope, so the reader cannot tell them apart or from the overall COVID-19 relation. The
    severity lived only in the slug; the drafter added no `subgroup.*` key.
  - Tried on 2026-12-26: re-running `batch-tools/pipeline.sh 204` with a `subgroup.agent.covid_severity`
    key is refused by the integration script (`assert not existing`: it only admits new relations).
    The file was restored to the admitted version (sha256 884667bc…); nothing changed in the demo.
    Backup taken before the attempt: `hyphagraph-20261226T174208Z-pre-pain-ma-204-severity.dump`.
  - Fix: write a new revision for those two relations (and the mild one) through the backend's revision
    service, adding `subgroup.agent.covid_severity` = moderate / severe / mild to their scope, with a
    revision note citing this item. Then check whether other batches lost a qualifier the same way
    (resolved pairs whose source slug carries mild-/moderate-/severe-/acute-/chronic-), and add to
    `batch-tools/nopmc-brief.py` the rule that any qualifier in a slug must also be a `subgroup.*` key.
  - Same defect in PAIN-MA-210: `home-based-exercise-program` resolved to `exercise` for the two
    37909314 rows versus no exercise; add `subgroup.agent.setting` = home-based in the same revision.
  - Also PAIN-MA-233: `serious-adverse-events` resolved to `adverse-events` for three rows of 33090385, which
    also has plain adverse-event rows; seriousness survives only in `outcome_measure`. Add
    `subgroup.target.seriousness` = serious to those three revisions.
  - Also PAIN-MA-237: the same merge for the serious adverse events row of 28717941.
- [x] PAIN-MA-222 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:50:37Z | Done: 2026-12-26T20:58:24Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-222/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: dropped the two likelihood-ratio rows of 35144419 (version of record read, AME HTML; sensitivity, specificity and DOR contradict between abstract, text and Table 3, so the source stays without relation) and set to uncertain the favourable adenomyosis rows of 35051948 (risk ratios without interval, P value only). The endometrioma recurrence network of 35123042 is kept. 35421318 (no intervals) and 35275272 (bare P values) stay without relation.
  - group b: set to uncertain the effective-rate row of 35016430 (version of record, AME; lower bound 1.00), the favourable sclerotherapy rows of 34580747 (P value only, conflicting with the pooled-rate comparison) and the pregnancy-method subgroups of 34541648 (version of record, Via Medica; only significant subgroups printed in the text). Overall rows of 34541648, adenomyosis rows of 34981458 and aspiration rows of 34746993 are kept.
  - Seven sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (no intervals, bare P values, estimates off their interval midpoints, single-arm rates, figure-only subgroups, narrative).
  - Admitted 56 of 56 under the ingestion lock, after a demo backup (`hyphagraph-20261226T205702Z-pre-pain-ma-222.dump`) and a clean
    rolled-back preview at the first attempt. Read back 56: 25 uncertain, 20 supporting, 10 neutral, 1 contradicting.
  - Entity resolution: pre-eclampsia -> preeclampsia (3). New slugs to watch: gnrh-agonist-plus-dienogest, ultrasound-guided-endometrioma-sclerotherapy, nonendometrioid-histotype, figo-grade-3, figo-stage-ii-iv, lymphovascular-space-invasion, deep-myometrial-invasion.
  - Corpus after: 19,714 active relations, 1,027 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-222/verifie.csv`.
  - PMIDs: 35421318, 35275272, 35144419, 35123042, 35051948, 35016430, 34981458, 34746993, 34580747, 34541648.
- [x] PAIN-MA-223 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:50:39Z | Done: 2026-12-26T20:58:21Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-223/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the preterm birth rows of 34426947 (exposure pools endometriosis, adenomyosis and endometrioma) and the SMD risk factors of 34148122 (CA-125, cyst size, rASRM score: orientation of the SMD not stated); its odds-ratio rows are kept. Cystectomy rows of 34265271 were already uncertain (within-patient change). 34352799 and 34304687 (no estimates or no intervals) stay without relation.
  - group b: set to uncertain the hospital-control sub-analysis rows of 34077695 (version of record read, Utrecht repository). Adverse-event rates of 34139945 were already uncertain (single-arm proportions; the Taylor & Francis PDF returned a bot check). Leptin rows of 34126469 and placenta previa rows of 34098177 are kept. 33992553 (single bioinformatic model) stays without relation.
  - Eight sources are abstract only (Europe PMC lists none in PMC; Taylor & Francis returned a bot check). Drafters' deferrals accepted: see disposition.csv (estimates without interval, estimates off their interval midpoints, single-study results, single-arm descriptive values, narrative).
  - Admitted 32 of 32 under the ingestion lock, after a demo backup (`hyphagraph-20261226T205458Z-pre-pain-ma-223.dump`) and a clean
    rolled-back preview at the first attempt. Read back 32: 16 uncertain, 10 supporting, 6 neutral.
  - Entity resolution: minor-adverse-events -> adverse-events (3; "minor" kept in outcome_measure), ca-125-level -> ca-125 (1). New slugs to watch: prior-endometriosis-surgery, preoperative-medical-therapy, rasrm-score, postoperative-pregnancy (endometrioma-size next to endometrioma-diameter).
  - Corpus after: 19,630 active relations, 1,042 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-223/verifie.csv`.
  - PMIDs: 34426947, 34352799, 34304687, 34265271, 34148122, 34139945, 34126469, 34098177, 34077695, 33992553.
- [x] PAIN-MA-224 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:50:41Z | Done: 2026-12-26T20:58:23Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-224/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the favourable leptin rows of 33501880 (implausible mg/ml units; the adiponectin estimate in the same abstract lies off its interval) and the two-dimensional ultrasound row of 33932683 (interval printed as a 96 % CI). The surgery-before-IVF rows of 33582380 (version of record, University of Barcelona repository) and the ultra-long protocol row of 33432620 are kept. 33725527 (transcriptomics) stays without relation.
  - group b: drafts kept as written: cancer risks of 33202017 (abstract; its accepted manuscript, Oxford repository, used only to cross-check, and the clear cell ovarian estimate deferred because abstract and manuscript disagree), excision vs ablation of 33310168 (neutral), thoracic endometriosis of 33345783 and adenomyosis after ART of 33191131. 33355014 (no estimates) stays without relation.
  - Nine sources are abstract only (Europe PMC lists none in PMC; Maastricht and an Elsevier repository returned 403). Drafters' deferrals accepted: see disposition.csv (complete plus incomplete surgery as a robustness check, single-study subgroups, sensitivity analyses, care-process proportions, abstract and manuscript disagreeing, narrative).
  - Admitted 28 of 28 under the ingestion lock, after a demo backup (`hyphagraph-20261226T205554Z-pre-pain-ma-224.dump`) and a clean
    rolled-back preview at the first attempt. Read back 28: 13 supporting, 10 neutral, 5 uncertain.
  - Entity resolution: none. New slugs to watch: bladder-endometriosis, surgery-for-deep-infiltrating-endometriosis-before-ivf, leptin-bmi-ratio, ultra-long-gnrh-agonist-ivf-protocol, diaphragmatic-anomalies, thoracic-endometriosis-syndrome-recurrence, laparoscopic-excision-of-endometriosis, cervical-cancer.
  - Corpus after: 19,658 active relations, 1,034 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-224/verifie.csv`.
  - PMIDs: 33932683, 33725527, 33582380, 33501880, 33432620, 33355014, 33345783, 33310168, 33202017, 33191131.
- [x] PAIN-MA-225 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:56:04Z | Done: 2026-12-26T21:03:04Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-225/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 215k tokens in all.
  - set to uncertain the favourable TNF-alpha rows of 32683731 (model labels inconsistent; two other estimates contradict their stated significance), the diethylstilbestrol row of 32532666 (three other estimates contradict their stated significance) and the sexual dysfunction odds ratio of 32880200 (version of record, Zaragoza repository; abstract says 4 studies, full text 3). ESR1 rows of 32776754 were already uncertain. Colorectal surgery rows of 32841755 and 32730989 (its HAL author manuscript used only to cross-check), adenomyosis and endometrial cancer rows of 32686169 and imaging accuracy of 33038269 are kept. 33168492 and 33113402 (no estimates) stay without relation.
  - Nine sources are abstract only (Europe PMC lists none in PMC; RBMO and Elsevier returned 403, HAL a bot check). Drafters' deferrals accepted: see disposition.csv (definitions disagreeing between abstract and manuscript, estimates off their intervals, descriptive rates, narrative).
  - Admitted 41 of 41 under the ingestion lock, after a demo backup (`hyphagraph-20261226T210055Z-pre-pain-ma-225.dump`) and a clean
    rolled-back preview at the first attempt. Read back 41: 23 supporting, 8 uncertain, 5 neutral, 5 contradicting.
  - Entity resolution: none. New slugs to watch: esr1-pvuii-polymorphism, esr1-xbai-polymorphism, postoperative-voiding-dysfunction, discoid-excision, tnf-alpha-1031-t-c-polymorphism, in-utero-diethylstilbestrol-exposure, computed-tomography, female-sexual-dysfunction, anastomotic-leakage, anastomotic-stenosis, voiding-dysfunction.
  - Corpus after: 19,779 active relations, 1,012 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-225/verifie.csv`.
  - PMIDs: 33168492, 33113402, 33038269, 32880200, 32841755, 32776754, 32730989, 32686169, 32683731, 32532666.
- [x] PAIN-MA-226 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:56:06Z | Done: 2026-12-26T21:03:05Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-226/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 215k tokens in all.
  - group a: set to uncertain the vitamin D rows of 32430755 (SMDs printed with ng/mL units). Kuntai capsule rows of 32489080 and the dienogest rows of 32428571 are kept; the robotic surgery operative-time row of 32146573 was already uncertain (0.54 min is implausible). 32479894 (P-score rankings only) stays without relation.
  - group b: set to uncertain the GnRH agonist pregnancy row of 32106991 (estimate off its interval midpoint) and the miRNA accuracy row of 32096023 (individual miRNAs and panels pooled). The EFI rows of 31967727 are kept; LNG-IUS rows of 31889294 were already uncertain (within-arm change, SMDs above 3). 31821471 (no estimates) stays without relation.
  - Nine sources are abstract only (Europe PMC lists none in PMC; Fertil Steril, Wiley and OUP copies returned a bot check). Drafters' deferrals accepted: see disposition.csv (P-score rankings, sensitivity-type subgroups, malformed intervals, statements without estimate, narrative).
  - Admitted 25 of 25 under the ingestion lock, after a demo backup (`hyphagraph-20261226T210151Z-pre-pain-ma-226.dump`) and a clean
    rolled-back preview at the first attempt. Read back 25: 13 supporting, 12 uncertain.
  - Entity resolution: pain-intensity -> pain (3). New slugs to watch: kuntai-capsules-plus-gnrh-agonist, perimenopausal-symptoms, vitamin-d-status, surgical-laparoscopy, non-art-pregnancy, endometriosis-fertility-index.
  - Corpus after: 19,804 active relations, 1,004 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-226/verifie.csv`.
  - PMIDs: 32489080, 32479894, 32430755, 32428571, 32146573, 32106991, 32096023, 31967727, 31889294, 31821471.
- [x] PAIN-MA-227 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T20:56:07Z | Done: 2026-12-26T21:03:02Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-227/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 215k tokens in all.
  - group a: set to uncertain the intraoperative imaging accuracy rows of 31760118 (no intervals) and the favourable colorectal surgery rows of 31785416 (direction of the comparison inferred). Stress prevalence of 31755674 and operative laparoscopy rows of 31676397 are kept. 31767378 (no intervals; a Unicamp repository copy returned a bot check) stays without relation.
  - group b: set to uncertain the nine favourable rows of 31318420 (comparator group not named in the abstract) and the case-control row of 31546066 (cohort studies show no association). Non-coding RNA accuracy of 31605183 is kept. 31398415 and 31377454 (within-group changes without interval; a São Paulo repository copy returned 503) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC; Unicamp and São Paulo repositories returned a bot check or 503). Drafters' deferrals accepted: see disposition.csv (no intervals, within-group changes, sensitivity analyses, background figures, narrative).
  - Admitted 24 of 24 under the ingestion lock, after a demo backup (`hyphagraph-20261226T205919Z-pre-pain-ma-227.dump`) and a clean
    rolled-back preview at the first attempt. Read back 24: 15 uncertain, 5 supporting, 3 neutral, 1 contradicting.
  - Entity resolution: overall-pain -> pain (1). New slugs to watch: enhanced-intraoperative-imaging, white-light-laparoscopic-inspection, exogenous-photosensitizers, psychological-stress, operative-laparoscopy, circulating-non-coding-rnas.
  - Corpus after: 19,738 active relations, 1,020 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-227/verifie.csv`.
  - PMIDs: 31785416, 31767378, 31760118, 31755674, 31676397, 31605183, 31546066, 31398415, 31377454, 31318420.
- [x] PAIN-MA-228 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:00:55Z | Done: 2026-12-26T21:07:53Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-228/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 215k tokens in all.
  - group a: set to uncertain the Black-women diagnosis subgroups of 30908874 (values only in the accepted manuscript, QSpace; the Wiley copy returned a bot check). Hormonal biomarker accuracy of 30965114 and endocrine disruptor rows of 30907174 (encoded as in PAIN-MA-174) are kept. 30937963 (no estimates, rankings) and 30933927 (narrative) stay without relation.
  - group b: set to uncertain the AMH laterality rows of 30715359 (orientation of the WMD inferred) and the favourable overall COMT rows of 30539833 (version of record, Ovid; cases pool endometriosis and adenomyosis and the abstract overstates significance). Adenomyosis pregnancy rows of 30828808, extra-ovarian cancer rows of 30771877 and endometrioma surgery rows of 30717864 are kept.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (an interval differing between abstract and manuscript, sensitivity-type subgroups, an estimate shared by two stratifications, single studies, narrative).
  - Admitted 42 of 42 under the ingestion lock, after a demo backup (`hyphagraph-20261226T210641Z-pre-pain-ma-228.dump`) and a clean
    rolled-back preview at the first attempt. Read back 42: 21 supporting, 11 neutral, 9 uncertain, 1 contradicting.
  - Entity resolution: pre-eclampsia -> preeclampsia (1). New slugs to watch: hcg-lh-receptor, estrogen-receptor-alpha, estrogen-receptor-beta, estrogen-sulfotransferase, 17beta-hydroxysteroid-dehydrogenase-type-2, asian-ethnicity, hispanic-ethnicity, black-ethnicity, endocrine-disrupting-chemicals, phthalate-esters.
  - Corpus after: 19,913 active relations, 982 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-228/verifie.csv`.
  - PMIDs: 30965114, 30937963, 30933927, 30908874, 30907174, 30828808, 30771877, 30717864, 30715359, 30539833.
- [x] PAIN-MA-229 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:00:57Z | Done: 2026-12-26T21:07:51Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-229/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 215k tokens in all.
  - group a: set to uncertain the cervical cancer row of 30460611 (interval excludes 1 but the authors report no association). Organochlorine rows of 30530163, depressive symptom rows of 30419199 and LNG-IUS rows of 30336309 are kept. 30519753 (narrative) stays without relation.
  - group b: drafts kept as written (AMH and endometrioma rows of 30316440; surgery and quality of life rows of 30244153, already uncertain as before-after changes; preeclampsia composite rows of 29934014). 29944729 (bare P values) and 29744578 (crude summed rates) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC; ScienceDirect and Fertil Steril returned 403; a São Paulo repository record had no file). Drafters' deferrals accepted: see disposition.csv (an estimate outside its interval, single-study results, narrative, quality statements).
  - Admitted 44 of 44 under the ingestion lock, after a demo backup (`hyphagraph-20261226T210525Z-pre-pain-ma-229.dump`) and a clean
    rolled-back preview at the first attempt. Read back 44: 23 uncertain, 12 supporting, 9 neutral.
  - Entity resolution: social-functioning -> social-function (2), general-health -> health-status (1). New slugs to watch: dioxins, organochlorine-pesticides, endometriosis-surgery, mental-component-score, physical-component-score, role-physical, short-form-health-survey-total-score, preeclampsia-eclampsia-or-hellp-syndrome.
  - Corpus after: 19,871 active relations, 990 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-229/verifie.csv`.
  - PMIDs: 30530163, 30519753, 30460611, 30419199, 30336309, 30316440, 30244153, 29944729, 29934014, 29744578.
- [x] PAIN-MA-230 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:00:59Z | Done: 2026-12-26T21:07:50Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-230/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 215k tokens in all.
  - group a: drafts kept as written (placenta previa and abruption after ART in 29602980, imaging accuracy of 29154402, gestational diabetes of 29105527, bipolar coagulation and AMH of 28980317 encoded as in PAIN-MA-107). 29032946 (single-arm proportion, bare P values) stays without relation.
  - group b: set to uncertain the Asian subgroup rows of 28926725 (another Asian row repeats an estimate with a different P value). Overall XRCC1 rows, obstetric rows of 28874260 and the miscarriage row of 28712793 are kept. 28865548 (no estimates) and 28864044 (accuracy without intervals) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC; Bern repository returned a bot check, Wiley and Cagliari 403; the figshare item holds only supplements). Drafters' deferrals accepted: see disposition.csv (accuracy without intervals, non-significance without estimate, a duplicated estimate, publication-bias tests, narrative).
  - Admitted 23 of 23 under the ingestion lock, after a demo backup (`hyphagraph-20261226T210411Z-pre-pain-ma-230.dump`) and a clean
    rolled-back preview at the first attempt. Read back 23: 16 supporting, 4 uncertain, 2 neutral, 1 contradicting.
  - Entity resolution: none. New slugs to watch: xrcc1-arg399gln-polymorphism, bipolar-electrocoagulation-hemostasis.
  - Corpus after: 19,827 active relations, 997 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-230/verifie.csv`.
  - PMIDs: 29602980, 29154402, 29105527, 29032946, 28980317, 28926725, 28874260, 28865548, 28864044, 28712793.
- [x] PAIN-MA-231 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:10:59Z | Done: 2026-12-26T21:37:57Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-231/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181), about 225k tokens in all.
  - group a: set to uncertain the six echocardiographic mean differences of 35259478 (direction of the differences not stated; its odds ratio for diastolic dysfunction is kept) and the physical function row of 35437893 (scale not named). Biologic quality of life rows of 35339841 and aerobic exercise rows of 35274458 are kept. 35461744 (no estimates; the publisher PDF returned a bot check) stays without relation.
  - group b: set to uncertain the IL-17 inhibitor harm rows of 35188599 (risk differences with a P value only) and the population-stratified IL-1 rows of 34762200 (variant attributed from the surrounding sentences). Klebsiella rows of 35019225, overall IL-1 rows and the tapering and withdrawal rows of 34864896 (rheumatoid arthritis and axial spondyloarthritis pooled, population in scope; an Aalborg repository copy returned a bot check) are kept. 35139766 (no estimates) stays without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (an interval contradicting its P value, statements without estimate, sensitivity analyses, bioinformatics, narrative).
  - Admitted 41 of 41 under the ingestion lock, after a demo backup (`hyphagraph-20261226T213617Z-pre-pain-ma-231.dump`) and a clean
    rolled-back preview at the first attempt. Read back 41: 20 uncertain, 19 supporting, 2 neutral.
  - Entity resolution: c-reactive-protein -> crp (1). New slugs to watch: group-based-exercise, left-ventricular-diastolic-dysfunction, isovolumetric-relaxation-time, left-ventricular-end-diastolic-diameter, left-ventricular-end-systolic-diameter, infections-and-infestations, klebsiella-pneumoniae-fecal-presence, anti-klebsiella-pneumoniae-iga, anti-klebsiella-pneumoniae-igg, biologic-or-targeted-synthetic-dmard-tapering, tnf-inhibitor-withdrawal, inflammatory-arthritis-flare, il1a-rs1800587, il1f7-rs3811047.
  - Corpus after: 20,003 active relations, 961 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-231/verifie.csv`.
  - PMIDs: 35461744, 35437893, 35339841, 35274458, 35259478, 35188599, 35139766, 35019225, 34864896, 34762200.
- [x] PAIN-MA-232 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:11:17Z | Done: 2026-12-26T21:37:49Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-232/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181), about 225k tokens in all.
  - group a: set to uncertain the two neurological-function mean differences of 34598150 (scale and direction not stated; the JNS copy returned 403). The neutrophil-to-lymphocyte ratio row of 34548002 is kept. 34509243, 34101025 and 33993905 (no estimates) stay without relation.
  - group b: drafts kept as written (TNF polymorphism rows of 33877454 and 33557638, rs1799724 being TNF -857 so the two reviews disagree visibly; sex differences in disease activity of 33795327 and MRI change under TNF inhibitors of 33506749, both read as versions of record from the publisher). 33468245 (guideline; BMC returned 503) stays without relation.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (an estimate outside its interval, figure-only values, sensitivity analyses, statements without estimate, narrative).
  - Admitted 16 of 16 under the ingestion lock, after a demo backup (`hyphagraph-20261226T213343Z-pre-pain-ma-232.dump`) and a clean
    rolled-back preview at the first attempt. Read back 16: 9 supporting, 5 neutral, 2 uncertain.
  - Entity resolution: none. New slugs to watch: anterior-cervical-approach, neutrophil-to-lymphocyte-ratio, tnf-alpha-850-c-t-polymorphism, tnf-rs769178.
  - Corpus after: 19,929 active relations, 976 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-232/verifie.csv`.
  - PMIDs: 34598150, 34548002, 34509243, 34101025, 33993905, 33877454, 33795327, 33557638, 33506749, 33468245.
- [x] PAIN-MA-233 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:11:36Z | Done: 2026-12-26T21:37:53Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-233/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181), about 225k tokens in all.
  - group a: set to uncertain the favourable drug-class subgroup rows of 33090385 (version of record, publisher PDF; tocilizumab is listed among the TNF inhibitors and IL-17 and IL-6 antagonists are pooled); its overall rows are kept. ERAP2 rows of 33401999 are kept. 33378002, 33369094 and 33340056 (no estimates) stay without relation.
  - group b: drafts kept as written (pregnancy outcomes in axial spondyloarthritis of 33065422, its caesarean row already uncertain; secukinumab drug survival of 32946076 and biologic remission of 32696064, already uncertain; BMI and disease activity of 32799405; dementia risk of 32715652). The ScienceDirect copy of 33065422 returned a bot check.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (an estimate outside its interval, percentages without intervals, ranges without pooling, subgroup-difference tests, narrative).
  - Admitted 33 of 33 under the ingestion lock, after a demo backup (`hyphagraph-20261226T213514Z-pre-pain-ma-233.dump`) and a clean
    rolled-back preview at the first attempt. Read back 33: 9 supporting, 9 neutral, 8 contradicting, 7 uncertain.
  - Entity resolution: pre-eclampsia -> preeclampsia (1), serious-adverse-events -> adverse-events (3; seriousness kept only in outcome_measure, see PAIN-MA-221). New slugs to watch: erap2-rs2248374, erap2-rs2549782, interleukin-antagonists, drug-survival, overweight-or-obesity, elective-cesarean-section.
  - Corpus after: 19,962 active relations, 969 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-233/verifie.csv`.
  - PMIDs: 33401999, 33378002, 33369094, 33340056, 33090385, 33065422, 32946076, 32799405, 32715652, 32696064.
- [x] PAIN-MA-234 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:38:06Z | Done: 2026-12-26T21:48:04Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-234/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the adalimumab ASAS20 row of 32648054 (estimate off the centre of its credible interval; the ixekizumab rows, both labelled every two weeks, are deferred), the neridronate spine row of 32556472 (BMD unit not stated) and the Asian subgroup row of 32337634. Other rows of these and of 32419337 (comparator not stated, already uncertain) are kept. 32464629 (P values only) stays without relation.
  - group b: set to uncertain the favourable spinal and inflammatory rows of 32312058 (read as the version of record from the publisher's HTML; its 'weighed-median difference' is not explained and units are not stated) and the IL7R rs11742270 row of 31523044 (bound at 1.00). The other moxibustion rows, the TNF inhibitor dose-reduction rows of 32166872, the 2p15 and ERAP1 rows of 31994481 and 31984677, and the Han Chinese locus rows of 31523044 (version of record, publisher PDF; it pools the authors' own genome-wide datasets) are kept.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (ixekizumab doses not distinguishable, statements without estimate, standard errors without interval, supplement not read, vote counts).
  - Admitted 52 of 52 under the ingestion lock, after a demo backup (`hyphagraph-20261226T214552Z-pre-pain-ma-234.dump`) and a clean
    rolled-back preview at the first attempt. Read back 52: 30 supporting, 12 uncertain, 5 contradicting, 5 neutral.
  - Entity resolution: c-reactive-protein -> crp (4). New slugs to watch: bone-mineral-density, radiographic-progression, moxibustion-plus-western-medicine, tnf-inhibitor-dose-reduction, injection-or-infusion-reactions, 2p15-rs10865331 and the Han Chinese locus slugs of 31523044.
  - Corpus after: 20,088 active relations, 940 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-234/verifie.csv`.
  - PMIDs: 32648054, 32556472, 32464629, 32419337, 32337634, 32312058, 32166872, 31994481, 31984677, 31523044.
- [x] PAIN-MA-235 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:38:21Z | Done: 2026-12-26T21:47:47Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-235/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: drafts kept as written (blood count markers of 31478944 and 31313609; the within-patient correlations with CRP are deferred). 31165930, 31355676 and 31012756 (no estimates) stay without relation.
  - group b: set to uncertain the neutrophil-to-lymphocyte row of 30605008 (direction taken from the subgroup sentence and conclusion). Bone marker rows of 30911810 and 30689477 (its figshare item holds only a supplement) and atherosclerosis rows of 30497278 are kept. 30450610 (narrative ranking) stays without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (statements without estimate, subgroups, correlations, narrative rankings).
  - Admitted 14 of 14 under the ingestion lock, after a demo backup (`hyphagraph-20261226T214218Z-pre-pain-ma-235.dump`) and a clean
    rolled-back preview at the first attempt. Read back 14: 9 supporting, 4 neutral, 1 uncertain.
  - Entity resolution: none. New slugs to watch: serum-bone-morphogenetic-protein-2, serum-osteoprotegerin, pulse-wave-velocity, flow-mediated-vasodilation, red-cell-distribution-width.
  - Corpus after: 20,017 active relations, 955 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-235/verifie.csv`.
  - PMIDs: 31478944, 31355676, 31313609, 31165930, 31012756, 30911810, 30689477, 30605008, 30497278, 30450610.
- [ ] PAIN-MA-236 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: in progress | Claimed: 2026-12-26T21:38:12Z
  - PMIDs: 30398028, 30322951, 30262694, 30220240, 30200745, 30187695, 30057049, 29944013, 29691688, 29589132.
- [x] PAIN-MA-237 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:51:18Z | Done: 2026-12-26T22:10:06Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-237/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the European IL23R rs10889677 row of 29198991 (subgroup by study feature). The biologic serious-infection rows of 29290076 (risk differences matched to drugs by the order of the sentence), the Dickkopf-1 row of 29544750 and the adipokine rows of 28985620 are kept. 29290311 (ranges only) stays without relation.
  - group b: set to uncertain the two exercise rows of 28860095 (comparator not named). TNF inhibitor safety rows of 28717941, HLA-B27 rows of 28526894 and etanercept rows of 28434410 (comparator not stated, already uncertain) are kept. 28551823 (no estimates printed) stays without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (ranges without pooling, P values only, statements without estimate, subgroup-difference tests, heterogeneity).
  - Admitted 34 of 34 under the ingestion lock, after a demo backup (`hyphagraph-20261226T220314Z-pre-pain-ma-237.dump`) and a clean
    rolled-back preview at the first attempt. Read back 34: 11 supporting, 11 contradicting, 8 uncertain, 4 neutral.
  - Entity resolution: serious-adverse-events -> adverse-events (1, 28717941; seriousness kept only in outcome_measure, see PAIN-MA-221). New slugs to watch: non-tnf-inhibitor-biologics, il23r-rs10889677, resistin, hla-b-2702, hla-b-2704, family-history-of-ankylosing-spondylitis, peripheral-joint-involvement, hip-joint-involvement.
  - Corpus after: 20,122 active relations, 932 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-237/verifie.csv`.
  - PMIDs: 29544750, 29290311, 29290076, 29198991, 28985620, 28860095, 28717941, 28551823, 28526894, 28434410.
- [x] PAIN-MA-238 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:51:31Z | Done: 2026-12-26T22:10:11Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-238/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the favourable depression rows of 35067654 (values only in the accepted manuscript from the Sussex repository). Acupuncture rows of 35437029, vitamin D rows of 35396764 (comparator not named, already uncertain) and the adverse childhood experience rows of 35086857 are kept. 35488140 (single economic model) stays without relation.
  - group b: set to uncertain the gut-directed hypnotherapy rows of 34941977 (version of record, publisher PDF; the pooled outcome is not named), the anti-neuropathic agent row of 34755926 (improvement not defined) and the women's row of 34908158 (interval printed identical to the overall one). Its other Parkinson disease rows are kept. 35066011 and 35051805 (no estimates) stay without relation.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (economic model outputs, single-study results, estimates not printed, a figure split across a line break, subgroup-difference statements, heterogeneity).
  - Admitted 17 of 17 under the ingestion lock, after a demo backup (`hyphagraph-20261226T220526Z-pre-pain-ma-238.dump`) and a clean
    rolled-back preview at the first attempt. Read back 17: 7 supporting, 8 uncertain, 2 neutral.
  - Entity resolution: parkinson-disease -> parkinsons-disease (5). New slugs to watch: manual-acupuncture-plus-usual-care, adverse-childhood-experiences, anti-neuropathic-agents.
  - Corpus after: 20,139 active relations, 925 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-238/verifie.csv`.
  - PMIDs: 35488140, 35437029, 35396764, 35086857, 35067654, 35066011, 35051805, 34941977, 34908158, 34755926.
- [x] PAIN-MA-239 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T21:51:46Z | Done: 2026-12-26T22:10:16Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-239/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the fifteen placebo response rates of 34425274 (values only in the accepted manuscript from the White Rose repository; its IBS-D stool rows, printed identical to the composite rows, are deferred). Adverse event rows of 34672052 (Padua repository returned a bot check), Blastocystis and Giardia rows of 34592369, psychological intervention rows of 34488313 (publisher host unreachable) and linaclotide rows of 34215016 (chronic constipation and IBS-C split by indication) are kept.
  - group b: set to uncertain the bloating rows of 34114657 (values only in the accepted manuscript from the White Rose repository) and the 10-19 cigarettes row of 33983640 (estimate off the centre of its interval). Other smoking rows, hypnotherapy rows of 33508441 (subgroups already uncertain; ScienceDirect returned a bot check), Shenlingbaizhu rows of 33258340 and tuina rows of 32951752 are kept.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (rates without interval, scrambled league tables, rows printed identical to others, statements without estimate, raw counts, heterogeneity).
  - Admitted 52 of 52 under the ingestion lock, after a demo backup (`hyphagraph-20261226T220803Z-pre-pain-ma-239.dump`) and a clean
    rolled-back preview at the first attempt. Read back 52: 24 supporting, 25 uncertain, 3 neutral.
  - Entity resolution: psychological-interventions -> psychological-treatments (4). New slugs to watch: licensed-ibs-drugs, blastocystis-infection, giardia-lamblia-infection, chronic-constipation, cure-rate, shenlingbaizhu-formula.
  - Corpus after: 20,191 active relations, 915 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-239/verifie.csv`.
  - PMIDs: 34672052, 34592369, 34488313, 34425274, 34215016, 34114657, 33983640, 33508441, 33258340, 32951752.
- [x] PAIN-MA-240 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:10:41Z | Done: 2026-12-26T22:33:03Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-240/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181), about 240k tokens in all.
  - group a: drafts kept as written (mind-body therapy rows of 32632072 and psychological therapy rows of 32276950 already uncertain, the latter read as the accepted manuscript from the White Rose repository; probiotic rows of 32387213, whose LWW page returned a bot check). 32487960 and 32229334 (no estimates) stay without relation.
  - group b: set to uncertain the CB1 inverse agonist adverse event rows of 31826058 (version of record, publisher PDF; trials outside IBS; its overall adverse event figures differ between Results and Discussion and two vomiting rows print identical values) and the ispaghula versus tricyclic safety row of 31859183 (accepted manuscript only, indirect). Abstract rows of 31859183, osteoporosis rows of 32008157 and SIBO rows of 31913194 are kept. 31987249 (narrative) stays without relation.
  - Seven sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (estimates outside or off their intervals, figure-only values, figures that differ between abstract and text, lost exponents, sensitivity analyses, narrative).
  - Admitted 39 of 39 under the ingestion lock, after a demo backup (`hyphagraph-20261226T222835Z-pre-pain-ma-240.dump`) and a clean
    rolled-back preview at the first attempt. Read back 39: 26 uncertain, 11 supporting, 2 neutral.
  - Entity resolution: none. New slugs to watch: whole-gut-transit-time, face-to-face-cognitive-behavioral-therapy, group-cognitive-behavioral-therapy, osteoporotic-fracture, methane-positive-breath-test, proton-pump-inhibitors, rimonabant, taranabant, psychiatric-adverse-events.
  - Corpus after: 20,268 active relations, 900 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-240/verifie.csv`.
  - PMIDs: 32632072, 32487960, 32387213, 32276950, 32229334, 32008157, 31987249, 31913194, 31859183, 31826058.
- [x] PAIN-MA-241 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:10:46Z | Done: 2026-12-26T22:32:58Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-241/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181), about 240k tokens in all.
  - group a: set to uncertain the SIBO prevalence of 31750966 (off the centre of its interval; another estimate of the abstract lies outside its interval), the tegaserod network rows of 31302307 (values only in the accepted manuscript from the White Rose repository) and the Chinese subgroup row of 31473156. Herbal medicine rows of 31674057 and mast cell rows of 31498961 are kept.
  - group b: set to uncertain the non-neutral faecal microbiota transplantation rows of 31136009 (values only in the accepted manuscript from the White Rose repository). Anxiety and depression rows of 31157418 and post-infectious IBS rows of 31112663 (odds ratio comparator not named, already uncertain) are kept. 31002149 (costs) and 30996042 (no estimates; Gut returned a bot check) stay without relation.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (an estimate outside its interval, P values only, figure-only values, a duplicate of another estimate, costs, statements without estimate, heterogeneity).
  - Admitted 38 of 38 under the ingestion lock, after a demo backup (`hyphagraph-20261226T222545Z-pre-pain-ma-241.dump`) and a clean
    rolled-back preview at the first attempt. Read back 38: 19 supporting, 13 uncertain, 6 neutral.
  - Entity resolution: none. New slugs to watch: small-intestinal-bacterial-overgrowth, mucosal-mast-cell-count, post-infectious-irritable-bowel-syndrome, salmonellosis, shigellosis, escherichia-coli-infection, bacterial-gastroenteritis.
  - Corpus after: 20,229 active relations, 907 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-241/verifie.csv`.
  - PMIDs: 31750966, 31674057, 31498961, 31473156, 31302307, 31157418, 31136009, 31112663, 31002149, 30996042.
- [x] PAIN-MA-242 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:10:50Z | Done: 2026-12-26T22:33:08Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-242/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181), about 240k tokens in all.
  - group a: set to uncertain the non-neutral rows of 30949662 (accepted manuscript from King's College London, whose cover page says peer reviewed version although Unpaywall labels it published) and of 30177784 (accepted manuscript from the White Rose repository). Conditioned pain modulation row of 30730473 and CBT rows of 30240469 (version of record, publisher PDF) are kept. 30935559 (narrative review) stays without relation.
  - group b: set to uncertain the favourable rows of 30144426 (values only in the accepted manuscript from the White Rose repository; tenapanor bloating already uncertain). Online CBT rows of 29901820 (comparator not named, already uncertain) and depression rows of 29758449 are kept. 30121382 (P values only) and 29673008 (no estimates; the Groningen copy returned 403) stay without relation.
  - Six sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (estimates off their intervals, digits broken in the extracted text, a measure labelled both SMD and WMD, figure-only values, mediation estimates, single trials, heterogeneity).
  - Admitted 62 of 62 under the ingestion lock, after a demo backup (`hyphagraph-20261226T223036Z-pre-pain-ma-242.dump`) and a clean
    rolled-back preview at the first attempt. Read back 62: 37 uncertain, 20 neutral, 5 supporting.
  - Entity resolution: psychological-interventions -> psychological-treatments (1), cognitive-behavioral-therapy -> cognitive-behavioural-therapy (3). New slugs to watch: functional-bowel-disorders, inulin-type-fructans, non-inulin-type-fructan-prebiotics, psychosocial-distress, multicomponent-psychological-therapy, internet-delivered-cognitive-behavioral-therapy, online-cognitive-behavioral-therapy.
  - Corpus after: 20,330 active relations, 893 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-242/verifie.csv`.
  - PMIDs: 30949662, 30935559, 30730473, 30240469, 30177784, 30144426, 30121382, 29901820, 29758449, 29673008.
- [x] PAIN-MA-243 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:33:16Z | Done: 2026-12-26T22:40:39Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-243/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181), about 200k tokens in all.
  - group a: drafts kept as written (mechanical temporal summation row of 35342987, whose Antwerp copy is only a submitted version; distraction osteogenesis rows of 35304005, re-ankylosis counts already uncertain). 35398904, 35315745 and 35291030 (P values or narrative only) stay without relation.
  - group b: drafts kept as written (sensory threshold rows of 34487241; stock versus custom prosthesis revision row of 35012826, whose ScienceDirect manuscript returned 403). 34599524 (Wiley returned a bot check), 34674093 and 35213347 (no estimates or no interval) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (P values only, effect sizes without interval, narrative, rankings, rates without interval).
  - Admitted 9 of 9 under the ingestion lock, after a demo backup (`hyphagraph-20261226T223655Z-pre-pain-ma-243.dump`) and a clean
    rolled-back preview at the first attempt. Read back 9: 5 supporting, 3 neutral, 1 uncertain.
  - Entity resolution: none. New slugs to watch: transport-distraction-osteogenesis, costochondral-graft, mechanical-temporal-summation, stock-temporomandibular-joint-prosthesis.
  - Corpus after: 20,339 active relations, 889 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-243/verifie.csv`.
  - PMIDs: 35398904, 35342987, 35315745, 35304005, 35291030, 35213347, 35012826, 34674093, 34599524, 34487241.
- [x] PAIN-MA-244 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:33:20Z | Done: 2026-12-26T22:40:43Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-244/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181), about 200k tokens in all.
  - group a: drafts kept as written (exercise versus splint rows of 33977737, version of record from the publisher's HTML; laser wavelength rows of 34289157, the immediate one already uncertain). 34274169, 34273184 and 33966292 (no intervals or narrative) stay without relation.
  - group b: set to uncertain the immediate pain row of 33230581 (sign convention inferred from wording; its only free copy is a submitted version). 33290631, 33369753, 33547580 and 33602649 (P values or narrative only) stay without relation.
  - Nine sources are abstract only (Europe PMC lists none in PMC; free copies found were submitted versions, not used). Drafters' deferrals accepted: see disposition.csv (estimates without interval, accuracy values without interval, rankings, figure-only subgroups, narrative).
  - Admitted 9 of 9 under the ingestion lock, after a demo backup (`hyphagraph-20261226T223810Z-pre-pain-ma-244.dump`) and a clean
    rolled-back preview at the first attempt. Read back 9: 7 neutral, 2 uncertain.
  - Entity resolution: pain-intensity -> pain (5; the measure stays in outcome_measure). New slugs to watch: none.
  - Corpus after: 20,348 active relations, 886 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-244/verifie.csv`.
  - PMIDs: 34289157, 34274169, 34273184, 33977737, 33966292, 33602649, 33547580, 33369753, 33290631, 33230581.
- [x] PAIN-MA-245 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:33:24Z | Done: 2026-12-26T22:40:47Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-245/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181), about 200k tokens in all.
  - group a: set to uncertain the neck rows of 33218570 (its endurance estimate lies outside the interval printed). The sleep row of 33211331 (comparator not stated, already uncertain) is kept. 33070972 (publisher returned a bot check), 33044909 and 33002200 (no estimates) stay without relation.
  - group b: set to uncertain the myogenic mouth opening row of 32896911 (P value only) and the 3-month mouth opening row of 32464073 (off the centre of its interval). COMT rows of 32961632 (measure and reference allele not named, mostly uncertain already), facial asymmetry rows of 32608091 and other platelet concentrate rows are kept. 32896478 (prevalences without interval) stays without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (an estimate outside its interval, P thresholds only, prevalences without interval, single-study figures, narrative).
  - Admitted 20 of 20 under the ingestion lock, after a demo backup (`hyphagraph-20261226T223908Z-pre-pain-ma-245.dump`) and a clean
    rolled-back preview at the first attempt. Read back 20: 11 uncertain, 7 supporting, 2 neutral.
  - Entity resolution: pain-intensity -> pain (5), painful-temporomandibular-disorder -> painful-temporomandibular-disorders (2), sleep-disturbance -> sleep-disturbances (1). New slugs to watch: upper-cervical-mobility, neck-disability, comt-rs6269, comt-rs9332377, linear-menton-deviation, angular-menton-deviation, platelet-concentrates.
  - Corpus after: 20,368 active relations, 880 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-245/verifie.csv`.
  - PMIDs: 33218570, 33211331, 33070972, 33044909, 33002200, 32961632, 32896911, 32896478, 32608091, 32464073.
- [x] PAIN-MA-246 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:44:22Z | Done: 2026-12-26T22:50:50Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-246/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181), about 200k tokens in all.
  - group a: set to uncertain the pain-free mouth opening row of 32181811 (the results text says reduction where abstract and conclusions say improvement) and its masseter threshold row (interval split by a figure block). Its other cervical manual therapy rows are kept; the article was read as the version of record from Zenodo (CC BY 4.0) through the Zenodo files API after the plain file URL returned 403. 32421379 (Taylor & Francis returned a bot check), 32343959, 32083343 and 31982236 (no estimates) stay without relation.
  - group b: set to uncertain the remaining favourable rows of 31870713 (other estimates of its abstract are off their intervals or misprinted; effect sizes near 3, the largest already uncertain). Arthroscopy injection row of 31895845 and botulinum toxin row of 31513934 (jpain.org returned a bot check) are kept. 31765633 and 31605905 (no estimates) stay without relation.
  - Nine sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (estimates off their intervals, a misprinted bound, rankings, statements without estimate, per-study rows).
  - Admitted 14 of 14 under the ingestion lock, after a demo backup (`hyphagraph-20261226T224925Z-pre-pain-ma-246.dump`) and a clean
    rolled-back preview at the first attempt. Read back 14: 9 uncertain, 4 supporting, 1 neutral.
  - Entity resolution: pain-intensity -> pain (11), painful-temporomandibular-disorder -> painful-temporomandibular-disorders (1). New slugs to watch: cervical-manual-therapy, cervico-craniomandibular-manual-therapy, arthroscopy-with-intra-articular-injection, intra-articular-corticosteroid, arthroscopy-with-platelet-rich-plasma, arthroscopy-with-hyaluronic-acid, temporomandibular-joint-arthroscopy.
  - Corpus after: 20,388 active relations, 873 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-246/verifie.csv`.
  - PMIDs: 32421379, 32343959, 32181811, 32083343, 31982236, 31895845, 31870713, 31765633, 31605905, 31513934.
- [x] PAIN-MA-247 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:44:27Z | Done: 2026-12-26T22:50:45Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-247/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181), about 200k tokens in all.
  - group a: drafts kept as written (bruxism row of 30888712; platelet-rich plasma rows of 30724168). 31482155, 31155735 and 30991812 (narrative, within-arm changes or per-study ranges only) stay without relation.
  - group b: drafts kept as written (corticosteroid rows of 29182905, the success-rate row already uncertain). 29851110 (odds ratios without interval), 29320883 (prevalences without interval; Taylor & Francis and Trinity College copies returned bot checks), 29244893 and 28919368 (no estimates) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (estimates without interval, within-arm changes, per-study ranges, vote counts, narrative).
  - Admitted 6 of 6 under the ingestion lock, after a demo backup (`hyphagraph-20261226T224817Z-pre-pain-ma-247.dump`) and a clean
    rolled-back preview at the first attempt. Read back 6: 4 supporting, 1 contradicting, 1 uncertain.
  - Entity resolution: pain-intensity -> pain (3). New slugs to watch: arthrocentesis-or-arthroscopy-with-platelet-rich-plasma-or-growth-factor, intra-articular-corticosteroid-injection.
  - Corpus after: 20,374 active relations, 877 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-247/verifie.csv`.
  - PMIDs: 31482155, 31155735, 30991812, 30888712, 30724168, 29851110, 29320883, 29244893, 29182905, 28919368.
- [x] PAIN-MA-248 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:44:29Z | Done: 2026-12-26T22:54:01Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-248/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181), about 250k tokens in all.
  - group a: set to uncertain the favourable PNF rows of 34852989 (another of its estimates cannot fit its interval; the disability SMD above 3 already uncertain) and the meditation row of 34516731 (comparator differs between results and conclusions). Meditation-based therapy rows of 35226059 and adiposity rows of 34561729 are kept. 34735866 (effect sizes without interval; ScienceDirect returned 403) stays without relation.
  - group b: set to uncertain the 2.34 disc space narrowing row of 34450274 (off the centre of its interval) and the rows of 34049207 attributed by assumption (misplaced table heading or footnote). Older adult prevalence and imaging rows of 34450274 (version of record from the Hong Kong Polytechnic repository; jpain.org returned a bot check), PNF rows of 34250930 (IOS Press returned a bot check) and the other spinal manipulation rows of 34049207 (version of record from the Aarhus repository; statistically significant rows judged not clinically relevant by the authors) are kept. 34326292 and 33960180 (narrative) stay without relation.
  - Six sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (an estimate that cannot fit its interval, effect sizes without interval, conflicting comparators, single-study factors, a row copied from another, appendix-only results, narrative).
  - Admitted 77 of 77 under the ingestion lock, after a demo backup (`hyphagraph-20261226T225143Z-pre-pain-ma-248.dump`) and a clean
    rolled-back preview at the first attempt. Read back 77: 40 neutral, 22 supporting, 15 uncertain.
  - Entity resolution: spinal-manipulative-therapy -> spinal-manipulation (37; the manipulation versus mobilisation rows of 34049207
    keep the comparator in `subgroup.comparator.control`), pain-intensity -> pain (15), physical-health-related-quality-of-life ->
    physical-quality-of-life (9), perceived-recovery -> recovery (4), analgesic-medication-use -> analgesic-use (4),
    waist-circumference -> waist-size (2), non-specific-low-back-pain -> nonspecific-low-back-pain (1). New slugs to watch:
    meditation-based-therapy, pain-bothersomeness, waist-hip-ratio, body-fat-rate, total-body-fat-mass,
    community-dwelling-older-adults, disc-space-narrowing, lumbar-osteophytes, pulmonary-function.
  - Corpus after: 20,465 active relations, 866 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-248/verifie.csv`.
  - PMIDs: 35226059, 34852989, 34735866, 34561729, 34516731, 34450274, 34326292, 34250930, 34049207, 33960180.
- [x] PAIN-MA-249 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:50:59Z | Done: 2026-12-26T22:58:47Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-249/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181), about 230k tokens in all.
  - group a: set to uncertain the favourable factor rows of 33492279 (two other odds ratios of its abstract contradict its wording; the IOS Press copy answered 403). The yoga rows of 33896808 (SMDs above 3) were already uncertain. Opioid rows of 33400430 kept (version of record, free at Pain Physician; the withdrawal network and the pairwise table deferred). 33884409 and 33706636 (no estimates) stay without relation.
  - group b: set to uncertain the osteopathy rows of 33197571 (another estimate of its abstract has a P value that cannot fit its interval; timing not stated; ScienceDirect answered 403, the repository 404) and the tDCS rows of 32647923 (comparator presumed). Fusion rows of 33253955 and the burst stimulation row of 32967388 (version of record, free at Pain Physician) are kept. 32826004 (no estimate) stays without relation.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (odds ratios contradicting the text, conflicting safety statements, rankings, single cohorts, a P value that cannot fit its interval, supplement-only results, narrative).
  - Admitted 33 of 33 under the ingestion lock, after a demo backup (`hyphagraph-20261226T225608Z-pre-pain-ma-249.dump`) and a clean
    rolled-back preview at the first attempt. Read back 33: 15 uncertain, 9 supporting, 9 neutral.
  - Entity resolution: pain-intensity -> pain (8). New slugs to watch: married, night-shift-work, junior-college-education, tramadol-plus-acetaminophen, morphine-plus-nortriptyline, pain-reduction-30-percent, pain-reduction-50-percent, chronic-low-back-pain-due-to-degenerative-disc-disease, all-cause-additional-surgery, complications, osteopathic-interventions, burst-spinal-cord-stimulation.
  - Corpus after: 20,512 active relations, 856 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-249/verifie.csv`.
  - PMIDs: 33896808, 33884409, 33706636, 33492279, 33400430, 33253955, 33197571, 32967388, 32826004, 32647923.
- [x] PAIN-MA-250 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:51:04Z | Done: 2026-12-26T22:58:49Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-250/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181), about 230k tokens in all.
  - group a: set to uncertain the duloxetine rows of 32169731 (osteoarthritis and chronic low back pain pooled; the Elsevier copy was not followed) and the exercise rows of 31780447 read only in the accepted manuscript (JYX repository; research.vu.nl answered 403), keeping its pain row quoted from the abstract. Moxibustion rows of 32379643 were already uncertain (no comparator). Opioid harm row of 31823442 (Wiley answered 403) and the updated analgesic rows of 31816418 are kept.
  - group b: kinesio taping rows of 31544952 (version of record, gold OA at Medical Journals Sweden; control-arm count differs between text and table) and 31696916 (academic.oup.com answered a bot check), and the group intervention rows of 30277912 (overall row without comparator already uncertain) are kept. 30526011 (bare P values; sage.figshare.com answered without content) and 30508983 (evidence levels, single-arm) stay without relation.
  - Seven sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (risk ratios printed negative, published-only estimates superseded by the article, bounds differing between abstract and manuscript, interaction terms, appendix-only results, bare P values, evidence levels, narrative).
  - Admitted 26 of 26 under the ingestion lock, after a demo backup (`hyphagraph-20261226T225735Z-pre-pain-ma-250.dump`) and a clean
    rolled-back preview at the first attempt. Read back 26: 14 uncertain, 11 supporting, 1 neutral.
  - Entity resolution: pain-intensity -> pain (12), treatment-emergent-adverse-events -> adverse-events (1). New slugs to watch: kinesio-taping, group-physiotherapy-led-behavioural-psychological-interventions, patient-global-impression-of-improvement, clinical-global-impression-of-severity.
  - Corpus after: 20,538 active relations, 848 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-250/verifie.csv`.
  - PMIDs: 32379643, 32169731, 31823442, 31816418, 31780447, 31696916, 31544952, 30526011, 30508983, 30277912.
- [x] PAIN-MA-251 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T22:51:08Z | Done: 2026-12-26T22:58:45Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-251/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181), about 230k tokens in all.
  - group a: set to uncertain the favourable rows of 30178503 (comparator inferred from context, sign convention not stated; its RMDQ row already uncertain). Vitamin D rows of 29565945 are kept. 30256990, 29952880 and 29678893 (no estimates with interval) stay without relation. Unpaywall rejected the group's queries (HTTP 422), so no open-access check was done for these five.
  - group b: pain education rows of 29443723 kept as drafted (the reversed interval noted; the 3-month pain row with a bound at 0 already uncertain; the SDU repository and journals.lww.com answered 403). 29549815 (accepted manuscript from the Teesside repository; intervals only in figure images, single-study results) and 29257996, 29207885, 28576500 (no estimates) stay without relation.
  - Nine sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (statements without estimate, intervals only in figures, single-study results, per-study reliability values, moderator tests).
  - Admitted 14 of 14 under the ingestion lock, after a demo backup (`hyphagraph-20261226T225451Z-pre-pain-ma-251.dump`) and a clean
    rolled-back preview at the first attempt. Read back 14: 7 neutral, 4 uncertain, 3 supporting.
  - Entity resolution: pain-intensity -> pain (6), pain-reduction -> analgesic-effects (2, the vitamin D self-reported pain reduction rows of 29565945; the measure stays in outcome_measure). New slugs to watch: none beyond reused slugs.
  - Corpus after: 20,479 active relations, 863 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-251/verifie.csv`.
  - PMIDs: 30256990, 30178503, 29952880, 29678893, 29565945, 29549815, 29443723, 29257996, 29207885, 28576500.
- [x] PAIN-MA-252 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:08:06Z | Done: 2026-12-26T23:15:07Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-252/BRIEF.md` (fibromyalgia brief as in
    PAIN-MA-101, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the pain neuroscience education rows of 35061337 (comparator inferred from the review's aim; pre-post values pooled). Exergame rows of 35033538 were already uncertain (comparator not named; another estimate cannot fit its interval). 35364519 (SMDs without interval), 35347488 and 35184627 (rankings and statements; the LUME repository timed out) stay without relation.
  - group b: set to uncertain the CBT for insomnia rows of 34297651 (its anxiety estimate cannot fit its interval; sleep efficiency bound at the null) and the sexual pain row of 34262004 (sign convention inferred). Its sexual dysfunction and satisfaction rows are kept. 34966131, 34652480 and 34296741 (directions or narrative only) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (estimates without interval or outside their intervals, rankings, directions only, narrative).
  - Admitted 18 of 18 under the ingestion lock, after a demo backup (`hyphagraph-20261226T231259Z-pre-pain-ma-252.dump`) and a clean
    rolled-back preview at the first attempt. Read back 18: 16 uncertain, 2 supporting.
  - Entity resolution: pain-intensity -> pain (2), pain-catastrophizing -> pain-catastrophising (1). New slugs to watch: cognitive-behavioral-therapy-for-insomnia, sexual-dysfunction, sexual-satisfaction, exercise-capacity, health-perception.
  - Corpus after: 20,573 active relations, 837 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-252/verifie.csv`.
  - PMIDs: 35364519, 35347488, 35184627, 35061337, 35033538, 34966131, 34652480, 34297651, 34296741, 34262004.
- [x] PAIN-MA-253 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:08:08Z | Done: 2026-12-26T23:15:09Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-253/BRIEF.md` (fibromyalgia brief as in
    PAIN-MA-101, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the expiratory pressure row of 33857393 (other estimates of its abstract lie outside their intervals) and the music therapy rows of 32505520 (no point estimate printed; its McGill estimate contradicts its P value). Psychological therapy cost rows of 33605655 (version of record from the VU Amsterdam repository; spans from the abstract because the PDF text loses minus signs), lifetime stressor rows of 33602373 (version of record, hybrid OA at Cambridge) and pool exercise rows of 32990113 are kept.
  - group b: internet CBT rows of 29984490 kept as drafted; the sexual function row of 30467351 was already uncertain (SMD above 3). 31150373 (Medwave summary read on the publisher page; no numbers in the text), 31106558 (the Lleida repository served a bot check) and 30293405 (reporting scores and kappas) stay without relation.
  - Six sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (estimates outside their intervals, forest-plot-only values, per-study ICERs, sensitivity analyses, reporting scores, narrative).
  - Admitted 19 of 19 under the ingestion lock, after a demo backup (`hyphagraph-20261226T231400Z-pre-pain-ma-253.dump`) and a clean
    rolled-back preview at the first attempt. Read back 19: 14 supporting, 4 uncertain, 1 neutral.
  - Entity resolution: none. New slugs to watch: psychological-therapy cost targets healthcare-costs and societal-costs, total-abuse, medical-trauma, other-lifetime-stressors.
  - Corpus after: 20,592 active relations, 830 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-253/verifie.csv`.
  - PMIDs: 33857393, 33605655, 33602373, 32990113, 32505520, 31150373, 31106558, 30467351, 30293405, 29984490.
- [x] PAIN-MA-254 Review 10 migraine sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:08:10Z | Done: 2026-12-26T23:12:40Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-254/BRIEF.md` (migraine brief as in
    PAIN-MA-104, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the rTMS rows of 35034064 (comparator differs between results and conclusion). Transcutaneous stimulation rows of 35296960 were already uncertain (comparator not stated; uncontrolled trials pooled). Neck pain prevalence rows of 35166137 are kept (SAGE answered a bot check). 34649707 (odds ratios as ranges) and 34252914 (moderator effects) stay without relation.
  - group b: set to uncertain the fremanezumab row of 34082147 (its erenumab estimates are not centred in their intervals). Acupuncture and topiramate rows of 33393102 were already uncertain (comparator not named; only a Research Square preprint is free). Tension-type headache threshold rows of 32957796 and the anti-CGRP rows of 32668023 are kept. 33136176 (bare P values) stays without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (estimates outside their intervals, odds ratios as ranges, moderator effects, rankings, bare P values, descriptive ratios, narrative).
  - Admitted 17 of 17 under the ingestion lock, after a demo backup (`hyphagraph-20261226T231125Z-pre-pain-ma-254.dump`) and a clean
    rolled-back preview at the first attempt. Read back 17: 9 supporting, 8 uncertain.
  - Entity resolution: monthly-headache-days -> headache (3), monthly-migraine-days -> migraine (2), pain-intensity -> pain (2);
    the day counts stay in outcome_measure. New slugs to watch: transcutaneous-nerve-stimulation, monthly-migraine-headache-days.
  - Corpus after: 20,555 active relations, 841 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-254/verifie.csv`.
  - PMIDs: 35296960, 35166137, 35034064, 34649707, 34252914, 34082147, 33393102, 33136176, 32957796, 32668023.
- [x] PAIN-MA-255 Review 10 chronic pelvic pain sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:15:14Z | Done: 2026-12-26T23:22:50Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-255/BRIEF.md` (chronic pelvic pain brief as in
    PAIN-MA-102, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the tibial nerve stimulation rows of 35032328 (pooled results look like overactive bladder), the pharmacotherapy rows of 33638677 (its botulinum toxin estimates contradict their stated direction) and the low-intensity shock wave rows of 33434323 (sign convention assumed). The placebo-arm rows of 35133667 were already uncertain (within-arm change). 33550164 (no pooled estimates) stays without relation.
  - group b: set to uncertain the shock wave rows of 32233224 (another of its estimates is off the centre of its interval; control type not stated). Flavonoid rows of 31130294 were already uncertain (odds ratio orientation not stated; a mean difference labelled OR). Sexual function rows of 31227839 are kept. 32886173 (rankings) and 31037757 (bare P values) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (rankings, bare P values, estimates off their intervals, uncommon comparators, baseline checks, narrative).
  - Admitted 34 of 34 under the ingestion lock, after a demo backup (`hyphagraph-20261226T232005Z-pre-pain-ma-255.dump`) and a clean
    rolled-back preview at the first attempt. Read back 34: 25 uncertain, 8 supporting, 1 neutral.
  - Entity resolution: numeric-pain-rating-scale -> numeric-rating-scale (3). New slugs to watch: maximum-urinary-flow-rate, transcutaneous-tibial-nerve-stimulation, percutaneous-tibial-nerve-stimulation, tibial-nerve-stimulation, cyclosporine-a, urologic-chronic-pelvic-pain-syndrome, flavonoids, chronic-prostatitis, chronic-bacterial-prostatitis.
  - Corpus after: 20,646 active relations, 816 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-255/verifie.csv`.
  - PMIDs: 35133667, 35032328, 33638677, 33550164, 33434323, 32886173, 32233224, 31227839, 31130294, 31037757.
- [x] PAIN-MA-256 Review 10 other-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:15:17Z | Done: 2026-12-26T23:22:48Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-256/BRIEF.md` (mixed chronic-pain-adjacent brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the home-based physical activity rows of 33945907 (its quality of life estimate is off the centre of its interval; scale direction not stated) and the movement representation rows of 34592050 (comparator inferred). Discopexy rows of 34034997 were already uncertain (within-arm change). 35044552 (bare P values), 32833792 (estimates without interval) stay without relation.
  - group b: set to uncertain the electroacupuncture rows of 30826129 (two other estimates of its abstract have garbled or off-centre intervals) and the chronic Q fever rows of 32661808 (role assignment read from the abstract). Lupus sleep rows of 32748069 and JAK inhibitor harm rows of 31926171 (gastrojournal.org answered 403) are kept. 31027859 (bare P values) stays without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (bare P values, estimates without interval, garbled or off-centre intervals, narrative).
  - Admitted 20 of 20 under the ingestion lock, after a demo backup (`hyphagraph-20261226T231850Z-pre-pain-ma-256.dump`) and a clean
    rolled-back preview at the first attempt. Read back 20: 13 uncertain, 6 supporting, 1 contradicting.
  - Entity resolution: complex-regional-pain-syndrome-type-1 -> crps-i (2). New slugs to watch: movement-representation-strategies, discopexy, temporomandibular-joint-internal-derangement, home-based-physical-activity, autoimmune-rheumatic-diseases, daytime-dysfunction, vascular-infection, abscess, activities-of-daily-living.
  - Corpus after: 20,612 active relations, 823 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-256/verifie.csv`.
  - PMIDs: 35044552, 34592050, 34034997, 33945907, 32833792, 32748069, 32661808, 31926171, 31027859, 30826129.
- [x] PAIN-MA-257 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:15:20Z | Done: 2026-12-26T23:22:53Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-257/BRIEF.md` (mixed chronic-pain-adjacent brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the endometriosis and migraine row of 32552576 (interval symmetric on the linear scale). The gepant nausea row of 32515018 was already uncertain (outcome direction ambiguous). CRPS type I rows of 35104332, vitamin C rows of 34961681 and graded exercise harm rows of 34091377 are kept.
  - group b: set to uncertain the serotonin and CGRP rows of 32293721 (comparator not stated) and the placebo-arm proportion rows of 31919565 (placebo phenomena, as in PAIN-MA-126). Ubrogepant rows of 32193827 are kept. 32146336 (bare P values) and 31635478 (risk ratios without interval) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (bare P values, estimates without interval or unit, dose subgroups without estimate, moderators, narrative).
  - Admitted 31 of 31 under the ingestion lock, after a demo backup (`hyphagraph-20261226T232119Z-pre-pain-ma-257.dump`) and a clean
    rolled-back preview at the first attempt. Read back 31: 14 uncertain, 10 supporting, 5 contradicting, 2 neutral.
  - Entity resolution: gepants -> cgrp-receptor-antagonists (1), pain-intensity -> pain (2). New slugs to watch: bisphosphonates, ketamine, functional-outcome, self-rated-clinical-deterioration, treatment-withdrawal, blood-calcitonin-gene-related-peptide, absence-of-most-bothersome-symptom, absence-of-photophobia, absence-of-phonophobia, absence-of-nausea, normal-function, placebo-50-percent-responder-rate, nocebo-dropout.
  - Corpus after: 20,677 active relations, 808 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-257/verifie.csv`.
  - PMIDs: 35104332, 34961681, 34091377, 32552576, 32515018, 32293721, 32193827, 32146336, 31919565, 31635478.
- [x] PAIN-MA-258 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:25:54Z | Done: 2026-12-26T23:31:51Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-258/BRIEF.md` (mixed chronic-pain-adjacent brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the occipital nerve block rows of 31568309 (control type not stated) and the inflammatory protein rows of 31465778 (no interval; effect-size type not named). Sacral neuromodulation rows of 30874835 were already uncertain (within-arm change). Acupuncture rows of 31204859 are kept. 30849922 (bare P values; tandfonline.com answered a bot check) stays without relation.
  - group b: set to uncertain the botulinum toxin harm row of 30589800 (no interval) and the intravesical instillation row of 30552935 (overactive bladder and bladder pain pooled). Erenumab rows of 30793254, the other botulinum toxin rows of 30589800 and the secretagogue rows of 30088533 (version of record, gold OA at SciELO) are kept. 30056195 (within-arm change off its interval) stays without relation.
  - Nine sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (bare P values, estimates off their intervals, single trials, derived numbers needed to treat, within-arm changes, narrative).
  - Admitted 35 of 35 under the ingestion lock, after a demo backup (`hyphagraph-20261226T233038Z-pre-pain-ma-258.dump`) and a clean
    rolled-back preview at the first attempt. Read back 35: 20 supporting, 14 uncertain, 1 neutral.
  - Entity resolution: migraine-frequency -> migraine (2), monthly-migraine-days -> migraine (2), monthly-headache-days -> headache (1), pain-intensity -> pain (5), c-reactive-protein -> crp (1); the measures stay in outcome_measure. New slugs to watch: greater-occipital-nerve-block, tumor-necrosis-factor, interleukin-2, transforming-growth-factor-beta, sacral-neuromodulation, acute-migraine-specific-medication-days, intestinal-secretagogues, spontaneous-bowel-movement-after-medication, global-symptom-relief.
  - Corpus after: 20,755 active relations, 787 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-258/verifie.csv`.
  - PMIDs: 31568309, 31465778, 31204859, 30874835, 30849922, 30793254, 30589800, 30552935, 30088533, 30056195.
- [x] PAIN-MA-259 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:25:57Z | Done: 2026-12-26T23:31:49Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-259/BRIEF.md` (mixed chronic-pain-adjacent brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the recurrence row of 29231356 (agent scope applied by assumption). Ketamine rows of 29404715 were already uncertain (single-arm proportions). Cochrane non-drug treatment rows of 30019814, the IBS urinary symptom rows of 29595038, the fibromyalgia cognition row of 29528888 and the other acupuncture row of 29231356 are kept. Unpaywall refused the group's queries, so no open-access check was done for these five.
  - group b: set to uncertain the favourable CBT rows of 28984402 (its fatigue estimate is garbled; timeframe per estimate not stated; Wiley answered 403). Low FODMAP rows of 29129233, interleukin-6 rows of 28886490 and colonic immune cell rows of 28851005 are kept. 28884860 (no estimates) stays without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (garbled or missing estimates, domain effect sizes without interval, meta-regression, single studies, narrative).
  - Admitted 29 of 29 under the ingestion lock, after a demo backup (`hyphagraph-20261226T232918Z-pre-pain-ma-259.dump`) and a clean
    rolled-back preview at the first attempt. Read back 29: 22 supporting, 7 uncertain.
  - Entity resolution: interleukin-6 -> il-6 (2), cognitive-behavioral-therapy -> cognitive-behavioural-therapy (4), gastrointestinal-symptoms -> gastrointestinal-issues (1). New slugs to watch: physical-activity-programme, lower-urinary-tract-symptoms, pain-relief-of-30-percent-or-more, mucosal-cd3-t-cell-count, mucosal-cd4-t-cell-count.
  - Corpus after: 20,720 active relations, 795 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-259/verifie.csv`.
  - PMIDs: 30019814, 29595038, 29528888, 29404715, 29231356, 29129233, 28984402, 28886490, 28884860, 28851005.
- [x] PAIN-MA-260 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:25:59Z | Done: 2026-12-26T23:31:47Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-260/BRIEF.md` (mixed chronic-pain-adjacent brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 210k tokens in all.
  - group a: set to uncertain the catamenial pneumothorax proportions of 28762057 (case reports and series, no interval) and the favourable Blastocystis rows of 28668983 (an erratum is listed and was not read); its neutral rows are kept. 28687050 (ranges of averages), 28617258 (within-arm narrative; iss.it answered a block page) and 28591499 (Markov model outputs) stay without relation.
  - group b: set to uncertain the trigeminal threshold row of 28557358 (off the centre of its interval); its remote-area row is kept. The seminal zinc row of 28488229 was already uncertain (SMD of about 21, no interval). 28579409 (fertstert.org answered a bot check), 28508937 (prevalences without interval), 28438274 (no pooling) stay without relation.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (ranges across studies, prevalences without interval, model outputs, P inequalities, statements without estimate, narrative).
  - Admitted 14 of 14 under the ingestion lock, after a demo backup (`hyphagraph-20261226T232817Z-pre-pain-ma-260.dump`) and a clean
    rolled-back preview at the first attempt. Read back 14: 11 uncertain, 2 neutral, 1 supporting.
  - Entity resolution: none. New slugs to watch: endometrial-implants, diaphragmatic-perforations, pelvic-endometriosis, dientamoeba-fragilis-infection, seminal-plasma-zinc.
  - Corpus after: 20,691 active relations, 804 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-260/verifie.csv`.
  - PMIDs: 28762057, 28687050, 28668983, 28617258, 28591499, 28579409, 28557358, 28508937, 28488229, 28438274.
- [x] PAIN-MA-261 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-222.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:31:56Z | Done: 2026-12-26T23:38:11Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-261/BRIEF.md` (mixed chronic-pain-adjacent brief as in
    PAIN-MA-180, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the vertebral fracture row of 28421263 (comparator assumed), the bisphosphonate pain rows of 28408275 (SMDs near 2.5, interval printed in reverse order) and the TAP2 rows of 28405734 (attributed by position). Its TAP1 rows, the other fracture rows and the bisphosphonate harm row are kept. 28419845 (bare P values, within-group change) and 28339429 (no estimate, meta-regression) stay without relation.
  - group b: set to uncertain the Bifidobacterium infantis rows of 28166427 (six studies pooled of five included; SMD sign read from the wording). Vitamin C row of 28274883, myocardial infarction rows of 28219882 and electrical stimulation rows of 28158150 (version of record, free at Pain Physician) are kept. 28179092 (SMDs with bare P values) stays without relation.
  - Nine sources are abstract only (Europe PMC lists none in PMC; Unpaywall was not queried by either group). Drafters' deferrals accepted: see disposition.csv (bare P values, derived numbers needed to harm, meta-regression, single studies, narrative).
  - Admitted 27 of 27 under the ingestion lock, after a demo backup (`hyphagraph-20261226T233606Z-pre-pain-ma-261.dump`) and a clean
    rolled-back preview at the first attempt. Read back 27: 13 supporting, 8 uncertain, 6 neutral.
  - Entity resolution: pain-intensity -> pain (5), complex-regional-pain-syndrome-type-1 -> crps-i (4), vertebral-fracture -> vertebral-fractures (1). New slugs to watch: non-vertebral-fracture, tap1-333val-allele, tap1-637gly-allele, tap2-565thr-allele, composite-probiotics-containing-bifidobacterium-infantis.
  - Corpus after: 20,818 active relations, 772 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-261/verifie.csv`.
  - PMIDs: 28421263, 28419845, 28408275, 28405734, 28339429, 28274883, 28219882, 28179092, 28166427, 28158150.
- [x] PAIN-MA-262 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:31:59Z | Done: 2026-12-26T23:38:13Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-262/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: set to uncertain the MMP-1 row of 27659332 (endometriosis and adenomyosis pooled) and the robotic laparoscopy rows of 27328505 (abstract and results disagree on the included studies; version of record at IMR Press). ESR1 rows of 27373811 (rbmojournal.com answered 403; one off-centre estimate already uncertain) and GnRH agonist rows of 27052442 are kept. 27620811 (no estimates) stays without relation.
  - group b: rows kept as drafted (CYP19 and p53 polymorphism rows of 26897397 and 26493553, nerve-sparing surgery rows of 26479158, GST null genotype rows of 26370772 in Chinese populations, continuous contraceptive rows of 26364832). Unpaywall was not queried for this group.
  - Nine sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (null results without estimate, per-study and single-study rows, subgroups without estimate, heterogeneity).
  - Admitted 27 of 27 under the ingestion lock, after a demo backup (`hyphagraph-20261226T233701Z-pre-pain-ma-262.dump`) and a clean
    rolled-back preview at the first attempt. Read back 27: 13 supporting, 10 neutral, 4 uncertain.
  - Entity resolution: length-of-hospital-stay -> hospital-length-of-stay (1). New slugs to watch: mmp-1-1607-1g-2g, esr1-ta-n-short-allele, esr1-ta13-repeat, esr1-ta20-repeat, cyp19-rs10046.
  - Corpus after: 20,845 active relations, 763 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-262/verifie.csv`.
  - PMIDs: 27659332, 27620811, 27373811, 27328505, 27052442, 26897397, 26493553, 26479158, 26370772, 26364832.
- [x] PAIN-MA-263 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:32:00Z | Done: 2026-12-26T23:38:10Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-263/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181), about 220k tokens in all.
  - group a: rows kept as drafted (tumour marker rows of 26246541, its CA19-9 Asian SMD of 9.65 already uncertain; TP53 rows of 26194887; endometrioma IVF and surgery rows of 26168799, the free OUP PDF answered 403; the survival row of 26096232). 26337243 (bare P values) stays without relation.
  - group b: set to uncertain the haemostasis rows of 25913247 (its FSH estimate is far off its interval), the codominant ICAM-1 row of 25859827 (polymorphism not stated; its borderline rows already uncertain) and the endometrioma IVF rows of 25982092 (control group not defined). TP53 rows of 25819169 are kept. 26051099 (ranges without interval) stays without relation. Unpaywall was not queried for this group.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (bare P values, ranges without interval, estimates off their intervals, subgroups without estimate, interaction tests, narrative).
  - Admitted 36 of 36 under the ingestion lock, after a demo backup (`hyphagraph-20261226T233458Z-pre-pain-ma-263.dump`) and a clean
    rolled-back preview at the first attempt. Read back 36: 19 supporting, 10 uncertain, 7 neutral.
  - Entity resolution: ca-125-level -> ca-125 (4). New slugs to watch: ca-15-3-level, icam-1-gene-polymorphisms.
  - Corpus after: 20,791 active relations, 779 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-263/verifie.csv`.
  - PMIDs: 26337243, 26246541, 26194887, 26168799, 26096232, 26051099, 25982092, 25913247, 25859827, 25819169.
- [x] PAIN-MA-264 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:41:16Z | Done: 2026-12-26T23:47:30Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-264/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181, Unpaywall check now required), about 210k tokens in all.
  - group a: rows kept as drafted (VEZT rows of 25678572, Unpaywall green copy is a submitted version and was not read; haemostasis row of 25573183; ART rows of 25560108, its miscarriage odds ratio marginally off-centre but neutral; CYP17 rows of 25511200). 25680339 (single-cohort estimates, pooled hazard ratios not printed) stays without relation. Unpaywall: four closed.
  - group b: set to uncertain the laparoscopic surgery rows of 25286781 (comparators pooled, randomised and non-randomised trials mixed; the gold ScienceDirect PDF answered 403). GST rows of 25461363 and 25443469 and the antral follicle rows of 25085800 (two already uncertain; the OUP PDF answered 403, the Zenodo copy is a submitted version) are kept. 25288268 (accuracy without interval) stays without relation. Unpaywall: three closed, one gold, one green.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (single-cohort estimates, accuracy pairs without interval, subgroups without estimate, publication bias, narrative).
  - Admitted 24 of 24 under the ingestion lock, after a demo backup (`hyphagraph-20261226T234418Z-pre-pain-ma-264.dump`) and a clean
    rolled-back preview at the first attempt. Read back 24: 11 supporting, 9 neutral, 4 uncertain.
  - Entity resolution: none. New slugs to watch: vezt-rs10859871, suture-or-hemostatic-sealant-hemostasis, cyp17-t-c-polymorphism, laparoscopic-surgery.
  - Corpus after: 20,869 active relations, 755 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-264/verifie.csv`.
  - PMIDs: 25680339, 25678572, 25573183, 25560108, 25511200, 25461363, 25443469, 25288268, 25286781, 25085800.
- [x] PAIN-MA-265 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:41:18Z | Done: 2026-12-26T23:47:33Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-265/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181, Unpaywall check now required), about 210k tokens in all.
  - group a: set to uncertain the COMT and CYP1B1 rows of 24965973 (endometriosis and adenomyosis pooled; rs numbers mapped by the drafter). p53 rows of 24999736 and the adenomyosis row of 24745831 are kept (its quote is the abstract sentence; the Zenodo copy looks typeset but Unpaywall calls it a submitted version). 24943061 (ranges without interval) and 24791888 (narrative only; mednexus.org answered a Cloudflare 403) stay without relation. Unpaywall: three closed.
  - group b: rows kept as drafted (Cochrane laparoscopic surgery rows of 24696265, its miscarriage comparator printed as diagnostic laparotomy; ART staging rows of 24639087, one bound at the null already uncertain, the bronze Wiley PDF answered 403; adenomyosis IVF rows of 24622619, the Zenodo copy is a submitted version and was not read). 24728145 and 24597248 (narrative only) stay without relation. Unpaywall: two closed, one bronze, one green, one without DOI.
  - All ten sources are abstract only for the quoted spans (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (ranges without interval, per-study rows, single studies, meta-regression, narrative).
  - Admitted 24 of 24 under the ingestion lock, after a demo backup (`hyphagraph-20261226T234622Z-pre-pain-ma-265.dump`) and a clean
    rolled-back preview at the first attempt. Read back 24: 14 supporting, 6 neutral, 3 uncertain, 1 contradicting.
  - Entity resolution: overall-pain -> pain (3), the measure stays in outcome_measure. New slugs to watch: cyp1b1-rs1056836, live-birth-or-ongoing-pregnancy, pain-free.
  - Corpus after: 20,932 active relations, 740 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-265/verifie.csv`.
  - PMIDs: 24999736, 24965973, 24943061, 24791888, 24745831, 24728145, 24696265, 24639087, 24622619, 24597248.
- [x] PAIN-MA-266 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:41:19Z | Done: 2026-12-26T23:47:31Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-266/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181, Unpaywall check now required), about 210k tokens in all.
  - group a: set to uncertain the add-back bone density row of 24016475 (SMD direction not stated) and the TNF-alpha -238 and IL-6 -174 rows of 24308758 (genetic model not stated; the Wiley PDF answered 403). Coffee and caffeine rows of 24481690, the other TNF-alpha rows and the GSTP1 rows of 24183097 (ejog.org answered 403) are kept. 24417993 (bare P values) stays without relation. Unpaywall: three closed, two without DOI.
  - group b: set to uncertain the cystectomy recurrence rows of 23751250 mapped to endometrioma recurrence and the current-drinker row of 23707678 (comparator implied). Contraceptive rows of 23919282, IVF rows of 23834505, the other cystectomy and alcohol rows and the LNG-IUS rows of 23660087 (the gold SAGE PDF answered a bot-check 403; its LDL row already uncertain) are kept. Unpaywall: four closed, one gold.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (bare P values, estimates off their intervals, outcomes without estimate, narrative).
  - Admitted 39 of 39 under the ingestion lock, after a demo backup (`hyphagraph-20261226T234523Z-pre-pain-ma-266.dump`) and a clean
    rolled-back preview at the first attempt. Read back 39: 19 neutral, 13 supporting, 7 uncertain.
  - Entity resolution: pain-intensity -> pain (2). New slugs to watch: coffee-or-caffeine-intake, il-6-174-c-g-polymorphism, gstp1-313a-g-polymorphism, gnrh-agonist-with-add-back, oral-contraceptives-after-conservative-surgery, endometriosis-remission, endometriosis-symptom-recurrence, asrm-endometriosis-stage-score.
  - Corpus after: 20,908 active relations, 746 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-266/verifie.csv`.
  - PMIDs: 24481690, 24417993, 24308758, 24183097, 24016475, 23919282, 23834505, 23751250, 23707678, 23660087.
- [x] PAIN-MA-267 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:47:37Z | Done: 2026-12-26T23:54:14Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-267/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181, Unpaywall check required), about 210k tokens in all.
  - group a: set to uncertain the rs1333049 row of 23142796 (single replication study, not pooled). Cochrane LNG-IUD rows of 23440798 and the VEGF +936 rows of 23061744 (version of record from the Lirias repository; Wiley answered 403) are kept. 23613250 (bronze PDF answered 404) and 23237776 (no estimates) stay without relation. Unpaywall: three closed, one bronze, one green.
  - group b: set to uncertain the Hardy-Weinberg subgroup row of 22890138 (authors attribute it to small-study bias) and the VEGF rows of 22781068 (reference genotype not stated). The Caucasian PvuII row, the AMH row of 22723324 (within-patient change, already uncertain), the oral contraceptive rows of 22646295 and the TGF-beta1 rows of 22633168 are kept. Unpaywall: four closed, one without DOI.
  - Nine sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (directions without estimate, bare P values, broken table text layers, sensitivity analyses, publication bias, narrative).
  - Admitted 24 of 24 under the ingestion lock, after a demo backup (`hyphagraph-20261226T235038Z-pre-pain-ma-267.dump`) and a clean
    rolled-back preview at the first attempt. Read back 24: 10 supporting, 7 uncertain, 6 neutral, 1 contradicting.
  - Entity resolution: pain-intensity -> pain (1). New slugs to watch: vegf-936c-t-polymorphism, tgfb1-509c-t-polymorphism, menstrual-pattern-change.
  - Corpus after: 20,956 active relations, 732 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-267/verifie.csv`.
  - PMIDs: 23613250, 23440798, 23237776, 23142796, 23061744, 22890138, 22781068, 22723324, 22646295, 22633168.
- [x] PAIN-MA-268 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:47:40Z | Done: 2026-12-26T23:54:17Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-268/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181, Unpaywall check required), about 210k tokens in all.
  - group a: set to uncertain the HSD17B1 row of 22613790 (rs number mapped by the drafter). The PR row (neutral), the VEGF +936 rows of 22392487, the pentoxifylline rows of 22258970 (comparator not named, already uncertain; the green PMC copy is the 2021 update and was not read) and the p53 rows of 22258307 are kept. 20844546 (no estimates; nature.com answered 503) stays without relation. Unpaywall: four closed, one green.
  - group b: set to uncertain the pentoxifylline rows of 19588441 (earlier version of 22258970, same estimates) and the laparoscopic surgery rows of 20091519 and 19821276 (earlier versions of the Cochrane review 24696265 admitted in PAIN-MA-265), so the same trials are not counted twice. The oral contraceptive rows of 20833638 (typeset copy on Zenodo, labelled submitted version by Unpaywall) are kept. 20646538 (accuracy without interval) stays without relation. Unpaywall: three closed, one green, one without record.
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (misprinted bound, no estimates, sensitivity analyses, publication bias, narrative).
  - Admitted 29 of 29 under the ingestion lock, after a demo backup (`hyphagraph-20261226T235307Z-pre-pain-ma-268.dump`) and a clean
    rolled-back preview at the first attempt. Read back 29: 10 supporting, 10 uncertain, 9 neutral.
  - Entity resolution: pain-intensity -> pain (2). New slugs to watch: pgr-p1-p2-polymorphism, fetal-loss, pentoxifylline.
  - Corpus after: 21,008 active relations, 720 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-268/verifie.csv`.
  - PMIDs: 22613790, 22392487, 22258970, 22258307, 20844546, 20833638, 20646538, 20091519, 19821276, 19588441.
- [x] PAIN-MA-269 Review 10 endometriosis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:47:42Z | Done: 2026-12-26T23:54:15Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-269/BRIEF.md` (endometriosis brief as in
    PAIN-MA-96, no-PMC rule as in PAIN-MA-181, Unpaywall check required), about 210k tokens in all.
  - group a: set to uncertain the danazol-comparison rows of 19588398 (formula not named; slug from the 2012 update). The gestrinone rows, the excision rows of 18425908 (CD004992.pub3; the green PMC copy is the later pub4 and was not read) and the endometrioma ART rows of 16984764 (control group not defined; Elsevier answered 403) are kept. 18692796 (no estimates) and 17056043 (descriptive costs; fertstert.org answered a Cloudflare 403) stay without relation. Unpaywall: three bronze, one green, one closed.
  - group b: set to uncertain the supporting cystectomy rows of 16034960 (CD004992.pub2): PubMed marks it superseded and its estimates repeat those of 18425908, admitted in the same batch, so the older version stays visible without counting the same trials twice. 16675908, 16291859, 16289302 and 16244490 stay without relation (meta-regression, approximate effects, narrative). Unpaywall: five closed.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (non-significance without estimate, bare P values, descriptive costs, narrative).
  - Admitted 23 of 23 under the ingestion lock, after a demo backup (`hyphagraph-20261226T235142Z-pre-pain-ma-269.dump`) and a clean
    rolled-back preview at the first attempt. Read back 23: 10 uncertain, 7 supporting, 6 neutral.
  - Entity resolution: none. New slugs to watch: non-menstrual-pelvic-pain-recurrence, ovarian-follicular-response, spontaneous-pregnancy.
  - Corpus after: 20,979 active relations, 728 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-269/verifie.csv`.
  - PMIDs: 19588398, 18692796, 18425908, 17056043, 16984764, 16675908, 16291859, 16289302, 16244490, 16034960.
- [x] PAIN-MA-270 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:57:31Z | Done: 2026-12-27T00:03:20Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-270/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the certolizumab row of 27643888 (outcome 'unfavorable effects' mapped to serious adverse events; karger.com answered 403) and the malignancy rows of 27924644 (three diseases pooled). ERAP1 rows of 27108589 are kept. 27924643 (percentages without interval; air.unimi.it answered 403) and 27324038 (ranges without interval) stay without relation. Unpaywall: three closed, one green, one gold.
  - group b: rows kept as drafted (acupuncture rows of 26840422, clinical effect undefined but improvement stated; serum MMP-3 row of 26681054, its bronze PDF answered 404). 27016486 (pooled SMD outside its interval, sign likely lost), 26428207 and 26337175 (no estimates printed) stay without relation. Unpaywall: four closed, one bronze.
  - All ten sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (no estimates, ranges without interval, rankings, publication bias, narrative).
  - Admitted 14 of 14 under the ingestion lock, after a demo backup (`hyphagraph-20261226T235947Z-pre-pain-ma-270.dump`) and a clean
    rolled-back preview at the first attempt. Read back 14: 11 supporting, 3 uncertain.
  - Entity resolution: serious-adverse-events -> adverse-events (1, severity kept as a subgroup key). New slugs to watch: clinical-effect, acupuncture-plus-dmards, serum-mmp-3, erap1-rs27980, erap1-rs27582.
  - Corpus after: 21,022 active relations, 715 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-270/verifie.csv`.
  - PMIDs: 27924644, 27924643, 27643888, 27324038, 27108589, 27016486, 26840422, 26681054, 26428207, 26337175.
- [x] PAIN-MA-271 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:57:33Z | Done: 2026-12-27T00:03:21Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-271/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the PD-1 rows of 26232179: its rs2227982 odds ratios repeat those of 25270018 (PD-1.9 C/T, PAIN-MA-272), likely the same pooled data; the slugs pd-1-rs2227982 and pdcd1-pd-1-9-c-t name the same variant and should be merged. Tripterygium rows of 26255190 (comparator and direction not stated, all uncertain) and CTLA-4 rows of 26176417 (Wiley answered a bot-check 403) are kept. 26125709 (prioritised genes, signs contradict the text) and 25868095 (no estimates) stay without relation. Unpaywall: three closed, two bronze (one 403, one 404).
  - group b: set to uncertain the Asian-subgroup IIEF rows of 25448789 (another estimate of that subgroup lies outside its interval; version of record from jrheum.org). Its overall and White rows, the cardiovascular rows of 25455683 (incidence intervals not labelled) and the home exercise rows of 25771852 (comparator not stated, already uncertain) are kept. 25579502 (costs without interval) and 25817437 (bare P values) stay without relation. Unpaywall: three closed, one bronze, one green.
  - Nine sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (copy errors, estimates outside their intervals, bare P values, single studies, costs, sensitivity analyses).
  - Admitted 37 of 37 under the ingestion lock, after a demo backup (`hyphagraph-20261227T000100Z-pre-pain-ma-271.dump`) and a clean
    rolled-back preview at the first attempt. Read back 37: 17 uncertain, 14 supporting, 6 neutral.
  - Entity resolution: home-based-exercise-program -> exercise (3), pain-intensity -> pain (1), c-reactive-protein -> crp (1). New slugs to watch: pd-1-rs2227982, ctla-4-plus49-a-g-polymorphism, bath-ankylosing-spondylitis-global-score, pillow-wall-distance, iief-erectile-function, iief-orgasmic-function, iief-sexual-desire, iief-intercourse-satisfaction, iief-overall-satisfaction.
  - Corpus after: 21,059 active relations, 709 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-271/verifie.csv`.
  - PMIDs: 26255190, 26232179, 26176417, 26125709, 25868095, 25817437, 25771852, 25579502, 25455683, 25448789.
- [x] PAIN-MA-272 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-26T23:57:35Z | Done: 2026-12-27T00:03:23Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-272/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: rows kept as drafted (TNF inhibitor and glucocorticoid bone density rows of 25418272, rheumatoid arthritis and ankylosing spondylitis kept apart by a subgroup key; ERAP1 rows of 25401226; PD-1 rows of 25270018). 25388909 (rankings, no estimates) and 25351868 (no estimates) stay without relation. Unpaywall: four closed, one without DOI.
  - group b: set to uncertain the MICA-TM A9 row of 25060517 (text says risk, odds ratio below 1). Periodontitis row of 25213130, vitamin D rows of 25199851 (exact P values without interval), the other MICA-TM rows, the PDCD1 rows of 24942602 and the TNF inhibitor bone density rows of 24909809 (changes from baseline, already uncertain) are kept. The slugs pdcd1-pd1-9-polymorphism, pdcd1-pd-1-9-c-t and pd-1-rs2227982 name the same variant and should be merged. Unpaywall: five closed.
  - All ten sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (per-study ranges, threshold P values, no estimates, rankings, heterogeneity).
  - Admitted 41 of 41 under the ingestion lock, after a demo backup (`hyphagraph-20261227T000203Z-pre-pain-ma-272.dump`) and a clean
    rolled-back preview at the first attempt. Read back 41: 23 supporting, 9 neutral, 8 uncertain, 1 contradicting.
  - Entity resolution: total-hip-bone-mineral-density -> hip-bone-mineral-density (2), serum-25-hydroxyvitamin-d -> item-25-hydroxyvitamin-d (3), c-reactive-protein -> crp (1). New slugs to watch: hand-bone-mineral-density, pdcd1-pd-1-9-c-t, pdcd1-pd1-3-polymorphism, pdcd1-pd1-5-polymorphism, pdcd1-pd1-9-polymorphism, mica-tm-a5-1-allele, mica-tm-a9-allele, mica-tm-a4-phenotype.
  - Corpus after: 21,100 active relations, 701 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-272/verifie.csv`.
  - PMIDs: 25418272, 25401226, 25388909, 25351868, 25270018, 25213130, 25199851, 25060517, 24942602, 24909809.
- [x] PAIN-MA-273 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:03:28Z | Done: 2026-12-27T00:09:58Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-273/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: the diastolic function rows of 24655534 are kept. 24718959 (effect sizes without interval), 24673577, 24618070 and 24506823 (no estimates printed) stay without relation. Unpaywall: five closed; a CommentIn on 24506823 (24576268) is a comment, not an update.
  - group b: set to uncertain the Caucasian -238AA row of 23831259 (identical to the overall estimate) and the IL-1RN row of 23765978 (odds ratios not attributed to contrasts; bronze PDF answered 404). The other TNF-alpha rows and the anti-TNF response rows of 23715113 are kept. 24261772 (no estimates) and 23803306 (no estimates; the gold SAGE PDF answered a Cloudflare 403) stay without relation. Unpaywall: three closed, one gold, one bronze.
  - All ten sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (no estimates, effect sizes without interval, per-study prevalences, unattributed odds ratios, heterogeneity).
  - Admitted 19 of 19 under the ingestion lock, after a demo backup (`hyphagraph-20261227T000715Z-pre-pain-ma-273.dump`) and a clean
    rolled-back preview at the first attempt. Read back 19: 17 supporting, 2 uncertain.
  - Entity resolution: none. New slugs to watch: tnf-alpha-863-c-a-polymorphism, il1rn-rs315952.
  - Corpus after: 21,143 active relations, 688 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-273/verifie.csv`.
  - PMIDs: 24718959, 24673577, 24655534, 24618070, 24506823, 24261772, 23831259, 23803306, 23765978, 23715113.
- [x] PAIN-MA-274 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:03:31Z | Done: 2026-12-27T00:10:00Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-274/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: set to uncertain the cohort rows of 22887649 (single case-control cohort; reference group read by the drafter); its meta-analysis HLA-B60 row is kept. Anti-TNF ASAS20 rows of 23686218 are kept (green copy on arca.fiocruz.br answered 502). 23412168, 22717291 and 22661255 (no estimates; 22661255's indexed title names the wrong cytokine) stay without relation. Unpaywall: four closed, one green.
  - group b: set to uncertain the HLA-B*2706 row of 22324941 (comparison group inferred). IL-23R rows of 22089529 are kept (risk allele and effects model not stated, noted). 22272576 and 22128865 (bare P values, primary studies; 22128865 has an unread erratum) and the Cochrane review 22071858 (rheumatoid arthritis only, no pooled estimate; cochranelibrary.com answered 419) stay without relation. Unpaywall: four closed, one without DOI.
  - All ten sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (no estimates, bare P values, raw proportions, interaction statistics without interval, primary studies).
  - Admitted 11 of 11 under the ingestion lock, after a demo backup (`hyphagraph-20261227T000855Z-pre-pain-ma-274.dump`) and a clean
    rolled-back preview at the first attempt. Read back 11: 5 supporting, 4 uncertain, 2 neutral.
  - Entity resolution: none. New slugs to watch: hla-b60, hla-b27-hla-b60-double-positivity.
  - Corpus after: 21,154 active relations, 684 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-274/verifie.csv`.
  - PMIDs: 23686218, 23412168, 22887649, 22717291, 22661255, 22324941, 22272576, 22128865, 22089529, 22071858.
- [x] PAIN-MA-275 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:03:33Z | Done: 2026-12-27T00:09:57Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-275/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: rows kept as drafted (IL-1 rows of 21962386, ERAP1 rows of 21877190 with the protective allele not named, the anti-TNF ASAS20 row of 21794432, the HLA-B*27 subtype rows of 21418777 scoped as carriage, the IL-23R rows of 21253733). Unpaywall: four closed, one without DOI.
  - group b: set to uncertain the TNF-alpha rows of 19720680 (-308 estimate off the centre of its interval), the HLA-B27-positive -308 row of 20535510 (not robust, authors conclude no association) and the TNF blocker acute-phase row of 20360041 (garbled interval label). The cardiovascular rows of 20890982 and the NSAID row are kept. 21229357 (odds ratios without interval) stays without relation. Unpaywall: five closed.
  - All ten sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (odds ratios without interval, no estimates, sensitivity analyses, derived NNT, heterogeneity).
  - Admitted 24 of 24 under the ingestion lock, after a demo backup (`hyphagraph-20261227T000615Z-pre-pain-ma-275.dump`) and a clean
    rolled-back preview at the first attempt. Read back 24: 18 supporting, 4 uncertain, 2 neutral.
  - Entity resolution: none. New slugs to watch: il1f10-rs3811581, hla-b-2705, hla-b-2706, hla-b-2707, il23r-rs1004819, acute-phase-reactants.
  - Corpus after: 21,124 active relations, 692 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-275/verifie.csv`.
  - PMIDs: 21962386, 21877190, 21794432, 21418777, 21253733, 21229357, 20890982, 20535510, 20360041, 19720680.
- [x] PAIN-MA-276 Review 10 axial spondyloarthritis sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:13:09Z | Done: 2026-12-27T00:19:20Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-276/BRIEF.md` (axial spondyloarthritis brief as in
    PAIN-MA-99, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the IL-23R row of 19189980 (approximate odds ratio, no interval; erratum listed) and the serious infection row of 19640854 (erratum listed and not read; the green UNIGE copy is restricted). Etanercept uveitis rows of 19465402 are kept. 19029168 (no estimates) and 18560177 (linkage ranks) stay without relation. Unpaywall: four closed, one green.
  - group b: the IL-1 gene cluster rows of 17459217 are kept (Caucasian and Mongolian associations run in opposite directions and both stay visible). 18525349 (narrative), 18230629 (accuracy without interval; a 'free after 12 months' BMJ link was not fetched), 18063673 (bare P values) and 17545684 (cost model outputs) stay without relation. Unpaywall: four closed, one without DOI.
  - All ten sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (raw counts, inequality P values, approximate figures, linkage ranks, accuracy without interval, cost models).
  - Admitted 12 of 12 under the ingestion lock, after a demo backup (`hyphagraph-20261227T001532Z-pre-pain-ma-276.dump`) and a clean
    rolled-back preview at the first attempt. Read back 12: 8 supporting, 3 uncertain, 1 neutral.
  - Entity resolution: none. New slugs to watch: il1rn-intron-2-vntr-allele-2, il1f8-rs1900287.
  - Corpus after: 21,166 active relations, 680 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-276/verifie.csv`.
  - PMIDs: 19640854, 19465402, 19189980, 19029168, 18560177, 18525349, 18230629, 18063673, 17545684, 17459217.
- [x] PAIN-MA-277 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:13:11Z | Done: 2026-12-27T00:19:21Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-277/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the supporting celiac serology rows of 27753436, quoted from the accepted manuscript on White Rose eprints (version of record not reachable; the precedent for accepted-manuscript values). Mind-body rows of 27646279 (comparator not named, all uncertain), anxiety and depression rows of 27605134 (kclpure answered 403) and microbiota rows of 27300149 (one bound at zero, uncertain) are kept. 27870997 (effect sizes without interval; ScienceDirect answered 403) stays without relation. Unpaywall: two closed, one hybrid, two green.
  - group b: prevalence rows kept as drafted (fatigue in IBS of 27021828; microscopic colitis and functional bowel disorder rows of 26913568). 27046523 (bare P values, mixed population), 26976238 (consensus, no estimate) and 26721342 (effect sizes without interval) stay without relation. Unpaywall: two closed, two gold, one hybrid; each publisher answered a Cloudflare 403 once and was not retried.
  - Nine sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (effect sizes without interval, scrambled table columns, bare P values, consensus statements, heterogeneity).
  - Admitted 41 of 41 under the ingestion lock, after a demo backup (`hyphagraph-20261227T001702Z-pre-pain-ma-277.dump`) and a clean
    rolled-back preview at the first attempt. Read back 41: 29 uncertain, 11 supports, 1 neutral.
  - Entity resolution: gastrointestinal-symptoms -> gastrointestinal-issues (1). New slugs to watch: microscopic-colitis, iga-antigliadin-antibody-seropositivity, endomysial-or-ttg-antibody-seropositivity, endomysial-antibody-seropositivity, tissue-transglutaminase-antibody-seropositivity.
  - Corpus after: 21,207 active relations, 674 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-277/verifie.csv`.
  - PMIDs: 27870997, 27753436, 27646279, 27605134, 27300149, 27046523, 27021828, 26976238, 26913568, 26721342.
- [x] PAIN-MA-278 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:13:13Z | Done: 2026-12-27T00:19:23Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-278/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the supporting microscopic colitis rows of 26453949 (accepted manuscript on White Rose eprints; another interval differs between abstract and results), the guided self-help rows of 26164395 (SMD sign assumed) and the biomarker-combination rows of 26076071 (off-centre estimate, pooled or single not stated). The Rome III rows and the Asian paediatric prevalence row of 26000888 (pure.amsterdamumc.nl answered 403) are kept. 26271445 (publication counts) stays without relation. Unpaywall: one closed, three green, one gold.
  - group b: set to uncertain the Lactobacillus rows of 25748731 (relative risk vs odds ratio labels, heterogeneity stated absent with I2 81%; version of record from J-STAGE). Integrated TCM rows of 25916468, travellers' diarrhoea rows of 25871571 (subgroup order from the sentence) and TNFSF15 rows of 25824902 are kept. 25732419 (Bayesian probabilities without interval) stays without relation. Unpaywall: four closed, one gold.
  - Eight sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (intervals that disagree, single-study figures, raw counts, ratios without interval, Bayesian probabilities, heterogeneity).
  - Admitted 31 of 31 under the ingestion lock, after a demo backup (`hyphagraph-20261227T001808Z-pre-pain-ma-278.dump`) and a clean
    rolled-back preview at the first attempt. Read back 31: 16 uncertain, 11 supporting, 4 neutral.
  - Entity resolution: none. New slugs to watch: collagenous-colitis, lymphocytic-colitis, guided-self-help, travellers-diarrhoea, tcm-combined-with-western-medicine, lactobacillus-probiotics.
  - Corpus after: 21,238 active relations, 666 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-278/verifie.csv`.
  - PMIDs: 26453949, 26271445, 26164395, 26076071, 26000888, 25916468, 25871571, 25824902, 25748731, 25732419.
- [x] PAIN-MA-279 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:19:31Z | Done: 2026-12-27T00:25:58Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-279/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the constipation probiotic row of 25070051 (outside the IBS topic; the synbiotic row was already uncertain) and the age-band row of 25623565 (comparator age group not stated). Fiber rows of 25070054, post-infectious rows of 25348873 and the other Chinese community risk-factor rows of 25623565 (no DOI, so no Unpaywall check) are kept. 25579201 (Hedges g printed only as a range) stays without relation. Unpaywall: four closed, one not checked.
  - group b: set to uncertain the hypnotherapy relief rows of 24901382 (its end-of-therapy SMD lies outside its interval) and dropped its panic-attack row (one drop-out in one arm, no comparison). Antidepressant and psychological therapy rows of 24935275 are kept. 24913335, 24888296 and 24796536 (no estimates, bare P values) stay without relation. Unpaywall: five closed.
  - All ten sources are abstract only (Europe PMC lists none in PMC; 24935275 updates 19001059, see PAIN-MA-281). Drafters' deferrals accepted: see disposition.csv (ranges without estimates, bare P values, prevalences without interval, an estimate outside its interval, narrative).
  - Admitted 22 of 22 under the ingestion lock, after a demo backup (`hyphagraph-20261227T002327Z-pre-pain-ma-279.dump`) and a clean
    rolled-back preview at the first attempt. Read back 22: 13 supports, 5 uncertain, 4 neutral.
  - Entity resolution: none. New slugs to watch: soluble-fiber, bran, treatment-failure, age-30-to-59-years, food-allergy, adequate-symptom-relief.
  - Corpus after: 21,284 active relations, 652 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-279/verifie.csv`.
  - PMIDs: 25623565, 25579201, 25348873, 25070054, 25070051, 24935275, 24913335, 24901382, 24888296, 24796536.
- [x] PAIN-MA-280 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:19:33Z | Done: 2026-12-27T00:26:00Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-280/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the depression row of 24705634 (its anxiety estimate lies outside its interval), the unlabelled efficacy row of 24660576 (ScienceDirect answered 403), the asafoetida row of the Cochrane review 24222383 (pub2, updated by pub3 PMID 31483486; Cochrane answered 412) and the chronic constipation row of 23644388. The other liver-based TCM rows, the heart rate variability rows of 23927739 and the IBS-C linaclotide row are kept. Unpaywall: three closed, one hybrid, one bronze.
  - group b: set to uncertain the cytokine rows of 22897390 (reference genotype not stated, 'respectively' mapping) and the S. thermophilus pain row of 23548007 (bound at the null). The species probiotic rows of 23548007 (Spanish version of record from zaguan.unizar.es; table rows with split digits deferred), the acupuncture-moxibustion row of 23259285 (no DOI) and the antispasmodic rows of 22672854 (ScienceDirect answered 403) are kept. 22444104 (NNH and NNT without interval) stays without relation. Unpaywall: two closed, one hybrid, one gold, one not checked.
  - Nine sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (estimates outside their interval, split table digits, signs that differ between abstracts, no estimate, NNT/NNH without interval).
  - Admitted 36 of 36 under the ingestion lock, after a demo backup (`hyphagraph-20261227T002442Z-pre-pain-ma-280.dump`) and a clean
    rolled-back preview at the first attempt. Read back 36: 17 supports, 11 neutral, 8 uncertain.
  - Entity resolution: none. New slugs to watch: asafoetida, liver-based-traditional-chinese-medicine, heart-rate-variability-hf-power, bifidobacterium-breve-probiotics, eight-species-probiotic-combination, interleukin-10-1082-g-a-polymorphism.
  - Corpus after: 21,320 active relations, 643 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-280/verifie.csv`.
  - PMIDs: 24705634, 24660576, 24222383, 23927739, 23644388, 23548007, 23259285, 22897390, 22672854, 22444104.
- [x] PAIN-MA-281 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:19:35Z | Done: 2026-12-27T00:25:57Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-281/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the post-infectious IBS rows of 22024145 (comparator not stated) and the placebo response row of 20412064 (placebo-arm proportion; Wiley answered 403, the HAL copy is a submitted manuscript and was not used). Breath test rows of 20467896 are kept. 21389791 (ranking without estimates) and 21332036 (narrative) stay without relation. Unpaywall: four closed, one bronze.
  - group b: set to uncertain the antidepressant and psychotherapy rows of 19001059 and the celiac serology rows of 19364994 (earlier reviews by the same group, updated by 24935275 in PAIN-MA-279 and 27753436 in PAIN-MA-277) and the SIBO odds ratio of 19602448 whose criteria are not stated (cghjournal.org answered a bot-check 403). SIBO prevalence rows, 5-HT rows of 19471254 and the probiotic row of 18465170 are kept. Unpaywall: four closed, one bronze.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (rankings and narrative without estimate, background figures, accuracy without interval, NNT without interval).
  - Admitted 24 of 24 under the ingestion lock, after a demo backup (`hyphagraph-20261227T002223Z-pre-pain-ma-281.dump`) and a clean
    rolled-back preview at the first attempt. Read back 24: 15 uncertain, 8 supports, 1 neutral.
  - Entity resolution: none. New slugs to watch: abnormal-breath-test.
  - Corpus after: 21,262 active relations, 658 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-281/verifie.csv`.
  - PMIDs: 22024145, 21389791, 21332036, 20467896, 20412064, 19602448, 19471254, 19364994, 19001059, 18465170.
- [x] PAIN-MA-282 Review 10 irritable bowel syndrome sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:29:08Z | Done: 2026-12-27T00:35:15Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-282/BRIEF.md` (irritable bowel syndrome brief as in
    PAIN-MA-97, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the tegaserod rows of the Cochrane review 17943807 (chronic constipation, or pooled with IBS-C) and the single-trial pizotifen and famotidine rows of the Cochrane paediatric drug review 18254013 (pub2, updated by 24532249). SERT polymorphism rows of 17877505 ('respectively' mapping, all neutral) and the neutral paediatric diet rows of 18254014 (pub2, updated by 19160214) are kept. 18095162 (single-centre percentages, bare P values) stays without relation. Unpaywall: five closed.
  - group b: set to uncertain the placebo response row of 17640177 (placebo-arm proportion). Post-infectious rows of 17661757 and 16928253 are kept (two exposure slugs to check at resolution). 16842449 (narrative; Wiley answered a bot-check 403) and 16316880 (median response without interval) stay without relation. Unpaywall: four closed, one bronze.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (significance without estimate, narrative, implausible interval, medians, correlations).
  - Admitted 21 of 21 under the ingestion lock, after a demo backup (`hyphagraph-20261227T003400Z-pre-pain-ma-282.dump`) and a clean
    rolled-back preview at the first attempt. Read back 21: 9 neutral, 6 supports, 6 uncertain.
  - Entity resolution: abdominal-pain-frequency -> abdominal-pain (1). New slugs to watch: intestinal-infection, infectious-gastroenteritis (one concept? check), pizotifen, famotidine, recurrent-abdominal-pain, abdominal-migraine.
  - Corpus after: 21,371 active relations, 626 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-282/verifie.csv`.
  - PMIDs: 18254014, 18254013, 18095162, 17943807, 17877505, 17661757, 17640177, 16928253, 16842449, 16316880.
- [x] PAIN-MA-283 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:29:11Z | Done: 2026-12-27T00:35:12Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-283/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the booster-session row of 28087567 (accepted manuscript on ORA; osteoarthritis-only estimate). Network rows of 27831982 (direction stated in the abstract; asymmetric Bayesian intervals) are kept. 27723170 (accuracy ranges; Wiley answered 403), 27554077 (effect sizes without interval) and 27501800 (vote counts) stay without relation. Unpaywall: three closed, one green, one bronze.
  - group b: set to uncertain the graded exposure vs graded activity rows of 26235368 (SMD sign reoriented from the wording, one bound at 0.003; Zenodo copy is a preliminary version, not read). Its graded activity vs control rows and the opioid row of 27213267 are kept. 27075679 (narrative; erratum not checked), 27042787 (within-arm change, no DOI) and 26406211 (no estimates) stay without relation. Unpaywall: three closed, one green, one not checked.
  - Nine sources are abstract only (Europe PMC lists none in PMC; no other review versions found). Drafters' deferrals accepted: see disposition.csv (ranges, narrative, within-arm change, effect sizes without interval, rankings, moderator slopes).
  - Admitted 12 of 12 under the ingestion lock, after a demo backup (`hyphagraph-20261227T003205Z-pre-pain-ma-283.dump`) and a clean
    rolled-back preview at the first attempt. Read back 12: 8 supports, 3 uncertain, 1 neutral.
  - Entity resolution: pain-intensity -> pain (1). New slugs to watch: graded-activity, graded-exposure, total-disc-replacement, exercise-and-cognitive-behavioral-therapy, physiotherapist-booster-sessions, exercise-adherence.
  - Corpus after: 21,332 active relations, 639 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-283/verifie.csv`.
  - PMIDs: 28087567, 27831982, 27723170, 27554077, 27501800, 27213267, 27075679, 27042787, 26406211, 26235368.
- [x] PAIN-MA-284 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:29:12Z | Done: 2026-12-27T00:35:13Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-284/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 210k tokens in all.
  - group a: set to uncertain the supporting rows of 25681408 (mixed comparator), 25575094 (another estimate outside its interval; ZHAW copy is a submitted version), 25503883 (erratum listed and not read) and the Cochrane ultrasound review 24627326 (pub2, updated by pub3 PMID 32623724, which is in the corpus). Neutral rows are kept. 24480940 (variance shares, narrative) stays without relation. Unpaywall: three closed, two green.
  - group b: the drug therapy rows of 24284847 were already uncertain (SMDs above 3, comparator not stated; no DOI, so no Unpaywall check); its tramadol row and the lumbar fusion row of 23820296 are neutral and kept. 24138020 (cost model, statements without estimate), 23585633 and 23370072 (qualitative syntheses) stay without relation. Unpaywall: three closed, one green (submitted version, not read), one not checked.
  - All ten sources are abstract only for their spans (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (values that differ between abstract and manuscript, estimates outside their interval, no estimate, cost models, qualitative themes, imputed values).
  - Admitted 18 of 18 under the ingestion lock, after a demo backup (`hyphagraph-20261227T003305Z-pre-pain-ma-284.dump`) and a clean
    rolled-back preview at the first attempt. Read back 18: 11 uncertain, 7 neutral.
  - Entity resolution: pain-intensity -> pain (8), withdrawal-due-to-lack-of-efficacy -> lack-of-efficacy-withdrawal (1). New slugs to watch: lumbar-reposition-absolute-error, lumbar-reposition-constant-error, therapeutic-ultrasound-plus-exercise, partial-opioid-agonists.
  - Corpus after: 21,350 active relations, 633 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-284/verifie.csv`.
  - PMIDs: 25681408, 25575094, 25503883, 24627326, 24480940, 24284847, 24138020, 23820296, 23585633, 23370072.
- [x] PAIN-MA-285 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:35:22Z | Done: 2026-12-27T00:40:56Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-285/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: the yoga rows of 23246998 are kept (comparator 'control conditions'; comment not read). 23336503 (no estimates), 23250234 (cost model), 23168359 (overview) and 22622914 (evidence grading, no DOI) stay without relation. Unpaywall: four closed, one not checked.
  - group b: set to uncertain the spinal manipulation rows of 21593658 (Spine version of the Cochrane review 21328304, admitted in PAIN-MA-167) and the ozone row of 22430658 (mixed steroid and sham controls; version of record read from the Pain Physician DOI). Pilates rows of 21856719 are neutral; the education row of 21705261 was already uncertain. 22622911 (evidence grading, full text read) stays without relation. Unpaywall: two closed, two bronze, one green (submitted version, not read).
  - Eight sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (no estimates, cost models, evidence grading, identical copied estimates, case reports).
  - Admitted 11 of 11 under the ingestion lock, after a demo backup (`hyphagraph-20261227T003945Z-pre-pain-ma-285.dump`) and a clean
    rolled-back preview at the first attempt. Read back 11: 5 supports, 4 uncertain, 2 neutral.
  - Entity resolution: spinal-manipulative-therapy -> spinal-manipulation (2), pain-intensity -> pain (5), pain-relief -> pain (1). New slugs to watch: ozone-therapy, lumbar-disc-herniation.
  - Corpus after: 21,406 active relations, 614 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-285/verifie.csv`.
  - PMIDs: 23336503, 23250234, 23246998, 23168359, 22622914, 22622911, 22430658, 21856719, 21705261, 21593658.
- [x] PAIN-MA-286 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:35:25Z | Done: 2026-12-27T00:40:54Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-286/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: set to uncertain the cross-sectional smoking rows of 20102998 (comparator not restated). Its cohort rows are kept (former smokers neutral). 19996331 (bare P values; Curtin copy is a submitted version), 18843627 (narrative; updated by 26329399) and the guideline reviews 17909211 and 17909210 (ranges across drug classes; erratum not read) stay without relation. Unpaywall: four closed, one green.
  - group b: set to uncertain the supporting tramadol rows of the Cochrane opioid review 17636781 (updated by 23983011; harm comparator inferred). Its naproxen rows are neutral and kept. 17632400 (reporting appraisal), 17443572 (narrative; updated by 17943838 and 18425909; Cochrane answered 412), 17209691 (no estimates) and 16625605 (levels of evidence; updated by 25536022) stay without relation. Unpaywall: four closed, one bronze.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (ranges across classes, levels of evidence, bare P values, narrative).
  - Admitted 15 of 15 under the ingestion lock, after a demo backup (`hyphagraph-20261227T003842Z-pre-pain-ma-286.dump`) and a clean
    rolled-back preview at the first attempt. Read back 15: 9 uncertain, 3 neutral, 3 supports.
  - Entity resolution: pain-intensity -> pain (2). New slugs to watch: former-smoking, current-smoking (reused).
  - Corpus after: 21,395 active relations, 619 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-286/verifie.csv`.
  - PMIDs: 20102998, 19996331, 18843627, 17909211, 17909210, 17636781, 17632400, 17443572, 17209691, 16625605.
- [x] PAIN-MA-287 Review 10 low back pain sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:35:27Z | Done: 2026-12-27T00:40:53Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-287/BRIEF.md` (low back pain brief as in
    PAIN-MA-100, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: set to uncertain the acupuncture rows of 15838072 (erratum listed and not read) and the balneotherapy row of 16449365 (control not stated). Spa therapy, exercise therapy rows of 15867409 and the spinal manipulation row of the Cochrane review 14973958 (pub2; pub3 23440781 is not in the corpus) are kept. 15674889 (effect-size categories only; updated by 20614428, which is in the corpus) stays without relation. Unpaywall: five closed.
  - group b: the spinal manipulation vs sham row of 12779297 is set to uncertain (same pooled estimate as 14973958, by the same authors). 11884907 (no estimate, bare P), 11753768 (levels of evidence), 11295917 (review of reviews) and 10941436 (overview statements, no DOI) stay without relation. Unpaywall: four closed, one not checked.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (statements without estimate, effect-size categories, meta-regression, levels of evidence).
  - Admitted 9 of 9 under the ingestion lock, after a demo backup (`hyphagraph-20261227T003752Z-pre-pain-ma-287.dump`) and a clean
    rolled-back preview at the first attempt. Read back 9: 4 uncertain, 4 supports, 1 neutral.
  - Entity resolution: spinal-manipulative-therapy -> spinal-manipulation (2), pain-intensity -> pain (8). New slugs to watch: none.
  - Corpus after: 21,380 active relations, 621 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-287/verifie.csv`.
  - PMIDs: 16449365, 15867409, 15838072, 15674889, 14973958, 12779297, 11884907, 11753768, 11295917, 10941436.
- [x] PAIN-MA-288 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:41:04Z | Done: 2026-12-27T00:46:47Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-288/BRIEF.md` (fibromyalgia brief as in
    PAIN-MA-101, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 205k tokens in all.
  - group a: set to uncertain the supporting anodal M1 rows of the tDCS review 27983739 (version of record read; another section mislabels its comparison and participant counts). Neutral tDCS rows are kept; the rTMS rows of 27977465 were already uncertain (comparator only in the conclusion). 28084528 (commentary), 28034828 (guideline comparison) and 27989500 (coordinates only) stay without relation. Unpaywall: three closed, one bronze, one gold.
  - group b: set to uncertain the lumbar bone density row of 27921150 (its femoral neck estimate sits on its interval bound). Guided imagery and hypnosis rows of 27896907 and the network rows of 27000046 ('respectively' mapping, Bayesian intervals) are kept; the brain stimulation rows of 27150193 were already uncertain (comparator and metric not stated). 26730713 (estimates only in images; Medwave version of record read) stays without relation. Unpaywall: four closed, one gold.
  - Eight sources are abstract only (Europe PMC lists none in PMC; no other versions found). Drafters' deferrals accepted: see disposition.csv (coordinates only, mislabelled sections, images, rankings, narrative).
  - Admitted 22 of 22 under the ingestion lock, after a demo backup (`hyphagraph-20261227T004421Z-pre-pain-ma-288.dump`) and a clean
    rolled-back preview at the first attempt. Read back 22: 11 uncertain, 7 supports, 4 neutral.
  - Entity resolution: sleep-disturbance -> sleep-disturbances (1), tender-point-count -> tender-points (1), general-health -> health-status (1), psychological-distress -> psychological-issues (2), pain-intensity -> pain (5). New slugs to watch: guided-imagery-or-hypnosis, lumbar-spine-bone-mineral-density.
  - Corpus after: 21,439 active relations, 604 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-288/verifie.csv`.
  - PMIDs: 28084528, 28034828, 27989500, 27983739, 27977465, 27921150, 27896907, 27150193, 27000046, 26730713.
- [x] PAIN-MA-289 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:41:06Z | Done: 2026-12-27T00:46:49Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-289/BRIEF.md` (fibromyalgia brief as in
    PAIN-MA-101, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 205k tokens in all.
  - group a: set to uncertain the body awareness rows of 25603742 (fibromyalgia pooled with chronic fatigue syndrome trials). The crude vitamin D row of 26431141 is kept (no DOI; the adjusted row was already uncertain). 26676810 (no estimates), 25457196 (effect-size categories) and 25185355 (statements; ScienceDirect answered 403) stay without relation. Unpaywall: three closed, one open, one not checked.
  - group b: set to uncertain the oxycodone rows of the Cochrane review 24956205 (pub2, updated by 27465317; neuropathic pain only; two non-significant ratios had been drafted as contradicting) and the COMT rows of 24951880 (another estimate lies outside its interval). Homeopathy rows of 25146079 and MBSR rows of 24290038 are kept (both pool some non-randomised trials, noted). 25139817 (domain counts) stays without relation. Unpaywall: five closed.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (no estimates, effect-size categories, estimates outside their interval, case reports).
  - Admitted 22 of 22 under the ingestion lock, after a demo backup (`hyphagraph-20261227T004517Z-pre-pain-ma-289.dump`) and a clean
    rolled-back preview at the first attempt. Read back 22: 12 uncertain, 8 supports, 2 neutral.
  - Entity resolution: pain-intensity -> pain (3), neuropathic-pain -> neuropathic-pain-conditions (4), serious-adverse-events -> adverse-events (1), withdrawal-due-to-lack-of-efficacy -> lack-of-efficacy-withdrawal (1), tender-point-count -> tender-points (1), hypovitaminosis-d -> vitamin-d-deficiency (2). New slugs to watch: body-awareness-intervention.
  - Corpus after: 21,461 active relations, 598 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-289/verifie.csv`.
  - PMIDs: 26676810, 26431141, 25603742, 25457196, 25185355, 25146079, 25139817, 24956205, 24951880, 24290038.
- [x] PAIN-MA-290 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:41:08Z | Done: 2026-12-27T00:46:46Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-290/BRIEF.md` (fibromyalgia brief as in
    PAIN-MA-101, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 205k tokens in all.
  - group a: set to uncertain the amitriptyline rows of the Cochrane review 23235657 (pub2, updated by 26146793; neuropathic pain pooled with fibromyalgia) and the placebo and nocebo rows of 23137770 (arm proportions; no DOI). Aquatic therapy rows of 23818412 are kept (FIQ supporting, two others already uncertain). 23835064 (significance without estimate) and 22760464 (guideline grades) stay without relation. Unpaywall: four closed, one not checked.
  - group b: the pregabalin open-label extension counts of 22503162 are kept as uncertain (single-arm, no control). The four 2012 German guideline chapters 22760463, 22760462, 22760461 and 22760460 (graded recommendations, no estimates) stay without relation. Unpaywall: five closed.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (guideline grades, significance without estimate, raw counts, within-arm changes).
  - Admitted 11 of 11 under the ingestion lock, after a demo backup (`hyphagraph-20261227T004322Z-pre-pain-ma-290.dump`) and a clean
    rolled-back preview at the first attempt. Read back 11: 10 uncertain, 1 supports.
  - Entity resolution: somnolence -> drowsiness (1), aquatic-physical-therapy -> physical-therapy (3). New slugs to watch: none (aquatic qualifier kept in scope after aquatic-physical-therapy -> physical-therapy, checked in the database).
  - Corpus after: 21,417 active relations, 610 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-290/verifie.csv`.
  - PMIDs: 23835064, 23818412, 23235657, 23137770, 22760464, 22760463, 22760462, 22760461, 22760460, 22503162.
- [x] PAIN-MA-291 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:50:00Z | Done: 2026-12-27T00:55:32Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-291/BRIEF.md` (fibromyalgia brief as in
    PAIN-MA-101, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: set to uncertain the arm-proportion rows of 22336767, 22120916 and 21973313 (nocebo and placebo rates; 22336767 also prints an implausible interval for another arm). Meditative movement rows of 22350253 and the drug vs placebo responder rows of 22120916 are kept; the exercise well-being rows of 22032521 (no DOI) were already uncertain. Unpaywall: four closed, one not checked.
  - group b: abuse rows of 20722042 and the verum vs sham acupuncture row of 20100789 are kept; the psychological treatment rows of 20727679 were already uncertain (comparator not named). 21078630 (indirect comparisons without estimates) and 20598442 (path-analysis split) stay without relation. Unpaywall: five closed.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (implausible intervals, derived shares, correlations as inequalities, statements without estimate).
  - Admitted 31 of 31 under the ingestion lock, after a demo backup (`hyphagraph-20261227T005324Z-pre-pain-ma-291.dump`) and a clean
    rolled-back preview at the first attempt. Read back 31: 17 uncertain, 13 supports, 1 neutral.
  - Entity resolution: pain-intensity -> pain (4), psychological-interventions -> psychological-treatments (6), sleep-disturbance -> sleep-disturbances (3), cognitive-behavioral-therapy -> cognitive-behavioural-therapy (1). New slugs to watch: meditative-movement-therapy, painful-diabetic-peripheral-neuropathy, functional-status.
  - Corpus after: 21,512 active relations, 584 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-291/verifie.csv`.
  - PMIDs: 22350253, 22336767, 22120916, 22032521, 21973313, 21078630, 20727679, 20722042, 20598442, 20100789.
- [x] PAIN-MA-292 Review 10 fibromyalgia sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:50:02Z | Done: 2026-12-27T00:55:33Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-292/BRIEF.md` (fibromyalgia brief as in
    PAIN-MA-101, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: set to uncertain the supporting rows of 19608724 (hydrotherapy), 19177530 (multicomponent treatment) and 18464301 (aerobic exercise; no DOI), whose comparators are not stated, and of 19539427 (gabapentinoids; its sleep estimate equals its own bound). Neutral rows are kept. 19542792 (P inequalities, interaction tests) stays without relation. Unpaywall: four closed, one not checked.
  - group b: set to uncertain the duloxetine adverse event row of 17937567 (raw percentages, P as an inequality; two pooled trials). The cyclobenzaprine row of 14872449 is kept. 18423826 (qualitative), 17714117 (narrative; academic.oup.com answered a bot-check 403) and 12218504 (vote counts) stay without relation. Unpaywall: five closed.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (P inequalities, estimates at their bound, narrative, qualitative syntheses, vote counts).
  - Admitted 22 of 22 under the ingestion lock, after a demo backup (`hyphagraph-20261227T005421Z-pre-pain-ma-292.dump`) and a clean
    rolled-back preview at the first attempt. Read back 22: 18 uncertain, 3 neutral, 1 supports.
  - Entity resolution: global-well-being -> well-being (1), tender-point-count -> tender-points (1), gabapentinoid -> gabapentinoids (5). New slugs to watch: hydrotherapy, multicomponent-treatment.
  - Corpus after: 21,534 active relations, 578 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-292/verifie.csv`.
  - PMIDs: 19608724, 19542792, 19539427, 19177530, 18464301, 18423826, 17937567, 17714117, 14872449, 12218504.
- [x] PAIN-MA-293 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:50:03Z | Done: 2026-12-27T00:55:30Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-293/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 200k tokens in all.
  - group a: set to uncertain the TMJ lavage pain rows of 28132759 (effect measure and sign not named); its mouth-opening rows are neutral. The clinical protocol accuracy rows of 27765328 are kept (poor validity per the authors). 27889535 (P inequalities, internally inconsistent), 27697824 (narrative) and 27644588 (no estimates) stay without relation. Unpaywall: five closed.
  - group b: set to uncertain the otologic prevalence rows of 27511214 (intervals labelled SD), the pain row of 26144684 (scale and sign not given) and the null reankylosis row of 26054446. The manual therapy mouth-opening row is kept; the ankylosis surgery rows of 26433770 were already uncertain (within-arm change; biblio.ugent.be answered 404). 25924094 (best-evidence statements) stays without relation. Unpaywall: four closed, one green.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (P inequalities, narrative, accuracy without interval, ranges, rankings).
  - Admitted 20 of 20 under the ingestion lock, after a demo backup (`hyphagraph-20261227T005213Z-pre-pain-ma-293.dump`) and a clean
    rolled-back preview at the first attempt. Read back 20: 14 uncertain, 4 neutral, 1 supports, 1 contradicts.
  - Entity resolution: none. New slugs to watch: temporomandibular-joint-lavage, clinical-diagnostic-protocols-for-temporomandibular-disorders, reankylosis, maximum-incisal-opening, active-mouth-opening.
  - Corpus after: 21,481 active relations, 592 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-293/verifie.csv`.
  - PMIDs: 28132759, 27889535, 27765328, 27697824, 27644588, 27511214, 26433770, 26144684, 26054446, 25924094.
- [x] PAIN-MA-294 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:55:41Z | Done: 2026-12-27T01:01:09Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-294/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 195k tokens in all.
  - group a: set to uncertain the supporting rows of 25905529 (hypnosis; another estimate has a unit and sign mismatch; repositorio.uchile.cl answered a bot check), 25491183 (laser; other estimates conflict with their P values) and 25702588 (ultrasonography accuracy; reference standard not named). 25701306 and 25468632 (bare P values) stay without relation. Unpaywall: four closed, one green (blocked).
  - group b: set to uncertain the lavage pain row of 23630689 (its mouth-opening estimate has no sign; quintessence-publishing.com answered a challenge page) and the splint rows of 22855899 (one interval printed reversed; repositorio.uchile.cl answered a bot check). 25123511 (no estimates), 25068215 (bare P values; repository copy blocked) and 22435173 (commentary) stay without relation. Unpaywall: two closed, two green (submitted versions), one gold.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (bare P values, conflicting P values, model parameters, values without interval, commentary).
  - Admitted 12 of 12 under the ingestion lock, after a demo backup (`hyphagraph-20261227T005957Z-pre-pain-ma-294.dump`) and a clean
    rolled-back preview at the first attempt. Read back 12: 10 uncertain, 2 neutral.
  - Entity resolution: pain-intensity -> pain (1). New slugs to watch: hypnosis-or-relaxation-therapy, high-resolution-ultrasonography, important-pain, maximal-pain-intensity.
  - Corpus after: 21,565 active relations, 566 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-294/verifie.csv`.
  - PMIDs: 25905529, 25702588, 25701306, 25491183, 25468632, 25123511, 25068215, 23630689, 22855899, 22435173.
- [x] PAIN-MA-295 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:55:44Z | Done: 2026-12-27T01:01:08Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-295/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 195k tokens in all.
  - group a: set to uncertain the psychosocial rows of the Cochrane review 22071849 (pub2, updated by 26678041). The gap arthroplasty row of 22209104 is kept; the laser rows of 22247925 (no DOI) are neutral or already uncertain. 22417656 (single-cohort mediation) and 22398185 (accuracy without interval, an implausible likelihood ratio) stay without relation. Unpaywall: four closed, one not checked.
  - group b: set to uncertain the supporting rows of the Cochrane arthroscopy review 21563153 (pub2, updated by 26677136) and the hard splint row of 20664825 (estimate off the centre of its interval; no DOI). Joint space injection rows of 21824703 (exact P values, no interval) are kept. 21354460 (no results) and 19892270 (no estimates) stay without relation. Unpaywall: four closed, one not checked.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (single-cohort mediation, accuracy without interval, bare P values, narrative).
  - Admitted 17 of 17 under the ingestion lock, after a demo backup (`hyphagraph-20261227T005853Z-pre-pain-ma-295.dump`) and a clean
    rolled-back preview at the first attempt. Read back 17: 8 uncertain, 6 neutral, 3 supports.
  - Entity resolution: pain-intensity -> pain (5). New slugs to watch: chronic-orofacial-pain, hard-stabilization-splint, inferior-or-double-joint-space-injection, clinical-signs-of-temporomandibular-disorder.
  - Corpus after: 21,553 active relations, 571 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-295/verifie.csv`.
  - PMIDs: 22417656, 22398185, 22247925, 22209104, 22071849, 21824703, 21563153, 21354460, 20664825, 19892270.
- [x] PAIN-MA-296 Review 10 temporomandibular disorder sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: Claude Code (Opus 5.5), Codex paused, drafting by Claude sub-agents instead of Sol Medium | Status: done | Claimed: 2026-12-27T00:55:45Z | Done: 2026-12-27T01:01:06Z
  - Two Claude sub-agents drafted under `.temp/pain-ma/PAIN-MA-296/BRIEF.md` (temporomandibular disorder brief as in
    PAIN-MA-98, no-PMC rule as in PAIN-MA-181, Unpaywall and version checks required), about 195k tokens in all.
  - group a: set to uncertain the fixed-effect treatment-need row of 18548838 (same data as its random-effects row, which is kept; no DOI). 19888478 (focus article), 16385422 (efficacy ratings), 12535488 (Cochrane 2003, replaced by 26727292) and 12524600 (historical controls) stay without relation. Unpaywall: three closed, two not checked.
  - group b: no relation. 12160256 (narrative; no DOI), 12045761 (not pooled), 11881629 (odds ratio without interval; the DOI in Europe PMC looks truncated, so its Unpaywall answer is unreliable), 11809325 (reliability statements) and 11458263 (narrative) stay without relation. Unpaywall: three closed, one unreliable, one not checked.
  - All ten sources are abstract only (Europe PMC lists none in PMC). Drafters' deferrals accepted: see disposition.csv (narrative, bare P values, qualitative ratings, ratios without interval).
  - Admitted 2 of 2 under the ingestion lock, after a demo backup (`hyphagraph-20261227T005803Z-pre-pain-ma-296.dump`) and a clean
    rolled-back preview at the first attempt. Read back 2: 1 uncertain, 1 supports.
  - Entity resolution: none. New slugs to watch: temporomandibular-disorder-treatment-need.
  - Corpus after: 21,536 active relations, 577 sources uncovered. Readings re-warmed with no
    API error. Register `PAIN-MA-296/verifie.csv`.
  - PMIDs: 19888478, 18548838, 16385422, 12535488, 12524600, 12160256, 12045761, 11881629, 11809325, 11458263.
- [ ] PAIN-MA-297 Review 10 neuropathic pain sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: unassigned
  - PMIDs: 26891396, 26479506, 26247347, 25478803, 25234478, 24035350, 23959684, 23726046, 23042687, 22177715.
- [ ] PAIN-MA-298 Review 10 ME/CFS sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: unassigned
  - PMIDs: 27339435, 26852189, 26075755, 25674924, 23916911, 21304571, 20943713, 20209981, 18060672, 15784798.
- [ ] PAIN-MA-299 Review 10 other-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: unassigned
  - PMIDs: 26976801, 26112761, 25654537, 21920661, 21155719, 19463887, 15179561, 14609871, 12883101, 11433856.
- [ ] PAIN-MA-300 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: unassigned
  - PMIDs: 27614759, 27590134, 26888294, 26741647, 26407563, 22535858, 22471591, 21205969, 19821395, 17259653.
- [ ] PAIN-MA-301 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: unassigned
  - PMIDs: 17054209, 16898082, 16870951, 16647590, 16175319, 15916620, 15871070, 15846668, 15687941, 15612856.
- [ ] PAIN-MA-302 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: unassigned
  - PMIDs: 15606387, 15495035, 14974049, 12519555, 12057720, 12056293, 12030961, 11586143, 11397610, 11355435.
- [ ] PAIN-MA-303 Review 10 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: unassigned
  - PMIDs: 10749947, 10499139, 10361661, 10190797, 9848302, 9820394, 9218016, 8902660, 8584149, 8357117.
- [ ] PAIN-MA-304 Review 5 mixed-topic sources without PMC full text (publisher text or abstract; titles in `new-batches-262.json`).
  - Owner: unassigned
  - PMIDs: 8227702, 7865642, 7802058, 1980310, 1826967.

## Knowledge workbench

### AlgiaGraph and DoloClic · 26 December 2026

#### AlgiaGraph · Espace médecin

Use four entries in this order within **Médecin**. Each opens the same
short, source-linked card format. A card can appear under several entries
without duplicating its content or review history.

Compare against [ANALGESIA's public objectives](https://www.fondation-analgesia.org/projets-recherche-douleur-france/outil-diagnostic-douleur-chronique-doloclic/).
The four labels are our navigation proposal. The public description groups
the work under diagnosis and management, including referral and follow-up.
It does not specify the internal clinical rules or acceptance tests.

| Entry | Example question | Show first |
| --- | --- | --- |
| **Diagnostiquer** | Que peut indiquer le score FiRST ? | Screening criteria, score interpretation and diagnostic limits |
| **Traiter** | Quelles options discuter pour la fibromyalgie ? | Drug and non-drug options, conditions and conflicting evidence |
| **Orienter** | Quand demander un avis spécialisé ? | Referral conditions, destinations and documents to attach |
| **Suivre** | Que réévaluer et quand ? | Outcomes, tolerability and reassessment criteria. Only show timing stated by a source. |

**Publication rule for all physician content.** AI-generated material can
be published before human validation. Show one visible banner at the top
of every such publication, including direct links and shared copies.

> Contenu généré par IA et non validé par un humain.

No confirmation dialog or mandatory human review queue. Remove the banner
only when a qualified human validates that exact revision. An AI check never
counts as human validation. A new AI revision carries the banner again.
Keep source checks and contradictions visible. Publication on AlgiaGraph
does not imply clinical validation or adoption by DoloClic.

#### ANALGESIA meeting · 12 January 2027

Show all four entries and follow **Orienter** end to end. Aim to rehearse
by 7 January with a recorded run and no patient data. Reuse the four roles,
direct passages and private review from ALG-INT-04. Integration paths below
refer to `codex/research-integration` at `683589b` (deployment record
`58ee831`). KW-11 paths refer to this branch.

- [x] JAN-00 · Reviewed the physician and evidence screens against DES-92.
  The same 29 reader and review tests passed twice. Replayed all 18 KW-11
  outputs offline with matching identifiers and digests. The five indexed
  study passages have separate provenance. Zhang Figure 3A and Table 2
  cannot share an extraction record solely because their DOI matches.
- [ ] JAN-01 · P0 · Integration `frontend/src/views/HomeView.tsx:162` and
  `frontend/src/components/research/Journeys.tsx:70` · Change the existing
  `mode=physician` landing page and reading only. Put the four entries
  before concept search. Replace the single hard-coded topic pair with
  a shared card selected by question and revision. Show the answer, conditions
  and limits first. Open **Voir la source** or **Comment cette fiche a été
  construite ?** in at most two actions. Preserve entry, branch and evidence
  on search, deep link, switch to Chercheur and return. Test old links and
  the other three roles unchanged. Avoid an empty page for uncovered topics.
- [ ] JAN-02 · P0 · `backend/scripts/kw11_sources.py:52` and integration
  `frontend/src/components/research/Journeys.tsx:106` · Replace fixed wording
  with **Préparer avec l’IA**. Starting from a source and a question, have AI
  suggest the relevant entries, extract claims, conditions, alternatives
  and exact citations, flag gaps and propose concise wording. Build the card
  and graph from the same eligible assertions. No manual drawing or retyping.
  Preserve the source revision, original proposal, model, run and edits.
- [ ] JAN-03 · P0 · Integration `backend/app/services/research_review.py:386`
  and `frontend/src/components/Layout.tsx:139` · Private cards require a
  reviewed selection today. Keep that boundary. Expose only the deliberately
  published revision and permitted evidence to Médecin, independent of the
  private review and recipient export. Include provenance and human decision
  status from the backend. Adapt the existing generic notice for the current
  physician publication so it shows a single accurate banner. Check anonymous
  access, direct links, AI-only review, exact human validation and a subsequent
  AI revision. Never expose a private note or treat a verified account as approval.
- [ ] JAN-04 · P0 · Integration `docs/product/PRACTITIONER_KNOWLEDGE.md:7` ·
  The current reading excludes scoring. Extend only the fictional exercise.
  For Diagnostiquer show why a validated instrument applies, vary one FiRST
  answer around the threshold, test missing input and highlight the resulting
  path from the backend calculation. Screening cannot establish diagnosis.
  For Traiter compare sourced drug and non-drug options for an established
  diagnosis, including the limits of the acupuncture evidence. For Suivre
  show what changes at a second fictional visit, who reassesses and which
  source supports each criterion. Leave unstated intervals unspecified.
  Test Orienter in JAN-05. No patient records. Broader simulation stays in DC-03.
- [ ] JAN-05 · P0 · Integration `docs/product/REVIEWED_REUSE.md:21` and
  `docs/product/knowledge-workbench/presentation.md:3` · Rehearse in French on
  a projector and phone. In Orienter, switch between the two destinations
  and check each document. Open HAS p. 6, replay the labelled AI draft and
  show how the existing check holds the unsupported exclusivity found in all
  six runs. Inspect the correction, return to the same branch and show its
  sources. Check missing citations and stale inputs. No live model call or
  DoloClic connector required.

- [ ] JAN-06 · P1 · Integration `frontend/src/views/about/aboutPages.ts` ·
  Update the live platform guide in French and English alongside the physician
  pilot. Give decision-makers a short tour of provenance, limitations and
  independent reuse decisions. Show users the four entries, warning, evidence
  and fictional cases. Walk contributors through AI preparation, corrections
  and human review of a specific revision. Check links on mobile and desktop
  against the published screens and distinguish available features from plans.

- [x] JAN-PILOT · Isolated implementation in `codex/physician-journeys`
  at `8b9e5c7` from `d24d469`. Four bilingual, source-linked examples,
  a single warning and revision-aware links now work in the existing reader.
  `backend/scripts/prepare_physician.py` prepares proposed wording from
  pinned HAS pages and holds unlocated quotes. Verified with the two PDFs,
  a simulated model, 34 UI tests, 4 backend tests and Chrome at 375 and
  1280 px using local API examples and simulated graph responses.
  No deployment. JAN-01–05 remain open for integration, AI preparation in
  the UI, shared assertions, human decisions and the full rehearsal.

#### Wider product work · after the meeting pilot

- [x] DC-00 · [Compared the public scope, implementation and proposed use](docs/ideas/algiagraph-doloclic.md)
  at `cae5e72`. Checked ANALGESIA and HAS passages, local links and the
  illustrative two-page discussion brief. 42 backend checks passed for
  documentary descriptions, choices, export, policy, review, protocol and
  KW-11 safeguards. 53 frontend checks passed for projection, referral,
  submissions, editorial files, impact, reassessment and retraction.
  Documentation only. External compatibility, clinical
  validity and measured time savings remain unestablished.
- [ ] DC-01 · Major · `backend/app/services/workbench_export.py:95` and
  `backend/app/services/export_service.py:618` · Current graph data and a simulated
  choice package cannot independently replay a selected conclusion. Define a
  readable and structured export for an authorized snapshot, branch or computed
  result. Start with one R17 destination. Preserve dependencies, exceptions,
  contrary evidence, allowed locators, input revisions, policies, AI and human
  provenance, omissions and derivation. Reject missing essential context.
  Verify recipient-side replay without the original UI or a new model call.
- [ ] DC-02 · Major · `backend/app/services/workbench_documentary.py:1` and
  `backend/app/schemas/workbench.py:218` · Instrument descriptions cannot select
  or score a questionnaire. Add an isolated, deterministic simulation on
  fictional cases beyond KW-14. Test eligibility, permissions, version,
  branching, boundary scores and missing answers. Verify that a positive
  screen cannot establish a diagnosis or activate treatment.
- [ ] DC-03 · Major · `backend/app/services/workbench_question.py:41` · The
  current projection rejects nested conditions and cannot replay a changing
  case. Extend the shared evaluator and explain each path, alternative,
  restriction and unknown. Test separate established-diagnosis scenarios
  for drug and non-drug options, referral, coordination and a second visit.
  Compare the trace before and after a single change and round-trip via DC-01.
- [ ] DC-04 · Major · `backend/app/services/workbench_review.py:253` and
  `docs/product/knowledge-workbench/extensions.md:129` · Internal decisions do
  not track downstream reuse. Rehearse keeping, amending, rejecting or deferring
  one item in a separate recipient record. Trace a revised or withdrawn source
  to affected selections only. Preserve the earlier record. Tie format checks
  to KW-16 and measure end-to-end editorial time and quality under KW-15.

- [x] ALG-CORE-11 · Documented the [four functional roles](docs/product/UX.md#functional-roles) and the human approval requirement. Verified the role labels and links from the project and workbench READMEs. Documentation only.

### Design-first phase · 16 December 2026

Validate a documentary experience in a local React prototype before starting KW.
Branch `codex/evidence-workbench-ux` from `1811416`. See the [UX plan and verification record](docs/product/knowledge-workbench/design.md).
Scope is the local shell entry, views, typed fixtures, i18n and focused tests.
No live corpus, database, model, authentication changes or deployment. Test one
selection from card to original passage, compare frozen examples, then check
the exact export at phone, tablet and desktop widths. Watch for incorrect
membership, lost exceptions, leaked drafts and confusion between validation
and evidence. A simulated interaction cannot close a KW task.
- [x] DES-01 Inspect Horizon, existing screens, scientific sources and figures.
- [x] DES-02 Define the information architecture, journeys and failure states.
- [x] DES-03 Establish shared controls and typed simulation contracts.
- [x] DES-04 Explore a question and its domain card.
- [x] DES-05 Follow a documented pathway.
- [x] DES-06 Inspect one hyperrelation and its participants.
- [x] DES-07 Switch to the compact consensus projection.
- [x] DES-08 Explain profile changes, exclusions and held assertions.
- [x] DES-09 Compare frozen drafts and revise H1.
- [x] DES-10 Inspect derivation, sources and decisions.
- [x] DES-11 Preview and download the selected projection for Neo4j.
- [x] DES-12 Review responsive behavior, accessibility and continuity.
- [x] DES-13 Review the prototype and specify backend integration.

### Design audit · local prototype

The [verification record](docs/product/knowledge-workbench/design.md#design-verification-record) covers 113 targeted tests and 60 viewport, theme, language and view captures. Local review artifacts are in `.temp/workbench/` with the audit in `.temp/workbench_ux_report.md`.

- [x] DES-A1 · Minor · `frontend/src/components/filters/FilterDrawerHeader.tsx:46` The close icon lacked an accessible name. Added the translated close label.
- [x] DES-A2 · Major · `frontend/src/views/WorkbenchView.tsx:188` Peer views were hidden on phones. Used compact translated tabs and verified all four at 375 px.
- [x] DES-A3 · Major · `frontend/src/workbench/Graphs.tsx:257` The diagram clipped associated documents on tablet. Defaulted to the ordered role list below md, kept a diagram toggle and enlarged touch targets at line 188.
- [x] DES-A4 · Minor · `frontend/src/workbench/Review.tsx:245` The H1 heading broke across lines. Reserved space for it and tightened the first column.
- [x] DES-A5 · Major · `frontend/src/views/WorkbenchView.tsx:330` Saving a layout left focus on a disabled button. Returned focus to the input and verified keyboard dismissal.

### Reading prerequisites · 16 December 2026

- [x] DES-14 · Major · `frontend/src/workbench/Reading.tsx:203` (original) placed definitions after the branches and assumed readers understood the care levels. Added `frontend/src/workbench/ReadingContext.tsx:32`, introduced prior care and limits before the choice, and linked the roles of the two services to the source.

Assume a reader arriving directly on a question without local vocabulary. Verify the French source, add a reusable introductory section to the typed fixture and EN/FR reading views, then check mobile and desktop. Keep the question searchable and the same context reachable from the graphs. Test reading order, source anchors, profile restrictions, branch pairing and export identity. Avoid inferring a mandatory escalation, inventing treatment thresholds, or treating background text as an additional scientific vote. No backend changes.

Nine focused tests passed. Checked reading order, keyboard disclosure, the strict profile, source links and the existing export and review walkthrough in Chrome. Refreshed the gallery. The next user check is whether a new reader can explain the levels without needing the original guide.

### International readers and meta-analyses · 17 December 2026

- [x] DES-15 · Major · `frontend/src/views/WorkbenchView.tsx:111` A reader changing languages could mistake French guidance for a local rule. Added issuer, jurisdiction, document type, original language, date and source count at entry, in inspection and in the exported record.
- [x] DES-16 · Major · `frontend/src/workbench/Reading.tsx:67` A decision pathway could not adequately compare published estimates. Added comparison views for differing outcomes, comparators and reviews, with traceable uncertainty and overlap.
- [x] DES-A6 · Major · `frontend/src/workbench/PublishedResults.tsx:100` The positive tick split its digits on narrow screens. Kept all axis labels on one line and rechecked the 390 px capture.
- [x] DES-A7 · Minor · `frontend/src/workbench/Provenance.tsx:78` Citation metadata repeated the issuer and split the document count. Separated publication identity from count and language and removed redundant details in the expanded panel.
- [x] DES-A8 · Minor · `frontend/src/views/WorkbenchView.tsx:144` With navigation history the review control wrapped onto its own row. Omitted redundant icons on phones when Back is present.
- [x] DES-A9 · Major · `frontend/src/views/WorkbenchView.tsx:359` A search for C1 also returned AC1. Resolved exact assertion IDs before substring matches. The prior walkthrough and new regression test for both IDs passed.

Assume a reader unfamiliar with the issuing institution or effect measures. Verify publications and locators, extend typed fixtures, then implement the EN/FR header, results, graphs, audit and export using the local development route. Check source identities across translations, comparison units and denominators, null-crossing intervals, strict filters, graph switching and JSON/Cypher. Inspect real renders at phone and desktop widths. Avoid transferring a national care pathway abroad, presenting literature as guidance, treating shared trials as independent or combining incompatible results. No backend or inference changes.

Checked thirteen targeted tests, TypeScript, lint and the new case walkthrough in Chrome at 375, 390, 768, 1280 and 1440 px. See the [source checks](docs/product/knowledge-workbench/sources-and-decisions.md#international-provenance-and-comparison-cases--17-december-2026). Reviewed historical examples only. No live pooling, automatic overlap detection, clinical sign-off or import.

### Clinical reading and scientific review · 17 December 2026

- [x] DES-17 · Major · `frontend/src/workbench/PublishedResults.tsx:144` opened a methodology question before explaining applicability or expected benefit. Added a physician-facing draft with explicit scope, authority, uncertainty and direct document links for each literature case.
- [x] DES-18 · Major · `frontend/src/views/WorkbenchView.tsx:183` exposed analyst controls at the same level as the answer. Opened scientific review on request, preserved graph context and tested the distinction between preview, evidence access and approval.
- [x] DES-A10 · Major · `frontend/src/views/WorkbenchView.tsx:112` Opening the analysis scrolled past the publication list. Scroll to the sources while keeping keyboard focus on Results. Verified the banner remains visible across five widths.
- [x] DES-A11 · Minor · `frontend/src/workbench/PublishedResults.tsx:159` An isolated question mark wrapped onto its own line on mobile. Shortened the French heading and balanced the text. Rechecked at 390 px.
- [x] DES-A12 · Minor · `frontend/src/views/WorkbenchView.tsx:299` The withheld brief still listed study-level explanations inline. Kept them in the profile drawer. Verified both states at 390 and 1440 px.

Assume experts need to preview the eventual reading before validation. Check the original guidance and trial summaries, document the two levels, implement the fixtures and navigation, then verify both languages, narrow screens, keyboard access, strict profiles, source anchors and unchanged research exports. Risks include inventing an indication, confusing uncertainty with no effect, treating a review as a guideline or disclosing an unapproved summary. Keep the existing backend, projection and release gates unchanged.

Fifteen focused tests passed. Checked Chrome at 375, 390, 768, 1280 and 1440 px across French and English, light and dark. Rechecked the restricted view and its reasons in French. Exercised keyboard navigation, the exercise disclosure, source anchors, the review checklist, the original H0 walkthrough and JSON export. Reviewed the [source boundaries](docs/product/knowledge-workbench/sources-and-decisions.md#authority-and-benefit-in-the-clinical-brief). No clinical approval or publication.

### Two ways to read the same question · 17 December 2026

- [x] DES-19 · Major · `frontend/src/views/WorkbenchView.tsx:227` A four-option evidence filter looked like an account role and blocked a change in reading depth. Added Practitioner and Researcher on every question without registration, preserved context and separated validation from access.
- [x] DES-20 · Major · `frontend/src/workbench/model.ts:1` User labels doubled as eligibility rules. Separated the approved-only evidence filter from reading mode, including reasons, saved selections and exports.

Assume the practitioner reading is the entry point. Align the design and policy contract, implement the switch and filter, then test the anonymous reading paths in both languages and both themes, including phone layouts. Check that the selected question, graph and review notes survive the round trip, that unpublished examples cannot become approved by switching, and that no filter can expose a blind comparison or inflate an export. Keep the backend unchanged.

Seventeen tests passed, with targeted lint and TypeScript checks. Verified both readings anonymously in Chrome, a pinned graph round trip, comparison safeguards and evidence scope in the JSON export. Reviewed the French and English interfaces across five viewport widths. The example material remains unvalidated. C1 is a fictional positive control. See [the reading contract](docs/product/knowledge-workbench/design.md#two-readings-of-one-question).

### R17 on mobile · 17 December 2026

- [x] DES-21 · Major · `frontend/src/views/WorkbenchView.tsx:131` The stacked header, full citation and introduction pushed R17 past the first viewport. Shortened the header and led with the conditional recommendation and prior care in Practitioner.
- [x] DES-22 · Major · `frontend/src/workbench/Reading.tsx:42` Researcher repeated the card before revealing the reasoning. Placed the logical conditions, permitted action and original excerpt together, preserving both branches and their respective documents.
- [x] DES-23 · Minor · `frontend/src/components/layout/Navbar.tsx:86` The French sign-in control overflowed the 320 px viewport. Reduced horizontal spacing below 360 px while retaining the controls and their touch targets.

Assume the same unvalidated question and one French pathway in both readings. Recheck the HAS passage, revise the design, implement the localized readings, and verify ordering, filters, source links, mobile screenshots, keyboard access and graph continuity. Keep context and exceptions available. Avoid turning a permission into an instruction or the definition of chronic pain into a mandatory waiting period. No change to backend or scoring.

All 27 focused tests passed, including navbar and workbench checks. Targeted ESLint and TypeScript checks passed. Verified both readings at 320, 375, 390, 412, 768 and 1440 px in Chrome, covering both languages and themes. At 390 × 844 the last prerequisite note ends at 735 px and the original quote ends at 761 px. No horizontal overflow. A 320 × 700 screen requires vertical scrolling. Rechecked keyboard inspection, menus, source links, retained graph pins, scoped exports and review. R17 remains an unvalidated example. See [the reading decisions](docs/product/knowledge-workbench/design.md#reading-prerequisites).

### Shared participants in the R17 hypergraph · 17 December 2026

- [x] DES-24 · Major · `frontend/src/workbench/Graphs.tsx:65` A single contour left related documents floating outside the selected relation. Added simultaneous contours with one tile per participant. Each shared service stays still while selection changes.

Assume the two documented branches and existing projection remain authoritative for this example. Define the layout and selection contract, implement it locally in the frontend, then test the memberships, focus, folding, pins, keyboard use and evidence navigation. Inspect phone and desktop screenshots in both languages and themes. Guard against the wrong document entering an intersection, a hidden assertion resurfacing and color-only distinctions. Preserve the ordered alternative for other layouts. No change to eligibility, inference or export.

Verified all six participants against the rendered SVG paths at 320, 375, 390, 412, 768 and 1440 px in Chrome. Checked English and French, light and dark themes, keyboard and touch selection, pinned branches, folding, zoom, source inspection and projection exports. The two services each belong to two sets. The form only belongs to R19 and the letter only to R18. The general layout for other topologies remains unchanged. See [the layout contract](docs/product/knowledge-workbench/design.md#shared-participants-in-a-two-option-pathway).

### Acupuncture readings · 17 December 2026

- [x] DES-25 · Major · `frontend/src/workbench/ClinicalBrief.tsx:78` The short answer omitted a usable magnitude, comparator and adverse-event context. Led with the French guidance, attributed the observed mean difference and its uncertainty, and linked safety information and an alternative.
- [x] DES-26 · Major · `frontend/src/workbench/PublishedResults.tsx:158` The two-review introduction delayed the actual estimates. Compared three published analyses, linked two primary trials, and carried the conflicting study counts through inspection and export.

Assume a curated adult fibromyalgia example and the French R.106 question. Verify the publications, separate national guidance from findings, extend the typed fixtures and adapt both readings. Check the original locators, clinical versus statistical interpretation, trial overlap, unlike units, filters, graphs and exports. Inspect phone screenshots, English and French, both themes, tablet and desktop. Preserve draft status and do not infer an individual benefit, a protocol, a new pooled result or a change to the HAS position.

The 22 workbench tests passed, with targeted lint and TypeScript checks. Chrome checks covered 320, 375, 390, 412, 768 and 1440 px, French and English, light and dark. Reviewed the phone captures and verified the R.106 link, AC3 inspection, primary study disclosure, both graphs, mode switching and the approved-only filter. No horizontal overflow. The three results fit at 375 × 812 and 390 × 844. At 320 × 700 the page scrolls vertically. Fixture snapshot `Pain-17A` leaves older local selections under their original key. The selected publications and overlap checks are illustrative, with no independent clinical validation. See [the design](docs/product/knowledge-workbench/design.md#acupuncture-on-a-phone) and [the source checks](docs/product/knowledge-workbench/sources-and-decisions.md#authority-and-benefit-in-the-clinical-brief).

### Shared publications in the pain analyses · 17 December 2026

- [x] DES-27 · Major · `frontend/src/workbench/Graphs.tsx:281` The phone list hid the overlap behind the research findings. Mapped two documented analysis sets, displayed their common publications once, and kept the overview separate.
- [x] DES-28 · Major · `frontend/src/workbench/ReviewResults.tsx:211` A free-text overlap warning could not identify which arms contributed to each estimate. Added inspection of primary reports, both analysis rows and the source bindings in exports.

Assume the comparison applies to the two named pain analyses only. Verify each report, arm count and locator, then connect a bilingual mobile diagram and list to the existing results and audit. Test the set memberships, touch and keyboard paths, retained selection, filters and exports. Check the actual shapes, long names and wrapping in Chrome across phone, tablet and desktop sizes and both themes. Publication identity cannot establish participant independence. Keep the 2024 review separate and preserve its unresolved count. No backend, eligibility or clinical change.

Verified 11 distinct publications and four matches by PMID. All 24 targeted tests, lint and TypeScript checks passed. Chrome checked the two SVG regions against each button at six zoom levels across 320, 375, 390, 412, 768 and 1440 px, including both themes and languages. Adjusted the lateral inset after the Martin tile touched the outline on a zoomed tablet. Rechecked list navigation, arm counts, source links, keyboard focus, filters, review switching and the six-node, five-edge export preview. The [mapping](docs/product/knowledge-workbench/sources-and-decisions.md#matching-publications-in-two-pain-analyses) is limited to the two specified analyses. Snapshot `Pain-17B` keeps previous browser selections separate.

### Moving between findings and sources · 17 December 2026

- [x] DES-29 · Major · `frontend/src/workbench/Graphs.tsx:283` The review map replaced the scientific relation on entry and a paper appeared among the participants. Added a Relations and Sources switch with a shared finding, explicit roles and optional linked sources outside the contour.
- [x] DES-30 · Major · `frontend/src/workbench/ReportDiagram.tsx:199` The full map ignored the active result and selected reports had no route back to their findings. Scoped the sets, preserved compatible selections and added an explicit return path.

Assume the same curated adult fibromyalgia fixture. Design the selection contract, update the local provider and bilingual graph views, then test forward and reverse navigation, eligibility, saved focus and source inspection. Check both SVG memberships and mobile screenshots in Chrome, including keyboard use, small screens and zoom. Guard against treating an author as a medical participant, transferring reports to the overview, or carrying unrelated selections into another result. No new clinical claims, backend or projection changes.

All 26 targeted tests, ESLint and TypeScript passed. Chrome checked the AC2 → Assefi → AC2 → AC1 path, report and role selection, keyboard focus, graph history, local save and reopen with a pin, filters and unchanged summary export. Checked 81 points per button against the contours at six zoom levels across 320, 375, 390, 412, 768 and 1440 px, including EN/FR and both themes. Kept the selected role visible on both layers, balanced the shared label and prevented the ID from wrapping at 320 px. Only the two mapped analyses support report membership. See the [design and limits](docs/product/knowledge-workbench/design.md#from-a-finding-to-its-sources-and-back).

### Multi-outcome synthesis · 18 December 2026

- [x] DES-31 · Major · `frontend/src/workbench/projection.ts:28` The acupuncture summary connected a single outcome to review titles. The new tree compares six outcome branches, opens individual evidence and keeps the selected graph and exported scope identical.

Assume the same adult fibromyalgia question and curated historical corpus. Check the original analyses and record outcome, comparator, unit, follow-up, uncertainty and coverage before defining the mobile journey. Extend the typed fixture and local projection, connect the bilingual summary to the graph, evidence and export, then test these paths and inspect Chrome captures across phones, tablet, desktop and themes. Protect against double counting, transferring pain report membership to other outcomes, treating a missing result as no effect, or promoting a draft. No backend, live import, clinical sign-off or publication.

Verified [nine findings](docs/product/knowledge-workbench/sources-and-decisions.md#additional-outcome-readings) in snapshot Pain-18A. Preserved the two conflicting trial counts on AC3 and the inconsistent coverage and certainty on AC9. Corrected an export selection error and retested both downloaded formats (9 nodes, 11 edges, 3 reviews overall and 4 nodes, 4 edges, 2 reviews for later pain). All 28 focused tests, TypeScript and targeted lint passed. Checked Chrome on six widths, EN/FR and both themes, including keyboard, approved-only scope, stored focus and the two different degrees of trial coverage. See [design and limits](docs/product/knowledge-workbench/design.md#from-outcomes-to-individual-results--des-31). No clinical review or live import.

### Explaining an outcome · 18 December 2026

- [x] DES-32 · Major · `frontend/src/workbench/OutcomeTree.tsx:289` Grouped wording lacked an explanation of its scope and limits. Open a branch and its explanation to inspect the contributions, rules, reasons for omission and uncertainty. Show all three AC9 sections without picking a study count.

Assume the same curated Pain-18A snapshot. Verify the source passages, specify the explanation and return path, derive the trace from the selected branch and expose it in the bilingual researcher view. Test grouping, eligibility, shared references, disputed counts, keyboard focus, mobile layouts and return to the same selection. Guard against treating editorial wording as a calculation, silently resolving conflicting counts or widening the export. No new clinical recommendations or backend changes.

All 30 targeted tests passed. TypeScript, targeted lint and the focused view test passed after explicitly typing the keyboard tab as a button. Checked all six branches in Chrome at 320, 375, 390, 412, 768 and 1440 px, EN/FR and both themes. Rechecked keyboard focus on phone and desktop. Inspecting an outside result preserves the branch and its isolated export. Verified downloaded JSON and Cypher include all three AC9 observations only in the full selection. [Design and limits](docs/product/knowledge-workbench/design.md#explaining-a-draft-outcome--des-32) apply to this demonstration only. No human validation.

### Independent readings of acupuncture · 18 December 2026

- [x] DES-33 · Major · `frontend/src/views/WorkbenchView.tsx:401` Opening comparison from acupuncture previously showed the introductory exercise. Bind the review and reveal to the active question. Separate the six pair categories from R-only coverage, inspect evidence and edit H1 without changing the source graph.

Assume frozen simulated readings of the existing nine Pain-18A acupuncture findings. Define the entry, reveal and return paths, supply typed alignment examples, then connect the bilingual list, table, comparison graph, sources and H1 actions. Verify blind inspection, per-case authorization, restricted scope, reference-only omissions, recorded decisions, unchanged inputs and return to the same selection. Test desktop, tablet and phone in Chrome with both languages and themes. Guard against treating simulated errors as clinical statements, leaking answers, counting the reference as a third vote or modifying the existing walkthrough. No backend, performance claims or publication.

All 32 targeted tests, ESLint and TypeScript passed. Chrome checked the full path at 320, 375, 390, 412, 768 and 1440 px, both languages and both themes. Rechecked desktop wrapping, decision labels and keyboard focus when a resolved row disappears at 390, 1024 and 1440 px. Reran three focused tests and type and lint checks after those adjustments. The [comparison exercise](docs/product/knowledge-workbench/review-and-evaluation.md#acupuncture-comparison-exercise) uses published estimates with simulated readings. Authorization is a local interaction only. No human validation or change to the practitioner brief.

### Practitioner brief impact preview · 18 December 2026

- [x] DES-34 · Major · `frontend/src/workbench/DecisionEditor.tsx:152` Reviewers could not see the effect of a decision on the practitioner brief. Preview an explicit addition, its sources and its reversal in a separate working copy. Preserve the ordinary brief and the national guidance.

Assume the same frozen Pain-18A acupuncture comparison. The current practitioner brief is an unapproved demonstration and there is no approved version to substitute. Define explicit editorial bindings and revision semantics, connect the shared decision editor to the existing brief and evidence inspector, then exercise the bilingual preview before and after recording. Check safety, sleep and follow-up, rejection, deferral, undo, missing bindings, cumulative changes, filtering and the original R17 path. Inspect mobile, tablet and desktop in Chrome. Guard against accidental authorisation, altered HAS wording, lost edits and changes to evidence or exports. No backend, deployment or new dependencies.

All 35 targeted tests, ESLint and TypeScript passed. Verified the [preview and its limits](docs/product/knowledge-workbench/design.md#preview-a-practitioner-brief-during-review--des-34) in Chrome at 320, 375, 390, 412, 768 and 1440 px, EN/FR and both themes. Rechecked three focused tests, types and lint after improving the scroll position, tab alignment and return to the recommendation. AC9, AC5 and AC8 use explicit bindings. The ordinary reading stays unchanged. No clinical approval, publication, persistent history or automatic interpretation of the reviewer's wording.

### Portable selection and audit preview · 18 December 2026

- [x] DES-35 · Major · `frontend/src/workbench/Export.tsx:180` The flat export list obscured which evidence and decisions would travel. Provide selection, evidence and file previews with an explicit optional decision index. Keep graph identity independent of private edits.

Assume the local frozen projection, existing eligibility and a simulated review. Design the selection, proof and file views first. Bind their counts and audit references to the same projection, scope any optional decision log to the selected assertion revisions, then test downloaded JSON and Cypher against the compact graph. Exercise the isolated and complete acupuncture graph, folded details, repeated references, optional audit, session decisions and undo. Check mobile, tablet, desktop, EN/FR and both themes. Main risks are disclosing private edits, changing scope silently, counting primary references twice and confusing decisions with validation. No backend, deployment or new dependencies. Human observation and live import remain separate.

All 37 targeted tests, ESLint, TypeScript and whitespace checks passed. Verified the [file contract](docs/product/knowledge-workbench/views-and-neo4j.md#predict-the-local-file-contents) in Chrome at 320, 375, 390, 412, 768 and 1440 px, EN/FR and both themes. Checked keyboard focus on phone and desktop. The follow-up script and JSON agree on all four nodes and four relationship IDs and endpoints. The optional JSON adds exactly the AC8 review event. No free text, clinical draft, AC9 event or reviewer name was included. No live import or human validation.

- [ ] DES-35H · `docs/product/knowledge-workbench/design.md:165` Observe a reviewer predicting the export contents before downloading. Record any mismatch and time to the original passage with the [reviewer exercise](docs/product/knowledge-workbench/design.md#reviewer-exercise). Live imports remain KW work.

### Benchmarking outside healthcare · 18 December 2026

- [x] DES-36 · `frontend/src/workbench/MeasurementView.tsx:353` Exercise the same reading and evidence model on an AI benchmarking question. Replace clinical assumptions with paired measurements and explicit protocols.

Assume a versioned documentary comparison of two image classifiers. Verify original tables and pinned result rows, design the question and its two readings, add typed measurements, then carry the same focus into graphs, evidence and file previews. Check protocol changes, missing metadata, opposite rankings, unit direction, calculated cost assumptions, filters and scoped downloads. Test narrow, tablet and desktop layouts in English and French and run workbench regression checks. Guard against treating copied results as independent experiments, batch timing as individual latency, a price scenario as a measurement or benchmark results as clinical estimates. Local fixtures only. Keep the existing backend tasks open.

The [ImageNet question](docs/product/knowledge-workbench/design.md#compare-two-image-classifiers--des-36) uses eight paired observations from [two papers and two pinned files](docs/product/knowledge-workbench/sources-and-decisions.md#image-classification-benchmark). All 40 workbench tests passed. Rechecked five targeted tests, Prettier, ESLint and TypeScript after the table and accessibility changes. Chrome covered 320, 375, 390, 412, 768 and 1440 px, English and French, both themes, the B2 → B4 → B5 path, evidence inspection, invalid prices and actual JSON and Cypher downloads. The accuracy export has seven nodes, six links and four documents. The throughput script excludes the assumed rate, estimated price and unreported batch. No local inference, independent replication, human approval or live Neo4j import.

### Manual construction from a question · 18 December 2026

- [x] DES-37 · `frontend/src/workbench/ManualWorkspace.tsx:127` Build a first source-backed graph by hand from the question picker. Keep author input isolated from prepared answers and validation.

Assume a local, simulated author and one documented relation at a time. Design the entry point, passage choice, structured input and resulting graph first. Add typed draft and revision state, connect the bilingual mobile editor and test the full journey. Verify blank and invalid input, exact source and locator, optional conditions, correction history, multiple claims, pause and resume, and separation from clinical and machine readings. Check mobile, tablet and desktop in both themes and languages. Guard against losing modality, turning a source into a participant, leaking suggestions and implying independent validation. No backend or published changes.

Verified the [manual journey](docs/product/knowledge-workbench/design.md#trying-the-manual-exercise) in Chrome at 320, 375, 390, 412, 768 and 1440 px, EN/FR and both themes. All 44 workbench tests passed. After adding direct blank entry, ran the five manual tests including the new entry test, TypeScript, targeted ESLint and direct Chrome checks on phone, tablet and desktop. Confirmed the source locator, correction history, second link, resumption and JSON contents. The prototype retains drafts only in page memory. It does not certify independence, verify custom passages or import downloaded JSON.

### Grow a manual graph · 18 December 2026

- [x] DES-38 · `frontend/src/workbench/ManualNetwork.tsx:63` Extend the existing manual statement into a documented choice with two separate follow-up links.

Assume the same local author, existing draft and French care pathway. Design the first extension and two branch attachments, then add draft-local concept identities, an explicit alternative, a navigable overview and matching JSON. Test deliberate reuse, identical labels, amendments, source selection, protected branch identity and exact attachment membership. Check the real mobile path, keyboard controls, EN/FR, light and dark modes, tablet and desktop. Main risks are merging names, implying a joint requirement, swapping supporting documents and showing a prepared answer. No server, publishing, inference or validation changes.

Verified the [two branches](docs/product/knowledge-workbench/design.md#trying-the-two-branches) in Chrome at 320, 375, 390, 412, 768 and 1440 px, FR/EN and both themes. The 26 workbench logic tests and three targeted manual journeys passed. Confirmed one publication, two passages, four statements and six concepts in the downloaded JSON, including after correction. Checked keyboard activation, accessible dialog names, mixed sources, independent same-name concepts, history and resume. Both branch documents fit the 390 × 844 overview. Smaller screens scroll. The draft remains local and unreviewed. Two options are supported per choice and shared concepts are read-only. Reusing an existing target or importing a saved graph remains outside this prototype.

### Compare several manual readings · 18 December 2026

- [x] DES-39 · `frontend/src/workbench/ManualReadings.tsx:74` Build a manual acupuncture graph with multiple publications and explicit, inspectable disagreements.

Assume the existing local author, fixed publication tray and a blank question. Plan the parallel statements and pair comparison in the [design notes](docs/product/knowledge-workbench/design.md#comparing-manual-readings). Reuse bibliographic identities, extend the typed manual draft, add source reuse and a bilingual comparison editor, and project the same statements and authored differences into the diagram and file. Check original passages, deliberate identity reuse, mixed results, mismatched contexts, revision invalidation, export and resumption. Exercise the mobile path in Chrome, both languages and themes, plus a wide layout and the previous R17 journey. Guard against treating uncertainty as no effect, clinical relevance as statistical significance, repeated reviews as votes or a human annotation as validation. Frontend only.

Verified the [two manual examples](docs/product/knowledge-workbench/design.md#trying-the-acupuncture-example) with 29 logic tests and three manual view tests. Chrome exercised the three-publication flow at 320, 375, 390, 412, 768 and 1440 px, in both languages and themes. Checked the 8 versus 9 trial-count discrepancy and the previous R17 journey at 390 px. Inspected both JSON downloads, the original source URLs, selection, pair-specific stale status, keyboard activation and resume. The author supplies the judgment and rationale. The count remains unresolved and the prototype does not evaluate clinical eligibility or certify the draft.

### Suggest manual comparisons · 18 December 2026

- [x] DES-40 · `frontend/src/workbench/manualMatching.ts:47` Help researchers find parallel findings worth inspecting and understand why others need context.

Assume a local draft with explicitly shared concepts. Design the structured context, review list and return path first. Add typed author input, one deterministic comparison rule, bilingual UI and a reproducible snapshot in the manual download. Test missing values, differences in population, comparator, timing, measurement, question and direction, counts, review and correction. Exercise the acupuncture and R17 flows on a phone and check a wide layout. Guard against coincidental label matches, converting units, turning uncertainty into opposition, silently copying context and invalidating unrelated assessments. No server, publishing or production inference changes.

Verified the [comparison suggestions](docs/product/knowledge-workbench/design.md#suggested-comparisons-in-a-manual-draft) with 33 logic tests, three manual view tests, targeted ESLint and TypeScript. Ran Chrome at 320, 375, 390, 768 and 1440 px across French and English, light and dark. Checked the three publications, both page anchors for the count discrepancy, draft downloads, keyboard entry, the review list after editing and the earlier R17 flow. Widened the field column on narrow phones. The review order is reproducible from entered fields. Interpretation, applicability, overlap and the unresolved count remain human review tasks.

### From three manual readings to a practitioner preview · 18 December 2026

- [x] DES-41 · `frontend/src/workbench/manualConsensus.ts:5` Build an inspectable consensus graph and practitioner preview for the manual acupuncture example.

Assume the local three-passage exercise, a documented human divergence and an optional French guidance layer. Design the journey before coding. Project current revisions and assessments, keep different outcomes and questions separate, and bind the example to the existing publication records. Extend the manual workspace, question picker, EN/FR and targeted tests. Check graph membership, source overlap, stale and incomplete reviews, the independent HAS reference, two-way navigation and the unchanged original card. Exercise both entry paths, inspect phone screenshots, check tablet, desktop and the existing manual flow. Guard against counting a review twice, presenting a vote as consensus, assigning a recommendation to the studies, or publishing an unreviewed decision. Frontend only.

Verified the [consensus journey](docs/product/knowledge-workbench/design.md#trying-the-consensus-journey) with 37 logic and five targeted view tests, ESLint and TypeScript. Tested manual entry and guided replay at 390 px, plus Chrome checks at 320, 375, 412, 768 and 1440 px across French and English and both themes. Inspected shared reports, author provenance, evidence-only and French previews, both source paths, stale assessment handling and selection on return. The practitioner wording is a bounded example. New interpretations require separate review. No clinical publication or backend work.

### Second reading of the practitioner preview · 19 December 2026

- [x] DES-42 · `frontend/src/workbench/cardDecisions.ts:31` Let a second researcher review the acupuncture draft one conclusion at a time.

Assume a local role simulation in the existing manual consensus journey. Design a short path between the card, statement, source and history. Add scoped decisions, author corrections and renewed review to the manual draft, keeping published findings and institutional text intact. Test evidence checks, mixed decisions, supersession, stale sources, language and guidance changes, return navigation and the unchanged original card. Exercise the French phone flow in Chrome and inspect other sizes and English dark mode. Guard against self-approval, laundering unreviewed wording into the card, exposing private reasons in exports, and suggesting a real sign-off. No publishing or production services.

Verified the [second reading](docs/product/knowledge-workbench/design.md#trying-the-second-reading) with 41 logic tests and six targeted view tests, ESLint and TypeScript. Repeated the five review tests after linking historical references. Exercised 320, 375, 390, 412, 768 and 1440 px in Chrome across both languages and themes. Checked mixed decisions, the original and revised preview, linked passages, complete review without validation, history from the graph, scope changes, reopening and a download free of review notes. Both actors are simulated in one page. No backend changes.

### Versioned practitioner card · 19 December 2026

- [x] DES-43 · `frontend/src/workbench/cardVersions.ts:85` Keep a simulated validated edition available while a new meta-analysis triggers a review.

Assume a separate fictional French publication history for the existing acupuncture example. Reuse the same three readings and R.106. A deliberate local receipt of Jin et al. (2026) stands in for monitoring. Plan the reading and review paths, pin a baseline, flag the matching claim, compare wording, review against the source, then require a separate explicit switch. Extend WorkbenchView, the consensus journey, typed fixtures, EN/FR and focused tests. Check that the ordinary card and manual drafts never change. Exercise duplicate arrival, deferral, review gates, language, archive, sources, reopening the dialog, six screen widths, themes, keyboard and phone screenshots. Guard against incompatible comparators, unit conversion, counting overlapping trials, a false claim of clinical validation and premature replacement. Frontend only.

Verified the [version exercise](docs/product/knowledge-workbench/design.md#trying-the-version-exercise) with 44 logic and seven targeted view tests, ESLint and TypeScript. Replayed both entry paths in Chrome. Across 320, 375, 390, 412, 768 and 1440 px, both languages and both themes, the practitioner content was pixel-identical before receipt, during revision and after approval. Minor differences in the mode switch edges were isolated from the card. Checked source counts, the 2024 disclosure, deferral, confirmation, the archived edition and return to the manual draft. This is a local example using a real paper and fictional approval history.

### Follow a paper through dependent content · 19 December 2026

- [x] DES-44 · `frontend/src/workbench/cardImpact.ts:30` Trace the impact of a new source across cards and reasoning steps while preserving the edition in use.

Assume the DES-43 version exercise and a bounded, simulated set of editorial dependencies. Inspect the actual Jin pain and fatigue results. Model two linked cards and two steps, show all paths to a shared step and explain the boundaries at original guidance. Extend the researcher view, EN/FR, the version session and targeted tests. Verify duplicate paths, scope boundaries, reasoned triage, reopened dependencies, navigation, independent edition switching, source links, mobile screenshots, keyboard, tablet and desktop. Avoid interpreting shared topics as automatic revisions or giving an institutional recommendation to the prototype. Frontend only.

Verified the [impact graph](docs/product/knowledge-workbench/design.md#trying-the-impact-graph) with 48 logic and three focused view tests, ESLint and TypeScript. Exercised the diagram and list, three exclusions, two routes to a shared step, source inspection, review history, reopening and navigation in Chrome at 320, 375, 390, 412, 768 and 1440 px, across EN/FR and both themes. Rechecked narrow layouts after removing chevrons below 360 px. Practitioner card captures matched byte for byte before receipt and after a revision request at 390 px in French and 412 px in English. Only the pain edition can be activated. The two selected findings and their editorial dependencies are a local exercise with no monitoring, clinical approval or publication.

### Navigation by task · 19 December 2026

- [x] DES-45 · `frontend/src/views/WorkbenchView.tsx` Separate reading, evidence exploration and editorial work. Remove authoring from question search and editorial decisions from the researcher reading.

Assume two freely switchable readings, one independent editorial workspace and no account or permission changes. Audit the question picker, shell, comparison, checks, version dialog and return paths. Replace competing searches with one corpus search on the prototype route. Reuse the sidebar on desktop and a persistent task bar on smaller screens. Expose relevant editorial actions, drafts and separate simulations in the workspace. Check the three paths, source access, preservation of analysis, draft resume, blind comparison, edition preview, translations, keyboard, small screens and unchanged app navigation outside the prototype. Guard against losing context or conflating preview, approval and publication. Keep the existing technical backlog intact.

Verified [task navigation](docs/product/knowledge-workbench/design.md#navigation-by-task) with 11 focused workbench tests, 42 layout and navigation tests, TypeScript, Prettier and ESLint. Exercised six widths from 320 to 1440 px, keyboard, touch, EN/FR and both themes in Chrome. Rechecked the active question, hypergraph, workspace, draft resume and edition preview after adjusting the phone header. Drafts are local, the version exercise is separate from the ordinary card, and destination selection grants no permissions. The prototype still needs observation with representative users.

### Mobile entry from home · 19 December 2026

- [x] DES-46 · `frontend/src/views/WorkbenchView.tsx` Start the local prototype on a question search. Follow acupuncture from home to a practitioner card, research evidence and independent editorial work.
  - Plan: reuse the local corpus and question matching, expose three task links for the same result and keep the question and drafts on return. Leave the regular home page and direct workbench entry intact.
  - Verify: focused UI tests, type and lint checks, touch navigation and screenshots in both languages and themes. Check narrow widths, desktop, browser Back, no results and no server queries.
  - Risks: exposing a prepared answer to an independent reader, losing an in-progress draft or confusing a task choice with a permission. Assume a single in-memory demonstration session.
  - Verified [home journeys](docs/product/knowledge-workbench/design.md#from-home-to-a-question) with four focused tests, TypeScript, ESLint and Chrome at 320, 375, 390, 768 and 1440 px, in English and French and both themes. Replayed search, browser Back, card citation, study inspection, hypergraph, manual entry and a separate simulated comparison. Checked the direct workbench route. The home page only replaces the index in local workbench mode. The practitioner card is still a draft.

### Returning to editorial work · 19 December 2026

- [x] DES-47 · `frontend/src/workbench/EditorialWorkspace.tsx` Separate contribution and review. Surface actual in-session work on the local home page and resume a specific dossier from its queue.
  - Plan: split tasks by intent, derive progress from the draft and revision log, remember the review scope and pending item, and make the return path explicit. Keep both readings and all technical backlog items intact.
  - Acceptance: with acupuncture, leave a partially documented graph and an independent comparison, return via Home, reopen the correct source or finding, and retain the evidence selection. Never disclose a sealed comparison or count a deferred decision as resolved.
  - Verify with focused tests and Chrome screenshots, including empty queues, narrow phones, desktop, EN/FR and both themes. Assume local memory only. Keep the exercise, personal drafts and published guidance distinct.
  - Verified [workspace return paths](docs/product/knowledge-workbench/design.md#returning-to-the-workspace) in Chrome at 320, 390, 768 and 1440 px, with keyboard, touch, both themes and EN/FR. Restored a Deare draft and its first recorded relationship. Kept the comparison sealed until reveal, recorded the AC9 decision, then reopened the AC2 comparison from Home. TypeScript, Prettier and targeted ESLint passed. Thirteen focused tests passed together. The preview test exceeded 180 seconds in that run and passed in isolation with a longer timeout. No backend assignment or persistence.

### Submit, correct and review the same graph · 19 December 2026

- [x] DES-48 · `frontend/src/workbench/EditorialWorkspace.tsx` Connect the two local queues with a versioned handoff for a documented graph. Keep the independent human/machine exercise separate.
  - Plan: hold submissions on one stable dossier, snapshot each submitted graph, return an actionable request to the corresponding relation, compare the resubmission, verify the sources and record a scoped decision. Show both participants the outcome and history.
  - Assumptions: one in-memory demonstration, two simulated participants. No real notifications, server writes, role assignment, publication or clinical approval.
  - Verify with state transition tests, regression checks and Chrome touch screenshots. Check empty, duplicate, stale and unchanged submissions, multiple relations, request targeting, preservation of original evidence, switching queues, English/French, narrow and wide screens. Guard against overwriting a reviewed snapshot or validating an unexamined relationship.
  - Result: the reviewer requested a comparator and time frame on M1 of the Deare example. The contributor corrected M1, the reviewer verified the passage and approved submission 2, and both participants could reopen the decision. Chrome at 320, 390, 768 and 1440 px, English and French, light and dark. All five graph transition tests passed with Vitest in a standalone Node environment. The browser run reopened both queues and the original source snapshot without API calls.
  - [x] DES-48-REG · `frontend/src/views/__tests__/WorkbenchHome.test.tsx:25` The Vitest fork timed out before collection. Reran the Home and WorkbenchView regressions during DES-50 with the shared jsdom configuration and one worker. All seven selected cases passed, including both queues, manual entry and preservation of the active reading.

- [x] DES-49 · `frontend/src/workbench/EditorialWorkspace.tsx` Carry an approved graph through practitioner writing and editorial sign-off within the same local dossier.
  - Plan: bind a private draft to the approved graph submission, preview the exact practitioner wording, submit a copy, inspect its evidence, allow a reasoned return or approval and reopen the signed text. Preserve the regular reading and the independent version exercise.
  - Scope: two switchable tasks in one session, one card per graph, manual text, no public activation or real accounts. Keep study findings distinct from recommendations and prevent stale or draft text from reaching the reviewer.
  - Verify with isolated transition tests and Chrome at phone, tablet and desktop widths. Exercise closure and resume, hidden draft, evidence links, checks, revision history, final reading, English/French, light/dark, and the unchanged practitioner page.
  - Result: 17 isolated Vitest tests passed across editorialCard, graphSubmission, cardDecisions and cardVersions. Chrome replayed both queues from graph entry to signed wording at 320, 390, 768 and 1440 px, including a return for revision in French and English. Compared the practitioner page text before and after the exercise. TypeScript and ESLint checked the affected modules. See DES-48-REG for the shared React suite.

- [x] DES-50 · `frontend/src/workbench/publication.ts` Publish a signed practitioner card in the local reading, process a new pain review, revalidate the graph and wording and replace the card without losing the previous edition.
  - Plan: bind graph dossiers to the originating question and language, freeze numbered releases, surface the Jin paper, compare controls, require new scientific and editorial decisions, preview the diff and retain a read-only archive.
  - Scope: reviewer publication in a single tab only. No deployment, server mutation, scheduled surveillance or clinical guidance. Do not mix independent dossiers, languages, pending evidence or the separate version exercise.
  - Verify publication guards, source identity, unchanged reading throughout review, replacement and archive with focused Vitest, TypeScript, lint and responsive Chrome in EN/FR and both themes. Save local captures under .temp/.
  - Result: 21 isolated state tests and seven selected React tests passed. ESLint and targeted TypeScript checks passed on 13 files. Chrome replayed the full workflow at 320, 390, 768 and 1440 px in French and English across light and dark themes with no API calls. The two 390 px captures of the initial reading before and during revision were identical. The text was still unchanged after editorial approval. Verified Jin's methods and result in edition 2 and the Deare-only archive after replacement. Local walkthrough in `.temp/workbench/HyphaGraph-publication-mobile.pdf`.

- [x] DES-51 · `frontend/src/workbench/PublicationDialog.tsx` Notify practitioners of a disputed benefit and withhold the reading during temporary suspension.
  - Plan: bind human notices to a published edition, surface them on Home and Card, expose the source and chronology, then recheck the graph and wording before restoring access through explicit replacement.
  - Assumptions and risks: local reviewer simulation only. Use Zhang (2019) and Araya-Quintanilla (2024) in chronological order. Distinguish a clinical importance dispute from harm or a real institutional alert. Prevent silent fallback to earlier advice or accidental restoration across navigation.
  - Verify with transition tests, browser checks from search to replacement, no exposed suspended answer, scope isolation, EN/FR light and dark screenshots at phone, tablet and desktop sizes and targeted TypeScript and lint.
  - Result: 25 state tests and eight selected React tests passed. TypeScript, Prettier and ESLint passed on 17 files. Chrome completed the exercise at 320, 390, 768 and 1440 px in French and English across both themes. No backend requests. The suspended 390 px reading was identical before and after editorial sign-off. Explicit publication restored the card and preserved both prior decisions. Local walkthrough in `.temp/workbench/HyphaGraph-alertes-suspension-mobile.pdf`.

- [x] DES-52 · `frontend/src/workbench/FollowedCards.tsx` Let a practitioner follow a question and find later notices on Home without repeating a search.
  - Plan: bind a local follow and a read marker to a question and language. Project the latest public status from each current edition. Show urgent updates first, navigate to the active card, let readers mark a notice read or stop following.
  - Assumptions and risks: explicit opt-in in the current tab. No email, push, external service, inference from visits or production persistence. Avoid duplicate alerts, obsolete messages, suspended text and confusion between reading and clearing a suspension.
  - Verify the full lifecycle, quiet drafts, language and question isolation, resubscription, direct navigation, EN/FR light and dark Chrome captures, targeted Vitest, TypeScript and lint.
  - Result: 28 state tests and nine selected React regressions passed. TypeScript and ESLint checked nine files. Chrome completed the full journey at 320, 390, 768 and 1440 px, across both languages and themes without API requests. Verified R17 and acupuncture together on a 390 px screen, suspension after acknowledgement, no duplicate suggestion, fresh notice on replacement and removal after unfollowing. Local walkthrough in `.temp/workbench/HyphaGraph-suivi-des-fiches-mobile.pdf`.

- [x] DES-53 · `frontend/src/workbench/RetractionDialog.tsx` Trace a retracted document through outcome-specific findings to dependent practitioner cards.
  - Plan: open an isolated acupuncture exercise in Review. Record a fictitious notice, compare the graph snapshots, inspect retained and excluded passages, then make explicit editorial decisions and read their consequences from Home.
  - Assumptions and risks: local exercise only, scoped by language. Preserve original evidence and contradictory results. No real paper is retracted. Do not equate loss of support with harm, count a shared descendant twice or silently apply a decision to another card.
  - Verify branch and source identity, converging paths, before/after isolation, pending and signed readings, accessible mobile interaction, EN/FR light and dark layouts, targeted Vitest, TypeScript and lint.
  - Result: 33 state tests and ten selected React tests passed. TypeScript, Prettier and ESLint checked ten files. Chrome completed the exercise at 320, 390, 768 and 1440 px in French and English across both themes. Verified the retained review link, historical view, pending answers, signed notices and read-only re-entry from Home without API requests. The local walkthrough is in `.temp/workbench/HyphaGraph-retractation-mobile.pdf`.

- [x] DES-54 · `frontend/src/workbench/RecoveryReview.tsx` Rebuild an evidence link after retraction and review each suspended card before restoring access.
  - Plan: inspect the six-month fatigue row in Vas et al. (2016). Attach this passage only, compare graph snapshots, separate approval from publication for fatigue and the dependent summary, then show local practitioner updates and history.
  - Assumptions and risks: newly identified evidence in the exercise, no new trial or real-world publication. A secondary outcome cannot restore the old wording. Keep SIM-A excluded. A still-suspended required input blocks the summary. Prevent draft leakage, stale notices and duplicate actions.
  - Verify with dependency transition tests and the Home journey, en/fr resource parity, phone, tablet and desktop Chrome captures, TypeScript and lint.
  - Result: 38 state tests and 11 selected React tests passed. TypeScript, Prettier and ESLint checked 11 files. Chrome completed the retraction, recovery and practitioner notification flow at 320, 390, 768 and 1440 px across French and English and both themes, with no API calls. Verified the retained pain warning, unpublished trace protection, separate card releases and the unread count changing from two to one to zero. See `.temp/workbench/HyphaGraph-reactivation-mobile.pdf`.

- [x] DES-55 · `frontend/src/workbench/ReportOverlap.tsx` Reveal repeated use of primary papers across comparable review analyses and explain the consequences for a practitioner.
  - Plan: check three pain analysis rosters, align by publication identifier, add an interactive incidence matrix and row inspection, then connect it to the existing results, source and relation diagrams and practitioner reading.
  - Assumptions and risks: local curated rows. Distinct papers need not mean independent trials. Keep the 2024 overview and secondary outcomes out of the roster, preserve counts by arm and show the extra analysis only for overlap. Do not pool, vote or alter the evidence scope.
  - Verify set arithmetic, unequal arms, pair subsets, filtering, return to a selected article and preserved graph scope. Test EN/FR light and dark, phone, tablet and desktop in Chrome plus targeted tests, TypeScript and lint.
  - Result: 27 rows, 13 papers, 10 shared, four present in all three analyses and three with differing arm counts. Replayed all three pairs, source links, inspection-only records, selection across both graph layers and return to the same paper. Passed 22 projection tests and six targeted view scenarios across runs, targeted type checks, lint and Chrome at 320, 390, 768 and 1440 px in French and English across both themes. No backend requests or changes to effect estimates.
- [x] DES-55a · `frontend/src/i18n/workbench/fr.json:752` and `en.json:752` The Assefi note previously named the second control group. Corrected both notes and the ledger to CG3 against Zhang Table 1. Verified the rendered explanation and source links.

- [x] DES-56 · `frontend/src/workbench/ReviewContribution.tsx` Trace what a newly indexed pain meta-analysis adds to the scoped consensus before a reviewer signs off the practitioner wording.
  - Plan: compare the incoming figure to the union of both pain rosters, link the two additional papers and the overview, expose the same evidence in the consensus and review queue, then record separate graph and card decisions.
  - Scope and risks: simulated late indexing of Zheng and Zhou (2022). A new identifier in this scope need not be an independent trial. Preserve the 2024 overview, discrepancies, HAS wording, reader version and exports. Keep reviewer decisions local.
  - Verify the reference set, per-paper results, repeat and omitted papers, group discrepancies, deferral and approval gates, return via Home, source links, EN/FR light and dark Chrome layouts, targeted Vitest, type and lint checks.
  - Result: 32 model and projection tests and two targeted Home paths passed. Checked types and lint for touched modules. Replayed inspection, hold, queue recovery, contextual sign-off, separate wording approval and the read-only consensus in Chrome at 320, 390, 768 and 1440 px across FR/EN and both themes. Fixed wrapping of the positive scale endpoint and showed the hold reason in the queue. No live publication, inference or backend changes.

- [x] DES-57 · `frontend/src/workbench/ScopeRevisionDialog.tsx` Request a scoped consensus branch and a linked practitioner card change after indexing the Li 2025 trial.
  - Plan: bind the specific outcomes, comparison, population and passages. Preview changes in the consensus and practitioner wording. Carry one reasoned request with two targets through the contributor and reviewer queues, preserving snapshot and history.
  - Assumptions and risks: local exercise using published results. Distinguish the primary cold endpoint from secondary pain, avoid double counting crossover periods, preserve existing disagreements and keep the French guidance and current reading unchanged.
  - Verify targeted state and renderer tests, source links, partial submissions, role handoff, separate approvals, EN and FR at phone, tablet and desktop widths in light and dark Chrome, types and lint.
  - Result: 35 focused state tests and two rendered Home journeys passed. Targeted type checking and lint passed. Chrome at 320, 390, 768 and 1440 px covered FR/EN and both themes, edited instructions, source access, resuming from Home, approval history and unchanged reading. The proposal is fixed to this trial, with an editable note. Local session only, no publishing or backend work.

- [x] DES-58 · `frontend/src/workbench/RecommendationReview.tsx` Reassess the pain consensus and a simulated local recommendation in a 2019–2024 replay.
  - Plan: bind Araya-Quintanilla's early and overall pain estimates, compare against earlier sources without pooling, review the graph, then decide separately whether to reopen local wording. Keep the decision and draft in the existing queues.
  - Assumptions and risks: the historical card and its decisions are fictional. Avoid assigning the overall GRADE rating to the early analysis, silently summing overlapping trials, treating a non-significant result as no effect, or attributing a local recommendation to the French HAS in 2025.
  - Verify source links, unchanged reader state, deferral, reviewer decision and contributor handoff with focused tests, type checking, lint and responsive Chrome screenshots.
  - Result: 39 state and three rendered Home tests passed, including the two adjacent guided reviews. Targeted type checking and lint passed. Chrome at 320/390/768/1440 px covered FR/EN, dark/light, report links, deferral, reopen from Home, separate decisions, contributor edits, history and unchanged reading. Fixed historical simulation only. No live publication, backend or inference changes.

- [x] DES-59 · `frontend/src/workbench/RevisedGuidance.tsx` Publish the approved historical exercise locally and explain the changed recommendation to readers.
  - Plan: publish the signed wording with a separate reader-facing note. Connect to existing follows and search, show the current answer before the archived wording and offer direct evidence access.
  - Risks and assumptions: local exercise, no external messages. Protect private review notes, source and language boundaries, independent published dossiers and suspensions. Keep the 2025 French guidance distinct from the simulated change.
  - Verify publication guards, read and unread states, unfollowed access, reader traceability, role transitions and targeted regressions. Inspect FR and EN in Chrome at 320, 390, 768 and 1440 px, plus lint and types.
  - Result: 53 state tests and four rendered Home journeys passed. Targeted type checking and lint passed. Chrome verified confirmation, publication, follower Home, read state, comparison, primary citation, numerical results and unfollowed search across all four widths. Local, single-session change only, no external notification.

- [x] DES-60 · `frontend/src/workbench/NotificationInbox.tsx` Triage updates across followed practitioner cards.
  - Separate an active editorial hold, a recommendation change and a routine clarification. Keep the hold visible after reading. Allow bulk acknowledgement only for routine changes.
  - Verify priority, filtering, return to the inbox, language and exercise isolation with targeted tests and mobile captures. No remote delivery.
  - Verified 56 state tests, all 11 Home journeys and a final five-journey regression run. Fixed reviewer previews consuming practitioner alerts. Targeted type checking and lint passed. The Chrome exercise covered FR light and dark plus EN dark across 320, 390, 768 and 1440 px. No external delivery or persistent subscriptions.

- [x] DES-61 · `frontend/src/workbench/SubscriptionSettings.tsx` Personalize topic subscriptions and weekly delivery.
  - Combine direct and topic follows by card and language. Preview overlap. Allow immediate delivery or a chosen weekday at 08:00 local time. Bypass batching for active holds and cautions.
  - Verify routing, read receipts, local calendar boundaries, preservation of direct follows and independent publication priority. Walk the simulated week in Chrome at phone, tablet and desktop widths. No external delivery.
  - Passed 62 state tests and 12 rendered Home journeys, targeted type checks and lint. Chrome verified FR light and dark plus EN dark across 320, 390, 768 and 1440 px. Fixed narrow-screen overflow and retained summary order after reading. Settings and clock are session-local. No push, email or backend scheduling.

- [x] DES-62 · `frontend/src/workbench/ReassessmentPlan.tsx` Organize one contributor handoff for a new paper used by several cards.
  - Start with the bound Jin meta-analysis in Contribute. Trace pain, fatigue and the downstream summary. Keep unmatched cards and institutional guidance out. Review methods once and preserve separate outcome questions, evidence and deferrals.
  - Verify one dossier across both queues, session resume, review progress, contradictory passages, current edition protection and mobile rendering in both languages and themes. No backend changes.
  - Passed 70 state tests, 13 rendered Home journeys, targeted type checks and lint. Chrome verified FR light and dark plus EN dark across 320, 390, 768 and 1440 px, including a deferred question and the shared findings in Versions. The handoff is simulated in memory for one publication. Reloading clears it. No monitoring, external delivery or publication.

### DES-63 · Mobile navigation audit from Home

- [x] DES-63 · Inspect four paths from Home to acupuncture and back, including an empty review queue and a simulated handoff. Compare current screens with design alternatives before changing the navigation.
  - Scope covers WorkbenchView, QuestionHome, WorkbenchNavigation, practitioner and evidence reading, EditorialWorkspace and their local fixtures. Treat personas as tasks available to everyone.
  - Plan to trace the code, exercise the current frontend on a phone viewport, capture the same question at key steps, then compare alternatives and record each finding with severity, line number and an acceptance check.
  - Verify first-screen visibility, route and action counts, context on return, source access, simulation labels and queue consistency. Keep audit artifacts in `.temp/`. This is a structured walkthrough, with no user-study or clinical validation claims.
  - Risks include mistaking exercises for assigned work, leaking a draft, hiding contradictory evidence and losing the current question. Proposals stay separate from the running interface.

  - Verified 27 states per phone size, plus tablet and desktop walkthroughs. All 14 Home journeys passed with type checks, formatting and lint. See `.temp/des63_navigation_report.md` and the local comparison at `.temp/workbench/HyphaGraph-DES63.html`. The subsequent DES-64 pass resolved DES-63B through H.

- [x] DES-63A · Major · `frontend/src/views/WorkbenchView.tsx:138` Home still showed the workspace after a reload and the first return. Scoped the history marker to the mounted Home entry. Passed stale router state and real refresh checks at both phone widths.

- [x] DES-63B · Major · `frontend/src/views/WorkbenchView.tsx:308` and `frontend/src/workbench/EditorialWorkspace.tsx:626` The reviewer badge counts a saved checklist while My reviews omits it. Progress appears under Selected question next to the unrelated draft comparison. Derive count and rows from the same typed list. Resume the current checklist at the next unchecked point with question and scope intact. One checked item must produce one visible 1/3 task without opening a comparison or recording an approval.
- [x] DES-63C · Major · `frontend/src/workbench/ReviewResults.tsx:83` and `frontend/src/views/WorkbenchView.tsx:1037` Opening the Zhang passage via its icon leaves AC1 Deare selected in the hypergraph. Opening the row instead selects AC2, but the row collapses on return. Use one assertion selection for the label, passage and graph controls. On returning to Results, show the selected row in context. Test both AC2 paths, keeping the review layer and outcome.
- [x] DES-63D · Major · `frontend/src/workbench/QuestionHome.tsx:291` and `frontend/src/workbench/ClinicalBrief.tsx:231` Home offers a practitioner recommendation before disclosing that no approved HyphaGraph edition exists. Display editorial status before opening. If only a draft exists, foreground the institutional source with country and reference. Keep an explicit draft preview separate. Check draft, published, caution and suspension states without showing suspended text.
- [x] DES-63E · Major · `frontend/src/workbench/ReviewResults.tsx:158` and `frontend/src/workbench/ReviewResults.tsx:210` The initial Results tab silently narrows nine findings to three pain findings. The five other outcomes have no direct selector in this view. Expose an outcome picker shared across Results, Hypergraph and Synthesis. Check that the unfiltered acupuncture example lists six outcomes, Fatigue selects AC4 and the chosen scope, uncertainty and overlap remain visible.
- [x] DES-63F · Major · `frontend/src/workbench/QuestionHome.tsx:40` and `frontend/src/views/WorkbenchView.tsx:533` Open workspace defaults to Contribute and later reopens the most recent tab without naming it. At 320 px the last action also extends below the fold. Provide separate Contribute and Review actions within one workspace group on the question result. Keep both reading paths accessible to everyone. Verify entry in two taps from a suggested question even after switching lanes, with no role enrollment or early exposure of a machine answer.
- [x] DES-63G · Major · `frontend/src/views/WorkbenchView.tsx:305` and `frontend/src/workbench/EditorialWorkspace.tsx:571` After the contributor sends Jin, the only Home shortcut is Reviews. Contribute still displays the submitted dossier for tracking. Give the shared dossier a tracking link distinct from the pending action. Keep one review assignment and zero contributor actions. Verify direct tracking and deferred returns with no duplicate checks or access to independent reviewer drafts.
- [x] DES-63H · Minor · `frontend/src/workbench/ReassessmentPlan.tsx:99` and `frontend/src/workbench/ReassessmentPlan.tsx:143` Resume preparing the dossier opens the article again. Two extra taps are required to reach the saved questions. Retain a session cursor keyed to the dossier, edition and language. Open edited questions directly and keep the article and impact reachable via Back. Test closing after an edit, resuming from Home and rejecting stale cursors.

### DES-64 · Simplify task entry and resumption

- [x] DES-64 · Implement the seven remaining DES-63 findings in the local frontend. Start with Home and keep Card, Evidence and Workspace as shared destinations.
  - Scope covers QuestionHome, WorkbenchView, EditorialWorkspace, review checks, ReassessmentPlan, ReviewResults, selection, matching EN/FR strings and targeted tests. No backend changes, releases or external services.
  - Offer two explicit workspace tasks, surface the current editorial state and original institutional source, then link submitted tracking and restore editing. Use a single checklist projection and keep the selected assertion and outcome consistent across evidence views.
  - Validate the four Home paths, wrong-lane return, draft and active notices, AC2 passage and graph continuity, AC4 selection, checklist resume and Jin handoff. Inspect mobile captures at 320 and 390 px, tablet and desktop in both languages and themes. Run targeted Vitest, type and lint checks.
  - Guard against disclosure before independent review, ambiguous authority, stale context, double counting and inaccessible controls. The prototype is session-local and assumes a single user switching tasks.
  - Implemented direct task routing, source and edition status, shared outcome and assertion selection, scoped checklist resumption, separate tracking and session-local return to edited Jin questions. See [DES-64](docs/product/knowledge-workbench/design.md#des-64--four-ways-into-one-question).
  - Verified 26 browser states at each of 320, 390, 768 and 1440 px in Chrome, with five more publication and notice states on both phones. Checked FR light/dark, EN dark, touch, scroll restoration, direct AC2 lookup, both graph layers and no API calls. Captures in `.temp/workbench/HyphaGraph-DES64-mobile.pdf`.
  - Passed 80 unit checks, 16 Home journeys and nine selected workbench journeys across targeted runs, plus scoped TypeScript, Prettier and ESLint. This is a local walkthrough. User performance and clinical use have not been evaluated.

### DES-65 · Rehearse four unassisted mobile tasks

- [x] DES-65 · Rehearse finding and resuming four acupuncture tasks from Home. Prepare an independent mobile test without adding a product feature.
  - Scope covers QuestionHome, questionSearch, WorkbenchView, evidence and workspace entry points, focused tests and the local evaluation materials. Assume no knowledge of internal IDs or previous sessions.
  - First exercise the visible interface with realistic queries, a return from evidence, a contribution and an interrupted checklist. Record reproducible issues, correct navigation blockers and repeat the same tasks. Provide neutral French task prompts and a separate observer protocol.
  - Check phone widths, tablet, desktop, EN/FR, light/dark, keyboard and touch, data isolation, provenance and blind review. Keep all test work local.
  - Automated walkthroughs can verify reachable states, never independent comprehension or completion rates. Avoid coaching, cross-task state leakage and collection of identifying or clinical data.
  - Verified 33 unit checks, 17 Home journeys, six selected workbench journeys, scoped TypeScript, Prettier, ESLint and translation key parity. Replayed 15 queries across four widths, tested keyboard recovery and checked four offline tasks at three widths. No network calls from the offline test. See `.temp/des65_mobile_report.md`, `.temp/workbench/HyphaGraph-DES65.html` and `.temp/workbench/HyphaGraph-DES65-mobile.pdf`.

- [x] DES-65A · Major · `frontend/src/workbench/questionSearch.ts:37` A literal substring search missed topic pairs, punctuation variants and author/year queries. Match normalized word prefixes across topic fields and one citation at a time. Preserve exact IDs and reject cross-publication combinations. Verified Zhang 2019, Zhang 2024, R 106, AC2, C1 and both topic orders.
- [x] DES-65B · Major · `frontend/src/views/WorkbenchView.tsx:437` and `frontend/src/workbench/QuestionHome.tsx:96` An incoming paper was reachable only through a known topic. Use the same typed assessment and entry handler from search and the contributor lane. Verified Jin 2026, linked cards, handoff and tracking without adding a fourth review to the current reading.
- [x] DES-65C · Minor · `frontend/src/workbench/QuestionActions.tsx:107` and `frontend/src/workbench/Task.tsx:20` The evidence link lost the matched source or outcome. Name and open the matching finding and associate the visible description with its control. Verified Zhang and Fatigue with touch and accessible description checks.
- [x] DES-65D · Minor · `frontend/src/workbench/QuestionHome.tsx:384` Empty results offered no recovery beyond clearing the field manually. Add search guidance and a keyboard-accessible return to examples. Verified a deliberate miss and a mismatched citation.
- [x] DES-65E · Minor · `frontend/src/workbench/EditorialWorkspace.tsx:777` and `frontend/src/workbench/ReviewResults.tsx:63` The initial checklist was close to the fixed navigation at 320 px and auto-scrolling clipped the demo label at 390 px. Put the checklist before comparison and use a lower scroll margin matching the phone navigation. Verified focus, return and row bounds.

- [ ] DES-65F · Human evaluation · Use the [observer protocol](docs/product/knowledge-workbench/review-and-evaluation.md#des-65--mobile-comprehension-pilot) with first-time participants. Record their interpretations and assistance separately from automated checks. No independent observations have been collected yet.

### DES-66 · From one intervention to a condition dossier

- [x] DES-66 · `frontend/src/workbench/ClinicalBrief.tsx:307` The acupuncture brief offered a single alternative. Link the condition dossier at the top and alongside the exercise shortcut.
  - Decision. Keep the short answer, open an optional adult fibromyalgia dossier, then let the reader follow an individual problem to primary sources. No expertise setting.
  - Surfaces. `frontend/src/workbench/{ClinicalBrief,TopicDossier,fibromyalgiaDossier,model,research,fixtures,Task}`, workbench EN/FR, Home tests and [design](docs/product/knowledge-workbench/design.md#des-66--one-question-several-reading-depths).
  - Acceptance. Both ends of the brief open the same dossier. Preserve the exercise link, reading position, draft state and source scope. Show the population, comparator and time horizon. Distinguish guidelines, trial observations and editorial interpretation.
  - Verification. Five focused Home and Workbench tests passed. Checked all four entries and return paths in offline Chrome at 320 (dark), 390, 768 and 1280 px in French and 360 px in English. Verified scroll restoration, focus on the original list item, Escape and the exercise route. No horizontal overflow observed. Scoped TypeScript and formatting checks passed.
  - Limits. Curated reading sample on the unvalidated acupuncture brief only. No dossier in editorial previews or release simulations. No new graph claims, clinical sign-off or evidence pipeline changes.

### DES-67 · Compare options within a situation

- [x] DES-67 · `frontend/src/workbench/fibromyalgiaDossier.ts:31` Persistent pain opened a single intervention. Show several contexts and compare any two options.
  - Validation. Two targeted Home tests passed. A temporary local runner extended the Vitest fork startup deadlines for this run after startup timed out before test collection. The project configuration and dependencies are unchanged. Scoped type and formatting checks passed. Offline Chrome exercised all five details, three pairs, replacement, clearing, source links, focus and scroll restoration at 320 (dark), 390, 768 and 1280 px in French and 360 px in English. No horizontal overflow observed.
  - Decision. A situation is a reading aid. It does not select treatment or score a person. Keep separate outcomes, time horizons, uncertainty and feasibility visible together.
  - Surfaces. `frontend/src/workbench/{model,fibromyalgiaDossier,TopicDossier,OptionComparison}`, locale files, Home tests, design notes and source index.
  - Acceptance. All five options are individually readable. Compare any pair without horizontal scrolling. Retain the selected pair and scroll position when returning from sources. Explicitly flag the absence of a direct comparison. Check mobile, tablet and desktop for clipping, focus and source fidelity.
  - Limits. Curated examples, no sign-off, safety screening, personalised recommendations or new graph data.

### DES-68 · Compare maintenance medicines

- [x] DES-68 · Open a medicine comparison from the fibromyalgia dossier and the persistent pain reading. Preserve both ways back.
  - Validation. Two targeted Home tests passed with local startup and test timeouts extended. Checked five drug readings, three comparisons, source navigation, retained pairs and both entry points in Chrome. Verified 320 px dark, 390, 768 and 1280 px in French and 360 px in English. Fixed accessible checkbox labels and sticky header spacing. Scoped formatting and TypeScript checks passed.
  - Decision. Keep second-line prerequisites and the 2025 French authorisation context visible. Separate reported harms, precautions and placebo comparisons. Avoid rankings, dosing advice and prediction for a patient.
  - Surfaces. `frontend/src/workbench/{model,fibromyalgiaDossier,fibromyalgiaMedicines,fibromyalgiaSources,TopicDossier,OptionComparison}`, EN/FR, Home tests, design notes and source index.
  - Acceptance. All five drugs can be opened individually and paired. Identify limited evidence explicitly. Show the difference between HAS preference and trial evidence. Check focus, return position, mobile readability and access to primary references.
  - Limits. Five examples, selected safety issues and historical evidence. No interaction checker, prescribing, clinical approval or backend integration.

### DES-69 · Compare options for a sleep goal

- [x] DES-69 · Enter through the adult fibromyalgia dossier, check prerequisites and compare any two of four approaches on sleep quality.
  - Validation. Three targeted Home tests passed with extended local startup and test timeouts. Scoped Prettier, TypeScript and ESLint passed. Verified four source readings and two mixed pairs in offline Chrome. Checked focus, expanded assessment, selection and scroll restoration at 390 px, narrow dark mode at 320 px, English at 360 px and French at 768 and 1280 px. Reviewed mobile screenshots and checked the 15-page PDF.
  - Decision. Retain the assessment, separate non-drug and drug options, and distinguish reported sleep quality from analgesia and sedation. Assume a French documentary context and a non-exhaustive shortlist.
  - Surfaces. `frontend/src/workbench/{model,fibromyalgiaDossier,fibromyalgiaSleep,fibromyalgiaMedicines,TopicDossier,OptionComparison}`, EN/FR, Home tests, design notes and source index.
  - Acceptance. Check both mixed pairs, source links, safety, return focus and retained selection. Verify mobile, tablet and desktop in Chrome, both languages, dark mode and targeted regression tests.
  - Risks. Indirect comparisons do not support ranking. Keep French guidance separate from trial estimates and avoid implying an indication for insomnia. No individual prescribing or clinical validation.

### DES-70 · Compare approaches to fatigue

- [x] DES-70 · Add a fatigue goal alongside pain and sleep in the adult fibromyalgia dossier. Check possible contributors first, then compare two approaches and review recovery after activity.
  - Validation. Three targeted Home tests passed with extended local startup and test timeouts. Scoped Prettier, TypeScript and ESLint passed. Checked all six pairs and four readings in offline Chrome at 390 px. Tested two mixed pairs, assessment state, scroll, selection and focus restoration at 320 px in dark mode, 360 px in English, 768 and 1280 px in French. Reviewed the screenshots and verified 16 mobile PDF pages.
  - Decision. Reuse the shared two-column comparison, product safety and bilingual navigation. Use a curated French example. Keep the treatment target distinct from evidence of reduced fatigue.
  - Surfaces. `frontend/src/workbench/{fibromyalgiaDossier,fibromyalgiaFatigue,fibromyalgiaSleep,fibromyalgiaMedicines}`, EN/FR, Home tests, design notes and source index.
  - Acceptance. Check both mixed pairs, all four readings, return navigation, selection, and absence of pain or sleep response estimates. Verify a French mobile capture set, English, dark mode and larger layouts, then run scoped checks.
  - Risks. A group estimate may not apply to a single drug. Sleepiness can complicate interpretation. Avoid rankings, automatic exercise progression or an indication for isolated fatigue. No patient-specific advice or backend changes.

### DES-71 · Compare treatments across four outcomes

- [x] DES-71 · Compare any pair from four fibromyalgia approaches across pain, sleep, fatigue and function in one mobile view.
  - Validation. Five targeted Home tests passed with extended local startup and test timeouts. Scoped Prettier, TypeScript and ESLint passed. Verified all six pairs, all sixteen evidence links, switching one treatment, practice information, return focus and position in offline Chrome. Checked French 390, 320 dark, 768 and 1280 px plus English 360 px. All four goals fit at 390 px. Small phones can scroll vertically with pinned headers. Verified keyboard access and a 16-page PDF.
  - Decision. Reuse the dossier and picker. Keep one column per treatment, link each result to its own evidence, and preserve the pair on return. Separate practice and safety from effects.
  - Surfaces. `frontend/src/workbench/{model,TopicDossier,OptionComparison,fibromyalgiaDossier,fibromyalgiaComparison}`, EN/FR, Home tests, design notes and source index.
  - Acceptance. Check all six pairs and all sixteen evidence paths, distinct function measures, pain-only response rates, source navigation, retained scroll and focus, English and French, dark mode and representative mobile through desktop widths.
  - Risks. Assume a documentary French example for adults. Do not rank indirect comparisons or merge walking distance, reported function and disability. Preserve negative and inconclusive results, trial scope and safety. No backend or individual recommendations.

### DES-96 · Reconcile the design with the future data boundary

- [x] DES-96A · Map one question from selection to evidence, review and export. Keep the existing KW implementation backlog open.
  - Scope. Workbench design and engineering notes, frontend test fixtures and targeted contract tests. No new screen, backend, migration, live request or dependency.
  - Plan. Inventory reusable owners, compare their current inputs with the proposed operations, exercise a typed offline example against the existing R17–R19 selection and record missing guarantees and KW dependencies.
  - Assumptions and risks. Local fixture IDs are scoped to a demonstration. Keep eligibility separate from folding, roles separate from reading modes, evidence separate from approval and simulated examples separate from backend guarantees.
  - Verification. Check exact selected IDs, document anchors and branch ownership, held and empty states, review separation and invalid references. Run targeted tests, static checks and documentation link checks.
  - Decision. Reuse the current reader, layout and serializers for rehearsal. Use explicit revision and branch references in the proposed operations. Compare edge identity, direction, predicate and revision independently of storage order.
  - Files. [Handoff and KW map](docs/product/knowledge-workbench/handoff.md), associated design, engineering, model and view notes, `frontend/src/workbench/__tests__/fixtures/referral.json` and `referralContract.test.ts`.
  - Results. 48 targeted tests passed across five suites, including 12 checks of the referral example. Both locales preserved the expected selection in all four cases. A wrong document endpoint failed the comparison with unchanged counts. Scoped TypeScript, formatting and lint passed.
  - Limits. The second manual passage is abridged. Verification of original offsets, access isolation, server decisions and a real Neo4j import remain unproven. No KW implementation or human validation is claimed.

### DES-95T · Separate tasks, domains and source actions

- [x] DES-95T · Resolve UX-95-F through H in the existing bilingual prototype.
  - Plan. Separate personal checklists from requests for a decision, shorten browsing from Home and label the passage action in the open result. Rehearse interrupted and submitted tasks separately.
  - Assumptions and risks. Session state is local. Preserve question scope, visible assignments, access to the full catalogue and the selected finding across graph layers. Do not infer identity or approval.
  - Verification. Targeted UI tests, static checks, rendered phone and desktop layouts in both languages and fresh screen-only agent sessions. Keep simulated observations separate from DES-95.
  - Surfaces. `frontend/src/views/WorkbenchView.tsx`, Home and Workbench journey tests, `frontend/src/workbench/{EditorialWorkspace,ClinicalBrief,QuestionHome,ReviewResults,ReviewGraph,TopicDossier,model,fixtures,fibromyalgiaDossier,fibromyalgiaMechanisms}`, both workbench locales and [design notes](docs/product/knowledge-workbench/design.md#des-95t--separate-tasks-domains-and-source-actions).
  - Acceptance. Checking one item alone adds no review. With a transmitted dossier there is exactly one review plus a direct personal resume action. A reader can reach the same dossier from the topic directory or Health and return to the expanded AC2 row after both graph layers.
  - Results. 42 targeted tests passed on the final files. Scoped TypeScript, ESLint, Prettier and diff checks passed. Verified 21 states in offline Chrome at each of 320 px dark, 390, 768 and 1280 px in French and 360 px in English. Reviewed screenshots and the linked 13-page mobile PDF.
  - Limits. [Seven simulated sessions](docs/product/knowledge-workbench/review-and-evaluation.md#des-95t--mobile-follow-up). No human or clinical validation, real assignment, external article visit, persistence or backend change.

### DES-95S · Simulated first encounters

- [x] DES-95S · Run an exploratory mobile walkthrough with separate, task-limited software agents while first-time participants are unavailable.
  - Scope. Four acupuncture tasks, the biopsy comparison and an export prediction. Preserve the original human protocol and keep the DES-95 human observations open.
  - Plan. Freeze the current reader, separate sessions, show only the French viewport and a single goal, collect first moves, predicted contents, backtracks, omissions and requests for help. Reproduce friction before prioritizing it. Repeat any affected path after a correction.
  - Risks and assumptions. Agents share a model family and can be unusually persistent. A device emulator, scripted setup and screen captures cannot establish comprehension rates, clinical safety, user preferences or human speed. Separate an actual interface defect from a simulation limitation.
  - Acceptance. Document prompts, constraints, evidence, uncertainty and next steps. Keep the fixture and clinical claims unchanged. Check any UI correction with a focused test and inspect the rendered result.
  - Result. [Eight initial sessions and four replays](docs/product/knowledge-workbench/review-and-evaluation.md#des-95s--simulated-first-encounters) on isolated French mobile screens. Compared two recorded predictions with four local files. Verified 42 targeted tests, scoped type checking, ESLint, Prettier and 45 offline Chrome states at 320, 360, 390, 768 and 1280 px in French and English across light and dark modes.
  - Limits. No measured human task times, independent medical assessment, device keyboard, external source visit, Neo4j import or human validation. DES-95, DES-35H, DES-65F and UX-89-C remain open.
- [x] UX-95-A · Major · `frontend/src/workbench/GuideConnections.tsx:59`. A reader entered a reciprocal loop without finding the two study endpoints. Expose the same curated comparison inline in both linked dossiers, preserving source and group.
- [x] UX-95-B · Major · `frontend/src/workbench/SourceInspection.tsx:138` and `FindingDiagram.tsx:130`. Unnamed disagreement could be attributed to the first two visible rows. Name the compared reviews and reveal linked sources above the fixed bar with minimal scrolling.
- [x] UX-95-C · Major · `frontend/src/workbench/ReassessmentPlan.tsx:295` and `ClinicalBrief.tsx:512`. The current editions and the wording under review were unclear at the point of action. Explain the destination before submission, expose the source-linked benefit without leaving the checklist and clarify the personal scope of checks.
- [x] UX-95-D · Major · `frontend/src/workbench/Export.tsx:85`, `ExportSelection.tsx:29` and `frontend/src/i18n/workbench/en.json:1725`. The entry suggested only Neo4j. JSON omission IDs and decision sharing were not predicted reliably. Name both formats, list the omitted IDs in the file preview, make the journal state explicit and reveal version details in the viewport.
- [x] UX-95-E · Minor · `frontend/src/views/__tests__/WorkbenchView.test.tsx:409`. The preview test still expected the former English HAS phrasing. Verify the current attributed wording in both preview and reader.
- [x] UX-95-F · Major · `frontend/src/workbench/EditorialWorkspace.tsx:831`. The personal checklist still competes with the assigned dossier. Separate the personal task from submitted work in the existing queue, show who can decide when that information exists and retest after interruption. Never invent an assignee or submission. DES-95T. Personal checks resume directly and stay outside counts. Submitted work identifies the next role or recorded step when known.
- [x] UX-95-G · Minor · `frontend/src/workbench/QuestionHome.tsx:240`. Expanding questions interleaves specialties and examples before the dossier directory. Test a shorter route to the current domain without hiding the rest of the catalogue. DES-95T. Home now groups the full catalogue, jumps to the topic directory and provides a direct dossier link in Health.
- [x] UX-95-H · Minor · `frontend/src/workbench/ReviewResults.tsx:47`. A reader hesitated between the passage icon and the article link. Test an explicit passage label within the expanded row and check the path back to both graph layers. DES-95T. Named the passage on both row states and kept the publication external. The graph summary names the selected author again.

### DES-94 · Four tasks beyond healthcare

- [x] DES-94A · Start at Home with ImageNet. Read a scoped result, compare protocols, submit a transcription and check it against the original table.
  - Scope. Existing paired observations, question actions, navigation, results, evidence inspection and the session-only workspace. Keep other question types, independent comparisons, technical tasks and production data unchanged.
  - Plan. Verify the four references and baseline journeys. Use measurement-specific language. Keep the chosen protocol across tasks and add a local submission, correction and verification cycle. Retain the graph editor separately.
  - Risks and assumptions. Hardware and measurement units can change the ranking. A transcription check does not imply independent reproduction, editorial publication or evidence eligibility. Never use a draft value for the displayed result, calculation or export.
  - Acceptance. Test all four tasks from Home, source links, a correction and resubmission, strict evidence filtering, history, keyboard, small screens and EN/FR. Check that the existing medical paths still work.
  - Verified. Compared the eight pairs against two papers and two pinned files. Checked 37 targeted tests in five files including medical regressions, scoped TypeScript, ESLint, Prettier and 65 offline Chrome states across 320, 360, 390, 768 and 1280 px in French and English, light and dark. Checked keyboard protocol switching, original page link, focus return, the four-event history and the strict filter after a local check.
  - Limits. One simulated session, no independent reviewer identities or persistence. No model execution, publication, scientific approval or new backend capability. Observations from people remain separate under DES-95.
- [x] UX-94-A · `frontend/src/workbench/QuestionHome.tsx:405`, `QuestionActions.tsx:31` and `WorkbenchNavigation.tsx:56` used clinical roles and benefit language for an engineering comparison. Bind the four task labels and navigation to the paired measurement contract.
- [x] UX-94-B · `frontend/src/workbench/EditorialWorkspace.tsx:676` offered no relevant review for a paired measurement. Keep the protocol and source through a private draft, submission, request, resubmission and check. Resume unfinished work by observation from Home.
- [x] UX-94-C · `frontend/src/workbench/MeasurementTask.tsx:202` and `MeasurementView.tsx:410` made units and evidence origin ambiguous. Preserve unit case, distinguish the reference transcription from the original and move the source link next to the protocol table.

### DES-93 · Test the reader against a frozen source sample

- [x] DES-93A · Check whether the acupuncture reader distinguishes a divergent result, a shared study and an incomplete source passage.
  - Scope. Three public abstracts from the existing local source snapshot, one linked extracted assertion, the original publications and the existing pain analysis rosters. Frontend fixtures and reader only.
  - Plan. Verify the source revisions and limitations, link the two comparable readings to the existing results and isolate the incomplete third record. Inspect the mobile evidence route, shared report selection and return to the card.
  - Risks and assumptions. An abstract can omit a result that exists in the article. An automatic check is not clinical approval. Bibliographic overlap is not patient overlap. An imprecise result cannot establish equivalence.
  - Acceptance. The practitioner sees uncertainty without a new workflow. The researcher can inspect the original sources and distinguish missing local evidence from a negative finding. Preserve filters, graph selection, card counts and exports. Verify EN/FR, narrow and wide layouts, both themes, keyboard and targeted tests.
  - Validation. Matched three abstract fragments, their revisions and one automated assertion against the frozen local extract. Verified the overlapping publication rows against both analyses. [Source scope and exception](docs/product/knowledge-workbench/sources-and-decisions.md#des-93--frozen-sample-of-acupuncture-sources). 40 selected tests passed across four files. Scoped TypeScript, Prettier, ESLint and diff checks passed. Verified 50 offline Chrome states at 320, 360, 390, 768 and 1280 px in French/light, French/dark and English/light. Checked keyboard focus, graph selection from both reviews, filters and export exclusion. Reviewed eight mobile PDF pages with 14 external and 27 internal links.
  - Limits. One deliberately selected question, three abstract versions and one previously extracted relation. Both estimates and the publication rosters come from verified readings of the papers. Source coverage and extraction accuracy cannot be estimated from this sample. No new clinical validation or live corpus changes.
- [x] UX-93-A (Major) `frontend/src/workbench/ReviewResults.tsx:218` The shared-publication action alone cannot explain why the apparent agreement is fragile. Show the difference in outcomes, distinguish the two measures and open the shared report in context.
- [x] UX-93-B (Major) `frontend/src/workbench/research.ts:151` An abstract-level extraction can lose the intervention subgroup. Store this separate example outside the evidence set and show its actual fragment, the missing local context and the unresolved article discrepancy.

### DES-92 · Check the three initial practitioner readings

- [x] DES-92A · Audit acupuncture, specialist referral (internal ID R17) and FIRST in English and French against their original sources.
  - Scope. Workbench fixtures, reader components, translations, focused tests and provenance notes only. Preserve the frozen review exercises, their known errors and the live graph.
  - Plan. Read the primary guidance, figures, outcome reviews and their limitations. Revise scoped summaries, link the passage behind each distinction, then test the three mobile journeys and evidence links.
  - Assumptions and risks. An internal key can resemble a guideline number. A single national text cannot imply worldwide consensus. A threshold can be mistaken for diagnosis and a mean difference for a recommendation. No patient scoring or new clinical approval.
  - Acceptance. The collapsed reading identifies the issuer, country, scope and uncertainty. Separate conflicting guidance, outcome certainty and professional agreement. Preserve the correct source page for each statement in the card, inspection and research views. Check narrow, bilingual and dark layouts and the practitioner-to-source route.
  - Validation. Checked the original HAS guidance, care pathway and figure, EULAR table 3 and three overlapping reviews. [Source scope and limitations](docs/product/knowledge-workbench/sources-and-decisions.md#des-92--practitioner-readings-and-source-boundaries). 47 selected tests passed across four files. Scoped TypeScript, Prettier, ESLint and diff checks passed. Verified 65 offline Chrome states across 320, 360, 390, 768 and 1280 px in French/light, French/dark and English/light. Checked the three return paths, source targets and four PDF pages with 17 external and 10 internal links.
  - Limits. Documentary check of the three entry cards only. No clinical approval, systematic search for all possible guidance, patient input or live graph writes. Other medical previews remain under the DES-90 follow-up.
- [x] UX-92-A (Major) `frontend/src/workbench/ClinicalBrief.tsx:265` The initial answer omits a conflicting European position and the basis of the French guidance. Show both dated sources before attributing benefit and harm estimates to their reviews.
- [x] UX-92-B (Major) `frontend/src/workbench/PathwayLead.tsx:45` R17 could appear to be a national recommendation number. Identify the internal ID, distinguish referral from remote support and link the verified diagram.
- [x] UX-92-C (Major) `frontend/src/workbench/fixtures.ts:217` FIRST lacks the published thresholds and could imply diagnostic certainty. Show both interpretations with clinical judgement and continued assessment in the same reading.
- [x] UX-92-D (Major) `frontend/src/workbench/Reading.tsx:42` Last locator overwrites the first citation for a shared document. Preserve the lead citation, distinguish the professional agreement passage and keep the original page on single-document links.

### DES-91 · Simplify entry and return for four tasks

- [x] DES-91 · Make the current question and next action visible from Home, then keep reading and editing separate.
  - Scope. QuestionHome, QuestionActions, EditorialWorkspace, EN/FR and WorkbenchHome tests. Existing session and fixture boundaries only.
  - Plan. Measure the unfiltered first screen, follow four acupuncture paths, simplify the hierarchy, then repeat the same paths and inspect small screens.
  - Assumptions and risks. An example order is editorial, never a clinical ranking. Do not lose urgent notices, question context, comparison independence, search hits or access to the full catalogue. Keyboard and mobile reading times still need human observation.
  - Acceptance. The first question and its status fit on the first phone screen. All four destinations take two choices from Home. Current files precede unrelated simulations. Verify English, French, dark, light, keyboard, narrow phone, tablet and desktop.
  - Validation. At 390 × 844, the first question moved from y=760 to y=375 CSS pixels. Its draft status ends at y=487. The first question and status fit at 320 px too. Twenty selected frontend tests passed across three files, plus scoped TypeScript, Prettier, ESLint, a keyboard check and 55 offline Chrome states at 320, 360, 390, 768 and 1280 px in French/light, French/dark and English/light. Verified all four destinations, exact query return, search beyond the preview, full catalogue expansion, scoped checklist resumption and no premature disclosure. Inspected the nine-page mobile walkthrough and checked its links.
  - Limits. No measured clinician time, clinical approval, persistence across reloads or backend integration. Human evaluation remains DES-65F and UX-89-C.
- [x] UX-91-A (Major) `frontend/src/workbench/QuestionHome.tsx:502` Two comparison controls and four shortcuts precede the first question. Show three questions first, keep the full catalogue one action away and retain direct matches for searches.
- [x] UX-91-B (Minor) `frontend/src/workbench/QuestionActions.tsx:111` Narrow screens lose both editorial action descriptions. Keep the same explanations and touch targets at all widths.
- [x] UX-91-C (Major) `frontend/src/workbench/EditorialWorkspace.tsx:684` A sample paper or empty queue introduction precedes the selected task. Show active work first and move unassigned examples below the selected question.
- [x] UX-91-D (Minor) `frontend/src/workbench/EditorialWorkspace.tsx:743` On resuming a partial checklist, the same question appears again in a separate comparison card. Group both actions for the same file key without disclosing any findings. Keep a submitted handoff separate.
- [x] UX-91-E (Minor) `frontend/src/views/__tests__/WorkbenchHome.test.tsx:1255` The notification rehearsal expects a global simulation button inside filtered results. Verify the retained query, clear it and then check the full existing notification workflow.

### Design consolidation before backend integration

- [x] DES-92 · Verify the initial acupuncture, referral and screening readings in both languages against the cited passages. See DES-92A above for findings and limits. The wider DES-90 follow-up remains open.
- [x] DES-93 · Evaluate the interface against a bounded, read-only sample of real source material. Include a conflicting finding, a missing passage and a shared study. Check whether each exception remains visible. No connection to the live graph in the prototype.
- [x] DES-94 · Repeat the four tasks with the existing ImageNet example. Check for clinical assumptions in navigation, evidence attribution and review.
- [ ] DES-95 · Consolidate first-time user observations from DES-65F, DES-35H and UX-89-C. Report time, assistance, attribution mistakes and unresolved risks separately from automated checks.
- [x] DES-96 · Reconcile reusable components and interface contracts, document remaining gaps and map a single end-to-end question to KW dependencies. Retain the technical backlog until each implementation is verified. See [DES-96A](#des-96--reconcile-the-design-with-the-future-data-boundary).

### DES-90 · Attribute clinical statements and preserve evidence scope

- [x] DES-90 · State whose conclusion readers are seeing. Retain the clinical question, the limits of each claim and direct links to its best applicable sources.
  - Scope. Medical reading policy, Home, Tests, Overlap, mechanism map, small fibre dossier and comparison evidence contracts. EN/FR, frontend only.
  - Plan. Check issuing bodies and study designs. Separate general test guidance from the fibromyalgia review and illustrative data. Reuse explicitly attributed notes, test ordering, render and inspect the mobile route.
  - Assumptions and risks. An authoritative general source cannot establish a disease-specific recommendation. Overlapping syntheses are not independent votes. Never infer consensus, approval or recommendation strength from source counts.
  - Acceptance. At most two sources on a short answer, each linked to its own statement, with additional sources in one disclosure. Preserve limitations and contradictory evidence at first reading. Check tests, source order, mobile layout and dossier navigation.
  - Validation. 43 selected tests passed across seven files. Scoped types, lint and formatting passed. Inspected offline Chrome at 320, 360, 390, 768 and 1280 px across 85 states, including EN, FR, light, dark, keyboard return and order of evidence. Checked the five-page mobile PDF with 14 external and 20 internal links.
  - Limits. Manually curated examples. No systematic review, medical approval, automatic ranking or backend changes.
- [ ] DES-90 follow-up · Check remaining legacy medical previews against the [attribution policy](docs/product/knowledge-workbench/model-and-evidence.md#medical-attribution-and-source-priority) before clinical review. Record the matching passage, source priority and scope for each claim, and revise or withhold unsupported summaries in both languages.

### DES-89 · Shorten the route to a sourced answer

- [x] DES-89 · Give a time-pressed reader the answer and its limit in place. Keep the same evidence available to anyone who wants to investigate.
  - Scope. Home search, existing comparison tabs, dossier links, typed domain fixture, localized copy and targeted frontend tests. No patient data, backend or dependency changes.
  - Assumptions and risks. Elapsed reading time needs user testing. Use viewport visibility and actions as proxies. Preserve study populations, uncertainty, contrary findings, exact source links and selected comparisons.
  - Plan. Reuse the cited pair interpretation on Home, Tests and Overlap. Put study methods and estimates in a local disclosure. Move the concept map into the dossier. Check conditional visibility and return behavior.
  - Acceptance. The skin biopsy example requires no navigation after a matching query or two taps via Compare conditions and Tests. Show the limit and citation in the first phone viewport. Test both languages, narrow screens, keyboard and browser Back, scoped typing and lint.
  - Validation. 37 targeted tests passed across seven files, scoped TypeScript (17 files), ESLint, Prettier and whitespace checks passed. Verified 15 browser states at 320 (FR dark), 360 (EN), 390 (FR), 768 and 1280 px in offline Chrome. Checked first-viewport citations and disclosures, comparison pair, keyboard, Back and folded graph return. Reviewed the five-page mobile PDF with 20 internal and 10 external links.
  - Limits. One authored search example with explicit phrases. A browser viewport does not simulate the phone keyboard. No clinician timing or comprehension study and no clinical approval. See [DES-89 design](docs/product/knowledge-workbench/design.md#des-89--a-short-path-for-a-bounded-question).

### DES-88 · Mobile reading review

- [x] UX-88-A (Major) `frontend/src/workbench/TopicComparisonDialog.tsx:374` and `frontend/src/workbench/TopicRelationsDialog.tsx:48`. A generic action under three conditions leads to seven choices about fibromyalgia. Move the map to optional exploration in the fibromyalgia dossier. Keep the existing comparison tabs and answer the biopsy question in Tests without a map detour. Resolved in DES-89 for the prototype.
- [x] UX-88-B (Major) `frontend/src/workbench/TopicComparisonDialog.tsx:115` and `frontend/src/workbench/fibromyalgiaMechanisms.ts:120`. Overlap leads with one study count and hides the distinction between a biopsy finding and a diagnosis. Reuse the cited distinction from the same pair in both contexts. Keep study methods, estimates and uncertainty together behind a descriptive disclosure. Check on a phone that a reader can explain the limitation without opening a study, then identify the source in one tap. The route test at `frontend/src/views/__tests__/WorkbenchHome.test.tsx:27` only verifies navigation and content presence. Resolved in DES-89 for the prototype.

- [ ] UX-89-C `frontend/src/workbench/ComparisonAnswer.tsx:36`. Human reading speed and comprehension remain unmeasured. Observe a practitioner looking up this question on a real phone with its keyboard. Check whether they can restate the limitation, locate the source and find the scope of each study. Record time and errors with and without the short path before expanding coverage.

### DES-88 · Distinguish a clinical syndrome, pain descriptors, mechanisms and findings

- [x] DES-88 · Open a focused map from the condition comparison. Inspect pain types, central sensitization, skin biopsy evidence and the unresolved central–peripheral relationship.
  - Scope. Domain fixtures, comparison navigation, shared citations, localized map, reading details and targeted frontend tests. No patient information, new dependencies or backend changes.
  - Plan. Verify definitions and study scope, design the map and reversible navigation, implement explicit authored links and inspect real mobile screenshots and the offline reader.
  - Risks and assumptions. A clinical description cannot identify an individual mechanism. Distinguish clinical inference from measurement, biopsy frequencies from diagnoses, and associations from causal direction.
  - Acceptance. All links have evidence, the two distinct endpoints remain separate, related readings and return preserve the selected comparison and graph, keyboard and touch work in both languages and both themes from phone to desktop.
  - Validation. 35 targeted tests passed across seven files. Scoped TypeScript, Prettier, ESLint and whitespace checks passed. Inspected offline Chrome at 320 (FR dark), 360 (EN), 390 (FR), 768 and 1280 px. Verified all seven readings, related links, subject-dependent visibility, browser Back, keyboard focus, comparison tab and folded graph return. Checked 11 PDF pages, 48 internal destinations and 25 external link annotations.
  - Limits. Curated examples use real sources and simulated navigation. No clinical review, diagnostic scoring, patient data or live service. The offline PDF covers selected paths. See [DES-88 design](docs/product/knowledge-workbench/design.md#des-88--a-map-of-pain-concepts).

### DES-87 · Compare conditions and understand coexistence

- [x] DES-87 · Compare fibromyalgia, small fibre neuropathy and Sjögren’s disease from Home and the observation graph, then narrow to a pair or inspect a source.
  - Scope. Workbench reader, domain fixtures, question navigation, localized copy and targeted frontend tests. No patient inputs, backend, dependencies or changes to the evidence matrix.
  - Plan. Check the original studies and institutional guidance, model signs, investigations, same-study comparisons and co-occurrence separately, connect dossiers, then inspect mobile renders and test round trips.
  - Risks and assumptions. A common symptom, an isolated test, eligibility, classification criteria and a diagnosis are different evidence. Conditional counts must retain their denominator, time order and population. No ranking or inference from pairs to a triple.
  - Acceptance. All three pairs and the combined view have grounded explanations. Verify denominators and links, selection and return via touch, keyboard and browser navigation, English and French, dark and light, narrow phone to desktop.
  - Validation. 30 comparison and navigation tests plus four treatment regressions passed. Scoped TypeScript, Prettier, ESLint and whitespace checks passed. Offline Chrome covered 16 states each at 320 (dark), 360 (English), 390, 768 and 1280 px. Reviewed 18 rendered PDF pages and checked 102 internal and 32 external annotations.
  - Recovery. A filename collision overwrote the untracked treatment comparison module. Reconstructed it from the DES-86 offline bundle. The entire serialized treatment fixture matches DES-86 exactly (33,518 characters, seven interventions and four objectives). Original source comments and local names could not be verified. Condition comparison now lives in a separate module.
  - Limits. Three curated profiles and three pairs. Only one direct two-group contrast, no ranked differential or estimated triple frequency. [Evidence notes](docs/product/knowledge-workbench/sources-and-decisions.md#des-87--distinguishing-three-conditions-and-reading-pair-reports).

### DES-86 · Explore observations and gaps in a combined search

- [x] DES-86 · Add a mobile graph of observations for the same query, with reversible topic exploration, publication inspection and dossier access.
  - Scope. ConceptSearchDialog, conceptSearch, the typed excerpt index, localized copy, study details and targeted frontend tests. Keep the existing matrix and authored comparisons. No backend or dependency changes.
  - Plan. Verify counts, model each study group and its reported measures, render a bounded graph with separate branches, keep missing specificity visible and preserve the search across view switches. Inspect screenshots and test the offline reader.
  - Assumptions and risks. Four indexed studies. Co-mention, comparison arms and a common topic cannot establish a relationship or an underlying mechanism. Never merge study groups or generalize an eligibility condition.
  - Acceptance. Check exact and broader measures, missing links, topic changes, evidence inspection and return, keyboard access, two to six terms, localized layouts from phone to desktop and both themes.
  - Validation. 25 targeted tests passed across five files. Scoped TypeScript, Prettier, ESLint and whitespace checks passed. Exercised 22 states in offline Chrome at 320 (dark), 360 (English), 390, 768 and 1280 px. Checked folds, touch, keyboard, eligibility alone, active study and dossier return. Inspected 22 mobile PDF pages and verified 114 internal and 16 external annotations.
  - Limits. Curated excerpt data and group descriptions for four papers. Two groups per topic at most in the sample. No new clinical inference, mechanistic link or search service. [Evidence notes](docs/product/knowledge-workbench/sources-and-decisions.md#des-86--observation-branches).

### DES-85 · Compare several concepts without combining unrelated observations

- [x] DES-85 · Start from fibromyalgia, burning in the extremities, fatigue and dry eyes on Home. Compare four publications, see gaps and explore documented links.
  - Scope. Local search, QuestionHome, dossier fixtures, localized concept selection, evidence matrix, cross-study comparisons, provenance, EN/FR and targeted tests. Frontend only.
  - Plan. Verify excerpts, model study scope and partial matches, implement a reversible selection and preserve it across study, dossier and search navigation. Inspect mobile captures before accepting.
  - Assumptions and risks. Curated excerpt index for six concepts. A paper may contain separate measures, incomparable groups or results at a less precise anatomical level. A shared concept gives no individual diagnostic probability or causal link.
  - Acceptance. Test partial and complete coverage, unsupported combinations, aliases and unrecognized terms, keyboard access, direct publication links, preserved selection, French and English, light and dark, phone to desktop.
  - Validation. 21 targeted tests passed across five files. Scoped TypeScript, Prettier, ESLint and whitespace checks passed. Offline Chrome at 320 (dark), 360 (English), 390, 768 and 1280 px. Tested two, four and six terms, unresolved input, keyboard, touch, source URLs and return from both dossiers. Inspected 13 rendered PDF pages and verified 63 internal and eight external link annotations.
  - Limits. Six localized terms, four curated publications and two manually documented comparisons. No live search, diagnostic prediction, joined patient data or automatically inferred relationships. [Source scope](docs/product/knowledge-workbench/sources-and-decisions.md#des-85--four-studies-and-their-limits).

### DES-84 · Reach the dossier directly from Home

- [x] DES-84 · Offer one search field and four starting points for the fibromyalgia dossier, a shared symptom, a studied intervention and a question about associated conditions.
  - Scope. QuestionHome, WorkbenchView, questionSearch, dossier metadata, TopicDossier, GuideIndex, GuideMap, fibromyalgia fixtures, EN/FR, search and Home tests, design and source notes.
  - Plan. Use the existing question search and the active dossier. Route typed results and shortcuts to the same views, retain the query and return focus. Verify mobile layout and compatibility with direct reporting and existing source searches.
  - Assumptions and risks. Local editorial vocabulary only. Keep clinical scope on intervention results. Symptom examples cannot imply a diagnosis or ranking. Prevent suggested questions from turning unassessed topics into links.
  - Acceptance. Test the four routes, accents and aliases, unmatched terms, Back and keyboard, article provenance, the active projection and search by ID, publication and existing questions. Inspect French and English, light and dark, phone to desktop.
  - Validation. 19 targeted tests passed across four files. Reran both affected journeys after adjusting the symptom subtitle. Scoped TypeScript, Prettier, ESLint and whitespace checks passed. Offline Chrome at 320 (dark), 360 (English), 390, 768 and 1280 px. Tested keyboard, touch, browser Back, result focus, grouped links, the report handoff and retrieval after local application. Inspected 13 rendered PDF pages and verified 57 internal and 27 external link annotations.
  - Limits. Curated EN/FR terms, prefix matching and local fixtures only. No unrestricted question answering, diagnostic predictions or live search service. [Source scope](docs/product/knowledge-workbench/sources-and-decisions.md#des-84--starting-from-a-symptom-or-intervention).

### DES-83 · Follow a reported gap through appraisal and back to the reader

- [x] DES-83 · Connect a practitioner report about coeliac disease to the existing contributor and reviewer queues, then return to the enriched neuropathy dossier.
  - Scope. Workspace, editorial queue, guide coverage, dossier entry, typed case and projection, EN/FR, Home and workflow tests, product notes. Local frontend only.
  - Plan. Verify the publications, design a single report with a source locator, select direct evidence from a local library, review the proposed association and separately apply it to the demonstration. Reopen the article with the original sources and limits.
  - Assumptions and risks. Simulation in one mounted workspace. No transmission, identity checks, patient information, automatic clinical validation or live literature search. Preserve the denominator and keep broader neuropathy evidence outside the small fibre estimate.
  - Acceptance. Check deduplication, queue handoffs, changes requested, resubmission, explicit editorial application, frozen evidence, reciprocal navigation and residual gaps. Test FR/EN, mobile to desktop, keyboard and source links.
  - Validation. 15 targeted tests in WorkbenchHome, readingPaths and coverageFile. Scoped TypeScript, ESLint, Prettier and whitespace checks. Offline Chrome at 320 (dark), 360 (English), 390, 768 and 1280 px. Tested a return for verification, application with two sources, a single-source draft, keyboard controls, direct and indirect entry, reciprocal links, history, saved map and reset. Reviewed 19 mobile PDF pages and checked link destinations.
  - Limits. One fixed report, three preselected publications and one possible relation type. No external send, persistence of the report, real identity controls, exhaustive search or clinical approval. [Evidence and limits](docs/product/knowledge-workbench/sources-and-decisions.md#des-83--appraising-the-coeliac-disease-report).

### DES-82 · Separate scientific uncertainty from gaps in the dossier

- [x] DES-82 · Help practitioners distinguish documented possible causes, disputed associations, hypotheses and topics missing from a curated map.
  - Scope. GuideConnections, coverage disclosure, typed network and small fibre neuropathy fixtures, EN/FR, Home and path tests, design and source notes. Frontend only.
  - Plan. Verify study populations and endpoints. Group existing and new traversable links by their stated relation. Keep the scope of the editorial review in a separate source-backed disclosure. Preserve path context and original citations.
  - Assumptions and risks. An illustrative corpus cannot measure completeness. A study without an associated condition is different from an unreviewed topic. Never infer causation, a diagnosis or a testing recommendation.
  - Acceptance. Check both directions, conflicting study results, hypothesis limits, document anchors and saved paths. Verify that missing topics cannot form edges. Inspect mobile through desktop, keyboard access, FR/EN, light and dark.
  - Validation. Twelve targeted Vitest cases passed (seven Home journeys and five reading path tests, extended local worker timeouts). Scoped TypeScript, Prettier, ESLint and whitespace checks passed. Verified offline Chrome at FR 390, 320 (dark), 768 and 1280 px and EN 360 px, including touch, keyboard, focus, scroll and map replay. Reviewed 12 French PDF views with 76 internal links and 27 source annotations. [Sources and limits](docs/product/knowledge-workbench/sources-and-decisions.md#des-82--evidence-limits-and-editorial-coverage). Manual sample without clinical validation.

### DES-81 · Resume documentary exploration

- [x] DES-81 · Let a reader retrace a route, keep selected branches and reopen the corresponding subgraph.
  - Scope. TopicDossier, GuideConnections, exploration state and UI, workbench EN/FR, Home tests and product design. Frontend fixtures only.
  - Plan. Separate the active route and recent branches from the deliberately saved map. Reconstruct each route against current guide links. Reuse the same articles, evidence, group controls and back navigation.
  - Assumptions and risks. The directory uses curated guides. Keep only selected route identifiers in this tab, never patient information or clinical conclusions. Reading order cannot supply a missing scientific relationship.
  - Acceptance. Check branching, two paths to one treatment, return focus and scroll, reload, removal, invalid or blocked storage, original citations, keyboard access and mobile through desktop in both languages and themes.
  - Validation. Ten targeted Vitest tests passed (six Home journeys and four path tests, extended local worker timeouts). Scoped TypeScript, ESLint, Prettier and whitespace checks passed. Verified offline Chrome navigation, restoration after reload, stale path removal, FR to EN switching and keyboard focus at representative widths from 320 to 1280 px. Reviewed 17 French mobile PDF pages with 108 internal links and 33 source links. [Design and limits](docs/product/knowledge-workbench/design.md#des-81--returning-to-an-exploration).

### DES-80 · Follow evidence links in both directions

- [x] DES-80 · Refocus the differential map on small fibre neuropathy, distinguish possible causes, associated diseases and studied treatments, and follow a link back to its source.
  - Scope. Typed guide relations, fibromyalgia and neuropathy fixtures, DossierPane navigation, EN/FR, Home tests and product references. No backend, prescribing workflow or patient inputs.
  - Decision. Define each connection once, with explicit wording in each direction. Keep the symptom selection, active topic, reading position and focus. Revisit an earlier node without accumulating a loop.
  - Risk. A shared feature need not imply a diagnosis or cause. Keep eligibility of studied populations, uncertainty, trial outcomes and guidance separate. Use a limited, manually curated sample.
  - Validation. Five focused Home journeys and scoped TypeScript, Prettier, ESLint and whitespace checks passed. Exercised every link in offline Chrome with touch, keyboard and desktop navigation. Checked FR 390, 320 (dark), 768 and 1280 px and EN 360 px. Verified 13 mobile PDF views, 40 external source annotations and internal links. [Clinical scope and evidence](docs/product/knowledge-workbench/sources-and-decisions.md#des-80--bidirectional-small-fibre-neuropathy-links). Editorial sample without clinical validation.

### DES-79 · Map shared features in the diagnostic review

- [x] DES-79 · Compare fibromyalgia with overlapping or coexisting conditions by a shared feature. Keep the existing practitioner dossier and source inspection.
  - Scope. Extend the typed guide, GuideIndex, fibromyalgia readings, EN/FR and WorkbenchHome tests. No production service, treatment workflow or patient record.
  - Decision. A small labelled tree shows parallel branches. Switch between clinical patterns and documented investigations without losing the shared feature. Every branch opens the underlying sources.
  - Risk. An unranked, partial set of examples could imply exclusion, diagnostic likelihood or routine testing. Explicitly separate population, testing context, recommendation strength, test accuracy and study design.
  - Validation. Four targeted Home journeys, scoped TypeScript, Prettier, ESLint and whitespace checks passed. Offline Chrome exercised FR at 320 (dark), 390, 768 and 1280 px and EN at 360 px. Verified all seven branches, both tabs, the reassessment article, keyboard navigation, scroll restoration and source targets. Reviewed 15 mobile captures and 27 external PDF annotations. This is a limited, medically unvalidated sample with no patient-specific interpretation.

### DES-78 · Compare international guidance and revisit the diagnosis

- [x] DES-78 · Compare six questions across dated international sources and consult three diagnostic topics independently from the practitioner dossier.
  - Decision. Filter by agreement or differences and isolate US approval. Keep the two original acupuncture access paths on shared evidence. Preserve the French treatment guide and comparison tools.
  - Scope. GuideIndex, TopicDossier, typed dossier and source fixtures, EN/FR and WorkbenchHome tests. See [DES-78](docs/product/knowledge-workbench/design.md#des-78--compare-positions-by-question).
  - Risk. Scope differences, missing positions, approval and conflicting findings can be misread as blanket treatment advice. Keep source type, date and uncertainties visible. Clinical criteria allow other diagnoses. No individual evaluation or treatment rule.
  - Validation. Four targeted Home journeys passed with extended local timeouts. Scoped Prettier, TypeScript, ESLint and whitespace checks passed. Exercised mobile taps, keyboard access, restored filter, scroll and focus in offline Chrome. Inspected FR at 390, 320 (dark), 768 and 1280 px and EN at 360 px. Verified 15 linked mobile captures and 34 external source annotations. The prototype is a selected editorial draft without clinical validation or live updates.

### DES-77 · Consult the French HAS treatment strategy

- [x] DES-77 · Open all three treatment lines and the conditions for adding an intervention directly from the adult fibromyalgia dossier.
  - Validation. Three focused Home journeys passed with extended local timeouts. Scoped Prettier, TypeScript and ESLint passed. Verified direct access to every line including third-line first, the source diagram, recommendation page targets, comparison return, restored focus and keyboard operation. Reviewed the revised French layout at 390, 320 (dark), 768 and 1280 px and English at 360 px in offline Chrome. Captured six French mobile views. The standalone reader starts in the dossier. No clinical validation, treatment eligibility engine or individual data.
  - Decision. A single overview exposes the conditions before any tap. Each line opens independently with a link to the original scheme and page-specific supporting recommendations. Keep the prototype status separate from the French publisher. No teaching case, intake, calculated eligibility or treatment plan.
  - Scope. Workbench dossier model and view, fibromyalgia guide fixture, EN/FR, Home tests and product notes. Reuse the local comparison and publication links.
  - Risk. A sequence of steps could imply a mandatory medication trial. Distinguish shared reassessment from technique-specific opinions and preserve complementary non-drug options.
  - Validation plan. Check the original HAS scheme and detailed text. Exercise direct third-line entry, returns with focus, page links and comparison access. Inspect the mobile render, French and English, dark mode and keyboard navigation. Run focused Home and scoped frontend checks.

### DES-76 · Return to a reference dossier

- [x] DES-76 · Remove the teaching exercise from the practitioner experience. Keep direct access to evidence by outcome, available comparisons and documented conditions for use.
  - Validation. Two focused Home tests passed with extended local timeouts. Scoped Prettier, TypeScript and ESLint passed. Verified direct comparison, source links, joint study status and return focus in offline Chrome. Checked French at 390, 320 (dark) and 768 px, English at 360 px and keyboard navigation. Removed consultation scripts from the comparison notes and used outcome labels instead of intake prompts. The prototype uses an isolated documentary corpus and has no clinical approval.
  - Decision. A knowledge base answers a question about interventions and sources. Do not model a visit, a fictional person, an assessment workflow or an individual care plan. Keep published timing and evaluation criteria attached to their sources.
  - Scope. Remove the DES-75 pane, fixture, model and translations from the frontend. Check existing dossier, comparison, Home tests and documentation. No production service changes.
  - Validation plan. Exercise dossier entry, pain and sleep priorities, comparison, combination research, source access and back navigation in the browser. Run scoped frontend checks and Home tests. Check mobile layouts in both languages.
  - Risk. Preserve the existing evidence and unrelated workspace changes. Retain the rejected design rationale in the decision record.

### DES-75 · Follow pain and sleep over time (retired by DES-76)

- [x] DES-75 · Let practitioners explore initial choices, changes over time and the next discussion in a fictional fibromyalgia case.
  - Validation. Three focused Home journeys passed with extended local test timeouts. Scoped Prettier, TypeScript and ESLint passed. In offline Chrome, checked all five fictional courses, two starting plans, changing the next discussion, source links, keyboard access and return focus from both the overview and comparison. Reviewed French at 390, 320 (dark), 768 and 1280 px and English at 360 px. Shortened the first and last steps after reviewing mobile captures, added the shared baseline at entry and verified the revised screens. Captured a 13-page French walkthrough. These checks cover the prototype, without clinical or end-user validation.
  - Decision. Reuse the dossier and the pain/sleep overview. Separate first-line choices from the comparison pair. Use fixed scenarios, a six-week example review and a subsequent checkpoint, with independent measures, prerequisites and source links. Do not prescribe, score patients, infer treatment response or collect health data.
  - Surfaces. `frontend/src/workbench/{model,TopicDossier,StrategyPane,fibromyalgiaDossier,fibromyalgiaStrategy}`, EN/FR, Home tests, design notes and source index.
  - Acceptance. Check alternative choices, mixed responses, tolerance and missing information, changing plans, provenance, source return and preserved comparison. Check mobile, narrow dark, English and desktop layouts and keyboard use. Run focused Home tests and scoped frontend checks. Capture the walkthrough.
  - Risk. Dates and observed changes are fictional. Keep separate the French guidance, outcome studies and illustrative course. Avoid inferring joint efficacy or automatic treatment escalation.

### DES-74 · Distinguish tested combinations from separate findings

- [x] DES-74 · Open combination evidence from pain and sleep priorities or a selected pair and return without losing work.
  - Validation. Three focused Home journeys passed across runs with extended local startup and test timeouts. Fixed a detached keyboard return target and reran the affected journey. Scoped Prettier, TypeScript and ESLint passed. In offline Chrome, verified both direct records, the separate sources, an unmatched pair, treatment changes and return focus from the comparison and overview. Checked French at 390, 320 (dark), 768 and 1280 px and English at 360 px. Captured a 12-page mobile walkthrough.
  - Decision. Keep comparisons of individual effects separate from evidence on a combined protocol. Use two directly studied examples and one explicitly indirect example. Match an exact unordered pair within the dossier. Never infer efficacy, compatibility or a recommendation from two separate results.
  - Surfaces. `frontend/src/workbench/{model,TopicDossier,CombinationList,fibromyalgiaComparison,fibromyalgiaCombinations}`, EN/FR, Home tests, design notes and source index.
  - Acceptance. Check direct study vs separate reports, unknown selection and reversed order, comparators and adverse effects, links, focus and retained choices. Test French mobile, narrow dark, English and desktop, run focused frontend checks and capture the journey.
  - Risk. Findings depend on protocol, comparator, endpoint and timing. Missing coverage in this prototype says nothing about the whole literature. No backend changes or personalised therapy.

### DES-73 · Several priorities before picking a treatment pair

- [x] DES-73 · Let practitioners add or remove priorities, see separate evidence for each, and keep the pair and source context.
  - Validation. Three targeted Home journeys passed with extended local startup and test timeouts. Scoped Prettier, TypeScript and ESLint passed. In offline Chrome, checked all eleven multi-goal subsets, per-outcome links, preserving a selected exception, priority order, returning to one goal, keyboard navigation and scroll restoration. Checked French at 390, 320 (dark), 768 and 1280 px and English at 360 px. Captured a 16-page mobile walkthrough.
  - Decision. Keep single-goal navigation. Group examples by explicit editorial evidence tags across the seven records. Expose all other results, including uncertainty, without scoring or inferring simultaneous response.
  - Surfaces. `frontend/src/workbench/{model,fibromyalgiaComparison,TopicDossier,OptionComparison,PriorityOptions}`, EN/FR, Home tests, design notes and source index.
  - Acceptance. Check pain with sleep, another combination, all four priorities, undoing a choice, source return focus, preserving treatments and comparison row order. Run focused tests and scoped checks. Inspect mobile, dark, English and desktop layouts and capture the journey.
  - Risk. Separate trial results do not imply joint response. Keep French prerequisites and medication cautions visible. Editorial tags are local demonstration data, without backend or clinical approval.

### DES-72 · Explore interventions by goal before comparing

- [x] DES-72 · Turn the multi-outcome picker into a goal-first overview, retaining all single-goal readings and direct comparison.
  - Validation. Four targeted Home journeys passed with extended local startup and test timeouts. Rechecked both multi-goal journeys after adjusting the follow-up. Scoped Prettier, TypeScript and ESLint passed. In offline Chrome, checked all 28 outcome links, 21 pairs, goal changes, focus, scroll return and keyboard access. Tested French at 390, 320 (dark), 768 and 1280 px and English at 360 px. All four initial examples fit at 390 × 844. Narrow screens allow vertical scrolling. Captured a 17-page mobile walkthrough.
  - Decision. Keep one dossier entry. Use four goal controls, four initial examples per goal, explicit access to the other three, traceable summaries and a retained pair. Move the chosen goal to the first row.
  - Surfaces. `frontend/src/workbench/{model,TopicDossier,OptionComparison,fibromyalgiaComparison,fibromyalgiaAdditionalEvidence}`, EN/FR, Home tests, design notes and source index.
  - Acceptance. Check sleep-specific examples, all four goals, seven interventions and their evidence, comparison and return, changing goals without losing a selection, keyboard and narrow screens, French and English. Run scoped frontend checks and capture the mobile journey.
  - Risks. Treat initial examples as editorial navigation in a French adult dossier. Show uncertainty and gaps explicitly. Do not rank, recommend for a patient, transfer results between therapies or change backend behavior.

### Technical backlog · KW-01 legacy baseline and workbench contracts

### Objective

Let an expert turn the same source passages into an independent draft, inspect four linked representations, compare drafts, and export a small faithful projection. Health is the first configured domain. Keep the engine reusable for AI, industrial processes and materials.

[Specification](docs/product/knowledge-workbench/README.md) · [Codex handoff](docs/product/knowledge-workbench/CODEX.md) · [Sources](docs/product/knowledge-workbench/sources-and-decisions.md) · [Demo](docs/product/knowledge-workbench/walkthrough.md)

### Impacted modules

- Backend extraction, revision and role models, staging, inference, eligibility, authorization, projections and export. See the [module map](docs/product/knowledge-workbench/engineering.md).
- Typed frontend client, contextual navigation, EN/FR evidence and disagreement views, review actions and export preview.
- Backend fixtures, Vitest, contracts, isolated Playwright and a disposable Neo4j import test. The design prototype does not satisfy these engineering checks.

### Assumptions

A four-week prototype window assumes one full-time engineer, isolated development, bounded public passages and early feedback. Treat this as a sequencing hypothesis. The first demonstration can use a labelled simulated manual graph. A real time or fidelity study requires independent readers. No assumed external schema, patient data or paid batch run. No runtime dependency changes without agreement.

### Plan

P0 covers the smallest end-to-end example. Dependencies are shown in parentheses. Keep the first two weeks demonstrable even if later scope needs to shrink. Acceptance IDs refer to the [model](docs/product/knowledge-workbench/model-and-evidence.md), [views](docs/product/knowledge-workbench/views-and-neo4j.md) and [review](docs/product/knowledge-workbench/review-and-evaluation.md) specs.

**Week 1 · Lock meaning and provenance**

- [x] KW-01 · P0 · Characterize legacy claim identity, comparator categories, within-group weighting, mixed and duplicate votes, review pooling and ordinary extraction with focused backend tests. Record baseline and reconcile the category wording in the inference guide after verification. M10.
  - 22 December 2026 · Checked `54886c6` on `codex/evidence-workbench-ux`. The two [baseline suites](docs/product/knowledge-workbench/CODEX.md#kw-01-exit-criteria) passed before edits (81 inference, 46 extraction). Final targeted pytest run passed 135 tests with isolated SQLite, including seven new cases and `test_build_extraction_preview_with_service_infers_evidence_context_from_relation_text`. Ruff and mypy passed on both new files.
  - [Fixed replay](backend/tests/test_inference_legacy_replay.py) pins legacy IDs and scores under reordered inputs. Two active controls can share an ID. Within-group discounting precedes deduplication. Opposing directions can give a mixed domain vote. The latest synthesis sets the trial cutoff even when another review leads. See the [corrected guide](docs/architecture/COMPUTED_RELATIONS.md) and [engineering notes](docs/product/knowledge-workbench/engineering.md).
  - [Simulated extraction](backend/tests/test_legacy_extraction.py) distinguishes an invalid context from an absent one. A guideline span can be dropped or default to a finding. Require explicit [assertion kinds](docs/product/knowledge-workbench/model-and-evidence.md#boundaries-in-the-current-repository) in KW-02. Scoped M10 replay, trial membership, provider behavior and live data remain unverified.
- [x] KW-02 · P0 (01) · Add typed, opt-in domain, anchor, assertion and guard contracts. Test R17–R19 plus AI, process and material fixtures. Keep existing unscoped contracts intact. M02, M03, M08.
  - 22 December 2026 · Started at `a1e691e` on `codex/evidence-workbench-ux`. Added [versioned vocabulary](backend/app/schemas/workbench_domain.py), [document and assertion schemas](backend/app/schemas/workbench.py) and [pure draft checks](backend/app/services/workbench.py). No registration in existing extraction, inference or API paths. See [offline contract](docs/product/knowledge-workbench/model-and-evidence.md#checking-a-draft-offline) and [replay instructions](docs/product/knowledge-workbench/handoff.md#replay-locally).
  - [36 synthetic cases](backend/tests/test_workbench_contracts.py) cover the M02 proposal boundary, M03 changes to modality, logic and branch bindings, and M08 scopes across domains. Two active comparators at two horizons give four distinct keys. Opposite directions remain comparable. Missing assertion kinds and unverified conversions are held.
  - 171 targeted pytest checks passed, including all 135 KW-01 checks. Ruff, formatting, mypy and 12 independent frontend referral tests passed. No source file authentication, clinical approval, provider extraction, persistence or access guarantees. KW-03 must bind these inputs to authorized immutable revisions. KW-04 and KW-05 still own extraction and evidence admission.
- [x] KW-03 · P0 (02) · Design and test the isolated project, roles, manifest, coverage, draft revisions and freeze boundary. Prove additive migrations on an existing fixture, rollback on a disposable DB, denial across arms, and zero active-graph writes. M01, RQ01, RQ02.
  - 22 December 2026 · Started at `c232398` on `codex/evidence-workbench-ux`. Added [migration 036 and storage](docs/architecture/DATABASE_SCHEMA.md#isolated-workbench-records), [contracts and service](docs/product/knowledge-workbench/engineering.md#kw-03-project-boundary). One fixed role per account per run, shared immutable inputs, scoped edition history, independent H0/A0/R, audited double freeze and irreversible disclosure flag. No API, live graph integration or provider calls.
  - [Service tests](backend/tests/test_workbench_project.py) cover M01, RQ01 and RQ02 at this boundary. Incomplete coverage blocks sealing. Invalid submissions roll back, unchanged imports retain IDs and stale writes fail. Opposite-arm reads after an authorized read and reveals after revocation fail. 165 targeted pytest checks passed across workbench, legacy replay, auth, cache, inference, export and extraction review.
  - [Two PostgreSQL 16 checks](backend/tests/test_workbench_postgres.py) passed on disposable databases. Blank upgrade and seeded 035 → 036 → 035 → 036 preserved all 16 graph tables under write guards. Concurrent saves yielded one winner and concurrent freezes the same seal. No deployment. Original file authenticity, actual independent authorship, external routes and downstream permissions remain unverified.
- [x] KW-04 · P0 (03) · Add a workbench extraction path for recommendations, findings and screening. Preserve raw proposals, passage checks and failure states. Add transactional reservations, reported-usage status and repeat-safe replay before provider dispatch. M01, M02, RQ06.
  - 22 December 2026 · Started at `6fab9b7` on `codex/evidence-workbench-ux`. Added [migration 037 and the ledger](docs/architecture/DATABASE_SCHEMA.md#isolated-workbench-records), [extraction contracts, prompt validation and dispatch](docs/product/knowledge-workbench/engineering.md#kw-04-extraction-and-replay). The A0 worker receives a proposal for separate submission. No routes, paid calls, automatic freeze or changes to legacy extraction.
  - [Offline tests](backend/tests/test_workbench_extraction.py) cover M01, M02 and RQ06. Synthetic R17–R19 retain modality and option bindings. Missing kinds, altered quotes and table citations hold the batch. Exact passages alone cannot establish page coverage. Unknown usage stays reserved until settlement. Explicit retries require a reason and a fresh reservation. Revocation prevents reading the response. 226 targeted pytest checks passed across workbench, extraction, auth, cache, inference, review and export.
  - [Two PostgreSQL 16 checks](backend/tests/test_workbench_postgres.py) passed on disposable databases. Concurrent duplicate requests dispatched once and distinct requests respected the shared cap. Empty upgrade and populated 035 → 036 → 037 → 036 → 035 → 037 preserved the guarded active graph. Real provider limits, cost calibration, interrupted dispatch recovery and extraction accuracy remain unverified. Next eligible task is KW-05.

**Week 2 · Deliver a readable answer and compare it**

- [x] KW-05 · P0 (02,03) · Apply versioned eligibility rules independently of the two reading modes before grouping, inference, derived outputs, caches and exports. Preserve effective weights, disagreements, explanations, study membership, withdrawal and invalidation. M04–M07, M09, M10.
  - 22 December 2026 · Started at `27bf173` on `codex/evidence-workbench-ux`. Added [migration 038](docs/architecture/DATABASE_SCHEMA.md#isolated-workbench-records), [policy contracts, selection and reviewer service](docs/product/knowledge-workbench/engineering.md#kw-05-eligibility-and-replay) and [scoped scoring](docs/architecture/COMPUTED_RELATIONS.md#workbench-scoped-estimates). Reused KW-02 dependency edges, KW-03 double freeze and the existing claim weight, vote and review calculations. H0 and A0 share a withdrawal list and one transactional decision round.
  - [Synthetic checks](backend/tests/test_workbench_policy.py) cover M04–M07, M09 and M10. Strict selection removes individual findings before scores and compact export, distinguishes outcome certainty and preserves authorized grade exceptions. Three reports yield two opposing votes and a score of 1/3. Withdrawal blocks dependent branches and stale exports. Replaying a superseded round preserves scoped IDs, decisions and weights. Revocation denies even warm reads. 342 targeted pytest checks passed, including legacy inference, extraction, auth, cache, review and export. Ruff and mypy passed on all 11 touched Python files.
  - [Two PostgreSQL 16 checks](backend/tests/test_workbench_postgres.py) passed on disposable databases. Concurrent reviewer sessions produced one paired round. Populated 037 → 038 → 037 preserved frozen editions and the ledger. Graph write guards remained in place through rollback to 035 and re-upgrade. Supplied study identity, method assessments and authority decisions remain trusted pilot inputs. No clinical validation, live routes, provider calls, file packaging or deployment. Next eligible task is KW-06.
- [x] KW-06 · P0 (03,05) · Import versioned H0 JSON and a frozen A0. Compare independent and assisted modes on six alignment outcomes and a separate coverage checklist. Enforce server-side authorization. RQ01–RQ04.
  - Started at `1ebeb87` on `codex/evidence-workbench-ux`. Added [versioned import, comparison contracts and alignment](docs/product/knowledge-workbench/engineering.md#kw-06-comparison-boundary) with one locked assessment across both frozen arms. A disclosed run allows A0-only assistance and disables comparison. Reference release is separate and coverage remains unmeasured without it.
  - [RQ01–RQ04](backend/tests/test_workbench_comparison.py) exercise all six outcomes, a disjoint option split, ambiguous candidates, a changed exception, immutable reimport and one shared R18 omission. 131 targeted pytest checks, two disposable PostgreSQL 16 checks, Ruff and mypy passed. Simulated inputs only. No human performance measurement, general split inference or live routes. Next step is KW-07.
  - Continue autonomously with the bilingual R17 projection, bounded graph navigation, review history and isolated interchange. Verify each boundary with targeted regressions. Avoid cross-arm leaks, inflated agreement and stale exports. No live data or paid calls.
- [x] KW-07 · P0 (04,05) · Resolve one structured question, return one typed projection, display the bilingual card and pathway with anchored evidence in two actions. Demonstrate simulated replay without a provider. V01, V04–V06.
  - [One selection](backend/app/services/workbench_question.py) resolves current access, scope, revisions and anchor membership. The [offline adapter](frontend/src/workbench/referralReplay.ts) replays the tested topology. R17 shows both prerequisites and the abridged destination passage. R18 and R19 lead with the branch-specific excerpt and disclose the common context on demand. Checked the [HAS PDF, page 6](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6). No live client or automated PDF verification.

**Week 3 · Explore and adjudicate**

- [x] KW-08 · P0 (07) · Render a bounded SVG hyperedge and compact choice graph with expansion, pin, collapse, refocus, accessible list and stable state across views. Verify rectangle membership and conflict visibility. V01–V06.
  - [Geometry checks](frontend/src/workbench/overlap.ts) and shared selection preserve the two alternative destinations, their own attachments and visible membership. 40 frontend contract and projection tests plus five focused user journeys passed. Offline Chrome exercised the card, both detail excerpts, proof dialog, hypergraph and compact view at 320, 390, 768 and 1280 px in French/light and English/dark pairs. Vite build, ESLint and TypeScript passed. Bounded fixture only.
  - The wider Home and WorkbenchView run passed 58 of 72 journeys together. All 14 remaining journeys passed in focused reruns after isolating timeouts, restoring the two branch excerpts and checking the [French HAS R.106 link](https://www.has-sante.fr/upload/docs/application/pdf/2025-07/fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=30) against the current English copy. The studies-only preview must omit that citation. No timeout settings changed in the repository.
- [x] KW-09 · P0 (06,07) · Build the comparison overlay and checklist. Record H1 decisions, stale-write conflicts, reasons, reversal and unresolved items. Round-trip authorized JSON and readable CSV. RQ03–RQ05.
  - [Review service](backend/app/services/workbench_review.py) and [migration 039](backend/alembic/versions/039_workbench_reviews.py) journal H1 under a lock. JSON replay verifies current stored authority. CSV is a report. A separate [reference checklist](frontend/src/workbench/Review.tsx) keeps shared omissions out of pair counts. Two disposable PostgreSQL checks passed including competing H1 writers and rollback. Browser edits are simulated. No live review submission or clinical approval.
- [x] KW-10 · P0 (07,08) · Export the displayed compact selection and audit index. Import twice into isolated Neo4j Community and compare exact IDs, counts, branches and citations against the API. Reject corruption. V07, V08.
  - [Isolated API](backend/app/api/workbench.py) rechecks authorization, selection and digest before download. [Import test](backend/tests/test_workbench_neo4j.py) passed on Neo4j Community 5.26.12 without network or host ports. Two imports per selection preserved exact IDs, endpoints, captions, operators, citations and the first projection. Unauthorized, stale, corrupt and orphan cases passed. 353 targeted backend checks passed, followed by a quoted issuer CSV check. ZIP is limited to documentary choices in the test API. No public mount or deployment.

**Week 4 · Verify and rehearse**

- [x] KW-11 · P0 (04,05,09) · Calibrate three passages under an approved spending cap, record actual costs and one true machine draft. Keep synthetic faults and manual examples separately labelled. Expand only if budget and verification allow. RQ06, RQ07.
  - Authorized pilot plan · USD 5 total across both repetitions, three models and three public passages. Bind the input digests before dispatch. Check API token counts, rate and maximum output, persist each reservation, stop on unknown charges and replay without new calls. Verify adapter failures, provenance, cap and resume with mock transport first. Avoid private data, automatic retries, graph writes and simulated performance claims.
  - [Offline prerequisite](backend/tests/test_workbench_rehearsal.py) passed both RQ07 examples, including 8/9 precision, 8/10 recall, shared omissions, withheld scores and empty ratios. Ruff and mypy passed on the 17 Python files. These are simulated arithmetic checks.
  - The [bounded Responses runner](backend/scripts/kw11.py) and [operating notes](docs/product/knowledge-workbench/engineering.md#kw-11-isolated-public-calibration) cover HAS page 6, Zhang figure 3A narrative and Araya-Quintanilla table 3 from JATS cells. All 36 targeted backend tests, Ruff and mypy passed. A separate disposable run held 18 empty mock answers on the pinned public inputs and replayed them without new calls.
  - [Measured calibration](docs/product/knowledge-workbench/engineering.md#kw-11-measured-calibration-23-december-2026) · 18 live calls, 17 drafts and one hold for the analysis window. USD 0.4396084 calculated from reported usage, no outstanding reservations. All receipts replayed offline with matching hashes, outcomes and costs. The 24 targeted tests, Ruff and mypy passed. No clinical validation, publication, invoice verification or independent human scoring.
- [x] KW-11a · P0 before expanding calibration · `backend/app/services/workbench_proposals.py:17` and `backend/app/services/workbench.py:153`. All six HAS drafts added exclusivity from a shared options passage. Version the instructions and require separate evidence and reviewer confirmation before treating any extracted alternatives as mutually exclusive. Preserve prior outputs. Test an ordinary choice and an explicitly exclusive counterexample.
  - New proposals require independent passage support and a reviewer-authored H1 correction. [Regression tests](backend/tests/test_kw11_checks.py) cover shared, overlapping and dedicated evidence plus journal replay. The revised checks held six of six original HAS outputs. Six edited copies removing only the exclusivity marker passed as drafts.
- [x] KW-11b · P0 before expanding calibration · `backend/scripts/kw11_sources.py:167`. The current time axis mixes pooling across visits with follow-up duration. Separate aggregation scope from time in a new dictionary version and verify that unstated follow-up stays unknown. Preserve table and narrative counts independently.
  - [Revised dictionary and instructions](docs/product/knowledge-workbench/engineering.md#kw-11-interpretation-safeguards) separate pooling, window and duration. Table and narrative are distinct anchors with nine and eight trials. All twelve old findings lack the new dimensions. No automatic migration or new paid extraction. The three new prompts passed offline plan checks.
- [x] KW-12 · P0 (08–11) · Exercise the full walkthrough on desktop and mobile, including a stale eligibility policy, shared omission, critical error, replay without a provider and preloaded export. Report measured observations and failed checks. Repeat legacy baselines. All 25 acceptance cases.
  - Started from `39153ef` on `codex/evidence-workbench-ux`. [Walkthrough and 25-case matrix](docs/product/knowledge-workbench/walkthrough.md#kw-12-engineering-rehearsal) record desktop and touch checks, script corrections and limitations. Added F6 rejection and stale inspection/download tests. Reproduced 18 receipts, USD 0.4396084 historical usage, zero new calls.
  - 385 distinct backend tests passed across targeted runs (276 baseline, authentication and review, 106 workbench and related checks, 3 disposable PostgreSQL and Neo4j). Six deprecation warnings. 75 targeted client tests passed. Checked four widths, two languages and two themes. Ruff and mypy passed. Browser fixtures and isolated service projects remain separate. Human review and live model behavior under the new instructions are unmeasured.

**After the bounded pilot**

- [x] KW-13 · P1 (12) · Add saved questions and layouts, reusable filters, controlled larger projections and CSV mapping with a pilot interchange sample. Record loss and verify round trips.
  - 23 December follow-up · Reproduce stale saved references, check report and measurement restores, then test mismatched table units and downstream withdrawal reasons. Reuse fixture identities and existing eligibility decisions. Protect cross-finding pins, mixed-unit tables and archived manifests. Verify each change with focused tests in isolation, without paid extraction or human evaluation.
  - 23 December · Reproduced stale identifiers on referral, acupuncture and registry views. Valid neighboring saves reopen read-only when a row is invalid. Eight selected frontend tests, TypeScript and ESLint passed. Offline Chrome at 390 px French and 1280 px English verified the warning, disabled writes, retained storage and reopening. No automatic repair of damaged storage.
  - Plan · Start at `0f526b6`. Extend the simulated picker and isolated question service with scoped saved views, explicit filter reuse, reauthorization and bounded expansion. Stage H0 CSV against the pinned manifest and reuse versioned import. Test stale access, shared branches, incomplete rows, formula escaping, round trips, mobile and desktop. No production storage, paid calls or assumed partner format. Continue with documentary operations and independent evaluation preparation. Risks include hidden filter changes, data leakage and lossy flattening.
  - Verified the local picker at 390 px French and 1280 px English with reload, saved list, retained strict scope and explicit filter reuse. Five selected frontend tests, TypeScript and ESLint passed. The isolated API reauthorizes portable layouts, expands three steps at a time and pages omission reasons. The [synthetic sample](backend/tests/fixtures/workbench-manual.csv) round-trips with a pinned manifest. Changed or flattened rows cannot silently replace a typed graph. No server synchronization.
- [x] KW-14 · P1 (12) · Expand instrument, scoring-rule and sequence descriptions, table and diagram extraction, complex manual alignments and optional eligible-only summaries. Keep the documentary boundary.
  - 23 December · Reproduced acceptance of three contradictory unit combinations. Extracted findings now require the reported outcome unit and coverage for additional cell units. All 24 documentary and extraction checks passed. Column semantics still require visual review.
  - Plan · Extend only the isolated proposal, review and reading services. Use versioned, pinned structured visual inputs, preserve documentary thresholds and ordered references, journal explicit partitions of ambiguous groups, and build optional source-linked extracts from current eligible members only. Exercise missing visual checks, crossed or incomplete groups, undo, stale projections and empty scopes. No patient data, automated scores, inferred equivalence or unreviewed OCR.
  - [Documentary operations](docs/product/knowledge-workbench/extensions.md#kw-14--inspect-structure-without-executing-it) use pre-located visual data. Coverage remains pending until visual inspection. Tests verify ordered references, instrument limits, eligible extracts, many-to-many review, rejection, undo and replay. No raw image recognition, score execution, patient logic or new paid extraction.
- [x] DEMO-01 · P0 · Deliver a self-contained presentation starting at the knowledge home in French. Independent evaluation is separate from the demo.
  - Plan · Reuse the four existing journeys, theme, translations and simulated provider. Build a single local HTML file with no server, runtime downloads or API calls. Verify navigation, source inspection, restart, language and theme in offline desktop and phone browsers. Guard against accidental distribution of credentials, mistaken validation claims and lost work. Keep production routing unchanged.
  - [Portable site and presentation guide](docs/product/knowledge-workbench/presentation.md) · Built and opened the standalone file offline at 320, 390, 768 and 1366 px. Rehearsed the acupuncture card, evidence, contribution and review. Verified the AC2 source passage and selection across layers, restart, browser history, EN/FR and both themes. Four targeted Home tests, ESLint, TypeScript and the standalone Playwright check passed. The normal build passed with a chunk-size warning and without demo markers. No server, publishing, live evaluation or clinical validation. KW-15 and KW-16 remain separate from presentation readiness.
- [ ] KW-15 · P1 (12) · Run the separate fidelity and matched-time protocols on fresh material with independent reviewers. Report raw units, denominator rules, ambiguity and critical residuals. RQ07.
  - 23 December · All 12 synthetic protocol cases passed, including repeated timing material, unlinked corrections, conflicting dispositions, residuals and withholding differences below the quality target. No independent reader results.
  - Plan · Reuse the KW-06 rehearsal arithmetic. Validate separate material, independent role assignments, paired crossover sessions and interruptions. Exercise empty, partial, unresolved and critical cases on simulations. Independent human reviewers and unseen adjudicated lots are unavailable. Keep actual results open.
  - [Protocol checks](backend/app/services/workbench_protocol.py) passed seven synthetic cases plus both earlier arithmetic checks. Human fidelity and matched time remain unavailable. Do not recruit, issue performance claims or treat an agent simulation as independent human evidence.
- [ ] KW-16 · P2 (13–15) · Define source refresh and expert governance at scale, measure performance, test a second real domain and assess external adapters against confirmed samples.
  - 23 December · Restored direct dependency IDs lost between policy decisions and omissions. A three-document fixture verifies two hops after withdrawal, the unaffected attachment, expired download and identical paged and exported reasons. All 29 workspace, project, policy, question and export tests passed. Ruff and mypy passed on the seven changed Python files. No live withdrawals or external adapters exercised.
  - Independent preparation while KW-15 waits · Benchmark bounded resolution, verify a second domain against pinned upstream CSV samples, and document refresh, governance and adapter limits. Do not equate example throughput with deployment performance or treat unconfirmed partner formats as tested.
  - [Scale and governance](docs/product/knowledge-workbench/extensions.md#kw-16--refresh-governance-and-scale) define roles, invalidation and release gates. Verified both original timm CSV digests and four B6/B7 values. The first audit window at 3,000 synthetic assertions fell from 142,383 to 4,170 bytes. Full eligibility still runs before paging. No end-to-end production load test or confirmed clinical partner schema. Keep completion dependent on KW-15.

### Validation

The [handoff](docs/product/knowledge-workbench/CODEX.md) provides the initial commands and release-independent exit checks. Require zero critical auto-merges, zero primary-study leakage in the strict fixture, a retrievable source and decision for each retained item, and no existing-graph mutation. Record deviations explicitly. These are engineering checks on a controlled fixture.

### Risks

Silent scope merging, losing a negation, information leakage through prior views, duplicated trials, expert anchoring bias, unsupported synthesis, profile drift and unbounded cost. If the schedule slips, shrink the corpus and layout options first. Preserve provenance, honest unknowns, isolation and review history.

### Status

23 December 2026 · KW-13 and KW-14 implemented in the isolated pilot. KW-15 awaits independent human evaluation. KW-16 has a tested registry adapter, scale measurements and a documented refresh process. See the [extension report](docs/product/knowledge-workbench/extensions.md). No clinical validation, publication or deployment. Existing work below remains independent.

## Synonym resolution of new entities (2026-12-03)

The first ingestion batch after the graph consolidation (8 fibromyalgia reviews) created
31 entities, about 8 of them rewordings of existing ones (`autonomic-nervous-system-functioning`
/ `-function`, `tear-film-disruption` / `tear-film-disturbances`, `intervention-duration` /
`treatment-duration`). Extraction only links exact slugs, known terms, plural and hyphenation
variants, and split compounds; weekly consolidation only handles compounds.

- [x] SYN-1 Reversible merges: migration 034 keeps the undo data on `entity_merge_records`;
  `EntityMergeService.undo_merge`; `scripts/undo_consolidation.py --run` also undoes merges.
  Verified on dev: 17 merges applied then undone, role table hash identical.
- [x] SYN-2 `app/services/synonym_resolution.py`: for each entity created since a time,
  candidates by shared rare word stems (no LLM), light LLM picks a strict synonym, main model
  verifies each pair (with summaries), confirmed pairs merged (most used / oldest kept).
  `scripts/resolve_synonyms.py --since` for dry runs and backfills.
  Dev dry runs over 363 entities: 15–22 merges, about 1 doubtful per run, $0.47–0.53.
- [x] SYN-3 `ingest.py` runs it after auto-commit on the batch's new entities
  (run label `synonyms-<stamp>` in the batch report, `"synonyms"` key).
- [x] SYN-4 Production (2026-12-03, releases demo-20261203-183139 and -184144, backup
  `hyphagraph-20261203T183236Z-pre-synonyms-2026-12-03.dump`): backfill of the 2,597 entities
  created since 2026-12-01, runs `synonyms-backfill-2026-12-03` (77 merges, stopped by one
  unreadable LLM answer, now skipped instead) and `-03b` (10 merges), $3.37. Reviewed by hand:
  2 wrong merges undone (stress-related / inflammation-related pathologies; SNRI drug class /
  reuptake-inhibition mechanism), so the verifier now also rejects drug vs mechanism and an
  undone pair is never proposed again. Entities 2,776 -> 2,691.

## List sorting (2026-12-02)

- [x] LST-1 `backend/app/services/entity_query_builder.py`, `source_service.py`:
  entity and source lists were paginated without `ORDER BY`, so pages could
  repeat or skip rows. Both now take a validated `sort` (entities: `relations`
  default / `recent` / `name`; sources: `usage` default / `recent` / `year` /
  `authority` / `title`) and always end the order with the id. Entities return
  `relation_count`. Tests: `backend/tests/test_list_sorting.py`.
- [x] LST-2 `frontend/src/views/EntitiesView.tsx`, `SourcesView.tsx`: "Sort by"
  select (remembered per browser), Relations column; on phones one readable
  column with the key figures under the name, secondary tools hidden.

## Chantiers dédiés

- [x] Refonte design sur le template Horizon UI — plan et suivi dans
  [`TODO-redesign.md`](TODO-redesign.md).
- [x] Consolidation du graphe (entités composites : éclatement en qualificatifs
  + hiérarchie « est un ») — plan et suivi dans
  [`TODO-graph-consolidation.md`](TODO-graph-consolidation.md).
- [ ] Lecture par domaine de critères de jugement (OMERACT / IMMPACT) — plan et suivi dans
  [`TODO-outcome-domains.md`](TODO-outcome-domains.md).

## Remote-Dev Demonstrator Health Check (2026-09-27)

`algiagraph.com` (remote-dev stack) doubles as the public demonstrator and must
stay clean and working.

### Findings
- [x] RD-1 `frontend/src/api/relations.ts:35` — `listRelations` called
  `/relations?limit=` without a trailing slash; FastAPI 307-redirected to
  `http://algiagraph.com/...`, which browsers block as mixed content, breaking
  the Relations list page. Fixed by using `/relations/?limit=`.
- [x] RD-2 `backend/docker-entrypoint.sh:11` — uvicorn runs without
  `--forwarded-allow-ips`, so `X-Forwarded-Proto` from Caddy is ignored and any
  trailing-slash redirect points to `http://`. Fix: add
  `--forwarded-allow-ips '*'` (only Caddy reaches the API). Done in the
  entrypoint and `docker-compose.prod.yml`; redirects now use `https://`.
- [x] RD-3 `long_running_jobs` — two `BULK_SOURCE_EXTRACTION` jobs
  (`9a8f6473…`, `a6caa0c9…`) stuck in `RUNNING` since 2026-05-03 (worker died
  on API reload). Fix: add startup recovery that marks orphaned `RUNNING` jobs
  `FAILED` with an explicit error message, then clean up these two. Done:
  `fail_orphaned_jobs` runs in `run_startup_tasks` (assumes one API process
  per database); both jobs are now `FAILED`.
- [x] RD-4 `frontend/src/components/source-detail/SourceEvidenceSection.tsx:83`
  — `tsc` error: i18n `TFunction` not assignable to the narrower
  `(key, defaultValue?) => string` parameter. Fixed (2026-12-01) by typing the
  parameter as i18next `TFunction`; the 10 type errors in frontend tests were
  fixed at the same time, so `tsc --noEmit` is clean.
- [x] RD-5 remote-dev serves the `/srv/hyphagraph` working tree live (bind
  mounts, vite dev server, `uvicorn --reload`); whatever branch is checked out
  is what demo visitors see. Fixed (2026-12-01): `algiagraph.com` runs a frozen
  release with the real data (`docker-compose.demo.yml`, `make demo-release` /
  `demo-rollback`), dev moves to `dev.algiagraph.com`, an edge Caddy fronts
  both, and the database is backed up daily. See `docs/DEPLOY.md` section 0.

## Normalize Randomized Crossover Study Design Phrases

Prevent extraction from failing when an LLM emits a verbose study design such as
"randomized, double-blind, placebo-controlled crossover design" instead of the
controlled `randomized_controlled_trial` enum.

### Objective
Accept source-faithful free-text randomized controlled design phrases while
preserving the controlled evidence-context schema.

### Impacted modules
- `backend/app/llm/schemas.py`
- `backend/tests/test_llm_schemas.py`

### Assumptions
- A phrase containing randomized/randomised plus controlled design language
  should normalize to `randomized_controlled_trial`.
- The extraction contract should remain enum-based; free text should not be
  stored directly in `study_design`.

### Plan
1. Add regression coverage for the observed THC/FMS study-design phrase.
2. Extend the existing study-design normalizer to recognize randomized design
   wording.
3. Run focused schema tests and extraction orchestrator tests.

### Validation
- `docker compose -f docker-compose.local.yml exec api bash -c 'cd /app && uv run pytest tests/test_llm_schemas.py tests/test_batch_extraction_orchestrator.py -q'`

### Risks
- Over-mapping a randomized but uncontrolled phrase; require randomized wording
  plus study/trial/design or controlled/blinded/placebo/crossover context.

### Status
completed

## Prune Vague Aggregate Extraction Entities

Prevent extraction drafts from creating standalone reusable entities for broad
factor/tool buckets such as "patient-related factors" or "other imaging and
assessment tools" when the same relation already contains concrete named
participants.

### Objective
Keep source-grounded concrete entities and relations while dropping vague
aggregate placeholders from extracted entity/relation drafts before review.

### Impacted modules
- `backend/app/llm/prompts.py`
- `backend/app/services/extraction_semantic_normalizer.py`
- `backend/tests/test_batch_extraction_orchestrator.py`
- `backend/tests/test_llm_prompts.py`

### Assumptions
- Named mechanisms/tools such as `central-sensitization`, `eos-system`, and
  `predictive-simulation` should remain.
- Generic buckets ending in "factors" or introduced as "other ... tools" should
  be omitted when they are only contextual labels.
- Optional relation roles can be removed if the remaining role set still
  satisfies the relation schema.

### Plan
1. Add regression tests for the observed THA extraction shape.
2. Add deterministic pruning of vague aggregate entities and their optional
   relation roles.
3. Add prompt rules discouraging the vague entities at generation time.
4. Run focused backend tests.

### Validation
- `cd backend && uv run pytest tests/test_batch_extraction_orchestrator.py tests/test_llm_prompts.py -q`

### Risks
- Over-pruning a legitimately named risk factor class; keep rules tied to broad
  factor/tool wording and preserve roles when removal would invalidate a relation.

### Status
completed

## Improve Relation Typing for Pain Variability Extractions

Reduce avoidable `other` relation drafts when systematic-review summaries state explicit
clinical associations, mechanism-background context, or patient clustering.

### Objective
Map source-grounded pain-variability extraction spans to the existing controlled relation
types when the local text makes the relation semantics explicit.

### Impacted modules
- `backend/app/llm/schemas.py`
- `backend/app/services/extraction_semantic_normalizer.py`
- `backend/tests/test_batch_extraction_orchestrator.py`

### Assumptions
- "Associated with measures of clinical relevance" should use `associated_with`
  even when the associated item is modeled as an `outcome`.
- "Because of evidence for central sensitization" can be represented as a
  `mechanism` background relation when the roles include a mechanism participant.
- "Cluster patients based on degree of pain variability" is an explicit
  association between the patient population and pain-variability outcome.

### Plan
1. Add focused tests reproducing the observed `other` drafts.
2. Broaden deterministic association validation to allow outcome/symptom/biomarker
   partners without weakening source-span requirements.
3. Add a narrow mechanism cue for evidence-backed mechanism background spans.
4. Run targeted backend tests.

### Validation
- `docker compose -f docker-compose.local.yml exec api bash -c 'cd /app && uv run pytest tests/test_batch_extraction_orchestrator.py -q'`
- `docker compose -f docker-compose.local.yml exec api bash -c 'cd /app && uv run pytest tests/test_llm_schemas.py -q'`

### Risks
- Over-classifying vague relatedness language; keep rules tied to explicit local cues.

### Status
completed

## Add Bulk Imported-Study Extraction Job

Add a bulk tool that searches already imported studies for a term, selects up
to a user-defined study budget, and runs the existing automatic entity and
relation extraction pipeline for each selected study.

### Objective
Let users start one auditable job from a source search term instead of manually
opening each imported study and extracting one source at a time.

### Impacted modules
- `backend/app/api/document_extraction_routes/discovery.py`
- `backend/app/api/document_extraction_schemas.py`
- `backend/app/models/long_running_job.py`
- `backend/app/services/document_extraction_discovery.py`
- `frontend/src/api/longRunningJobs.ts`
- `frontend/src/api/extraction.ts`
- `frontend/src/types/extraction.ts`
- `frontend/src/views/PubMedImportView.tsx`
- `frontend/src/views/__tests__/PubMedImportView.test.tsx`

### Assumptions
- "Budget of n studies" means extract at most `n` already imported studies
  matching the query.
- LLM extraction remains non-authoritative: extracted entities and relations are
  staged for review, not silently materialized as confirmed graph facts.
- Sources with any existing staged extraction are treated as already extracted
  and are excluded from the proposal/job.
- A source must have stored document text before it can be selected for bulk
  extraction.

### Plan
1. Add typed request/response schemas and a new long-running job kind.
2. Implement service orchestration that searches imported source revisions,
   excludes already-extracted sources, and returns per-study status.
3. Add a protected API endpoint to start the bulk extraction job.
4. Add a frontend control for search-term bulk extraction.
5. Add focused backend and frontend tests.

### Validation
- `cd backend && uv run pytest tests/test_document_extraction_workflow.py`
- `cd frontend && npm test -- --run src/views/__tests__/PubMedImportView.test.tsx`

### Risks
- Large budgets can consume LLM/API quota; keep the backend budget capped.
- A single bad study should be reported per item without hiding failures.
- The "already extracted" rule is conservative: any staged extraction excludes
  the source, even if a prior run only partially succeeded.

### Status
completed

## Improve Extraction Rules for Observational Outcome Findings

Reduce strange `associated_with` drafts for cohort-study outcome findings,
especially intervention/exposure spans that report reduced odds and baseline
covariate differences.

### Objective
Make extraction prefer outcome/risk relations for measured intervention
findings and avoid materializing baseline characteristics as treatment
relationships.

### Impacted modules
- `backend/app/llm/prompts.py`
- `backend/app/services/extraction_semantic_normalizer.py`
- `backend/tests/test_batch_extraction_orchestrator.py`
- `backend/tests/test_llm_prompts.py`

### Assumptions
- "Associated with reduced odds of X" should be modeled as decreased risk/odds
  of X when the span has an agent and target/outcome.
- Baseline or post-matching covariate imbalances such as BMI/HbA1c being higher
  in a treatment cohort are study context unless the text explicitly states an
  intervention effect.
- Speculative "potentially reflecting" symptom-burden summaries should not
  become strong graph relations.

### Plan
1. Add prompt rules distinguishing outcome-reduction findings from generic
   association.
2. Add prompt rules to omit baseline/cohort-descriptor differences as graph
   relations.
3. Update deterministic semantic normalization for reduced odds and baseline
   covariate spans.
4. Add focused backend tests for the GLP-1RA extraction shapes.

### Validation
- `backend/tests/test_batch_extraction_orchestrator.py`
- `backend/tests/test_llm_prompts.py`

### Risks
- Some observational associations may be over-normalized into risk relations;
  keep the rule tied to explicit reduced/increased odds/risk wording.

### Status
completed

## Fix URL Extraction Failure on Incomplete Observational Relations

Prevent one malformed LLM `associated_with` relation from failing URL
extraction with a 500 while preserving the model-proposed type for review.

### Objective
Downgrade incomplete observational relation shapes to `other` before batch
schema validation rejects the whole extraction response.

### Impacted modules
- `backend/app/llm/schemas.py`
- `backend/tests/test_llm_schemas.py`
- `backend/tests/test_batch_extraction_orchestrator.py`

### Assumptions
- Incomplete observational relations are model shape errors, not authoritative
  graph facts.
- Downgrading preserves the malformed proposal for later normalization/review
  without accepting an invalid typed relation.

### Plan
1. Reproduce the missing-target observational relation at schema validation.
2. Downgrade incomplete observational relations to `other`.
3. Add orchestrator coverage proving malformed extraction output does not abort
   the batch.
4. Run focused backend tests.

### Validation
- `backend/tests/test_llm_schemas.py`
- `backend/tests/test_batch_extraction_orchestrator.py`

### Risks
- Over-retaining vague `other` relations; existing semantic cleanup should drop
  ambiguous `other` relations with no focal target.

### Status
completed

## Add Admin Graph Cleaning Tab

Add an admin surface for automatic and semi-automatic graph cleaning, starting
with human-reviewed entity deduplication candidates and read-only relation
quality analysis.

### Objective
Give admins a review-gated workflow for cleaning duplicate graph entities and
inspecting relation-level cleanup risks while keeping LLM/heuristic analysis
advisory and non-authoritative.

### Impacted modules
- `backend/app/api/entities.py`
- `backend/app/services/entity_merge_service.py`
- `backend/app/services/graph_cleaning_service.py`
- `backend/app/schemas/entity_merge.py`
- `backend/app/schemas/graph_cleaning.py`
- `frontend/src/views/AdminView.tsx`

### Assumptions
- Initial automatic cleaning should be dry-run only.
- Entity merge remains the only mutating graph-cleaning action in this slice.
- Relation deduplication and role-consistency cleanup are read-only analysis
  until source context and provenance-safe mutation rules are designed.

### Plan
1. Add a superuser-only duplicate-entity candidate endpoint.
2. Extend the admin merge tab into a graph-cleaning tab.
3. Keep manual merge available and require confirmation for candidate actions.
4. Add read-only duplicate-relation and role-consistency analysis.
5. Add focused backend and frontend tests.

### Validation
- backend entity merge service and endpoint tests
- backend graph-cleaning service and endpoint tests
- frontend AdminView test
- frontend build

### Risks
- Similarity-based candidates can be false positives and must remain
  review-gated.
- Future relation/role cleaning must preserve contradiction visibility and
  source provenance.

### Status
completed

## Complete Graph Cleaning Review Workflow

Extend the initial graph-cleaning tab into a full review workflow for advisory
LLM critique, persisted review decisions, and provenance-safe cleanup actions.

### Objective
Let admins think through and execute graph-cleaning actions without allowing
LLM output, heuristic scores, or convenience UI to hide evidence, contradictions,
or revision history.

### Impacted modules
- `backend/app/api/graph_cleaning.py`
- `backend/app/services/graph_cleaning_service.py`
- `backend/app/schemas/graph_cleaning.py`
- `backend/app/llm/`
- `backend/app/models/`
- `backend/alembic/versions/`
- `backend/tests/test_graph_cleaning_*.py`
- `frontend/src/views/AdminView.tsx`
- `frontend/src/api/`
- `frontend/src/components/admin/`
- `frontend/src/views/__tests__/AdminView.test.tsx`

### Assumptions
- LLM critique is advisory only and never performs writes.
- Relation cleanup must preserve the original relation and source trail, either
  by creating a new revision or marking a relation as rejected/duplicate with
  explicit provenance.
- Role corrections must create new relation revisions rather than mutating
  current or historical role rows in place.
- Candidate review decisions should be persisted so dismissed warnings do not
  reappear indefinitely.

### Plan
1. Define a persisted graph-cleaning review model.
   - Store candidate fingerprint, candidate type, decision status, reviewer,
     notes, timestamps, and optional linked action result.
   - Add Alembic migration and backend tests for decision persistence.
2. Add advisory LLM critical analysis.
   - Endpoint accepts current candidates or candidate IDs/fingerprints.
   - Response uses structured fields: `recommend`, `reject`,
     `needs_human_review`, rationale, risks, and evidence gaps.
   - Store no LLM conclusion as authoritative graph fact.
3. Add frontend review-state UI.
   - Filters for candidate type and status.
   - Detail drawer with candidate evidence, LLM critique, admin notes, and
     decision buttons.
   - Keep entity merge confirmation separate from LLM advice.
4. Add provenance-safe duplicate relation actions.

   - Define exact semantics for duplicate marking before implementation.
   - Prefer explicit rejected/duplicate status or new revision over deletion.
   - Preserve source, relation ID history, reviewer, and rationale.
5. Add role consistency action flow.
   - From a warning, open affected relations and propose a role edit.
   - Apply by creating a new relation revision with updated roles.
   - Require human confirmation and notes.
6. Move graph-cleaning frontend API calls into a typed client and wire the
   full workflow into the admin tab.
   - Add `frontend/src/api/graphCleaning.ts`.
   - Keep graph-cleaning actions human-confirmed in the UI.

### Validation
- Backend service tests for candidate generation, review persistence, LLM
  response parsing, and mutation invariants.
- Backend endpoint tests for superuser authorization and error responses.
- Migration test or upgrade check for any new review-decision tables.
- Frontend tests for loading, empty, error, reviewed/dismissed, and action
  confirmation states.
- Targeted relation revision tests proving cleanup creates auditable history
  and does not hide contradictions or evidence.
- Frontend build.

### Risks
- Relation deduplication can accidentally collapse separate evidence statements.
- Role consistency warnings can be false positives when source context differs.
- Persisted candidate fingerprints can become stale after graph edits.
- LLM critique can sound overconfident; UI must present it as advisory and
  expose risks/evidence gaps.

### Status
completed

## Make Long-Running Mobile Workflows Resumable

Persist smart discovery and URL extraction as resumable backend jobs so mobile
browser tab reloads do not discard in-flight work or completed previews.

### Objective
Let the frontend recover long-running smart discovery and source URL extraction
after a mobile browser reload by polling a persisted job status/result.

### Impacted modules
- `backend/app/models/long_running_job.py`
- `backend/app/services/long_running_job_service.py`
- `backend/app/api/document_extraction_routes/`
- `frontend/src/api/`
- `frontend/src/hooks/useSmartDiscoveryController.ts`
- `frontend/src/views/SourceDetailView.tsx`

### Assumptions
- The first fix targets URL extraction and smart discovery. Uploaded-file
  extraction needs a separate file-staging design before it can be safely
  resumed after reload.
- In-process background tasks are acceptable for the current remote-dev stack;
  API container restarts may still interrupt running jobs.

### Plan
1. Add a persisted job table and API read contract.
2. Add start-job endpoints for smart discovery and source URL extraction.
3. Reuse existing extraction/discovery services inside background jobs.
4. Store job IDs in frontend local storage and poll until completion.
5. Add focused lifecycle tests and run targeted checks.

### Validation
- `backend/tests/test_long_running_job_service.py`
- frontend type/build check

### Risks
- Jobs are resumable across page reloads but not fully durable across backend
  process restarts without an external worker queue.

### Status
completed

## Harden Graph Cleaning UX and Scoring

Follow-up polish for graph-cleaning usability and candidate quality after the
core review/action workflow is in place.

### Objective
Improve review ergonomics and candidate ranking without changing the core rule
that cleaning actions require human confirmation.

### Impacted modules
- `backend/app/services/entity_merge_service.py`
- `backend/app/services/graph_cleaning_service.py`
- `frontend/src/views/AdminView.tsx`
- `frontend/src/components/admin/`

### Completed in initial hardening
- Replaced prompt-based duplicate-relation and role-correction confirmation
  with typed dialogs that require explicit reviewer rationale.
- Added review-status filtering so dismissed/applied candidates can be hidden
  from the default review flow.
- Split the graph-cleaning tab body out of `AdminView.tsx` into a focused
  admin component.
- Added candidate-type and LLM-recommendation filters.
- Exposed raw entity-merge score factors in the backend response and admin UI.
- Added focused frontend coverage for dialog-gated cleanup actions and score
  factor display, candidate-type filtering, and LLM-recommendation filtering.
- Added backend coverage for entity merge score factor calculation.

### Remaining plan
1. [x] Improve entity candidate scoring with aliases/terms, deeper summary matching,
   shared relation neighborhoods, and source co-occurrence.
2. [x] Add focused frontend tests for dialog validation error states.

### Validation
- Frontend tests for dialog validation and filtered states.
- Backend tests for score factor calculation.
- Frontend build.

### Risks
- More aggressive scoring can increase false positives.
- Component extraction can accidentally regress existing admin tabs.

### Status
completed

## Add Admin UI for Entity Graph Merge

Allow admins to merge two knowledge-graph entity nodes into one when they refer to the
same real-world concept (e.g. "aspirin" and "acetylsalicylic-acid").

**The backend service already exists**: `backend/app/services/entity_merge_service.py`
exposes `merge_entities(source_id, target_id, db)`. What is missing is the API endpoint
and the admin panel UI.

Note: this is a *graph-level* merge (entity nodes + their relations), distinct from the
*vocabulary-level* category merge above.

### Objective
Give admins a UI-driven way to deduplicate entity nodes without direct database access.

### Impacted modules
- `backend/app/api/entities.py` (or a new `entity_merge.py`) — `POST /entities/{entity_id}/merge-into/{target_id}` (superuser)
- `frontend/src/views/AdminView.tsx` — "Merge into…" search-and-select dialog, accessible from an Entities tab or from the entity detail page

### Plan
1. Add `POST /entities/{entity_id}/merge-into/{target_id}` (superuser only) that delegates to `EntityMergeService.merge_entities()`.
   - Returns a summary of re-parented relations and deleted source node.
2. Add an Entities tab (or context menu entry on the entity detail page) in the admin panel with a merge action.
   - Type-ahead search to find the target entity by slug or label.
   - Confirmation dialog showing which entity will be kept and which removed.

### Status
completed

## Expand Extraction Relation Types Beyond `other`

Reduce low-signal `other` relations in document extraction by adding explicit
types for non-causal association and prevalence findings, and by dropping
ambiguous leftover `other` relations before they reach review/materialization.

### Objective
Broaden the extraction taxonomy so observational/systematic-review findings can
land in typed relations, while making generic `other` stricter and rarer.

### Impacted modules
- `backend/app/llm/schemas.py`
- `backend/app/llm/prompts.py`
- `backend/app/services/extraction_semantic_normalizer.py`
- `backend/app/services/extraction_text_span_validator.py`
- `backend/alembic/versions/`
- `frontend/src/types/extraction.ts`
- `frontend/src/components/ExtractedRelationsList.tsx`
- `frontend/src/components/extraction/ExtractionCard.tsx`

### Assumptions
- `associated_with` and `prevalence_in` cover the main observational patterns
  that are currently collapsing into `other`.
- Recommendation-only screening language should not be materialized as a
  relation unless it also states a typed finding with clear participants.

### Plan
1. Extend the relation-type contract and static prompt vocabulary.
2. Seed the new system relation types in the database.
3. Reclassify common `other` patterns into the new types during normalization.
4. Drop ambiguous leftover `other` relations that still lack a clear focal target.
5. Update frontend/shared enum consumers and focused tests.

### Validation
- backend extraction schema/prompt/orchestrator tests
- frontend tests covering extracted relation rendering and review cards

### Risks
- Over-normalizing observational language into a typed relation when the source
  span is actually too vague.
- Existing databases need the new Alembic migration applied before dynamic
  prompts expose the new types.

### Status
completed

## Harden Extraction Statement Kind Validation

Prevent URL/document extraction from failing when the LLM emits section-heading
labels like "conclusion" instead of the canonical statement kinds.

### Objective
Normalize known statement-kind aliases at the extraction schema boundary so
preview generation stays deterministic and auditable.

### Impacted modules
- `backend/app/llm/schemas.py`
- `backend/tests/test_llm_schemas.py`
- `backend/tests/test_batch_extraction_orchestrator.py`

### Assumptions
- Section-heading labels such as "conclusion", "results", and "methods" are
  alias drift from the LLM, not intended stored semantics.
- The canonical response contract remains `finding`, `background`,
  `hypothesis`, and `methodology`.

### Plan
1. Reproduce the failure at the batch-extraction validation boundary.
2. Normalize a narrow alias set before literal validation.
3. Add focused tests for schema validation and orchestrator flow.
4. Re-run the targeted backend tests.

### Validation
- `backend/tests/test_llm_schemas.py`
- `backend/tests/test_batch_extraction_orchestrator.py`

### Risks
- Over-normalizing a genuinely distinct statement type and hiding model drift.
- Backend/frontend contract drift if aliases leak past the schema boundary.

### Status
completed

## Add Review Queue Entity Merge Action

Let reviewers merge a staged entity extraction into an existing likely duplicate
entity directly from `/review-queue`.

### Objective
Add a `Merge` action for staged entity items that shows likely existing entity
matches, approves/materializes the staged entity, then uses the existing entity
merge process to merge the new source node into the selected target.

### Impacted modules
- `backend/app/services/entity_merge_service.py`
- `backend/app/api/extraction_review.py`
- `backend/app/schemas/entity_merge.py`
- `frontend/src/api/entities.ts`
- `frontend/src/api/extractionReview.ts`
- `frontend/src/components/extraction/ExtractionCard.tsx`
- `frontend/src/views/ReviewQueueView.tsx`
- targeted backend/frontend tests

### Assumptions
- The staged entity must still be approved before graph mutation so review
  provenance remains explicit.
- Candidate suggestions are heuristic and must remain user-reviewed.
- Relation evidence and contradiction visibility are unchanged; this only
  changes entity deduplication before/after materialization.

### Plan
1. Add a targeted backend candidate endpoint for one staged entity extraction.
2. Add typed frontend clients for candidate lookup and merge execution.
3. Add `Merge` UI for entity staged items with candidate review and confirmation.
4. Add focused backend and frontend tests.
5. Run targeted pytest and Vitest checks.

### Validation
- `docker compose -f docker-compose.local.yml exec -T api bash -c 'cd /app && uv run pytest tests/test_entity_merge_service.py tests/test_extraction_review_endpoints.py -q'`
- `cd frontend && npm test -- --run src/views/__tests__/ReviewQueueView.test.tsx`

### Risks
- A reviewer could choose the wrong target; keep the dialog explicit about source
  and target direction.
- If materialization fails, merge must not run.

### Status
completed

## Fix Remote Dev Loading Regressions After Entity Merge

Repair two regressions observed on `algiagraph.com` after merging
`fibromyalgia-syndrome` into `fibromyalgia`.

### Objective
Keep `/entities` and Admin Graph Cleaning responsive after review-queue entity merges.

### Impacted modules
- `frontend/src/views/EntitiesView.tsx`
- `backend/app/services/entity_merge_service.py`

### Assumptions
- Graph-cleaning entity candidates are advisory and can use deterministic
  blocking before expensive fuzzy scoring.
- Infinite-scroll pagination should derive the next offset from loaded item
  count rather than a separate mutable offset state.

### Plan
1. Restart the blocked remote-dev API process.
2. Reproduce `/entities` loading via direct API calls.
3. Fix duplicate/concurrent infinite-scroll pagination calls.
4. Reproduce slow Admin Graph Cleaning candidate scan.
5. Add cheap entity-pair blocking before expensive term similarity scoring.
6. Run focused frontend/backend tests and verify remote endpoints.

### Validation
- `cd frontend && npm test -- --run src/views/__tests__/EntitiesView.test.tsx`
- `cd frontend && npm run build`
- `docker compose -f docker-compose.local.yml exec -T api bash -c 'cd /app && uv run pytest tests/test_entity_merge_service.py tests/test_graph_cleaning_service.py -q'`
- Remote direct service scan: entity merge candidates complete in about 10s instead of timing out.
- `https://algiagraph.com/api/entities/?limit=50&offset=0` returns `200`.
- `https://algiagraph.com/api/entities/filter-options` returns `200`.

### Risks
- Entity merge candidate scan now skips pairs that have neither similar slugs,
  containment, nor exact alias/name overlap before fuzzy term scoring.

### Status
completed

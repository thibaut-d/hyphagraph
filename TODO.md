## CANN-97 · 31 décembre 2026 · codex/cannabis-syntheses97

Suivi de la branche pour ANALGESIA. L’avancement public, les versions, les heures et les liens de recette sont dans le TODO principal sous CANN-97-A et CANN-97-B. Le graphe, les API et les anciennes lectures conservent leurs identifiants.

- [x] A. Rattacher à dix questions les 42 résultats de Bilbao et Spanagel (PMID 35982439), tableau 3. Contrôler le produit, le comparateur, les essais, les effectifs et les intervalles en français et en anglais. La mesure et les identifiants observés entrent dans la révision de la synthèse.
- [x] Associer les liens avec la source et la version de relation vérifiée. Masquer le retour si la version de la relation a changé. La version de source a été constatée séparément lors du relevé. La page de source présente la version courante.
- [x] Sur la copie pilote A, ouvrir les dix synthèses et deux témoins dans les deux langues. Vérifier les 42 entrées dans chaque sens, les deux comparateurs de la nabilone, le carnet et les historiques. Les 78 modules des études restent identiques.
- [x] B. Assembler les 55 résultats de 16 autres publications sur A. Séparer chaque bras et conserver la portée des comparaisons globales. Sur les 97 correspondances, 88 statistiques vérifiées à l’identique et neuf résultats sans statistique individuelle. Les liens reposent sur 97 révisions de relation et 17 versions de document observées. Les 492 questions de A sont conservées.

Preuves hors dépôt dans `.temp/pm-analgesia-20270112/syntheses97` du répertoire principal. Les livraisons publiques relèvent exclusivement d’Intégration.

## ACCUEIL-MED · 30 décembre 2026 · codex/accueil-medecin

Objectif ANALGESIA du 12 janvier. Partir d’un thème pour choisir une question de consultation.
Parti de `ff04551a`, contrôlé sur le lot B `80711a5b`. L’accueil sans contexte ouvre Médecin. Une préférence explicite par compte s’applique à ce navigateur. Un dossier ou une étude volontairement ouverts restent sélectionnés.

- [x] Reproduit sur AlgiaGraph à 21 h 35, FR mobile et EN ordinateur. Le graphe général et le dossier d’acupuncture partagent `topic=fibromyalgia`. Depuis le graphe général, ReadingModes ouvre désormais les questions du thème avec le classement existant. HomeView reconnaît aussi les anciens liens de bascule. Les questions, résultats, filtres et dossiers explicites conservent leur contexte.
- [x] Paramètres → Mode par défaut à l’accueil. Lecture locale limitée au compte connecté sur ce navigateur. Préférence conservée au changement d’onglet, non synchronisée entre appareils. Test hors ligne sur deux comptes simulés puis en visite anonyme. Aucune modification des droits.
- [x] 1 641 tests sur 53 fichiers (accueil, paramètres et composants de recherche), dont les onze graphes de thèmes. TypeScript, ESLint ciblé et compilation AlgiaGraph. Sur la copie `index-DtW-8Ork.js`, à 390 et 1 366 px, les 112 titres, identifiants, liens et rangs de Fibromyalgie correspondent au parcours direct antérieur. Retour au graphe et choix explicite de l’acupuncture avec ses deux résultats confirmés. Preuves du dossier principal sous `.temp/accueil-medecin/recette/`, `avant.json`, `copie-finale.json` et `settings.json`.
- [ ] Intégration AlgiaGraph après LIB-AUTHIER-78. Aucun changement d’API, de schéma ou de contenu clinique dans cet incrément. Rejouer les deux accès, les retours et la question explicite sur le site. Consigner le SHA, l’heure, la version et les liens dans le suivi principal.

## LIB-CLIN-MOBILE-PRECAUTIONS · 29 décembre 2026

Réponse puis précautions avant la démarche sur mobile. Accès direct cadré au titre, retour à la liste et ordre de bureau conservés. 213 tests ciblés, TypeScript et ESLint réussis. Suivi de livraison et mesures dans lib-i/avancement.md du dossier commun.

## LIB-I · Independent exploration · 27 December 2026

The 12 January ANALGESIA meeting is the immediate priority. Before and after
the meeting, physicians and researchers should be able to explore independently,
find a question, follow how a reading was built and inspect study results
and relevant guidance. Other work can proceed in parallel.

- [x] Integrate Extraction, Research and Physician deliveries from `aa2fcf58`.
  Preserve the public version `677018cc`, live ranking and full graph access.
- [x] Add dated guidance by subject alongside the study history in each mode
  and on the selected finding. Distinguish direct guidance, related context
  and meta-analyses. Exclude stale selections and unsafe links.
- [x] Test French and English, desktop and mobile, both modes, evidence links,
  correction and retraction notes, study history and graph navigation. Deploy
  verified changes, check public access, backups and private routes. Record
  results here and in the common folder. No editorial act or shared data edits.

First deployment from `677018cc` to `54798257`, VPS tag `demo-20261227-170655`
on 27 December. Online 18:08:01 Paris, writes restored at 18:09:34, locks free.
LIB-H `6f6b3294`, LIB-M `8e25f4a3` and the Extraction deliveries for 8
readings. Original six remain first. The supplementary pair has its own
compilation digest `fc5ca4483380159ae86fc6739a4d134291e726ea58fd39670b4352a0335c2e83`.
The original and supplementary institutional inputs had SHA-256 digests
`426cbc15d9bbcd026d76cc82fea5a584cd682e4198e9b39cb04d97d61adad027`
and `1d9ade7bfc644db29412f9e51018cfbba87e2b468012cd8a3a0b3d14586d1b94`.
227 tests passed, TypeScript, lint and build passed. Chrome checked eight
questions locally at 1366 and 320 px, then on the public site at 390 px.
Backups `20261227T170619Z-pre-lib-i-54798257` and `20261227T170724Z-pre-demo-20261227-170655`
readable. Isolated restore, before, after and final digests match on all
40 tables at 065. 124 HAS passages, private access 401, zero API/web errors.
Shared evidence under `.temp/pm-analgesia-20270112/lib-i/avancement.md` in the main tree.

- [x] LIB-I2 · Check and deploy the independent guidance index, four task
  links, topic returns and 12 readings with explicit source scopes and
  independent digests. Preserve current ranking, filters and full graph access.

Second deployment from `54798257` to `49b1c6f1`, VPS tag `demo-20261227-171858`.
Published at 18:20:10 Paris. Public writes reopened at 18:21:14 on 27 December.
Integrated `0979b7f8`, `5509f525`, `be0ccdbd`, `450e39dc` and documentary
inputs for batches 2 and 3. Each pair carries its own compilation digest.
304 checks, then 89 targeted checks after catalogue and copy changes.
TypeScript, ESLint and build passed. Public Chrome checks include R.17,
four tasks with six HAS anchors at 375 px, and the four concept views
and return to the exact research branch at 390 and 1366 px.
Backups `20261227T171826Z-pre-lib-i-49b1c6f1` and `20261227T171929Z-pre-demo-20261227-171858`.
Isolated restoration and all four comparisons identical across 40 tables.
All locks free, 124 HAS passages, public 200 and anonymous private requests
401 after reopening. Zero API, web or prewarming errors. Dev stays on 064.

- [x] LIB-I3 · Verify and publish the next six readings, keep the 6 home
  ranks, separate the different acupuncture populations and check alternate
  access to 4 guidance passages. Keep the original URL and label each PDF.

Third deployment on 27 December 2026 from `49b1c6f1` to
`c3dd24ea66a9e6b08585277e207021e89930cc56`, local server tag
`demo-20261227-173302`. Protected writes at 18:32:29 Paris, published
18:34:10, reopened 18:35:10. The public host serves the tested revision.
Development stayed on `b6f58e81` and schema 064 behind authentication.

- LIB-EXT4–6 and LIB-ACC at `5f8a7119`, then LIB-LABEL `fe1790b1` and
  LIB-KIND `9e49776f`. 18 questions, 36 distinct results and 22 papers.
  Keep the 7 original output fingerprints in the study batches. Each PDF
  link is matched by slug, edition, original URL and passage. The limited
  display projection of `acces-guides.json` excludes browser logs.
  Its input digest was `d52a9addf2aa4e73f1f101640278692f0bda88acf0bcfd9bea10cce7eb416d0a`.
- Local tests passed in overlapping groups of 117, 47 and 8. TypeScript,
  ESLint and Vite passed with the existing bundle size warning. Chrome
  checked all 18 searches in French and English. Mobile checks covered
  three distinct acupuncture labels, the filtered fibromyalgia context,
  the two follow-up groups, the four HAS tasks and R.106.
- Private backups `20261227T173234Z-pre-lib-i-c3dd24ea` and
  `20261227T173334Z-pre-demo-20261227-173302` readable. Full isolated restore,
  pre-deploy, deployed and pre-reopening digests identical across all 40
  tables on `065_join_field_checks`, including existing field checks.
  SHA-256 of each report `18b8c68bb580ba563ff5abb1240bee68984d9acfab1d856a55ee37d2d644364c`.
  Same 3,430 sources and 27,140 relations. Both HAS editions available
  (114 + 10 anchors), four examples, ten branches and no published cards.
  Seven anonymous private reads returned 401. Three anonymous private
  POSTs changed from maintenance 503 to 401. All locks free, API and web
  healthy, no errors logged on reopening. No data migration or authoring.
- [Physician home](https://algiagraph.com/?mode=physician),
  [three populations](https://algiagraph.com/?mode=physician&q=acupuncture),
  [filtered HAS reading](https://algiagraph.com/?topic=acupuncture&context=fibromyalgia&mode=physician),
  [quality of life](https://algiagraph.com/?topic=quality-of-life&mode=physician).
  Full catalogue, report and captures under
  `.temp/pm-analgesia-20270112/lib-i/` in the main worktree.
  On `c3dd24ea`, all 18 anonymous Chrome journeys at 1366 px passed
  including the links to both results, document and revision fingerprints,
  the initial article, focus on result 2, the four secondary PDF links and
  access to the full graph. The public mobile check found an off-screen
  selected relation after accordion expansion. See LIB-ANCHOR below.

- [x] LIB-ANCHOR · `frontend/src/views/SourceDetailView.tsx:113` and
  `frontend/src/components/source-detail/SourceRelationsSection.tsx:97`.
  The source page measured a collapsed group, placing R.106 over 12,000 px
  below the viewport after expansion. Start with the loaded groups open,
  centre the specific row without animation and check direct links and
  index navigation at 375 and 390 px without manual positioning. Add the
  NG65 PDF p. 20 with the HTML original, then verify both on the public site.

  Public `94a99ffd` · `demo-20261227-174252` on 27 December. Writes resumed
  at 18:44:57 Paris. 38 tests, typecheck, lint and build passed. R.106
  centred on arrival at 375 px FR and 390 px EN, also via the index.
  Verified the PDF, four filtered needs and the 40-table restore and digests.
  An earlier isolated 502 on the endometriosis terms was not reproduced.
  All 21 API matches returned 200. No Caddy errors, access log unavailable.

- [x] LIB-I4 · Integrate LIB-NICE, LIB-EXT7 and LIB-EXT8. Check the original
  source, exact Bookshelf anchors, dates and institutional scope. Keep both
  time windows and doses distinct. Verify 22 questions against public
  revisions in both modes. Keep homepage ranking and shared data intact.
  Check backups, restore, writes and private access before closing the switch.

  Public `a66acb6c` · `demo-20261227-175425` on 27 December. 22 questions,
  44 results, 26 publications, 9 independently fingerprinted batches.
  139 tests passed, TypeScript, lint and build passed with a size warning.
  Anonymous checks on all seven changed readings at 320 px EN, 390 px FR,
  new queries at 390 px EN and 1366 px FR. Confirmed both revisions,
  institutional links, warnings, history and graph navigation on the public
  site at 390 px. Public at 18:55:30 Paris. Writes reopened at 18:56:45.
  Restored `20261227T175355Z-pre-lib-i-a66acb6c` privately and read both
  dumps including `20261227T175454Z-pre-demo-20261227-175425`. 40 tables,
  identical SHA-256 `18b8c68bb580ba563ff5abb1240bee68984d9acfab1d856a55ee37d2d644364c`
  at all four checks. Schema 065, 114 + 10 HAS references, 401 on private
  routes, no API or web errors. Dev remained on 064. See the common folder
  `lib-i/22-lectures.md` and `lib-i/avancement.md`.

- [x] LIB-I5 · Integrate the API and UI of LIB-TERMS together. Check localized
  entity names and unchanged source, roles and links, centred R.106 and return
  navigation. Run isolated relation tests, frontend checks and public smoke
  tests. Combine compatible, delivered research or history changes only after
  verifying their routes. Preserve the 22 readings, scope and revision checks.
  Apply the same switch, backups, restore and write protection.

  Public `984ec851`, VPS `demo-20261227-181504` on 27 December. RCH-UX-01
  `b45a42ba` and `05a85b86`, RCH-UX-06 `e4e39201`, LIB-TERMS `619d4d87`
  and `635fb807`, LIB-RETOUR `dca97463`, LIB-VERS-A `ee838188` and B
  `53356a28`. Recomputed 35 events over 22 readings. Graph/list navigation,
  history, source labels and links verified. Initial research suite 307 tests.
  Final run 111 API and 139 frontend tests, TypeScript, lint and build passed.
  Anonymous Chrome FR/EN, mobile and desktop. No published physician cards,
  so previous publication dates tested with isolated data only.

  First preparation stopped before deploying during concurrent API reads.
  Automatic reopening confirmed on `a66acb6c`. New backup and bounded wait
  for idle database, same safety checks. Public 19:16:12 Paris, writes restored
  19:17:37. Two readable backups, isolated restore, all four 40-table digests
  identical to LIB-I4. No editorial change, no migration, no dev switch.

- [x] LIB-I6 · Verify the 20 new questions from LIB-IMPORT against the
  handoff hashes, both source paths, institutional scope and corrections.
  Give peer sessions time for the previous production checks and confirm
  no bulk reads before the switch. Deploy the content, then record only
  the confirmed release hash and time in the public history registry,
  reproduce it and deliver the trace. Keep the 100-topic work separate.

- [x] LIB-START · `docker-compose.demo.yml:30`. API bootstrap rebuilt the
  Python package while the API was offline. The health check failed before
  the last startup step on the first attempt at `8be5f302`. Use the locked
  environment built by the image and allow time for cold imports. Keep all
  migrations, bootstrap, smoke checks, recovery and release timeout intact.
  The automatic return to `984ec851` left all 40 tables unchanged. Verified
  health and reopened writes at 19:28:59 Paris. No history event for the
  cancelled attempt. An isolated, read-only API image and a fresh private
  PostgreSQL container reached schema 065 and GET 200 in 39 seconds with the
  new command, no network or access to the shared database.

  Production verified 27 December on `8720be26` · `demo-20261227-183441`.
  Account bootstrap, 065, API and web health passed. DB, API and web healthy.
  Public at 19:36:34 Paris, writes restored at 19:38:11. No private routes
  exposed. Verified both backups and restored the first in isolation. All 40
  table digests match before, restored, deployed and reopened. 216 frontend
  tests, build, types and lint passed. LIB-IMPORT `4115f122` brings the total
  to 42 questions, 84 distinct relations and 30 articles. Verified 14 batch
  fingerprints, 20 new source chains in pairs, five physician queries and
  eight mobile round trips including both article corrections. No history
  assigned to the failed deployment. The verified time yields 55 events
  and preserves all 22 earlier histories in full.

- [x] LIB-FILTRE · `eea312f1`. Retain the document query and document type
  on in-tab return from a source. Verify the back link and browser history
  with R.106. Direct visits must not invent an origin or reveal filter text.
  Deploy with the confirmed history after testing.

  Public `3163ad74`, tag `demo-20261227-184213`, 19:43:19 Paris on 27
  December. Writes resumed 19:44:51. 118 tests passed on this assembly.
  55 public events for 42 readings, 22 prior histories unchanged. Filter
  returns, direct links and contextual views tested in Chrome at 390 px FR
  and 320 px EN. Verified eight public history and source paths on desktop.
  Identical 40-table digests, health and private access verified. All 84
  anonymous journeys passed on this release from 19:45:14 to 19:51:24
  Paris. Both spaces agreed on all 55 events. 168 digest comparisons,
  84 passages in 30 papers, 42 distinct article anchors, first 22 links
  unchanged. See lib-42-verification/LIB-42-PROD.md in the shared folder.

- [x] RCH-UX-07 · Test the catalogue filter in both modes. Keep catalogue
  navigation separate from global search and in-tab document filters.
  Two regression tests showed `guidanceNavigation.ts` stripped `catalog`
  from the physician return link. Preserve only this extra public parameter.
  Check stale context, keyboard and both forms of return before releasing
  after the current public verification window.

  Production `34e40194` · VPS tag `demo-20261227-185340` · 27 December 2026.
  Published 19:54:47 Paris, writes restored 19:56:43. UI only. 113 tests,
  TypeScript, lint, history regeneration check and Vite passed. Chrome
  FR and EN at 320, 390 and 1366 px locally. Live mobile checks in both
  modes included 36 other questions, 10 migraine results, 3 TMD matches,
  empty state, keyboard, both return paths and eight history/source checks.
  The R.106 source link and browser Back both kept the catalogue and four
  filtered guides at 390 px. The document query stayed out of both URLs.
  Both backups readable, isolated restore and all four 40-table digest
  sets equal. Schema 065 unchanged. Anonymous private GET and POST return
  401, all locks free. No new editorial or clinical history event.

- [ ] LIB-442-PROD · Start from public `dc30de3a`. Reserve the direct read
  window for Extraction. Check the graph improvement separately on the same
  pairs and verify private access, backups, restore, writes and all 40 tables.
  Keep the existing deployment and recovery procedure and leave dev alone.
  Verify all 200 new topics against direct snapshots, 400 claims and relations,
  both revisions, publication anchors, excerpts, warnings and initial origins.
  An inferred numeric match alone cannot establish the correct intervention.
  Keep all 242 prior URLs and histories. Check both modes and deferred loading
  before publication. Record the observed first publication time afterwards.
  Coordinate public performance checks first, then physician tests after
  dating, in lib-i/avancement.md. No edits to user content or approval state.

  27 December, rapid graph candidate. UI `b5311d9b` and API `33b8b57d`.
  Integrated checks passed on 623 frontend and 123 backend tests, lint,
  TypeScript and build. Chrome replay using two complete topic responses
  and three explanations archived from dc30de3a, at 300 ms simulated
  delay, showed only the two expected branch requests, 1 ms apart versus
  470 ms. This is a local concurrency check. The first public comparison
  belongs to Pilotage. The initial 200 direct topic snapshots agree on
  400 relations and revisions. Only 30 of those have transcription excerpts,
  with 370 candidate matches to check separately before the next release.

  Speed release `0d2a10a5`, VPS tag `demo-20261227-202212`. Published
  21:23:26 Paris, writes restored 21:24:23. Restored copy and all four
  40-table digests identical. Schema 065 unchanged, four locks released,
  private GET and POST refused, 8/8 warm-ups. Both public catalogues,
  two mobile languages, history, proof and graph return checked. Pilotage
  observed 1.05 s then 0.24 s on the Fibromyalgia lead, compared with
  1.14 s and 0.47 s before this change. Read-only SQL checked all 59
  current sources, DOI, PMID, PMCID, import and 400 relation revisions.

  Before accepting the data and API, check all revised inputs including
  bloating in 35, credible intervals in 40, supervised exercise in 43,
  the legend discrepancy and monotherapy dropout on row 11 in 53.
  Keep the original snapshots separate from revised manifests, simulated
  candidate responses and real public responses after the API release.

  Combined candidate `6a191951` includes `bc387b9e`, `530abd0c` and
  `06d3c4d2`. Tests passed on 161 backend and 748 frontend cases with
  lint, TypeScript, build and both catalogues. Replayed 370 short passages
  in 57 original JATS editions, independently checked 43 delivered files,
  212 notices and 400 relation bindings. The 30 initial transcription
  excerpts and 370 AI candidates have distinct provenance. The two
  corrected group locations are the supervised arm at start 1276 (43)
  and monotherapy dropout in row 11, 3 studies with 347 patients (53).
  Await the publication receipt to date the 200 questions. Include
  `41fe6f60` in the dated build for direct-link focus after verification.

- [x] LIB-PERF · Integrate the tested graph/API delivery with LIB-PASSAGE
  first, then the light index, verified batches 14–33 and dated histories.
  Extraction owns the sequential snapshot window. Announce pauses and
  openings in lib-i/avancement.md. Preserve the private dev tree and
  the 42 published URLs. Check source pairs, graph, filters and both
  modes, and confirm the 40 tables, write protection and rollback at
  every switch. Dates must come from the actual public release.
  Public `cc44af60`, VPS tag `demo-20261227-192723`, 27 December 2026.
  Published 20:28:28 Paris, writes restored 20:29:21. 116 backend tests,
  227 frontend tests and 18 offline warm-up cases passed. The detached
  runner used the exact script blob `16e5ed71` and warmed 8 of 8 readings
  in 19 seconds. The operating tree remained at `b6f58e81`. The two
  backups passed checks, with an isolated restore and all four 40-table
  digests equal. All locks free, private GET and POST still return 401.
  First observed opening of the Fibromyalgia path via Pain took 1.12 s,
  previously 8.27 s, on one live comparison, not a latency guarantee.
- [x] LIB-WEB · Rehearse a temporary web upstream on an isolated network.
  Keep the API unchanged only when its files and deployment settings match.
  Check continuous reads, assets of already open tabs, gate and rollback.
  Use the full versioned release if this cannot be verified in time.

  The first isolated run passed 224 reads and rollback. Rehearsal with
  a forced failure verified automatic web recovery and prior asset URLs,
  but one of 220 connections reset. No relay used on production.
- [x] LIB-PASSAGE · Next integration window. Commit `d145669c` on public
  `34e40194` applies cleanly to `33926063` in a dry run. Verify the question
  graph, both exact claim and relation anchors, source excerpts, full graph
  and return to R.106 with catalogue and document filters in FR and EN.
  Keep the four study strings, stale and filtered cases, and separate HAS
  context. Released with `ee05415f` in `cc44af60`. Both acupuncture results
  and their precise links verified in Chrome FR and EN. Independent checks
  of both fibromyalgia excerpts on mobile and desktop also passed.

- [x] LIB-EXT14–33 · Check the handoffs offline and share the sequence with
  Extraction and project coordination in lib-i/reprise-14-33.md. Verified
  60 handoff hashes, 400 distinct links and 69 exact-topic pairs. The
  remaining 131 subjects subsequently matched their own snapshots. All
  400 exact links, claims, source and relation revisions, PMC anchors and
  excerpt hashes checked in lib-i/controle-direct-14-33.cjs.
- [x] LIB-EXT14–33 · Start with the 13 subjects of batch 14, then the
  other confirmed pairs. Preserve both revisions, shared article and all
  warnings. Measure initial loading with deferred text, rehearse a web-only
  switch and rollback with continuous reads off site before scaling up.
  Record first availability only after a successful publication.

  27 December 2026, Paris. First confirmed delivery of the 200 additions
  from `640d44f5` at 20:37:53, VPS tag `demo-20261227-193645`, writes
  reopened at 20:39:04. An earlier preflight saw a concurrent query
  between samples, reopened writes automatically and published nothing.
  Verified HTTP 200 on the previous release, then repeated the two idle
  checks together within a bounded loop, without cancelling any query.
  A fresh isolated restore and backup comparisons passed before release.
  493 tests, 242 links per public mode and the two branches of the
  preeclampsia question checked. CG61 section 1.1.1.4 points to page 12.

  Public dated build `dc30de3a` with graph labels `2d63f2a1`, VPS tag
  `demo-20261227-194216`. Published 20:43:23, writes reopened 20:44:27.
  The reproducible ledger has 255 events for 242 topics, including 42
  untouched histories. 484 relations, 75 publications and 164 article
  anchors. No fictitious publication time or editorial change. 447 tests,
  TypeScript, lint, build and registry check passed. All 34 on-demand
  JS files in the server image are byte-identical to the local build.
  Initial compressed JS locally dropped from 633907 to 612519 bytes.
  Checked both live catalogues, histories, source and relation revisions,
  graph controls and article links in mobile Chrome FR and EN. All eight
  priority requests succeeded in 20 s. Web, API and DB healthy. Anonymous
  private GET and POST refused, four locks free and both backups readable.
  The 40-table digest remained identical through all three deliveries.
  Final public measurements of the same fibromyalgia path via pain were
  1.18 s on first opening and 0.30 s on repeat, with readings prewarmed.
  Independent checks completed at 20:47:53 Paris. All 484 paths passed
  offline on the dated build. Live Chrome checked 242 links per mode and
  opened one question per batch in each mode, 34 desktop physician and
  34 mobile researcher paths, without error. The 34 module hashes matched
  in both modes. See lib-242-verification/report-sample-live-dc30de3a.json.
  Detailed evidence in lib-i/avancement.md and LIB-RAPIDE-PROD.md.

## LIB-H · Indexed guidance in the physician view

- [x] Intersect the provided filtered claims with the public topic reading. Group only confirmed indexed statements by their source, label their scope, AI provenance and publication type. Keep statements distinct from AI study readings and individual advice.
- [x] Check the document and locator against the public source before offering an external link. Retain the internal source route. Test missing and mismatched records, filters, language and mobile layouts against production snapshots. Hand off this component separately, without changing Journeys, deployment or any source data.

Verified six focused tests, TypeScript, ESLint and 24 isolated Chrome checks with public snapshots (eight topics at 390 and 1366 px FR and 320 px EN dark). For six topics with guidance, checked 571 topic occurrences representing 480 distinct statements in 24 documents. Empty on endometriosis and ankylosing spondylitis. The 485 anchored occurrences point into the corresponding source document. The other 86 lead to the document without inventing a page. This is URL and route validation, not a medical review of the statements. Public metadata batch matched 32 catalogue entries. Three production source routes highlighted the expected statement. Integration notes and captures in the common folder, `LIB-H-guidance.md` and `lib-h/`. No parent component changes or deployment.

## LIB-H · Public history of AI readings

- [x] Build an expandable bilingual StudyHistory from the existing checked StudyReading. Show the question, scope of selection, dated graph records, AI attribution, documentary warnings, compilation and limits of the available record. Keep source passages, article links, graph routes and technical references within reach.
- [x] Test six topics in English and French, stale and missing records, known notices and identity links. Check narrow screens in Chrome with public snapshots. Hand off a tested commit, translations and verification notes to Integration.
- Boundaries · No private requests or approvals, invented dates, inferred clinical sign-off, new runtime dependencies, integration edits or deployment. The verified pair is a snapshot, not an exhaustive audit log.

Verified against the six public snapshots and the SHA-256 of the archived compilation. Targeted history and selection tests, TypeScript, ESLint and Chrome checks passed. All twelve locations opened on both languages, including technical revisions and the compilation digest. Chrome checked 390 and 1366 px in French and 320 px in English dark mode. Standalone component only. Integration owns the parent panel and public rollout.

## JAN-DATA-I · 27 December 2026

- [x] ALG-CORE-35 (`70d0d82e`) joined at `065_join_field_checks`. PostgreSQL 16 isolated upgrades from 064 (40 tables) and 060 (36 tables) retained each set of 80 test rows, including a previous field check on 060. Matching schema, second upgrade and snapshot recovery verified. 1,376 server tests and 27 review UI tests passed. Logs under `.temp/pm-analgesia-20270112/integration/` in the shared workspace.
- [x] Linked six home topics to ten papers and twelve pinned results. `studySelections.json` contains only the public bilingual reading and its reference data. Read the original model and extraction provenance in the panel. Twelve live article passages, both modes and the return to all results verified in Chrome at 390 and 1,366 px in French and 320 px in English. All 185 targeted UI tests passed, including revision drift. Vite reported the existing large chunks.
- [x] JAN-DATA-I and ALG-CORE-35 delivered in one deployment. Public tag
  `demo-20261227-163232` on the VPS points to `677018cccfd5ff763c637a90ec6a4da0012f6536`.
  Published at 17:33:44 Paris time on 27 December 2026 (16:33:44 UTC).
  Writes reopened at 17:36:42 Paris time after the last comparison. The
  initial proxy configuration is restored and all four locks are free.
  Public schema `065_join_field_checks`, previous `demo-20261227-160205`.
  Protected dev stayed on `b6f58e81` and 064. Do not copy its database.
  The status command now reads the entire dump list to avoid SIGPIPE under
  pipefail. Verified on the VPS before and after the switch.
- [x] Verified both private archives in `/srv/backups/hyphagraph/` on the
  VPS, `hyphagraph-20261227T163201Z-pre-common-065.dump` and
  `hyphagraph-20261227T163303Z-pre-demo-20261227-163232.dump`. Restored
  the first into network-isolated PostgreSQL 16. The restored, pre-migration,
  post-migration and final fingerprints of 40 tables all match (SHA-256
  `18b8c68bb580ba563ff5abb1240bee68984d9acfab1d856a55ee37d2d644364c`).
  3,430 sources and 27,140 relations preserved. No inherited field check.
  Writes have resumed. Reconcile any subsequent data before recovery.
- [x] [Physician](https://algiagraph.com/?mode=physician) and
  [Researcher](https://algiagraph.com/) reach the same 12 article passages.
  Chrome checked both readings, the exact claim, relation and PMC link,
  and navigation to all results per topic, on the public site in French at
  390 and 1,366 px and English at 320 px. See `integration.md` and the
  `integration/public-*.png` captures in the shared JAN-DATA folder.
  All 50 HAS example checks passed. Anonymous requests to seven private
  reads and three changes return 401. [Review](https://algiagraph.com/?review=)
  requires sign-in. No real decision, publication or authorization was
  created. The two-account tests ran only in isolation.
  Try the [timing discrepancy](https://algiagraph.com/?topic=fibromyalgia&mode=physician),
  [BASDAI disagreement](https://algiagraph.com/?topic=ankylosing-spondylitis)
  and [retracted trial](https://algiagraph.com/?topic=chronic-low-back-pain&mode=physician).

## Mise en production · 27 décembre 2026

- [x] UX-DEC-22 · [Plan de production](docs/DEPLOY_064.md) et
  [contrôle des 36 tables](scripts/verify-058-to-064.sql). Cible exacte
  `b6f58e81`. Production observée le 27 décembre à 15 h 42 UTC,
  `demo-20261227-151455`, `0dd969bb`, `058_evidence_opinions`.
  Passage direct vers `064_fields_has` répété sur PostgreSQL 16 isolé,
  avec 80 lignes de test conservées, deuxième exécution identique et
  récupération d’un instantané 058 vérifiée. Preuve locale dans
  `.temp/releve-decembre-2026/prod-064/rehearsal.log`.
  Lectures seules sur le VPS. Empreintes des deux guides HAS et des
  124 révisions associées concordantes. Conserver les 27 140 relations
  publiques, sans remplacer la base par les 25 488 relations de dev.
  Au moment de cette préparation, la dernière archive précédait 058.
- [x] UX-DEC-23 · `scripts/demo.sh:89` · En ligne le 27 décembre 2026 à
  17 h 04 min 04 s à Paris (16 h 04 min 04 s UTC). Tag sur le VPS
  `demo-20261227-160205`, commit `b6f58e81bb1452134ed4cb435066814a7172ebfc`.
  Passage de `demo-20261227-151455` à `064_fields_has` sur la base publique.
  Deux sauvegardes 058 relues dont une restaurée en isolation. Empreintes
  des 36 tables identiques avant, sur la copie, après et avant réouverture.
  Les 3 430 sources et 27 140 relations en base sont conservées. Dev inchangé.
  **Écritures rétablies à 17 h 05 min 17 s à Paris.** Verrous libérés,
  proxy rétabli, services sains. Les sept lectures et trois actions privées
  exigent une connexion (401). Les 124 passages HAS sont disponibles.
  Chrome FR/EN, 50 essais sur 10 variantes, citations, bandeau IA, trace de
  correction et retour à l’article vérifiés. Aucune fiche publiée. Le retrait
  a été testé en isolation. Captures dans `.temp/releve-decembre-2026/prod-064/release/`.
  Essayer le [guide](https://algiagraph.com/about/physician),
  [Orienter](https://algiagraph.com/?mode=physician&care=referral) et
  [Recherche · tableau 2, ligne 9, colonne 4](https://algiagraph.com/?topic=acupuncture&context=fibromyalgia&claim=282437f2171d1406&relation=58b10d30-f3d4-40ba-b533-f1a4ee025d48).

## Common development deployment · 27 December 2026 UTC

- [x] UX-DEC-20 · `docs/DEPLOY.md:12`. Deployed the tested `4766b356` on
  protected dev at 15:23 UTC, from `0dd969bb`. The two verified dumps in
  `/srv/backups/dev-20261227-before-062-4766b356` stay private on the VPS.
  36 existing tables matched row-for-row, 124 HAS passages were available,
  Vite required basic authentication and the private APIs rejected anonymous
  requests. Chrome checked the ten branches across five language/width
  combinations, referral history, anonymous warning, research and sign-in.
- [x] UX-DEC-21 · `backend/alembic/versions/064_fields_has.py:4`.
  [Protected dev](https://dev.algiagraph.com/about/physician) serves
  `b6f58e81bb1452134ed4cb435066814a7172ebfc` on
  `codex/december-ux-integration` (parents `53f62371` and `b9d3f12a`).
  Deployed at 15:36 UTC on 27 December. Rechecked at 15:38 UTC.
  No concurrent edits or active jobs at the switch. Verified both private
  archives in `/srv/backups/dev-20261227-before-064-b6f58e81`. All 39
  prior tables matched before and after the migration and again after
  Chrome, including 3,430 sources and 25,488 relations. New HAS journal
  empty. The frozen demo and its database were not touched.
  HTTPS verified the protected frontend and ten private API denials (401).
  Both HAS editions were available (114 + 10 passages). Checked all ten
  illustrative paths in Chrome, FR at 320/390/1366 px, EN at 390/1366 px,
  anonymous warning, archived referral trace, missing card and login gates.
  Local evidence under `.temp/releve-decembre-2026/dev-064/` includes
  `fr-390-guide.png`, `fr-390-trace-centre.png` and `fr-390-unavailable.png`.
  Isolated checks · 1,369 backend and 152 UI tests passed, with TypeScript,
  lint and build. Three PostgreSQL 16 rehearsal paths (062, 063 and Research
  059_graph_fields) preserved 245 fixture rows. Six archived HAS responses
  exercised publication, qualification and withdrawal on disposable data.
  Chrome verified R.23/R.25 PDF passages, page links, revisions and digest,
  restoration of the AI warning after revocation and no private reason after
  withdrawal. See `hp-published-375.png`, `hp-withdrawn-375.png` and
  `pg-results.log` in the same folder. No provider call or real validation.
  No deployment blocker. No actual publication on dev. Research owns its
  isolated correction exercise. Meeting choice and physical rehearsal remain
  separate under JAN-PM-03 and JAN-05b.

## Integrate the research migrations · 27 December 2026

UX-DEC-16 · Work only on `codex/december-ux-integration` from
`09d97cc`. Research snapshot `f9ba53f` contains 055_selection_readings and
056_reading_support. Join these to 059 without changing either ancestry.
Reconcile service, API, reviewer UI and translations. Check the research
branch again for a committed 057_selection_sources before the final pass.
Use only committed snapshots, never another session's working files.
Risks · Private proposals crossing into a public response or model prompt,
lost source attribution, stale eligibility, ambiguous revision prefixes
and accidentally granting approval when accepting a selection.
Verification · Upgrade disposable SQLite and PostgreSQL from both sides,
check existing citations, origins, decisions and qualification links,
test explicit acceptance, independent review, re-opening and withdrawal.
Run backend suite, related UI tests, build, type and lint checks and replay
the recorded examples locally. No live model, deployment or shared DB.
First pass · Joined `f9ba53f` at 060. Eleven migration, citation and
AI provenance cases passed along with TypeScript. Research now has
`c0ab420` with 057_selection_sources. Integrate its committed snapshot,
then verify the latest head from the previous join and the research path.
Second pass · Joined `c0ab420` at 061. Four isolated PostgreSQL 16 runs
from 056_reading_support, 059_checks_corrections, 060_readings_checks and
057_selection_sources produced matching columns, indexes and constraints.
Per-database exercises covered citation visibility, independent validation,
reassessment and withdrawal. All servers stopped. 101 backend tests and
24 review UI tests passed after adding the missing reassessment client mock.
The five archived preparations replayed with the same hashes even after
adding private suggestions to two selections. No new generation.

## Keep private annotations separate from wording · 27 December 2026

- [x] UX-DEC-15 · `backend/app/services/practitioner_card.py:95` and
  `frontend/src/api/researchReviews.ts:28`. The research branch added
  citations to CardText after the first replay. Enumerating all members
  would compare these annotations with old proposals without that key.
  Restrict the comparison to question, scope, wording and limits on both
  sides. Replay an old proposal in isolation with the extra field on the
  draft. Test private visibility, anonymous reading and TypeScript again.
  Result · Replayed the final archive again. The isolated SQLite test
  added a nullable annotation column and extended the list of schema
  fields in memory. Both saved proposals still showed only the edited
  limits and their originals showed no differences. 88 backend tests,
  TypeScript, targeted ESLint and Ruff passed. This compatibility check
  neither runs the other branch's migration nor integrates its API.
- [x] UX-DEC-16 · `backend/alembic/versions/059_checks_corrections.py:4`
  and `backend/app/services/research_review.py:426`. Research at `8aecf3f`
  now has another migration head, `056_reading_support`. Reconcile cleared
  reading citations with archived AI provenance and scoped review, retaining
  the private boundary. Test both migration paths, source changes and the
  anonymous response before any rollout. Coordinate with ALG-CORE-24,
  which is changing those same review and revision contracts.
  Result · `d8ccff9`, `b84ce67` and `3f9129f` bring the integration to
  061_selection_editions with the committed source tracking and the prior
  review link. 1,347 backend tests, 139 UI tests, TypeScript, targeted
  ESLint and Vite passed with the existing bundle warning. The edited
  version retains both its source run and a private citation. Verified
  anonymous reading and reviewer attribution in FR and EN at 320, 390
  and 1280 px in Chrome. The Research deployment described below applies
  only to its own 057 schema. This combined branch is local.
  Data preservation · Populated four fresh PostgreSQL databases with
  their own earlier code at `f9ba53f`, `09d97cc`, `d8ccff9` and `c0ab420`.
  Ordered fingerprints of every original application column matched
  after upgrading all 341 fixture rows. Identical 378 columns, 131 indexes
  and 136 constraints on each path. The temporary server was stopped.
- [x] UX-DEC-17 · `backend/scripts/prepare_physician.py:39`. Integrate
  the physician session's recorded `e534eb54` only. Recheck all six HAS
  responses and three bilingual examples against their archived prompts
  and PDF editions on 061. Keep background evidence outside the research
  vote and public approval. Use disposable files and the existing mock
  provider. Leave the ongoing JAN-02n picker in its owner's worktree.
  Verified on 061 · 124 excerpts checked against both archived HAS PDFs,
  six recorded responses with 11 citations, three bilingual examples with
  seven options. The full backend suite passed (1,347 tests). All checks
  used disposable local data, without provider calls or publication.
- [x] UX-DEC-18 · `frontend/src/components/research/EvidenceImpact.tsx:56`
  and `backend/app/services/research_impact.py`. The rehearsal showed an
  arrow between identical dates for two revisions on one day. Reuse the
  UTC helper so a SQLite timestamp cannot change days in the browser,
  distinguish same-day changes in FR and EN and retain both identifiers.
  Verify API offsets, separate-day display and both reviewer roles at
  three widths. Preserve the existing review and publication rules.
  Result · 1,347 backend tests and 139 UI tests passed. Replayed in Chrome
  with Pacific/Kiritimati and America/Los_Angeles. Same-day wording passed
  at 320, 390 and 1280 px in French and English. Type, lint and build OK.
- [x] UX-DEC-19 · `backend/alembic/versions/058_evidence_opinions.py:7`.
  Two newly recorded snapshots are in scope. Join Research `221285d0`
  to 061 with a new Alembic merge. Then integrate the HAS preparation
  from `982b06e0`. Preserve historical opinions and separate private
  drafts, graph opinions, card opinions and qualified approval. Check
  both populated parents, the full backend suite, related UI, build,
  archived model responses and the locked mobile flow. The other
  worktrees and all deployments remain under their owners' control.
  Result · Joined `221285d0` in `8ecfe56`, then `982b06e0` in `3e4ec82`
  and the mobile comparison from `0dd969bb`. The unique head is
  `062_review_opinions`. Six populated PostgreSQL 16 paths (056 reading
  support, 059, 060, 057 sources, 061 and 058 opinions) retained all
  87 + 89 + 83 + 82 + 90 + 80 fixture rows and reached matching schemas.
  No shared data, external model requests or deployment. Local server stopped.
  All 1,356 backend tests, 143 targeted UI tests, types, lint and build
  passed. Browser checks in both languages at 320, 390 and 1280 px included
  separate advice to retain a graph and revise the wording. The stale
  version stayed blocked. Replayed five archived treatments and six HAS
  drafts. Verified each indexed citation against its original PDF page
  and checked that reopening the selection was restricted to its owner.

## Recorded proposals and scoped review · 27 December 2026

- [x] UX-DEC-12 · `backend/app/services/physician_preparation.py:254` and
  `backend/app/services/research_review.py:426`. Check JAN-02e independently
  with the integrated reviewer rules. Copy the archived outputs and scientific
  snapshot read-only. Rebuild selections and match prompts, exact passages,
  source revisions and generated text. Check the original after an edit and
  qualification, withdrawal and replacement on disposable accounts. Keep
  automatic and abstract-only matches private. Check for ambiguous quotations
  and lost run attribution. Verify targeted tests and repeat the offline run
  after fixes. No provider, deployment, human verification or shared writes.
  The physician branch owns the corpus run and its preparation changes.
  First archive on the prompt of `67cf089` · Five exact request hashes and
  responses, 11 citations against original texts. Three private holds and
  two simulated review cycles with revocation and replacement. The first
  abstract gave the same comparator for two findings. See JAN-02j below.
  Separate KW-11 replay on a private copy matched all 18 archived rows.
- [x] UX-DEC-13 · `frontend/src/components/research/PractitionerCard.tsx:470`
  and `backend/app/services/practitioner_card.py:65`. Trace currently gives
  only an ID. Show the recorded model and changed field names on each visible
  revision. Compare with that revision's linked proposal, even after a later
  generation. Test private visibility, submissions, unchanged text and edits,
  legacy and manual cards, FR/EN wrapping and unchanged anonymous responses.
  Never share raw generation, private wording or prior unsubmitted versions.
  Result · Two API scenarios and 17 review UI tests passed, TypeScript,
  ESLint, Ruff and Vite passed with existing tooling and bundle warnings.
  Checked both languages at 320, 390 and 1280 px in offline Chrome with
  archived wording and simulated review. Returning to the original text
  clears the difference list. Later private runs stay private.
- [x] UX-DEC-14 · `backend/app/services/physician_preparation.py:196`.
  Integrate the physician session's committed `6e04170` on this branch
  only. Replay the final five responses under their exact prompt hashes
  with UX-DEC-13. Verify rejection of the old ambiguous quote, distinction
  between repeated endpoints, privacy after edits and scoped review, test
  the two clients and repeat the French presentation on simulated displays.
  A browser rehearsal cannot close JAN-05b on physical equipment.
  Build a local French rehearsal file under `.temp/` from the guide and
  reading components, public examples and one explicitly fictional card
  only. No account or patient data, prompt, private card or external API.
  Check both source destinations, navigation, warning and offline behavior
  on three screen sizes. Source PDFs still require connectivity.
  Result · Exact final prompts and original responses, 11 citations
  from seven sources, conflict blocked, old shared comparator rejected.
  Verified all three outcomes from one excerpt and two review cycles
  through revocation, replacement and attribution. Three proposals held
  private. No real approval. Passed 88 backend and 65 UI tests, TypeScript,
  targeted lint and Vite with existing bundle warning. Chrome FR and EN
  at 320, 390 and 1280 px on review history and anonymous reading. French
  guide and ten branches at 375, 1024 and 1280 px. Portable exercise also
  checked offline at 320 px. Both HAS URLs returned the expected PDFs.
  No physical projector or phone test, live provider, deployment or write
  to the research worktree. The deployed research history now extends to
  056_reading_support, outside this rehearsal's 059 schema.

## Document originals and scoped review · 27 December 2026

- [x] UX-DEC-11 · `backend/app/services/research_review.py:438`. Integrate
  `aa52953` with 059. Test the transition from automatically located passages
  to the editor. An approval of another revision and graph clearance must
  never elevate a private PDF, TXT or web match. Recheck exact quotes, stale
  sources, review decisions, bilingual displays and migration head. Isolated
  data and recorded fixtures only. No live model or deployment.
  Result · Automatic matches stayed private for all three types after
  graph clearance. Verified the full backend (1,333 passed), 189 UI tests,
  TypeScript, targeted lint and Vite. Rechecked Chrome administration and
  anonymous reading in FR and EN, 320, 390 and 1280 px. No schema change.
  Five reimported findings gave four located passages and one held conflict.
  Replayed the archived Fig. 3A test proposal on its exact quotation. Checked
  stored output, source locator, model, same-run reopening, edited limits,
  approval and replacement. This simulation does not close JAN-02e.

## Integrate revised corrections · 27 December 2026

- [x] UX-DEC-10 · `backend/alembic/versions/059_checks_corrections.py:3`.
  Join the 058 verification branch with correction history at `7a6424c`.
  Preserve private correction ancestry and scoped verification separately.
  Risk · Ambiguous 054 prefixes and exposing another reviewer's prior exchange.
  Verify upgrades from both heads, the author and reviewer paths, shared
  translations and the combined build. Use only disposable local data.
  PostgreSQL 16 from both heads and 057 reached 059 with identical 372
  columns and 130 indexes. Six pairs of concurrent checks produced one
  record each. Both approval and withdrawal orders left no current public
  validation after withdrawal. All temporary servers stopped. 1,327 backend
  tests, 184 UI tests, TypeScript, targeted lint and Vite passed with the
  known chunk-size warning. Offline FR and EN administration and public
  checks passed at 320, 390 and 1280 px. Research deployment record from
  `0c58852` below applies to `7a6424c` alone. No integration deployment.

## Qualification for a submitted physician text · 27 December 2026

Objective · UX-DEC-01. Keep documentary corrections available and check
independent evidence of expertise before approving a particular wording.
Scope · Local integration branch, migration 058, research review and
publication services, admin and editorial screens. No deployed changes.
Assumptions · An active verified administrator outside the author/reviewer
pair records an external verification reference, topic, submitted draft
and expiry. No role, account status or prior decision suffices by itself.
Plan · Store the verification and its withdrawal, enforce it when deciding
and reading, show only the resulting state to readers, then update the guides.
Risks · Self-certification, stale or concurrent decisions, accidental disclosure
of private evidence, retroactive approval and lost review history.
Validation · Test negative and positive API paths, expiry, withdrawal,
replacement and legacy decisions. Exercise both languages, migration up/down,
PostgreSQL and the backend suite on isolated data only.
Status · Implemented in this local worktree. No real verification or deployment.
1,321 backend tests and 181 selected UI tests passed. TypeScript, targeted
Ruff and ESLint passed with old tool configuration and AdminView hook warnings.
The build reported large chunks. Tested 058 upgrade and downgrade on three
new PostgreSQL 16 databases and SQLite. Tested the verification workflow
against PostgreSQL and the interfaces offline in Chrome, both languages
at 320, 390 and 1280 px. No patient data or real document reference.

## December UI integration rehearsal · 27 December 2026

Local branch only. Combine research `aa98570` with physician `1b5e751`.
Retain both private drafting flows and their translations. Join Alembic
053 and 056 without changing either history. Exercise upgrades from 052
and each branch in isolation. Check private requests, voluntary publication,
the named reviewer, evidence and direct links. Verify a single head and
the Prepare and Review entry points. No shared server, real data or deployment.
Risks include losing a draft, exposing a private note and mistaking a
reviewer's declaration for a qualification.

- [x] JAN-INT · `3b59863` includes the draft resumption in Contribute,
  topic matches and bilingual extraction review. The 057 merge is intact.
  1,319 backend and 174 UI tests passed, including source details.
  Chrome at 390 and 1280 px exercised all ten fictional branches, both
  comparisons, both replays, an outdated edition, subject and context
  filtering and a withdrawn publication. Only example and simulated data.
- [x] UX-DEC-08 · `frontend/src/i18n/fr.json:261`, `frontend/src/i18n/en.json:261`.
  State that the reviewer reports checking the text and sources and that
  the platform does not verify their expertise. Chrome at 320, 390 and
  1280 px in French and English showed the declaration and restored the
  warning on a replacement. No change to approval or publication rules.
  All 174 UI tests in the 28 selected files passed. Vite flagged large chunks.
- [x] UX-DEC-09 · `backend/tests/test_entity_service_simple.py:73` and
  `backend/tests/test_services_final.py:70`. Specifying AsyncSession keeps
  add synchronous. Both tests verify flush failure, awaited rollback and
  no commit. All 1,319 backend tests passed with runtime warnings as errors.

- [x] UX-DEC-05 · `backend/alembic/versions/057_merge_drafts_publications.py:3`
  joins the original heads. SQLite fixtures preserve unsent drafts, public
  revisions and the absence of confirmation on old editorial decisions.
  Three fresh PostgreSQL 16 databases upgraded through 052, 053 and 056
  respectively to the same 057 head, 359 columns and 125 indexes. The
  temporary instance was stopped. No shared database was touched.
- [x] UX-DEC-07 · `frontend/src/components/research/Reviews.tsx:122`
  keeps both entry points in Prepare. Check that Review never loads
  private drafts. All 17 correction and review tests passed.
  TypeScript and targeted lint checks passed.
- [x] UX-DEC-01 · Major · `backend/app/services/reviewer_checks.py:48`.
  [Verify the reviewer](docs/product/PRACTITIONER_KNOWLEDGE.md#verify-a-reviewer)
  for one topic and immutable submitted draft. Approval requires documented
  expertise. Remove the AI warning only with a personal declaration too.
  Expiry, revocation, inactive accounts, old decisions and replacements
  cannot support a current validation. Requests for changes remain available.

## Reviewing a corrected graph and the prior card

- [x] ALG-CORE-33 · Resolve the source and previously submitted card on the server. Bind both checks to the independent reviewer's private decision. Reject stale, incomplete and mismatched checks.
- [x] ALG-CORE-34 · Lead from the original publication through the graph decision to a separate card relevance assessment. Preserve the prior card and display the recorded reasons.
- [x] ALG-CORE-35 · Research checked the isolated two-account correction workflow, phone layouts, access control, persistence and schema rollback (`6fb7ddab`). Shared integration and deployment tracked under JAN-DATA-I.

Assumptions and risks · A test reviewer can clear the graph for drafting only. No clinical approval, publication, shared data changes or automatic transfer of a prior card. Never expose a private draft or treat a locator as proof.

## Correcting a selected graph field after comparison · 27 December 2026 UTC

- [x] ALG-CORE-30 · [Working graph field edits](docs/architecture/DATABASE_SCHEMA.md#working-graph-field-edits-059). The owner can create a private revision from a revision opinion with the current source, exact pin, original qualifier, replacement, support and reason. Source changes block submission. Original evidence and earlier decisions remain intact.
- [x] ALG-CORE-31 · [Field correction flow](docs/product/UX.md#correcting-a-working-graph-after-a-comparison). Display the qualified value in the working graph, summary and text export. The same reviewer receives the submitted selection with a field diff. Explicit field acknowledgement is required for drafting. Structured reuse of an amended selection is intentionally blocked until the package can represent the amendment.
- [x] ALG-CORE-32 · Ruff, 1,318 backend tests including 059 migration round trip, private version visibility, stale edition, replay and wrong recipient. 92 research UI tests, targeted ESLint, TypeScript and Vite (large chunk warning). Tested `b9d3f12ab8ab6b19ae4db9686963e6f42f754c11` on an isolated internal Docker network with PostgreSQL 16, schema `059_graph_fields`, a temporary copy of seven scientific tables and two disposable accounts. No writes to shared evidence or switch of shared development or public demo. Integration owns the migration join and environment changes.

Mobile handoff · [Zheng and Zhou, 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8820460/), PMID 35140516. Compared the 21 and 24 December imports in test-only baselines, checked the reported pain estimate in table 2 and the time origins in table 1 for Vas and Martin. Verified original and proposed values after reload, the same relation and source pins, and the unchanged estimate. Submitted the successor to the original reviewer with a specific question. Verified the retained rationale, locator and link to the original review. No human or clinical validation. No approval or practitioner card was inherited. Chrome mobile emulation on Windows, not a physical phone.

Capture bundle for Integration · `.temp/workbench/core/ALG-CORE-32-mobile.html` in the main workspace. Local review artifacts only. The original source row is `d14-dev-row-context.png`. The edit, graph, send, reviewer and audit screenshots use the `d14c-dev-` prefix in the same folder. Here “dev” is the isolated instance. The ten embedded captures loaded at 320, 390, 820 and 1366 px. The isolated containers, temporary database, network and verified archive were removed after the replay. The code commit is present in local integration history at `b6f58e81`. The rehearsal did not run against that combined schema.

- [x] ALG-CORE-32a · Prior reviews use read-only language and disclose no private successors.

## Comparing evidence editions in review · 27 December 2026 UTC

- [x] ALG-CORE-27 · [Review-scoped comparison](docs/architecture/DATABASE_SCHEMA.md#review-comparison-opinions-058). Compare the imported text and the same original assertion in both editions. Bound the text preview to 800 characters per side, show extraction fields and retain omitted results. A missing literal match cannot establish absence of evidence.
- [x] ALG-CORE-28 · [Source, graph and card, opinion](docs/product/UX.md#comparing-an-import-and-its-consequences). Named reviewer only, separate dispositions and required reason, immutable history for both parties. No automatic changes to graph, card or approval. A second source change, concurrent opinion or changed card invalidates the displayed comparison token.
- [x] ALG-CORE-29 · Ruff and 1,315 backend tests including reversible migration, missing text, discarded stale writes, private drafts and third-party access. 91 research component tests, targeted ESLint, TypeScript and Vite (large chunk warning).

Protected dev · Replayed the stored 21 and 24 December imports of [Zheng and Zhou (2022)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8820460/) in temporary private baselines. This was an import enrichment, not a publisher correction. Checked that the selected table 2 transcription was newly present verbatim and the graph relation revision unchanged. Tested one omitted result, both table anchors, the advisory choice to revisit graph timing but retain the card caveat, persistence for the author, and explicit resubmission without inherited clearance. Automated rehearsal only. No human or clinical validation. Removed temporary records and accounts. Inspected Chrome screenshots in French at 320 and 390 px and in English at 820 and 1366 px. Adjusted the layout to keep the measure, estimate, timeline and cited limitation visible together at 390 × 844.

Deployment · Protected dev then public `demo-20261227-151455` at `0dd969bb2fde796e48f1d608c42b90dfd222c297` on `codex/research-integration`, schema 057 → 058. Public containers healthy. Read the full archive `hyphagraph-20261227T151527Z-pre-demo-20261227-151455.dump` with pg_restore. Matched content fingerprints and counts across 15 existing tables including 3,430 sources and 27,140 relations. No entries in the new opinion table. Previous deployment `demo-20261227-145144`. Preserve subsequent writes before any downgrade. Public Chrome checks were read-only in FR and EN at 320, 390, 820 and 1366 px. Verified pain and sleep article coordinates, return to graph, correction login, and HTTP 401 on private resources including comparison.

## Reassessment after a publication revision · 27 December 2026 UTC

- [x] ALG-CORE-24 · [Source edition baseline](docs/architecture/DATABASE_SCHEMA.md#selection-source-editions-057). New private selections remember confirmed source versions. Review boundaries retain selected and omitted evidence. Batch the comparison by authorized revision and publication. Unknown historical baselines remain unknown.
- [x] ALG-CORE-25 · [Reassessment](docs/product/UX.md#reassessing-work-after-a-publication-changes). Group affected work in Prepare and Review. Count the latest visible selection once, limit cards to the viewer's grants, mark affected citations and keep prior decisions read-only. Recheck the editions before starting an owner-only private successor. Leave changed interpretations and all decisions in history. Require manual selection if selected findings change or sources are unavailable.
- [x] ALG-CORE-26 · 1,311 backend tests, including actual source revision changes, a pinned correction, omitted context, concurrent versions and reversible migration. 89 research UI tests, targeted ESLint, TypeScript, Vite (large chunk warning) and Ruff. Mobile rehearsal caught the French zero-card pluralization issue. The corrected label is covered for counts zero, one and two in both languages.

Protected dev · Replayed the stored 21 to 24 December import change for Zheng et al. (2022), PMID 35140516, only in disposable users' private baselines. No change to scientific rows or external publishers. The imported text changed from 1,797 to 5,489 characters. The pain extraction revision remained identical. The author's two selections (sleep and pain) included one submitted card. The reviewer saw only the pain selection. Checked the affected limitations, read-only state, private successor, access to the old citation, queue counts and fresh submission for review. Removed all temporary accounts and records. No human or clinical validation.

Deployment · Protected dev then public `demo-20261227-145144` at `6a92e6b25609b79172cb3258c54e50b9c78399ce` on `codex/research-integration`, schema 056 → 057. Compared row counts and content fingerprints across seven scientific and eight research/editorial tables, excluding only the new nullable column. No changes to existing rows (3,430 sources, 8,524 source revisions, 27,140 relations). All eight workflow tables empty before and after. Public containers healthy. Read the full archive `hyphagraph-20261227T145215Z-pre-demo-20261227-145144.dump` with pg_restore. Previous deployment `demo-20261227-142740`. Preserve subsequent writes and edition baselines before any downgrade. Public Chrome checks were read-only in FR/EN at 320, 390, 820 and 1366 px. Verified pain and sleep coordinates, return to graph, login and HTTP 401 on private resources.

## From a reviewed suggestion to a cited practitioner draft · 27 December 2026 UTC

- [x] ALG-CORE-21 · [Private selection](docs/product/UX.md#using-a-reviewed-suggestion-in-a-practitioner-draft). Only the author can attach the latest answered proposal. Add to a new or existing selection. Carry links on identical pins when editing or restoring. Removing the proposal keeps the original finding. Preserve the request and previous revisions.
- [x] ALG-CORE-22 · [Selection readings](docs/architecture/DATABASE_SCHEMA.md#selection-readings-and-card-citations-055). Require explicit drafting clearance of the attached readings. Keep citations per card version and field, including paraphrases. A reply is never a clearance. Unrelated recipients cannot see the earlier request ID or correspondence. No common graph update, automatic export, publication or clinical validation.
- [x] ALG-CORE-22a · [Supporting location](docs/architecture/DATABASE_SCHEMA.md#supporting-locations-056). Store the author's optional pointer on the selection. Only a fragment of the same identified PMC article can become a link. Distinguish it from the frozen extraction. The target and interpretation still require inspection.
- [x] ALG-CORE-23 · Ruff, 1,306 backend tests including reversible migrations, ownership and changes in evidence. 85 research UI tests, targeted ESLint, TypeScript and Vite (large chunk warning). Protected dev in Chrome with disposable accounts at 390 and 320 px. Rehearsed the technical drafting gate with an explicit automated reason. Saved, reloaded and submitted a paraphrased limitation, then returned to the original request. A browser assertion now targets the visible timing field separately from the folded table context. Verified separate pointers for PMID 35140516, table 1 for timing alongside supplementary figure 1B and table 2 row 9 column 4 for the pooled value. No editorial approval. All temporary accounts and records removed. Public Chrome checks were read-only in FR/EN at 320, 390, 820 and 1366 px. Verified pain and sleep article coordinates, graph navigation, login and HTTP 401 on private routes, including selection versions and reviews.

Deployment · Protected dev then public `demo-20261227-142740` at `8aecf3f0e74a6be3cea143790b26efb2de34329d` on `codex/research-integration`, schema 054 → 056. Both public services healthy. Verified selection link constraints, matching row fingerprints across seven scientific tables (27,140 relations and 3,430 sources) and eight private research and editorial tables. No private test records in public. Backup `hyphagraph-20261227T142813Z-pre-demo-20261227-142740.dump` read fully. Previous deployment `demo-20261227-140600`. Preserve proposal links, supporting locations, citations and later writes before any downgrade.

## From a reply to a revised proposal · 27 December 2026 UTC

- [x] ALG-CORE-18 · `frontend/src/components/research/Contribute.tsx` and `backend/app/services/finding_request.py`. Return from the exact finding to the sender's active draft, pending request or most recent reply. Keep the independent correction option after a reply. Only the authenticated sender gets these navigation targets.
- [x] ALG-CORE-19 · [Private revision](docs/product/UX.md#revising-a-proposal-after-feedback) and [migration 054](docs/architecture/DATABASE_SCHEMA.md#correction-history-054). Retain the evidence, field and author's wording. Keep feedback separate. Require a changed question or proposal, explicit save and explicit recipient. Reject stale evidence and superseded requests. The prior exchange is immutable.
- [x] ALG-CORE-20 · `frontend/src/components/research/EditorialTasks.tsx`. Compare wording, questions and any change of focus. Expose history only to participants already authorized on both requests. Switching reviewer discloses no earlier reply or link. No clinical decision, graph update or validation.

Verification · 1,303 backend tests including reversible migration, account boundaries and stale evidence. 82 research UI tests, Ruff, targeted ESLint, TypeScript and Vite (large chunk warning). In protected dev, two temporary accounts used the real PMID 35140516 pain result on mobile. Checked pending and answered states, prefilled draft, unchanged submission guard, saved revision after reload, comparison at 390 and 320 px, table 2 row 9 column 4 and navigation in both directions. Repeated after improving request labels. Both runs removed all temporary records. These were automated exchanges with no human review. Public Chrome checks were read-only in FR/EN at 320, 390, 820 and 1366 px. Checked the original pain and sleep article links, return to the exact finding, anonymous login prompt and HTTP 401 on activity, drafts, requests, reviews and private graphs.

Deployment · Protected dev then public `demo-20261227-140600` at `7a6424c986917200d5992b0e46f523f3fe5e00ff` on `codex/research-integration`, schema 053 → 054. Verified indexes and matching row fingerprints across seven scientific tables (27,140 relations and 3,430 sources), correction requests and existing draft fields. Both public services healthy. Backup `hyphagraph-20261227T140632Z-pre-demo-20261227-140600.dump` read fully. Previous deployment `demo-20261227-133442`. Preserve origin links and subsequent writes before any downgrade.

## Private correction drafts · 27 December 2026 UTC

- [x] ALG-CORE-17 · P1 · [Private corrections](docs/product/UX.md#keeping-an-unsent-correction). Save without selecting a reviewer. Resume across sign-ins, inspect past versions, save edits before sending or archive the draft. Only the submitted wording enters the existing request flow.
- [x] ALG-CORE-17a · `backend/app/services/finding_request.py`, migration 053 and `frontend/src/components/research/CorrectionDrafts.tsx`. Keep drafts distinct from existing requests even when their recipients have been deleted. Recheck owner, version and exact evidence. Preserve the recorded text while blocking stale submissions. No scientific writes or approvals.
- [x] ALG-CORE-17b · `frontend/src/components/research/Contribute.tsx`. Reopen a draft from Contribute on the same relation revision. Other accounts see the regular correction entry point.
- [x] ALG-CORE-17c · `backend/tests/test_reading_skips_malformed_relation.py:11`. The old stub returned a UUID to the passage reader. Use real relation and revision instances and verify omission and logging through the actual mapper.

Checks · 1,299 backend tests, including a migration round trip. 79 research UI tests, targeted Ruff and ESLint, TypeScript, Vite (large chunk warning). Protected dev Chrome on real acupuncture evidence at 320 and 390 px with two temporary accounts and a second session for the author. Saved without a reviewer, resumed, edited, reloaded, checked earlier wording and transmitted only the second version. Checked receipt, table coordinates and reply. The script now waits for the destination heading before testing the submitted reason because history and editor can briefly show the same text. No test accounts or requests retained. Public read-only checks covered the anonymous login gate and private draft endpoint (401), article links and graph return for pain and sleep quality at 320, 390, 820 and 1366 px, FR/EN.

Deployment · Protected dev then public `demo-20261227-133442` at `96c4c1d816aeb0a6d75805358b567b97c0cbda4a`. Both services healthy. Schema 052 → 053. Verified draft indexes and unchanged fingerprints of all seven scientific tables and the request table. Backup `hyphagraph-20261227T133512Z-pre-demo-20261227-133442.dump` read fully. Previous deployment `demo-20261227-130930`. Preserve drafts and subsequent writes before any downgrade.

## Targeted correction handoff · 27 December 2026 UTC

- [x] ALG-CORE-16 · P1 · [Timing review](docs/product/UX.md#example-for-research-review). Submitted a correction request for PMID 35140516 in protected dev and exercised the reviewer response with two temporary accounts. Supplementary figure 1B identifies four trials. Their last scheduled visits have two different time origins. Keep the aggregate estimate and propose the last available follow-up per trial. The publisher archive SHA-256 was `b5cd7f37d33fcfbc9c12db5ad654ae4952a19cc1a893c1bdbcb42eb325cbae92`. Preserve the uncertainty about control arm coding. The exercise was automated and the accounts and exchange were removed. The documented proposal remains unvalidated. No public request was sent or decision recorded.
- [x] ALG-CORE-16a · P1 · `backend/app/services/finding_request.py`, `frontend/src/components/research/Contribute.tsx` and `EditorialTasks.tsx`. Capture the selected field, allowlisted strings, original statement and bound publication pointer in a private request. Reject stale evidence. Support requests frozen without this information. Keep live navigation separate from the frozen source.

Verification · 71 backend tests and 76 research UI tests, Ruff, targeted ESLint, TypeScript, Vite (large chunk warning). Chrome on protected dev at 390 and 320 px. Verified extracted timing, original text, proposed wording, source cell, receipt and reply. The first run targeted a hidden copy in the folded article. Restricting the assertion to visible text completed the exchange. Public Chrome checks covered FR/EN from 320 to 1366 px, unauthenticated request protection, login prompt, graph return and intact pain and sleep pointers.

Deployment · Protected dev then public `demo-20261227-130930` at `95ac1ef44182ff8aed908596436577b2d5a57c0c`. Both containers healthy, schema 052 unchanged. All seven scientific tables and the request table matched pre-release fingerprints. Backup `hyphagraph-20261227T131004Z-pre-demo-20261227-130930.dump` read fully. Previous deployment `demo-20261227-090218`. Preserve subsequent writes on recovery.

## Original article locations · 27 December 2026 UTC

- [x] ALG-CORE-15 · P1 · [Full-text locations](docs/product/UX.md#replaying-full-text-locations). `backend/scripts/index_article_locations.py` and `backend/app/services/publication_passages.py`. Test recovery on independently supplied JATS editions. Require exact identity, scientific content and unique passage. Distinguish an original cell from a row, caption or working note. Spot-check measure, comparator and time against publisher methods and tables. This does not certify the clinical meaning of any record.
- [x] ALG-CORE-15a · P1 · `frontend/src/components/research/ArticlePassage.tsx` and `OutcomeSummary.tsx`. Inspect the excerpt, check the extracted fields separately, open PMC and return to the same graph result. Keep the conflict path, physician guidance and reuse criteria unchanged.

Read-only coverage · Public API model, 26,713 eligible relations. Of 11,269 formerly note-only records, 2,359 now point into 304 articles (1,243 paragraph matches, 1,112 rows including 478 exact cells, four captions). Another 13 have ambiguous matches and 8,897 still have notes only. The other buckets are five catalogue records, 1,372 abstract matches, 14,067 without a location and zero serialization failures. These are counts of records, not independent trials.

Reproduction · 1,026 local XML files, 644 eligible editions. Exact replay yielded 2,471 matches from 315 sources in protected dev. All 315 sources exist publicly. For the 112 remaining index entries a public transcription contains the excerpt at its offset but the full scientific key does not match. Do not join on text alone. For PMID 31534469 the sleep section reports SMD against sham, with assessment during the final intervention described in methods. A single excerpt can omit qualifications in the same paragraph.

Checks · 70 backend tests and 75 research UI tests, Ruff, targeted ESLint, TypeScript, Vite (large chunk warning). Chrome dev and public, FR/EN at 320, 390, 820 and 1366 px. Checked the rendered statistic, PMC target, context, versions, graph and return for pain and sleep quality. Kept the sleep disorder conflict separate. Repeated public abstract and transcript regression checks across four topics. External page scrolling depends on the publisher’s current markup.

Deployment · Protected dev then public `demo-20261227-090218` at `ee49f94553776253eb0f70bc88167cb88ff53b9c`. Both containers healthy, schema 052 and all seven table fingerprints unchanged. Backup `hyphagraph-20261227T090251Z-pre-demo-20261227-090218.dump` read fully. Previous deployment `demo-20261227-053802`. Preserve subsequent writes on recovery.

## Automatic PubMed abstract locations · 27 December 2026 UTC

- [x] ALG-CORE-14 · P0 · [Publication locations](docs/product/UX.md#automatic-publication-locations). `backend/app/services/publication_passages.py`, `backend/app/services/abstract_location.py`, `frontend/src/components/research/OriginalPassage.tsx` and outcome navigation. Bind exact, unique text in known imports to both revisions. Preserve the five checked catalogue entries. A separate line pointer identifies a match in attributed working notes without certifying a publisher quote. No change to physician guidance, evidence weighting or transfer eligibility.


Read-only coverage via `python -m scripts.measure_abstract_locations` on public · 26,713 current eligible relations across 2,840 sources. 5 catalogue entries, 1,372 automatic abstract matches from 555 sources (1,339 findings and 33 other records), 11,269 transcription pointers only, 14,067 without a location and zero serialization failures. These are counts of records, not independent publications or clinical validations. Dev is a different snapshot with 1,098 automatic matches and 10,378 transcription pointers.

Verification · 65 backend and 74 research UI tests, Ruff, targeted ESLint, TypeScript, Vite (large chunk warning) and both container builds. Chrome on dev and public at 320, 390, 820 and 1366 px, EN/FR. Checked the exact fragment text and PMID (35885703, 31487217, 28419024, 20602781), the separate transcription for 37909314, version disclosure, graph return and retention of the sleep conflict. Text matching concerns the imported edition. Remote highlighting depends on the browser and the current PubMed page.

Deployment · Protected dev and public `demo-20261227-053802` run `71c823247d4e2318b976a00a54000a90c6d230d9` on `codex/research-integration`. Schema 052 unchanged. All seven scientific table fingerprints matched, including 3,430 source and 27,140 relation rows. Previous deployment `demo-20261226-230004`. Backup `hyphagraph-20261227T053804Z-pre-demo-20261227-053802.dump` read fully. Preserve subsequent writes on recovery.

## Research synthesis by outcome · 26 December 2026 UTC

- [x] ALG-CORE-13 · P0 · [Outcome navigation](docs/product/UX.md#research-synthesis-by-outcome). `frontend/src/components/research/outcomeIndex.ts` indexes direct findings and deduplicates documents within each outcome. `OutcomeSummary.tsx` links groups to the exact claims, passages and existing comparison. `ClaimSummary.tsx` moves counts behind disclosure on flagged extractions. Preserve the full list and all graph identities. No change to inference, permissions or clinical validation.
- [x] ALG-CORE-13a · `frontend/src/components/layout/Navbar.tsx:86`. The two mobile gaps clipped the French sign-in action at 320 px. Reduced mobile spacing, checked every visible header control against viewport bounds.

Verification · 72 research tests, 16 layout tests, targeted ESLint, TypeScript and web builds. The local Vite build warned about large chunks. Tested FR/EN Chrome at 320, 390, 820 and 1366 px on protected dev and public, including outcome selection, comparator labels, the Jin and Wang comparison, exact graph return, source inspection, conflict disclosure, disagreement filtering, all groups and reverse navigation. The direct pain groups covered 14 source IDs for acupuncture, 8 for exercise, 8 for pregabalin and 7 for duloxetine. These are document counts in this reading, not counts of independent trials. No new passage anchors. Where no exact text is located the reading explicitly requests source inspection.

Previous deployment · Protected dev and public `demo-20261226-230004` ran `1003f0ced7bb5bc00ce0b9fc5089a3c5b1f3fe39` from `codex/research-integration`. Schema 052 unchanged. Seven scientific table fingerprints matched, including 3,430 sources and 26,113 relations. Previous deployment `demo-20261226-223327`, pre-deployment backup `hyphagraph-20261226T230008Z-pre-demo-20261226-230004.dump` read fully. Preserve subsequent writes on recovery.

## Reviewed reuse · 26 December 2026

ALG-CORE-07 below records the operator rehearsal and its limits. Previous dev and public deployment `demo-20261226-223327` ran `8df6cf2054f20556ee8c7e4746da0a2f0943bbf8` from `codex/research-integration`, schema 052. Public promotion preserved the complete row fingerprints of all seven scientific tables including 3,430 sources and 25,905 relations. Recovery point `demo-20261226-215247`, schema 050, archive `hyphagraph-20261226T223329Z-pre-demo-20261226-223327.dump` fully read. Preserve subsequent corpus writes and review records before recovery.

Verification included 34 backend and 73 frontend tests, TypeScript, targeted lint and image builds. Rechecked 11 frontend tests after the preview layout adjustment. Verified both authenticated journeys on dev, removed temporary records and checked anonymous denial of private reads, previews and downloads on the public site. Public Chrome checks covered French mobile, English narrow phone, tablet and desktop, five passage bindings, physician and researcher navigation, and contribution sign-in. No human or partner review was performed.

## Physician pilot · January meeting

Scope for this branch from `d24d469`. The full JAN plan lives in the
workbench TODO. Use documentary examples and private graph selections only. No patient data.

- [x] JAN-01/04 · Add four choices to the existing physician home and a
  single renderer for source-linked AI drafts. Generate paths and FiRST
  results from the same public examples in the backend. Retain search,
  reading modes and the detailed acupuncture evidence.
- [x] JAN-02 · Prepare bilingual proposals from pinned pages in
  `scripts.prepare_physician`. Check option IDs and exact anchors, record
  the model and original output. Tested offline with a simulated provider.
- [x] JAN-03 · Check an anonymous deep link and one warning on unreviewed
  examples. Keep private review data out of the public responses.
- [x] JAN-05 · Verify sources, missing answers, referral alternatives,
  browser navigation and narrow screens. Avoid implying clinical approval.
- [x] JAN-02a · Resolve the owner's saved graph in Prepare, reuse the
  review evidence check and send the question and indexed evidence
  to the configured model. Check citations per relation and preserve the
  original run, suggestions and source revisions in a private journal.
- [x] JAN-02b · Let the owner reuse the proposal in the existing editor
  after clearance. Verify isolation, contradictory or stale passages,
  model failures, provenance after edits and migration reversibility.
  Exercise the real inference path with a local snapshot and a test model.
- [x] JAN-02c · Start a private graph in Prepare from an imported
  publication and a question. Reuse the existing publication resolver,
  inference service, model and card renderer. Preview coverage and block
  conflicts, stale selections and notes without an original passage.
- [x] JAN-02d · Distinguish imported abstract matches from checked passages
  throughout the draft. Keep abstract-only suggestions out of reviewed
  cards. Test provider failure, revision changes, source binding, navigation
  and the French mobile layout with local data. No shared database writes.
- [x] JAN-02g · Localized extraction labels and roles. Preserved original
  excerpts and selection keys. 19 tests passed. Replayed PMID 35885703
  at 375 and 1280 px and checked preview text wrapping at 320 px.
- [x] JAN-02o · Published HAS drafts in all four entries on an isolated
  copy of UX-DEC-19 at `4766b356`. The unique head `063_has_publications`
  follows 062. No clinical approval, new provider call or deployment.
  PostgreSQL 16 retained six recorded generations and 124 relations from
  062. Replayed publication, independent qualification, simulated confirmation
  and withdrawal on all six. Automated checks also cover unverified readers,
  correction, expiry, altered evidence and link invalidation. Chrome at 375
  and 1280 px checked Suivre with two original PDF passages, the anonymous
  warning, confirmation, revocation and withdrawal for correction. Backend
  1363 passed, 89 targeted UI tests passed, types, lint and build OK.
- [x] JAN-02n · Prepare → HAS guidelines selects up to eight passages from
  one indexed edition by number or keyword. Each private draft retains the
  PDF page, offsets, hash and graph revisions. Changed evidence blocks reuse.
  Verified all 114 + 10 background passages on a copy of the imported corpus.
  Replayed six recorded model responses with identical prompts and checked
  all 11 quotations in the original PDFs. Chrome at 375 and 1280 px exercised
  both editions through the authenticated API and restored the owner's draft
  without regeneration. Backend 1329 passed, UI 66 passed, types and build OK.
  No new model call, publication, migration or deployment.
- [x] JAN-02l · Generated two French drafts each for diagnosis, referral
  and follow-up with gpt-6.2-sol. Checked 124 HAS passages in two pinned
  PDFs against the read-only dev snapshot. Replayed all six outputs by
  prompt hash through the local generator. All 11 citations matched the
  selected passage, page, relation and source versions. R.11 and R.28
  require the rest of the passage to check the entire sentence. Kept the
  full passages beside the quotes in the local report. Guidance remained
  background, outside the graph workflow reserved for study findings.
- [x] JAN-02m · `backend/scripts/prepare_physician.py:39` · Held missing
  and ambiguous quotes and saved normalized page offsets and PDF digests
  per option. Verified three live bilingual examples with seven options.
  57 backend tests, Ruff and Chrome FR/EN at 375 and 1280 px using local
  responses. Original scores, warning, revision and page links checked.
  Replays from this backend use the primary tree's `.temp/jan3-verify.py
  initial replay` and `.temp/jan3-pilot.py examples replay`. No human
  validation, shared writes, clinical use or publication.
- [x] JAN-02e · Copied 363 confirmed relations from ten PubMed articles
  under a read-only development transaction. Three runs of five French
  treatment questions with gpt-6.2-sol. Replayed the final raw responses
  by prompt hash on isolated SQLite, retaining the original evidence IDs.
  Verified all 11 citations against exact XML or archived abstracts from
  seven publications. Conflict blocked before generation. Checked private
  edits on two drafts, automatic-match holds on three, stale sources on all.
  Test accounts and decisions only. No human validation or publication.
  Recheck comparator overlap and unexplained abbreviations before reuse.
  Chrome 375/1280 px on five drafts, 123 backend tests, 50 UI tests,
  TypeScript, targeted lint and build. Local replay under the main tree's
  `.temp/jan26-check.py` with argument `final` from this worktree's backend.
- [x] JAN-02i · `backend/app/services/physician_preparation.py:145` · Two
  live drafts mislabelled article passages as abstracts. Supply the actual
  source kind and locator. Distinguish study controls from care options.
- [x] JAN-02j · `backend/app/services/physician_preparation.py:196` and
  `frontend/src/components/research/GraphPreparation.tsx:143` · Two outcomes
  shared a comparator-only quote. Require a distinguishing quote, display
  its source passage and separate the context note from the original.
- [x] JAN-02k · `backend/app/services/physician_preparation.py:168` · Live
  drafts omitted an available scale and mentioned input indices. Preserve
  supplied units and refer to outcomes in the reader's language.
- [x] JAN-02h · Reused upload, extraction review and private drafts for
  text-based PDF, TXT, stored web text and indexed PMC passages. Bound exact
  excerpts to source and relation revisions, digest and offsets. Automatic
  matches stay private. Excluded working transcriptions without a verified
  original location. No inferred PDF pagination.
  Checked stale sources, ambiguous spans, changed signs, missing negation,
  PMC table headers and graph saves. Replayed a real HAS PDF through SQLite
  with simulated AI responses. Chrome at 375 and 1280 px checked upload,
  quotation, graph focus and reopening with the saved API responses.
  Passed 1,325 backend and 50 targeted frontend tests, TypeScript, targeted
  lint and build. Rechecked 122 backend tests after adding PMC column context.
  No live model, deployment or shared database writes.
- [x] JAN-02f · First support one PMID in Prepare. Use the existing
  PubMed importer and extraction preview, match statements to the stored
  abstract and require an explicit shared graph save. Test a new import,
  source drift, unlocated claims and private reuse in isolation. Keep
  other document formats on the existing source workflow.
- [x] JAN-03 · Publish a specific version independently of public examples.
  Keep the integrated rehearsal with recorded runs under JAN-02e.
- [x] JAN-03a · Keep selection clearance. Let its author publish, replace
  and withdraw a specific text in one of four entries. Record explicit
  human confirmation by the assigned reviewer, never infer it from an
  account, a graph decision or an older approval.
- [x] JAN-03b · Project public text and permitted evidence only. Test
  private data isolation, anonymous links, obsolete evidence, AI revisions,
  withdrawal, migration reversal and one accurate notice on mobile and desktop.
- [x] JAN-01b · Use the topic ID for public cards and match the actual
  evidence when a second concept is selected. Reuse example metadata for
  older links. Verify unknown topics, both topic orders, stale links,
  omitted findings and round trips. Leave researcher navigation intact.
- [x] JAN-04b · Use the existing fictional cases only. Compare the options
  and visits in place, bind each follow-up criterion to its HAS locator and
  verify the three FiRST states against the backend. No patient inputs.
- [x] JAN-05b · Recheck the six archived referral outputs on a local copy.
  Show a labelled reconstruction, the unsupported inference and the selected
  correction. Exclude private records. Verify links and obsolete revisions.
- [x] JAN-06 · Update the online guide in `frontend/src/views/about/` in
  both languages for decision-makers (scope and reuse), users (entries,
  warning and sources) and contributors (AI drafts and revision review).

JAN-01b · 40 backend and 149 frontend tests passed. Replayed the local
acupuncture graph and simulated publication at 375 and 1280 px in Chrome,
including an unrelated migraine context and publication replacement.

JAN-04b/05b/06 · 40 backend and 54 frontend tests passed. Checked both
HAS PDF editions, all cited recommendation numbers, and links to the
referral page and form. Replayed all six HAS outputs offline, then
verified that the added exclusivity was held. Chrome at 375 and 1280 px
used API examples and simulated graph results. Physical rehearsal pending.

JAN-03 passed 1,306 backend tests and 115 targeted frontend tests.
Checked publication, source access, replacement and the warning at 375
and 1280 px using local graph data and simulated generation and review.
No clinical validation or shared database changes. Apply migration 056
when integrating.

JAN-02f rehearsal used the stored PubMed article 35885703 and an existing
AI extraction from the corpus. Reconstructed the extraction preview from
the recorded finding and simulated the final draft. In isolated SQLite,
the proposal citing the abstract remained ineligible for reviewed card reuse.
Saving selected findings to the shared graph required explicit confirmation.
Chrome replay at 375 and 1280 px checked import, review, draft, source,
graph focus and reload. Rechecked the title search and full passage path
at both sizes. No live model or PubMed request, deployment or shared DB writes.
Passed 1,301 backend tests, 124 targeted frontend tests and 10 focused
frontend checks after simplifying review, TypeScript, lint and the build.

JAN-02c/d verification on integration base `69385a1` reimported five
acupuncture publications in isolated SQLite. Four generated private
graphs with exact passage links and one extraction conflict was blocked.
Chrome replay at 375 and 1280 px covered search, draft, graph focus and
reload with a simulated provider. Fixed source navigation when relations
arrive before the source and kept accordion updates independent of the
translation function identity. Passed 1,300 backend tests, 119 frontend
tests, TypeScript, targeted lint and the AlgiaGraph build. Reran 18 tests
after completing a typed publication fixture. No shared database writes
or deployment.

JAN-02a/b verification used five actual acupuncture findings from a local
snapshot. The inference service resolved all five in isolated SQLite.
Four eligible findings linked to the exact source and relation revisions.
One conflicting extraction was held. Replayed these API results in Chrome
at 375 and 1280 px, including the link to the highlighted hypergraph relation.
1,282 backend tests, 91 frontend tests, TypeScript, targeted lint and the
AlgiaGraph build passed. The malformed relation test now supplies the
expected RelationRead shape to the passage resolver.
Migration 054 is required for integration. No live model or deployment.

## Four real-data journeys · 26 December 2026

- [x] ALG-INT-04 · P1 · `frontend/src/components/research/Journeys.tsx:1`, `frontend/src/components/research/Contribute.tsx:1`, `backend/app/services/finding_request.py:1` and `backend/data/publication_passages.json:1`. Connect public reading modes and separate private preparation and review queues. Send a single version-bound correction request or save a private dossier for explicit submission. Preserve the shared graph, existing personal selections and private notes. Verified the five publication bindings against original XML and graph evidence, including Deare (Analysis 2.1) and Zhang (Table 2). The first institutional position covers adult fibromyalgia and acupuncture in France. No human clinical validation or automatic publication. For independent structured reuse see ALG-CORE-07.

Previous deployment · Protected dev and public release `demo-20261226-215247` ran `683589b9ead00e92924a272217cd4a337514a158` from `codex/research-integration`, schema 050. The additive migration left seven scientific tables unchanged on each environment. Public counts at promotion were 3,430 sources and 25,663 relations. Recovery point `demo-20261226-211752`, schema 048, archive `hyphagraph-20261226T215249Z-pre-demo-20261226-215247.dump` fully read. Preserve post-release requests and corpus writes before recovery.

Verification · 71 frontend and 32 backend tests, TypeScript, Ruff on the request implementation, Vite build (chunk-size warning) and local PostgreSQL upgrade/downgrade rehearsal. Chrome at 320, 390, 820 and 1366 px on dev and public covered EN/FR reading, Deare passage disclosure, exact relation restoration, contribution entry and anonymous access denials. Two temporary dev accounts exercised direct correction and reply, a two-source dossier, reopening the selection, submission, request for revision and the author's receipt. Test data removed. Public checks were read-only.

## Research rollout · 26 December 2026

The first rollout used `2032389e1104c28f570a1f6240ae23e8ecc19ae3` from `codex/research-integration`. The four-role prototype and ongoing corpus work remain separate. The research material has no human sign-off.

- [x] ALG-INT-01 · P0 · `docs/DEPLOY.md:14` and `docker-compose.remote-dev.yml:30`. Integrated e9649a1 with main at ed2e76c, preserving edge networking and dev access. Protected dev and anonymous review inbox checks returned 401. Public reading and API health returned 200. No new public ports.
- [x] ALG-INT-02 · P0 · `backend/alembic/versions/040_research_graphs.py:8` and `scripts/demo.sh:207`. Backed up both databases and retained the previous dev database as `dev_before_2032389`. Refreshed dev from a sanitized snapshot with separate dev credentials. Rehearsed 035 → 040 → 042 → 044 → 046 → 048, downgrade to 035 and upgrade to 048. Row fingerprints across seven scientific tables matched at each checkpoint. An isolated transaction tested private graph access, outsider denial, assigned review, conflict hold, return, correction, resubmission, acknowledgement and private drafting. Rolled back the test accounts and decisions.
- [x] ALG-INT-03 · P0 · `scripts/demo.sh:89`. Promoted `demo-20261226-211752` during an ingestion gap. Public schema 048 retained 3,430 sources, 25,488 relations, 26,045 relation revisions and 72,838 role revisions. All seven fingerprints matched the rehearsal. Recovery point is `demo-20261224-100319` (558bfaa8, schema 035) and `hyphagraph-20261226T211756Z-pre-demo-20261226-211752.dump` (full archive read verified). Account for subsequent writes before any restore.

Verification · 63 frontend checks, 31 backend checks, TypeScript and the Vite build passed with a bundle size warning. French mobile Chrome at 390 px on dev and public verified the Jin, Wang and Valera-Calero links, source passages, conflict flag, graph restoration, view changes and exported source and relation IDs. Deare and Zhang returned 49 and 15 relations respectively without matching indexed passages at assessment.

## Research synthesis and independent reuse
- [x] ALG-CORE-11 · [Four roles](docs/product/PRACTITIONER_KNOWLEDGE.md#people-and-responsibilities). Physician and Researcher share the question. Staff, volunteers and AI can Prepare and Review. Only a qualified human can approve a specific revision. AI review remains advisory.
  - Extension branch only · Updated EN/FR workspace, manual exercise and decision copy. Checked 25 targeted tests, TypeScript, targeted ESLint, both portable builds and offline Chrome at 320, 390, 820 and 1280 px. No live AI, qualification checks, permission changes or deployment.
- [x] ALG-CORE-10 · [Roles and readings](docs/product/PRACTITIONER_KNOWLEDGE.md#people-and-responsibilities). Separated the two reading destinations from the editorial workspace. ALG-CORE-11 supersedes the original combined editorial role. No permission changes.
  - Extension branch only · Updated EN/FR navigation, guided exercise and handoff labels. Verified both portable builds, 15 targeted tests, TypeScript, targeted ESLint and browser flows at 320, 390, 820 and 1280 px. No deployment.
- [x] ALG-CORE-08 · [Practitioner knowledge design](docs/product/PRACTITIONER_KNOWLEDGE.md). Specify one reading over versioned assertions and decisions. Retain the referral context and destination-specific documents, an explicit insufficient-evidence position, and comparator, outcome, visit and study membership for research results.
  - Scope · Design only. Checked French guidance and publications. The local French walkthrough uses selected paraphrases and linked sources. No patient inputs, runtime changes, human sign-off or approval for clinical reuse. ALG-CORE-07 remains open.
  - Checks · Matched all three existing acupuncture locators to local XML. Exercised 10 choices across five width and color configurations in a separate browser study. Checked attachments, contextual estimates, source links, retained choices and width. These checks cover presentation only. Implementation still needs to enforce the design's dependency and review constraints.
- [x] ALG-CORE-07 · P0 · [Reviewed reuse](docs/product/REVIEWED_REUSE.md). Rehearse a selective transfer from the existing graph through a named review and verify the resulting package in an independent Neo4j instance.
  - 07a · Verify document positions, edition and provenance in backend/app/services/publication_passages.py and reuse_guidance.py. Initial scope is five located literature findings plus optional French HAS R.106 for acupuncture and fibromyalgia. The institutional position remains separate from estimates.
  - 07b · backend/app/services/reviewed_reuse.py and frontend/src/components/research/ReusePanel.tsx preserve the extraction, record a scoped proposal and bind a separate accept, return, exclude or defer decision to its evidence. Verify permissions, missing passages, stale revisions and selection.
  - 07c · backend/app/services/reuse_package.py and backend/scripts/verify_reviewed_reuse.py. Match previews to downloads. Import each mode twice in isolated Neo4j 5.26.12 without duplicate records. Source-only yielded 6 nodes and 3 links. The sleep correction and HAS position yielded 9 nodes and 9 links, with one exclusion. No partner write or clinical publication.
  - 07d · Chrome with two temporary dev accounts. Mobile took about 47 s from the first reuse screen to the structured preview, including the reference download. A separate desktop pain run took 79 s end to end including setup. The first desktop automation targeted global search, resolved by locating the transfer selector by accessible name. Two imports of the final package each contained 6 nodes and 5 links, excluding the declined Deare proposal and unselected guidance. No account IDs or rejected wording in either structured archive. These scripted times cover different steps, not human review speed or measured savings.

## Public research demonstrator
- [x] ALG-CORE-06 · Search indexed trial reports from the two current findings behind a private question. backend/app/services/trial_search.py checks common roles and groups observations by arm, anchor and offset. frontend/src/components/research/TrialExplorer.tsx links the results through either bibliography or their intersection. Preserve unrelated work and restore the original branch.
  - Scope · See docs/architecture/RESEARCH_QUESTIONS.md. Three indexed reports for acupuncture, fibromyalgia, pain and sleep. Karatay has paired visit columns, Deluze lists both outcomes in the abstract and Martin records a related FIQ item. No individual pairing, automated literature search, inference update or human validation.
  - Verified on the demonstrator branch · Checked Karatay Table 2 and Martin Table 3, 60 backend and 18 frontend tests, TypeScript, lint and build. Chrome with isolated PostgreSQL and public findings at 320, 390, 820 and 1366 px, French light and English dark. Opened all three reports, filtered to shared citations, checked the disputed reference and returned to the original branch. No deployment.
- [x] ALG-CORE-05 · frontend/src/components/research/WorkSummary.tsx, summaryText.ts and SavedQuestions.tsx provide a personal synthesis by claim, with the same numbered findings in the on-screen reading and text export. Inspect the passage, publication and extraction directly. Distinguish opposite directions, neutral findings, incompatible scales and extraction discrepancies. See docs/architecture/RESEARCH_QUESTIONS.md.
  - Scope · Private questions link back to the original pair even after reordering. No automatic answer, pooled estimate, clinical recommendation, publication or deployment. backend/data/publication_passages.json now describes the results in the Jin and Wang readings. Previous snapshots retain the earlier interpretations and may require a new check. The index covers three specific results. Other assertions remain identified as extractions.
  - Verified on the demonstrator branch · Three original XML passages, 26 backend and 61 research UI tests, TypeScript, targeted ESLint and build. Chrome with isolated PostgreSQL 16, French 320/390/820 px and English dark 1366 px. Added Wang in a new graph version, reloaded, inspected all three citations, checked the exported evidence and exclusion of private text, then reopened the original pair from the question. No human validation.
- [x] ALG-CORE-03a · backend/app/services/research_review.py, migration 042 and frontend/src/components/research/Reviews.tsx connect a saved selection to a named reviewer. The author submits a question and the current version. One other verified account can inspect that revision in the shared summary and hypergraph reader, request changes or clear it for drafting with an attributed reason. Later versions require their own review. The handoff does not grant library access.
  - Scope · Use the pilot's append-only decision pattern without an artificial H0/A0 pair. Compare the selected groups' source and relation revision IDs, including omissions, at submission, read and decision. A change blocks clearance. The document links open current records. No archived paper text, practitioner editor, publication or clinical validation. No live data change or deployment.
  - Checks · 1,248 backend tests passed on the demonstrator, 1,395 passed and 3 skipped on the extension branch. Both PostgreSQL integration tests passed separately, isolated Neo4j was not run. 62 targeted frontend tests passed per branch, plus TypeScript, lint and demonstrator build. Chrome at 390 px in French with two isolated test accounts, a disposable PostgreSQL 16 cluster and three real public extractions. Opened an omitted neutral finding and returned, requested changes, added it to version 2 and recorded drafting clearance. Automated scenario only.
- [x] ALG-CORE-03b · backend/app/services/practitioner_card.py, migration 044 and frontend/src/components/research/PractitionerCard.tsx add a private practitioner draft to the review inbox. Each text version cites the reviewed selection as a whole through the exact research decision. Show source-linked findings, divergent directions, omitted evidence and the route back to the hypergraph.
  - Scope · The author saves a private proposal, then explicitly shares one immutable wording. The same assigned peer can return it with a reason or record editorial agreement. Retain the prior exchange after correction. Current evidence is checked at each transition. A changed group disables editing and retires the active approval. No clinical certification, public edition, inference write or live migration. Per-passage links remain in ALG-CORE-02a.
  - Checks · 1,253 backend tests passed on the demonstrator, 1,400 passed and 3 skipped on the extension branch. Both opt-in PostgreSQL tests passed separately with migration 045. Isolated Neo4j was not run. 65 targeted frontend tests per branch, TypeScript, lint and demonstrator build passed. Local Chrome with two test accounts and three public acupuncture extractions on PostgreSQL 16 covered a private draft, explicit submission, correction, a second private version, resubmission, historical wording and editorial agreement. The scripted decisions carry no human endorsement.
- [x] ALG-CORE-02c · Save private research graphs with revision history. backend/app/services/research_graph.py validates selected finding IDs against topic inference and scopes every read and append to the owner. Migration 040 stores names and versioned references separately from scientific records.
  - Experience · frontend/src/components/research/SavedGraphs.tsx opens the topic library, warns before replacing unsaved work and offers a copy on conflict. Reusing an earlier version appends a numbered revision with an explicit parent. Anonymous selections stay in the tab. Recheck evidence on reopen. A saved selection does not freeze publication text, certify findings or submit them for review.
  - Verification · 1,245 backend tests on the demonstrator branch, 1,392 passed and 3 skipped on the extension branch. Both opt-in PostgreSQL tests passed separately with migration 041 joining the pilot and selection histories. The isolated Neo4j test was not run. 53 targeted frontend tests, TypeScript, ESLint and demonstrator build passed. Local Chrome at 390 px in French against a disposable PostgreSQL 16 database with three public acupuncture findings. Checked sign-in, save, second-tab conflict, version 3 based on 1 with 2 preserved, and reload. No deployment or changes to live data.
- [x] ALG-CORE-02b · frontend/src/components/research/WorkingSelection.tsx, WorkSummary.tsx and workGraph.ts connect the public explorer to a per-topic working selection. The browser tab stores only claim, relation, source and revision IDs. On entry, reload inference and bind the selected explanations once per claim. Stale items remain visible as warnings and block export. No database or inference changes.
  - Reading · Inspect selected hyperrelations, highlight a shared entity by ID and switch to a structured synthesis. Distinguish neutral results from opposition, expose omitted directions within each group and count papers separately. Download the same selection as plain text with numbered evidence and revision IDs. Links target current records. No persistent account workspace, clinical recommendation, human validation or deployment.
  - Verification · 51 targeted frontend tests, TypeScript, ESLint and public frontend build passed. Local Chrome with anonymous Algiagraph data, 320/390 px FR and 1366 px EN. Selected three findings on pain and sleep, checked omitted neutral evidence, cross-relation highlighting, source return, reload, comparison, removal and text download. Verified all eight distinct Algiagraph links on the public site. Invalidating a tab-local revision in the browser test excluded that finding and withheld export. Original passage anchors remain tracked in ALG-CORE-02a.
- [x] ALG-CORE-01 · frontend/src/components/research/ResearchTopic.tsx:105 and ResearchEvidence.tsx:107 repeated counts without a path into the selected findings. Share ClaimSummary, open the first matching relation by direction, keep the reference visible and disclose extraction details on demand. Ask one question about a pair of publications and preserve the selected relation on return. Reject ambiguous relation IDs in researchSelection.ts:20.
  - Scope · A reading of one computed group, with recorded participants and sources. Counts are extractions, not independent studies. The question is a comparison prompt, not a causal explanation. No change to inference, clinical content, stored data or deployment. ALG-15 table work is parked.
  - Validation · 29 targeted tests, TypeScript, ESLint and build passed. Local Chrome with anonymous Algiagraph data, acupuncture × fibromyalgia, claim 282437f2171d1406, 16 findings from 6 sources. Checked a neutral relation, extraction disclosure, sources, comparison, both return paths and horizontal fit at 390 and 320 px in French and 1366 px in English. No human review.
- [x] ALG-CORE-02 · frontend/src/components/research/RelationGraph.tsx:209 extends the single relation reader with a second real hyperrelation. Follow a recorded participant, search within the active filters, swap focus or collapse. Use the existing API and the workbench's separate contours and focus interaction without importing its example corpus. Each role belongs to the displayed extraction. The selected node links the contours, never a shared author, document, or text label.
  - Research summary · RelationGraph.tsx:324 displays the two results separately with their own roles, direction, context, source, extraction and weight. Same-paper results remain distinct. The graph URL preserves both IDs through focus changes, source inspection and reload. Branches show distinct participant sets first, without ranking by direction. No inference changes or clinical advice.
  - Validation · 45 targeted frontend tests, TypeScript, ESLint and public frontend build passed. Local Chrome with anonymous Algiagraph responses at 320/390 px FR and 1366 px EN. Followed pain to sleep via fibromyalgia, verified exact extraction IDs on both source pages, document links, return, refocus, reload, history, source tab, comparison and collapse. Also checked two results in one paper and an obsolete branch ID. No deployment or human review.
- [x] ALG-CORE-02a · backend/app/services/publication_passages.py and frontend/src/components/research/OriginalPassage.tsx connect three public acupuncture findings to checked original passages in the graph, research summary, comparison results, records, private cards and text download. Keep extracted wording and counts visible. Show the outcome-specific denominator for Jin, the exact table cell for Wang and the conflicting sleep subgroup for Valera-Calero. See docs/architecture/PUBLICATION_PASSAGES.md for the replay and limits.
  - Scope · Each binding requires an exact finding and current publication. Record revision identifiers and a fingerprint of the passage and assessment for selected and omitted evidence. Block drafting clearance and card transitions for a selected conflict. Allow requests for corrections and retain earlier decisions. This is a bounded catalogue. No automatic scientific adjudication, live data edits, changes to inference or clinical validation.
  - Verification · Replayed 3 XML editions against exact excerpts. Both branches passed 49 targeted backend tests and 68 frontend tests. Ruff on new and updated review code, TypeScript, targeted ESLint and the demonstrator build passed. Local Chrome with isolated PostgreSQL 16, three reimported public findings and two test accounts verified the export, submission, warning, correction and reload. Checked widths of 320, 390, 820 and 1366 px, French light and English dark. No public deployment.
- [x] ALG-CORE-03c · backend/app/services/research_review.py, migration 046 and frontend/src/components/research/ReviewCorrection.tsx connect a returned review to the same reviewer through a new private graph version. Keep every pin, the original extraction, the exact passage and the prior decision. Record the owner's proposed wording against each selected conflict. The reviewer can return it again or explicitly accept that version for drafting. Show it on the reviewed hyperrelation and above the private card editor.
  - Constraints · This interpretation belongs to the private review. It does not update public relations, weights, shared summaries or generic exports. Require a current returned revision and an unchanged evidence boundary. No automatic transfer of a decision to a later submission, no clinical endorsement and no deployment.
  - Verification · Both branches passed 24 targeted backend and 70 targeted frontend tests. Ruff, TypeScript, targeted ESLint and the demonstrator build passed. Replayed migrations on disposable PostgreSQL 16 including the extension branch merge. Tested two accounts in local Chrome with three public acupuncture findings, the sleep correction, earlier decision, private hypergraph, acceptance and draft editor at 320, 390, 820 and 1366 px across French light and English dark layouts.
- [x] ALG-CORE-04 · In frontend/src/components/research/RelationGraph.tsx and SavedGraphs.tsx, inspect references shared by two publications and keep a private research question with its original pair of findings. See docs/architecture/RESEARCH_QUESTIONS.md.
  - Scope · Four indexed JATS bibliographies. Count unambiguous DOI or PMID matches separately from inclusion tables. Jin and Valera-Calero share 19 references. Karatay is listed as 47 in the latter bibliography but its table points to 46. Flag this conflict and leave outcome attribution open.
  - Storage · backend/app/services/research_question.py checks graph ownership, versions, shared participant and source anchors. Retain the original evidence on rewording or changed sources. Keep hypotheses out of shared reviews, exports and computations.
  - Verified locally · 26 backend tests per branch and migration checks on both branches. 76 targeted UI tests across runs on the research branch, TypeScript, Vite build and a Chrome round trip with isolated PostgreSQL. Checked French mobile, narrow phone, tablet and English dark desktop. No public deployment or human validation.
- [x] ALG-CORE-03 · The private research-to-editorial path is connected through frontend/src/components/research/Reviews.tsx. ALG-CORE-03a and 03b cover two independent decisions on specific versions. No validated clinical guidance is displayed.
- [x] ALG-14 · [Evaluate scoped statistics](docs/architecture/PAIN_STATISTICS.md) with the same validator on 16 new publications. Protocol 6dc75c5, maps cd8c924 and reference db94a45.
  - Development only · 30/30 exact proposals with ten explicit confidence intervals. Twelve conflicting SE/SD observations remain held. No new eligible cell used that exact combined format.
  - New cases · 109 reference pairs from ten papers. Automatic and Codex selections located 26 and 72 respectively. Both proposed the same 22. Post-test range review flags 16 from Tu, leaving six from Lee without that specific warning. No validation or clinical use.
  - Verified · 142 targeted tests, Ruff, replay of both runs and mobile report across 16 articles at 320, 390 and 820 px. No paid model request, database write or deployment. Same-session reference only.
- [x] ALG-13 · [Test source-bound table maps](docs/architecture/PAIN_TABLE_MAPS.md) on twelve new publications. Reader c47cae4, maps 98bbe92 and reference 6860120 locked separately.
  - Five eligible articles, 30 printed pairs. Numeric pairs found including holds increased from 16 to 20. Exact candidates with matching group and visit increased from 0 to 3, all at baseline. No follow-up candidate passed. No claim of independent validation.
  - 126 targeted tests passed. Ruff and local French report at 320, 390 and 820 px checked. No paid API request, inference write or deployment.
- [x] ALG-12 · Separate analysis groups and time points in the offline JATS audit. [Protocol and results](docs/architecture/PAIN_GROUPS.md).
  - Shoulder development replay · 20/26 with rules, 22/26 with original spans, 26/26 including 14 follow-ups with an additional source link. All 17 aggregates held with membership links. Six possible repeats retained.
  - Prospective lock bb3e4a2 · Four new knee articles. Only Jun contained eligible pairs. Both readers proposed 0/12. Two held and ten missed. Grouped mode captured two visit labels and zero group identities. No tuning on this set.
  - Verification · 103 targeted tests passed, Ruff clean and mobile report checked at 320, 390 and 820 px. No paid API request, graph update or deployment. Provisional same-session references only.
- [x] ALG-11 · Evaluate source-bound context extraction and conflict handling offline. See [protocol and results](docs/architecture/PAIN_CONTEXT_REVIEW.md).
  - Frozen 71b0001 on four new trials proposed 0/16 eligible pairs vs 6/16 for ALG-10. Diagnostic replay after corrections reached 16/16 on the same material, six with complete review context.
  - Second lock ae7ecba on three further trials proposed 4/26 vs 6/26 for ALG-10. Rules alone and rules with accepted Codex spans tied. Four of eight spans failed. All readers missed all 14 post-baseline values and proposed 17 aggregates outside scope. No comparisons authorized. Same-session reference only.
  - Validation · 88 targeted tests, Ruff, replay against the original XML and a local French report at 320, 390 and 820 px. No paid API request, inference write or deployment.
- [x] ALG-09 · Benchmark unseen acupuncture trials with a single frozen table extractor.
  - Scope and plan · Use structured open-access article tables (JATS XML) offline in backend/scripts. Select original randomized trials by metadata before inspecting tables, prioritizing fibromyalgia and adding other pain indications. Freeze the same rules using synthetic tests before reading held-out tables. Score pain observations by exact source, row, column, mean and SD against separately read source cells. Count failures, coverage and ambiguous contexts. Risks include inaccessible articles, ambiguous measures, non-SD spreads, multi-level headers and selection bias. No patient data, catalogue writes, inference or public API changes.
  - Results · Frozen at 0016829 before retrieval. See docs/architecture/PAIN_TABLE_BENCHMARK.md and backend/tests/fixtures/alg09. Five exact pairs among 25 explicitly eligible printed pairs, including one of 12 after baseline. Five more are outside the strict reference. Only two papers produced candidates. No numerical mismatches among submitted candidates. No human adjudication. This is insufficient for automatic promotion.
  - Validation · 46 tests passed. Confirmed 30 reference pairs at source coordinates, reproduced identical table outputs with all eight Europe PMC XML files and checked the local French report on 320, 390 and 820 px screens. No public deployment or change to the original two adapters.
- [x] ALG-10 · Compare a second frozen reader against ALG-09 on regression and fresh JATS sources.
  - Plan · Keep the original reader unchanged. Extend layout and dispersion checks offline in backend/scripts. Test anonymized edge cases and the existing eight articles. Lock the new code and article list before inspecting fresh trials. Independently transcribe reference values before opening predictions. Score exact locations and numbers, unsupported outputs, holds and context separately. Pilot source-bound AI annotations without paid calls. Risks include mixed dispersion, misleading groups, repeated visits and unrecognized structures. No public promotion, database writes or clinical interpretation.
  - Results · docs/architecture/PAIN_TABLE_GENERALIZATION.md. ALG-09 versus ALG-10 on the first new set: 10/27 versus 8/27. The reference gained two verified pairs after both readers exposed a transcription omission. A regression in section inheritance was fixed. Replay is 27/27 and does not count as a blind score. Second lock on four additional articles: 12/20 for both readers. Eight further correct pairs held alongside two out-of-scope values. No treatment assignments or extraction results entered the catalogue.
  - Verification · Archived both runs in backend/tests/fixtures/alg10. 68 tests, lint, exact-address checks, three source-bound proposal checks and local mobile/tablet report at 320, 390 and 820 px. No paid calls, public deployment or human adjudication. The AI exercise verifies span existence only.
- [x] ALG-10a · backend/scripts/benchmark_pain_tables.py:141 skips tables outside the body. Enumerate main article floats once, exclude sub-articles and detect duplicates. Keep ALG-09 frozen for comparison.
- [x] ALG-10b · backend/scripts/benchmark_pain_tables.py:96 misses values with footnote references and split columns. Preserve note targets separately and require explicit aligned mean and SD headers.
- [x] ALG-10c · backend/scripts/benchmark_pain_tables.py:84 fails to inherit some scale headers and carries unrelated labels between sections. Scope row headings to a bounded block and require explicit instrument, arm, time, unit and statistical meaning before use.
- [x] ALG-10d · backend/scripts/benchmark_pain_tables.py:101 cannot distinguish every non-pain VAS or change score and lacks a review queue for mixed summaries. Test exclusions, route ambiguity to review and evaluate the next frozen reader on fresh sources.
- [x] ALG-11a · backend/scripts/audit_pain_context.py:122 separates explicit mixed notation and retains unresolved dispersion for review. Both frozen inputs preserved. Tested on new trials.
- [x] ALG-11b · backend/scripts/audit_pain_context.py:147 separates general health ratings and holds unlinked pain scales in the offline audit. Other outcomes remain excluded with coordinates.
- [x] ALG-11c · backend/scripts/audit_pain_context.py:164 retains competing mappings and visit passages, blocks comparisons and tests against prospectively recorded reference cells. Independent semantic adjudication remains open below.
- [x] ALG-12a · backend/scripts/read_pain_tables.py:196 admitted 17 aggregates as arm candidates. Classify randomized arms, whole cohorts, factorial marginal groups and analysis populations separately. Keep overlapping memberships traceable and block independent counting.
- [x] ALG-12b · backend/scripts/read_pain_tables.py:166 loses scale headings on numeric visits and :191 rejects absolute measurements in mixed change tables. Scope units, visits and contrasts to local axes and verify the 14 missed follow-up observations.
- [x] ALG-12c · backend/scripts/audit_pain_context.py:111 rejects punctuation before sample sizes and :185 misses a longer explicit pain link. Test bounded normalization with conflicting and negated counterexamples. Retain every rejected span and reason.
- [x] ALG-12d · backend/tests/test_pain_context_runs.py:12 checks archived scores against same-session references. Freeze a separate evaluation with unseen papers, score analysis population and visit accuracy independently of numeric accuracy, and track independent adjudication separately when available.
- [x] ALG-13a · backend/scripts/pain_groups.py:22 reads only the first header tier. Identify arm and visit axes in either orientation, preserve all tiers and allow missing sample sizes without inferring counts.
- [x] ALG-13b · backend/scripts/read_pain_tables.py:115 misses ten observations when a caption names the scale and the methods name its outcome. Test source-anchored links before filtering with competing ratings and negative controls.
- [x] ALG-13c · backend/scripts/pain_groups.py:75 cannot flag identical pairs across different visits and group aliases. Preserve both original labels and source anchors, flag possible time conflicts and forbid automatic merging.
- [x] ALG-13d · backend/tests/test_pain_group_runs.py:31 covers one eligible knee paper. Freeze a larger independent set with several eligible trials and track external adjudication separately when reviewers become available.
- [x] ALG-14a · backend/scripts/map_pain_tables.py:159 rejects ten eligible mean and SD pairs with appended intervals. Parse all fields only under an explicit matching header, preserve units and interval level, and reject ambiguous multi-estimate cells.
- [x] ALG-14b · backend/scripts/map_pain_tables.py:205 over-applies uncertainty from unrelated columns and misses separated statistical notes. Bind dispersion to headings and linked blocks, retain genuine SE versus SD conflicts and verify negative examples.
- [x] ALG-14c · backend/scripts/map_pain_tables.py:133 misses baseline at the end of captions and backend/scripts/pain_groups.py:7 misses attached sample-size suffixes. Test bounded label parsing and conflicting dates. Keep original labels and source anchors.
- [x] ALG-14d · backend/scripts/map_pain_tables.py:199 cannot connect a scale legend to a local pain row. Require matching ranges and outcomes with competing-scale counterexamples. At :220 distinguish label agreement from population acceptance in evaluation.
- [x] ALG-14e · backend/tests/test_pain_map_runs.py:15 has only same-session references and no successful follow-up. Freeze a separate unseen corpus, compare with identical downstream rules to isolate mapping effects, and track independent adjudication when available.
- [ ] ALG-15a · backend/scripts/review_pain_statistics.py:20 flags conflicting scale bounds only after scoring. Link definitions to the specific outcome and analysis, retain alternative bounds and hold affected comparisons before review. Verify against separate instruments and adjusted means.
- [ ] ALG-15b · backend/scripts/pain_statistics.py:97 misses abbreviated hours, embedded instrument/time labels, event anchors and numeric week axes. Preserve time origin, handle pre/post spacing and test baseline versus minute zero. At :93 separate arm names from statistical headings.
- [ ] ALG-15c · backend/scripts/map_pain_tables.py:228 omits the adjacent SD header from the proof. Carry both coordinate headings, validate aligned parenthesized spreads and bound comparison notes to their actual columns.
- [ ] ALG-15d · backend/scripts/select_pain_maps.py:49 misses body-row group banners. At backend/scripts/map_pain_tables.py:163 distinguish per-visit denominators and mixed descriptive summaries. Keep separate values, labels and note provenance.
- [ ] ALG-15e · backend/tests/test_pain_statistics_runs.py:15 has only development coverage for appended CIs. Freeze a new evaluation containing this layout and record independent review when available.
- [x] ALG-08 · Extract trial observations independently from the published pain tables and compare them with the versioned catalogue.
  - Plan · Use the two original reports, keep PDFs and page text outside Git, and parse without catalogue values. Map arm, visit and instrument explicitly. Reject ambiguous shapes, preserve missing data and discrepancies, and keep candidates out of inference. Test real documents, malformed inputs, altered values, API and bilingual mobile UI before and after the backed-up deployment. No credentials, external model calls, patient data or database writes.
  - Replan · Browser checks caught a transparent finding picker intercepting clicks after changing B. Limit the fix to the picker lifecycle in frontend/src/components/research/PublicationComparison.tsx. Remove it on selection or dismissal and verify repeated switches, Escape, focus restoration and navigation before publishing.
  - Implementation · backend/scripts/extract_trial_tables.py reads selected layouts without access to the catalogue. See docs/architecture/TRIAL_OBSERVATIONS.md for reproduction and input hashes in backend/data/trial_table_candidates.json. Trial explanations compare the parsed values with the current transcription. The optional disclosure in PrimaryReportButton shows all arms and visits, exact discrepancies, missing values and provenance without changing calculations.
  - Scope · Karatay Table 1, VAS, from the Gazi PDF (12 pairs). Martin Table 3, FIQ pain only, from the indexed table text after direct PDF retrieval failed (8 pairs). Both match revision 1. This checks transcription in two specific layouts, not extraction accuracy across articles, study validity or treatment effectiveness. No automatic approval, human verification, database migration or inference change.
  - Validation · 46 backend and 72 frontend tests passed plus lint and type checks. Repeated extraction produced byte-identical JSON. A local-only missing mean and 0.001 SD discrepancy were both visible. Fixed the picker by unmounting on close and keeping the trigger identity by side. Verified rapid switching, Escape, keyboard focus, per-cell checks, visit selection and navigation in Chrome at 390, 820 and 1366 px, French and English, light and dark, before and after deployment.
  - Deployment · algiagraph.com demo-20261224-100319 at 558bfaa. No active jobs. Verified backup, unchanged 035_entity_outcome_domains schema, healthy services and identical local and public responses for both PMIDs.
- [x] ALG-07 · Generalize the original-trial checks into a typed knowledge model and a read-only explanation service.
  - Plan · Move published observations out of the comparison component. Model original reports, arms, outcomes, instrument, visit anchors, figure rows and calculation assumptions separately. Use the existing two source-checked trials, including additional follow-up visits, without database writes, inference changes or automatic validation. Prevent cross-arm and cross-visit reuse. Validate the real source records, incomplete and inconsistent data, endpoint, bilingual UI and selection continuity before and after a backed-up deployment.
  - Architecture · See docs/architecture/TRIAL_OBSERVATIONS.md. Pydantic validates versioned trial records in backend/data/trial_observations.json. GET /api/explain/trials/{pmid} returns source facts and separate deterministic checks. The browser requests the selected original on demand and binds a single compatible contrast to the two plotted rows. Removed frontend effect calculations. Unindexed data and request failure have different states.
  - Scope · Two transcribed primary reports, three review duration subgroups in the existing comparison and one paired scope with numeric checks. Karatay Table 1 adds the third group and three-month visit. Martin Table 3 adds seven months. Late visits are descriptive, with no transfer of review weights or SDs. The model supports continuous group outcomes with month offsets, analysis-group sizes and two-arm checks. No automated extraction, per-visit denominators, cohort deduplication, expert approval, database migration or consensus change.
  - Validation · 25 backend tests and 72 frontend tests passed. Checked type safety, lint, packaging, bilingual layouts at 390, 820 and 1366 px, switching visits, excluded arm visibility, links and return. Verified the deployed endpoint matches the tested service output.
  - Deployment · algiagraph.com demo-20261223-232304, commit 7d29524. Checked the pre-update backup, unchanged 035_entity_outcome_domains schema revision, browser bundle and healthy services.
- [x] ALG-06 · Check possible common trial contributions against the original Karatay and Martin reports.
  - Plan · Inspect original arm assignments, timing and pain tables, then link the evidence in the existing researcher comparison. Separate reported facts, arithmetic checks and unresolved attribution. Test stale selections, different endpoints, source links, mobile layouts and a backed-up UI-only update. No change to consensus, extractions or clinical advice.
  - Interaction · In the Jin 3A / Ye S2 (2–4 treatment weeks) comparison, expand Martin or Karatay and open the original trial check. PrimaryReportButton shows initial, end or one-month means and their differences, the controls, the citation and the arithmetic. Changing visits does not change the underlying findings. A missing source, row, matching DOI/PMID or arm count suppresses this check.
  - Scope · primaryReport.ts records selected rounded inputs from Karatay et al. (10.1093/pm/pnx263), Table 1, p. 620, VAS, acupuncture vs penetrating sham, and Martin et al. (10.4065/81.6.749), Table 3, p. 755, FIQ pain, electroacupuncture vs non-penetrating control. Martin reports baseline adjustment. Group sizes may not equal visit-specific counts. The third, non-penetrating Karatay arm and Martin’s MPI and total FIQ are not used. Original links resolve via DOI and publisher access may vary.
  - Numerical check · At one month after treatment the arm differences from baseline match the changes printed in Jin Figure 3A. With the change SDs printed there and the approximate Hedges correction, the calculated SMDs round to −1.25 and −0.40 respectively. Cohen’s d on the one-month means and SDs rounds to −1.07 and −0.51 as in Ye S2. At treatment end it rounds to −0.88 and −0.28. Do not reuse the change SDs for that visit. See https://pmc.ncbi.nlm.nih.gov/articles/PMC6916299/ for the correction. Agreement after rounding does not prove extraction choices or resolve the discrepancy with Jin’s Table 1 follow-up schedule for Karatay. No pooling, attribution override or human validation.
  - Validation · TypeScript, focused lint and 71 frontend tests passed. Checked both trials, changing visits, source links, close and return, other subgroups and missing data in Chrome at 390, 820 and 1366 px, French and English.
  - Deployment · algiagraph.com demo-20261223-230057, commit 50cc13e. Confirmed web bundle, pre-deployment backup, unchanged database revision 035_entity_outcome_domains and healthy services.
- [x] ALG-05 · Identify contributions to specific pain estimates in the research comparison.
  - Plan · Verify the selected pain findings against original forest plots and tables. Bind only exact, attributable estimates. Keep review-level citations distinct, expose missing rows and incompatible measures, and avoid recalculation. Test provenance, switching and unavailable data, then verify the mobile and desktop workflow before and after the backed-up UI update.
  - Interaction · PublicationComparison keeps both selected observations and panel=contributions in the URL. TrialContributions distinguishes entire reviews from selected findings. contributions.ts only binds published plots on matching source PMID, roles, outcome, comparator, timing, subgroup and statistical text. Changes to recorded fields can leave an estimate unlinked. This small, versioned transcription is not a general forest plot parser or a change to inference.
  - Sources · Jin et al. (10.2147/JPR.S568235), p. 8, Fig 3A, Table 1 controls. The review includes 773 people. The authors report 718 for short-term pain, while the 16 plotted arm pairs total 703. The lower confidence bound is −1.02 in text and −1.03 in the plot. Preserve both discrepancies, without correcting or pooling. Targino is in 3B only for pain. Wang et al. (10.3389/fneur.2026.1869198), Fig 7, reports a network contrast with no trial weights in that figure. Do not assign the pairwise Fig 3 weights to it.
  - Attribution · Ye et al. (10.3389/fmed.2025.1710642), supplementary file 61456015, p. 3, Fig S2. Retain the 13 rows in their published duration groups and weights as percentages of the entire plot. Keep Table 1 counts separate. Author/year links are provisional even when both bibliographies share a PMID. Leave uncertain year matches unlinked. Gong is shown at 2–4 weeks in S2 and the possible Table 1 match states 8 weeks. These are documentary checks only, without human validation.
  - Validation · TypeScript, targeted lint and 68 frontend tests passed. Verified direct selection, scoped links, changes of subgroup and source, unindexed cases, reload and return on the real public data in Chrome at 390, 820 and 1366 px, French and English.
  - Deployment · algiagraph.com demo-20261223-222908, commit 6d79fba. Confirmed web bundle, pre-deployment backup, unchanged database revision 035_entity_outcome_domains and healthy services.
- [x] ALG-04 · Trace shared primary reports across acupuncture reviews.
  - Plan · Compare identifiers from explicit inclusion tables in the current research view. Preserve each locator, surface conflicting citations and incomplete coverage, and distinguish report overlap from shared patients or contributions to an estimate. Verify against original publications, test identifier matching and gaps, then check mobile and desktop on the public data before and after the backed-up frontend update.
  - Interaction · PublicationComparison keeps both selected findings and panel=studies in the research URL. ReviewOverlap links the primary publication and both inclusion tables. reportMatches compares whole reviews by PMID or DOI. A matching first author surname, publication year, journal, volume and first page is only a candidate. Conflicting IDs stay uncounted. No change to weights, voting, inference, schema or practitioner advice.
  - Scope · frontend/scripts/index_review_tables.py regenerates reviewTables.json from the cited JATS XML files. This is a versioned bibliographic index of three reviews, not a live feed. Jin (41919066) lists 17 distinct references, Wang (42620831) 26 and Zhengfeng Ye (41625751) 16. Ye cites reference 18 twice in Table 1 and does not list 26 there. Do not infer the missing row. Jin and Wang share three identified reports. Ye and Wang share one, with three additional candidates. Report identity does not establish cohort identity or membership of an outcome subgroup. Unindexed comparisons remain undetermined.
  - Validation · Rebuilt the index from the open full texts. TypeScript, focused lint and 64 tests across 11 frontend suites passed. Rechecked the final bilingual copy and comparison flow in Chrome with real public data at 390, 820 and 1366 px, including source return, selection changes, identifier links, reload and unknown coverage. No human validation.
  - Deployment · algiagraph.com demo-20261223-221211, commit 2d40087. Verified the tested web bundle, backup, unchanged database revision 035_entity_outcome_domains and healthy services.
- [x] ALG-03 · Compare two identified publication findings within the same computed group. Show population, comparator, outcome, time and statistics from each extraction with direct evidence links and an editable selection. Keep the comparison readable on small screens in both languages.
  - Plan · Use the existing membership checks, source chain and relation fields only. Keep the original text, label incomplete fields, and distinguish direction from effect size and neutral findings from opposition. Do not rank studies, pool estimates, infer equivalence or assign causes. Exercise duplicate sources, changed pairs, context-only records, missing fields, scope changes, direct links and browser return. Verify on the public corpus before and after the standard backed-up UI deployment.
  - Interaction · ResearchEvidence opens PublicationComparison. A and B select individual findings from different publication IDs. Keep A when possible and propose the first different direction in the existing group order. A neutral extraction may be offered alongside a supporting result. This is not a classification of the paper or a new consensus. The URL keeps both findings and the selected tab, and either source or extraction leads back to the same pair.
  - Interpretation · comparison.ts reads only that relation’s scope, linked roles and evidence context. Use the role target if the extraction lacks a precise outcome measure. Preserve original free text and label missing fields. Flag explicit MD versus SMD differences. Do not infer measure equivalence, study independence, causes or clinical advice. This first version compares within one group at a time.
  - Validation · The isolated build passed TypeScript, targeted lint and 59 tests across ten frontend suites. Checked the public acupuncture data on French mobile (390 px), English tablet (820 px) and French desktop (1366 px). Compared Jin and Wang on pain, changed publication and comparator, checked the two Ye papers on sleep, followed original records, reloaded and checked invalid selection handling. This is a technical and documentary check, not human validation.
  - Deployment · algiagraph.com demo-20261223-215410, commit e73cdfe. Confirmed the tested public bundle, pre-deployment backup, unchanged database revision 035_entity_outcome_domains and healthy services.
- [x] ALG-02 · Follow an extraction into the publication and back to the same selection. Use the actual relation ID and source ID. Separate extracted assertions, recorded notes and publication links in both languages. Avoid inferring quotations, full-text availability or human review from metadata.
  - Plan · Reuse the public frontend and its existing API only. Show available comparator, sample and statistic with each selected result. Keep audit metadata accessible. Test missing and mismatched data, anonymous and authenticated views, nested links, browser navigation and responsive presentation. Check the live revision and active jobs before publication, retain the database backup and verify public reads after restart.
  - Implementation · ResearchEvidence, RelationDetailView and SourceDetailView share the extracted wording and identifiers. Source records count assertion_text only. Notes remain separate. The return action restores the search, context, disagreement filter, claim, layer and selected relation within the same tab. Direct record links without navigation state remain standalone. A publication link may lead to a bibliographic record only. Neither quotations nor missing statistics are reconstructed.
  - Validation · 23 December 2026. After local Vitest worker timeouts on a saturated machine, the isolated frontend builder passed all 55 tests across nine suites, TypeScript, targeted ESLint and the production build. Verified both directions of the acupuncture journey against public data on 390 px French light and 1366 px French dark screens, including exact agreement of the assertion and statistic fields across records. The English 820 px tablet check preserved the disagreement filter after both records. This verifies presentation and linkage only. Scientific and human validation remain outstanding.
  - Deployment · algiagraph.com demo-20261223-213658, commit ebb4c8b. Matched the served bundle to the tested build, verified the backup, unchanged revision 035_entity_outcome_domains and three healthy services. No backend changes.
- [x] ALG-01 · Build one research journey from real entities to computed claims, extracted relations and their source documents. Use the existing API, application shell and EN/FR components. No prepared findings, new schema, inference changes or simulated decisions. Preserve authenticated tools and the graph.
  - Plan · Start from the deployed 630bdfe. Verify real response shapes, query selection and membership, audit stale or incomplete links, and test the compiled site on desktop and phone against public reads. Check that the release changes no backend or migration files. Publish a pinned commit with the existing backup, health checks and rollback path. Risks are accidental inclusion of unrelated work, stale comparisons, confusion between computed and validated results, and interruption of active jobs.
  - Live follow-up · A neutral review can differ from the pooled direction without opposing it. Distinguish findings, review direction and disagreement after pooling, avoid implying unanimity for a single vote, and restore the selected relation when leaving the calculation. Check unit and real browser journeys before republishing.
  - Record pages · Anonymous visitors could see mutation controls in SourceDetailView and RelationDetailView even though the API requires authentication. Hide curation and extraction controls on those pages for visitors, keep the signed-in tools, and preserve the selected finding when returning from either record. Exercise both session states in tests and read-only navigation in the browser.
  - Implementation · HomeView and components/research use the live entities, suggestions, relation, inference and explanation APIs. The acupuncture link sets two search parameters only. Resolve contributions by exact relation and source IDs, fail closed for outdated membership, and keep both direction counts and pooled review differences visible. ClaimDetailView distinguishes one pooled vote from agreement and returns to the selected evidence. EN/FR status is shared across the shell.
  - Scope · These are unvalidated research data. The site does not simulate review, provide clinical advice, certify extraction accuracy or verify the contents of linked publications. No prototype fixtures, new migrations, paid model calls or changes to inference were included. The separate offline prototype is not a public data source.
  - Validation · 23 December 2026. Passed 51 tests across eight frontend suites, type checking, targeted lint and the production build. Vite still warns about two large JavaScript bundles. In browser checks against the public corpus, a French mobile and desktop reader could open a claim, move between relation and source, inspect the calculation, open each record and return with the same selection. The English tablet disagreement filter narrowed the acupuncture / fibromyalgia results from 29 to 2 during verification. These counts change with the corpus.
  - Deployment · algiagraph.com demo-20261223-204200 at e78bbdb, based solely on the public 630bdfe plus frontend changes. Checked the pre-deployment database backup, unchanged schema 035_entity_outcome_domains, health of all three services, and the public frontend and entity API. A probe returned HTTP 502 during the first restart. Subsequent public health checks passed. No development branch was merged.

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

# A practitioner reading of the evidence graph

Design specification for ALG-CORE-08. These are worked examples for design review. No clinical sign-off, change to inference, storage, permissions, production readers or import support is implied. See [reviewed reuse](REVIEWED_REUSE.md) and [the live plan](../../TODO.md).

## One question, multiple readings

Start with a professional question and a scope. Show the attributed answer, the material condition or limit and a useful next action. Give the shortest accurate explanation of unfamiliar terms in place. Keep issuer, jurisdiction, edition and local review status visible. Link each assertion directly to the passage or its exact locator. Always disclose abstract-only coverage. No patient data, triage, individual scoring or personalized instructions.

## January physician examples

Open `/?mode=physician` to explore **Diagnostiquer**, **Traiter**, **Orienter** and **Suivre**. The first exercise varies the final answer in a fictional FiRST example. The backend calculates the score and withholds it for incomplete responses. Every example is an unvalidated AI draft. Links carry the selected option and a digest covering the text in both languages and the cited editions. An obsolete link asks the reader to select the current example.

The public endpoint `GET /api/physician/examples` serves only the examples in [physician_examples.py](../../backend/app/services/physician_examples.py). The acupuncture link continues into the existing evidence reader. Private reviews and their decisions stay separate.

The bilingual guide at [About → Physician space](/about/physician) links directly to the four current examples and the authenticated preparation screen. In **Traiter** and **Suivre**, expand the comparison to read other options or visits without losing the selected branch. The [HAS guideline](https://www.has-sante.fr/upload/docs/application/pdf/2025-07/fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=13) distinguishes coordination (R.23), timing (R.25), shared criteria (R.27) and medication review (p. 15).

In **Orienter**, open **Comment cette fiche a été construite ?**. The excerpt is one field from the first Sol response in the 23 December KW-11 calibration, identified by its raw output digest. The original model cited the same passage for the options and their supposed exclusivity. The later check returned `missing_separate_evidence` on all six original readings of [page 6](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6). The corrected wording for the selected destination remains a proposal. This historical example is independent of new generations. Only the public excerpt and provenance travel with the example.

From `backend/`, run `python -m scripts.prepare_physician referral PATH_TO_PDF` to check the pinned HAS document locally. Use `diagnosis`, `treatment` or `followup` with the adult fibromyalgia guideline. Adding `--generate` sends the selected pages and example to the configured model and may incur costs. Save stdout to a new file under `.temp/` for the run, model, input revision, prompt digest and original proposal.

Each successful record includes a private `citations` list keyed by option ID. Verify the PDF digest, open the linked page and compare `page[start:end]` to the stored quote after collapsing whitespace to single spaces. Pages start at one. Character offsets start at zero and exclude the end. A missing option, unassigned page, missing or ambiguous quote holds the whole example and returns a nonzero exit. A short quote may support only part of an answer. Inspect the surrounding passage and keep scenario facts separate from HAS guidance. The command never publishes or approves a revision.

## Start with HAS guidance

In **Préparer → Recommandations HAS**, choose an imported edition, then search by number (for example **25**, **R.25** or **Point 8**) or keyword. Open the selected passages and follow the PDF links to check the surrounding text. Ask a question without personal data and select **Préparer avec l’IA**. The model receives only the question and up to eight selected passages with their locations and context. Each accepted sentence links to the PDF page and the source relation. Check the original wording, conditions and limits before reuse.

The last draft for this publication reopens for its author without a model call. It remains private until the author chooses **Publier dans l’espace médecin**, selects **Diagnostiquer**, **Traiter**, **Orienter** or **Suivre**, and confirms. Check the question, wording, limits and excerpts for personal information before making them public. Only that exact generation and its citations become readable. The recommendations remain background material outside study votes. A change to the source revision, indexed evidence or published content hides the card.

Under **Préparer → Mes fiches HAS publiées et à corriger**, the author can withdraw the publication or optionally enter another verified account's reviewer code. The reviewer finds it in **Relire**. An independent administrator checks the reviewer's identity and expertise for that version in **Relire**, records a private reference and an expiry. Only the assigned reviewer's personal confirmation of the published wording and linked passages lifts the AI warning. Readers see a dated statement about this check. Clinical validation remains outside the platform.

Expiry, revocation or deactivation of the reviewer restores the warning on the next read. A correction request withdraws that publication and requires a new draft. An author withdrawal ends the public link. Publishing again after an author withdrawal starts with a new link and no inherited approval.

The index covers the 114 recommendations on adult fibromyalgia and the 10 key points in the chronic pain pathway. To rebuild it from the local import bundle, run `python -m scripts.index_has_passages PATH_TO_BUNDLE` from `backend/`. The directory contains `guidance.json`, `fm.bin` and `par.bin`. The script checks the pinned PDF hashes and the exact passage on each whitespace-normalized page. The repository index stores positions and hashes without the passage text.

## Start with a publication

Open **Préparer** and search for a title, or open a confirmed publication and select **Préparer une fiche à partir d’une publication**. The preview counts checked passages, document matches, PubMed abstract matches and unlocated findings separately. Only confirmed findings enter a graph. A conflict with an original passage stops preparation.

For a new PubMed article, enter one PMID and confirm import into the corpus. If the imported abstract has no confirmed findings, **Extraire les résultats avec l’IA** sends only that abstract to the configured provider.

For an existing publication without a document, choose a text-based PDF or TXT file and confirm the attachment to the shared source. Use the original publication only. Exclude working notes and personal data. Uploads are limited to 10 MB. The platform retains up to 50,000 extracted characters. Check the truncation warning. Scans require text extraction before upload. Existing PDF, TXT and web text can be used directly. When there are no usable results, **Extraire les résultats avec l’IA** sends the stored text for extraction. The review queue retains the model output. Preparation offers only findings with a unique quotation of 55–500 characters. Document matching tolerates whitespace changes and preserves the original excerpt.

Review the suggested links and quotations, then choose **Enregistrer dans le graphe** to add the selected findings to the shared corpus. The server rechecks the source revision, pending extraction and quotation before saving. The screen refreshes the eligible findings for the question. Confirming an extraction does not validate the private card or publish it to physicians.

Expand **Voir le passage d’origine** in a draft. Compare the model’s quotation with the full matched passage. For a PDF, TXT or web source, the displayed range counts characters from 1 in the stored text. The SHA-256 covers this text. PDF page numbers and a hash of the uploaded file are unavailable. For an indexed PMC article, the link targets the article block. The range is relative to the indexed paragraph, table row or caption and the digest identifies the indexed document. Only the exact indexed excerpt qualifies, even when the working transcription contains additional commentary. Source and relation revision IDs link the draft to its graph selection. A change to the evidence invalidates reuse of the run.

The suggested topic groups as many eligible results from the publication as possible. Choose a narrower topic when needed. Enter a question and select **Préparer avec l’IA** to create a private graph and its draft in one action. Each proposed sentence, condition or alternative links to its evidence. Check the original wording before reuse. A provider outage or changed source leaves no empty dossier. A response with an invalid quotation stays in the private journal for inspection and cannot fill the card.

## Prepare from a saved graph

1. Sign in, open **Préparer** and select a saved graph. Use up to eight confirmed findings. Any automatic document or abstract match keeps the proposal private. The existing card editor accepts AI proposals based entirely on checked publication passages. A missing excerpt or an extraction that conflicts with the original stops generation. Other results outside the selection are counted and stay available in the evidence reader.
2. Enter a documentary question and choose **Préparer avec l’IA**. The configured provider receives the question, language and selected excerpts with their source type, location, direction and any context notes. Keep personal data out of the question. Opening the dossier again retrieves the latest run without another model call.
3. Check the proposed entry, sentences and limits. Expand **Voir la source** to compare the quote with the matched passage or locate its exact revision in the hypergraph. New drafts show the original passage separately from **Note de contexte du graphe**. For a table cell, verify the comparator and scale against the original headings. Several outcomes from one source need distinct quotations. A quote shared by different selected excerpts of that source blocks the proposal. Matching text alone cannot establish that the interpretation is sound.
4. After the existing evidence clearance, use **Remplir les champs avec ce brouillon** in the editor. Edits create private revisions linked to the original run. Neither generation nor a review decision publishes the card.
5. Expand the attribution on a saved version to see its model, run and the fields that differ from that run’s proposal. Returning a field to its original value removes it from this list. The assigned reviewer sees this comparison only for submitted versions. The original private proposal stays with the author. A match says nothing about the accuracy of the text.

The authenticated `GET` and `POST` routes under `/api/research-graphs/{id}/versions/{number}/preparation` require [migration 054](../architecture/DATABASE_SCHEMA.md#private-physician-preparations-054). The public physician examples are separate.

## Publish a version in the physician space

1. Save a card on a cleared graph selection. Select **Publier dans l’espace médecin**. Check the question, context, wording, limits and sources for public disclosure. The proposed entry comes from the attached AI run when available. Choose **Diagnostiquer**, **Traiter**, **Orienter** or **Suivre**, then confirm the numbered version. Readers can open it without signing in.
2. To request an optional check of the text, choose **Soumettre le texte**. The assigned reviewer can request changes. Approval requires a current verification for this reviewer, subject and submitted version. The reviewer must give a reason and may also explicitly attest to personally checking the wording and sources.
3. AI versions display **Contenu généré par IA et non validé par un humain.** until both verification and personal confirmation are present. The public page shows the current wording, model when applicable, publication date, evidence links and limits. It hides the private graph name, review question, reviewer identities, verification details, notes and reasons. Source links open the relevant relation. Missing excerpts and omitted results remain visible. Clinical validation remains outside this workflow.
4. Saving an edit leaves the previous publication unchanged. Publishing the replacement gives it a new link and an independent validation state. A correction request removes the affected publication. The author can also withdraw it explicitly. An obsolete link cannot substitute a different card. Evidence drift hides the publication until the selection is reviewed again.

The public reader uses `GET /api/physician/publications?entry=treatment` for one entry or `GET /api/physician/publications?topic=<entity UUID>` for one subject. Both queries run the same publication and evidence checks. When a second concept is selected, the reader only links cards whose cited relations all occur in that context. The question and version lead to the exact publication. Topic pairs for worked examples come from the example itself. Older links in either order remain usable, while a changed edition requires a new selection.

The existing signed-in card commands handle publication and withdrawal. The combined reader uses [migration 059](../architecture/DATABASE_SCHEMA.md#joining-correction-history-and-reviewer-checks-059) including [reviewer verification](../architecture/DATABASE_SCHEMA.md#reviewer-verification-for-a-submitted-text-058). No DoloClic data transfer occurs.

## Verify a reviewer

1. In **Relire**, open the submitted text. Provide the reviewer account ID, topic ID and text version ID to the person checking qualifications. Agree the exact scope with them through the organization's private process. The admin screen does not grant access to the text.
2. An active, verified administrator other than the author or reviewer independently checks the person's identity and documentary evidence of expertise for that scope. In **Administration**, find the reviewer and open **Habilitation à la relecture**. Enter the topic and text version IDs, the private reference to that evidence and its expiry in local time. Keep personal documents and patient data outside this form. Confirm the check and save. No external credential registry is queried.
3. Refresh the review. The verified reviewer can now approve this wording. A request to change the wording remains available without the check. Graph clearance, reuse decisions, staff status and automated checks have no effect on this qualification.
4. To withdraw a verification, open its history in Administration and record the reason. The next read restores the warning for AI text. An inactive or unverified reviewer also cannot support a current validation. The original decision and its personal declaration remain in the private history.
5. To replace an expired record before a decision, revoke it first and record fresh evidence. After a decision, submit a new version for a fresh verification and decision. This applies to versions approved before migration 058 as well.

## People and responsibilities

The [four functional roles](UX.md#functional-roles) apply to the practitioner card and the evidence behind it.

| Role in the medical domain | Primary purpose | Surface |
| --- | --- | --- |
| Physician | Find a usable, attributed answer and see the relevant conditions, limits and alternatives. | Card with a direct route to evidence. |
| Researcher | Investigate findings, disagreements and open questions, prepare a synthesis and reuse selected evidence. | Evidence, graph and private research workspace. |
| Prepare | Product staff, volunteers or AI assemble a sourced draft or propose a correction. | Prepare queue with versioned statements, passages and proposed wording. |
| Review | Product staff, volunteers or AI check the submission against its sources. Only a human reviewer with sufficient expertise for the subject can approve it. | Review queue with the submitted snapshot, comments, correction requests and a separate human decision. |

The first two roles are end users. Anyone reading a question can switch between those two levels without registering a profession, gaining editorial rights or taking on a review task. A private research selection does not enter the editorial queue by default.

Prepare and Review are distinct editorial roles in one workspace. A physician or researcher may volunteer for either. These are responsibilities for a specific revision. Neither a profession, staff membership nor opening a tab confers approval authority. A person checking their own changes cannot count as an independent reviewer.

- Record who prepared the revision, who raised each review finding and who made any decision separately. For machine work, preserve the original output, source anchors and run identity. Subsequent human changes never erase the original provenance.
- AI may draft from extracted material and flag possible omissions or discrepancies for inspection. Keep deterministic comparisons and calculations reproducible. Even when a machine finds no issues, its review cannot satisfy a human check, sign off, publish or confer a validated status.
- A qualified human reviewer can request changes or give a reasoned decision for a specific revision and scope. Approving the graph leaves the card unchanged. Approving the wording does not publish it. A revised statement needs its own review.

The portable exercise demonstrates the workflow in one local session. It neither verifies reviewer qualifications nor runs an AI review. Preloaded examples are labelled exercises. Before any real approval, the service must verify the human actor, expertise for the scope, permissions and revision. Preserve a separate record of any assistance used.

Opening the evidence preserves the question, selected branch, comparison, endpoint, visit, evidence policy, revision and scroll position. A researcher sees the same anchored statements with more detail, including exclusions, uncertainty and conflicting findings.

**Minimal object of reuse** — one statement revision, its required context and its evidence. A card is an ordered view referencing several such objects. The source remains authoritative for what it says. Clinical endorsement is a separate, attributable decision.

| Layer | Preserved by reference | What may change |
| --- | --- | --- |
| Document | Original edition and digest, issuer or authors, jurisdiction where applicable, date, persistent identifier, language, section/page/table/row/column or figure, exact span and access level | A new edition gets its own identity. Keep the historical anchor. |
| Assertion | Stable ID plus immutable revision, original wording, kind, predicate, role-labelled concepts, qualifiers, anchors, origin, parent, creator and time | A correction creates a successor with a reason. The extracted version remains inspectable. |
| Reading | Question, scope, selected assertion revisions, order, essential qualifications, alternative links, policy version, derivation and source links per sentence | Change language, density and order without changing meaning. Bind any editorial wording to those revisions. |
| Decision | Target revision and use, reviewer, action, reason, date and superseded decision | Separate extraction check, eligibility for synthesis, approval of wording, approval of clinical use and permission to transfer. |

Use the [research graph references](../../backend/app/schemas/research_graph.py), [located passages](../architecture/PUBLICATION_PASSAGES.md), [trial observations](../architecture/TRIAL_OBSERVATIONS.md) and [review history](../../backend/app/schemas/research_review.py). The current card has question, scope, wording and limits. It still needs per-statement bindings for independently reusable corrections. Personal notes and display citation numbers cannot serve as keys.

### Smallest necessary changes to the pilot model

The separate workbench pilot defines Document, Anchor, Revision, Guidance, Choices, Step, Rule and Finding. Reuse those meanings. Names below are logical contracts for discussion. They do not describe an active API.

- **Guidance** preserves actor, possible or required action, polarity, applicability, exceptions, issuer grade and alternatives. A step may bind to one option of one revision. A condition tree uses all, any or explicit negation. Preserve unknown, unstated, explicitly false and inapplicable separately. Do not invent exclusivity, necessity, timing or an inverse rule. No patient-level evaluation.
- **Expressed inability to recommend** needs its own institutional position. The current may/should/must plus polarity cannot express it safely. Require an issuer, action under consideration, population, stated reason, scope and passage. Keep explicit opposition and contraindications distinct. Failure to find a position in the selected documents is a coverage state, never a statement by an institution.
- **Finding** preserves the exact contrast, estimand, instrument, outcome, visit anchor and offset, population, analysis set, unit, estimate, interval, sample denominator and study design, with explicit reasons for unavailable fields. Record outcome priority against its report. Link a report to a study and link that study separately to each synthesis result it contributes to. Keep citation, review inclusion and contribution distinct.
- **Interpretation** is a derived, labelled explanation with input revisions and an explicit rule or editorial decision. A discrepancy in scope is not a contrary result. Only compare like contrasts, measures and horizons under a documented compatibility rule. Preserve unresolved disagreements. A question remains a question. Findings and recommendations never vote in the same pool.

Concepts, action names, allowed roles, labels and boundaries belong in versioned domain configuration. The core only needs assertions, role bindings, scope, evidence, decisions and projections. A graph display uses an intermediate statement node or an explicit role list wherever a direct edge would drop a participant or condition.

### Rules for the first screen

1. Filter by the professional question, population, context and explicitly chosen jurisdiction. Show the applicable issuer and version with the practical options. A filter must not silently substitute another jurisdiction or more general population. If two applicable positions differ, identify both and expose the difference before details. If none are available, say what was searched and keep related research separate.
2. Keep any qualification that changes who, when, whether or how an action applies in the first reading. Collapse statistical detail, never a material exception. Give the user a short path to other documented options when the answer is uncertain. Distinguish a missing document, an incomplete extraction, a disagreement and a lack of relevant research in the selected corpus.
3. Keep source methodology, certainty for an outcome, recommendation strength, agreement, extraction reliability and human review separate. Do not assign a grade from the publication type, sample size or a p-value. Mark unassessed fields explicitly in the evidence detail.
4. Illustrative drafts carry an unvalidated label. For a reviewed-only use, require a matching approval and fresh, complete dependencies. A newly related study prompts a targeted review without rewriting an issuer's position. A withdrawn or broken supporting anchor blocks affected statements from active reuse. Preserve archived readings, decisions and unaffected statements.
5. Where independent authorship is required, withhold machine proposals and derived links until the manual version is frozen. Record any screening assistance. Keep the unaltered original, human edits and the decision to adopt them distinguishable after transfer.

## Case A · When to seek specialist input

Audience for this example is adult primary care in France. [HAS pathway sheet, December 2024, pp. 6–7](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6) and [adult request form, pp. 1–2](https://www.has-sante.fr/upload/docs/application/pdf/2024-12/formulaire_de_demande_pour_un_avis_ou_une_consultation_en_structure_douleur_chronique_dun_adulte_presentant_une_douleur_chro.pdf#page=2). R17, R18 and R19 below are local design identifiers. Keep them out of the citation. Level 2 means specialist care in this pathway, independent of pain intensity.

| Local reference | Statement and mandatory context | Interaction |
| --- | --- | --- |
| Support | A primary care doctor facing difficulty can seek help, including a hotline or telehealth where available. | Show separately from referral. Do not require treatment failure or create an appointment. |
| R17 | In the described refractory pain scenario despite properly conducted primary care treatment, a doctor may seek specialist care. The type of pain informs the destination. | Keep the local chronic pain service and specialty hospital service as alternatives without inferred exclusivity. |
| R19 | R17 → local chronic pain service → form for advice or consultation. | Keep the form and the distinction between advice and consultation. |
| R18 | R17 → specialty hospital service → referral letter. | Keep the letter with this branch. |
| Other indications | The source also describes chronic pain requiring integrated care only available in a pain service, or requiring specialist hospital assessment, diagnosis, care or procedures. | Preserve separate scopes. Do not make R17 a universal gate. |
| Relative urgency | A priority request to the pain service is possible. The adult form asks for justification when requesting urgent care. | Bind the justification to this request. Do not infer urgency or guarantee admission. |

A selected R19 needs its R17 context, destination, form and locators. A partial selection discloses another branch exists. It carries no active hospital letter. An unscoped R17 retains both alternatives. A form alone does not establish a referral. Never delete a shared source when hiding a branch.

## Case B · Can acupuncture be recommended in adult fibromyalgia?

**Practitioner answer.** According to the [French HAS guideline, June 2025, R.106, p. 30](https://www.has-sante.fr/upload/docs/application/pdf/2025-07/fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=30), the available evidence does not allow HAS to recommend acupuncture for fibromyalgia. Preserve both the conflicting pain findings and the limitations in study quality and intervention description. The broader sentence on chronic pain does not quantify benefit in fibromyalgia. Link to the [physical activity options, pp. 16–17](https://www.has-sante.fr/upload/docs/application/pdf/2025-07/fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=17) as another documentary question, without implying a direct comparison.

| Independent evidence link | Reading and boundary |
| --- | --- |
| [Jin et al., 2026, Fig. 3A](https://pmc.ncbi.nlm.nih.gov/articles/PMC13033417/#s0003-s2004-s3001) | Pain vs study controls at up to eight weeks, 16 trials and 718 participants. Standardized mean difference −0.72 (95% CI −1.02 to −0.41). Do not use the review-wide denominator. |
| [Wang et al., 2026, Table 2, row A](https://www.frontiersin.org/journals/neurology/articles/10.3389/fneur.2026.1869198/full#tab2) | Acupuncture vs medication alone in a network analysis. Pain VAS mean difference −1.79 (95% CI −4.10 to 0.52). Keep the ranking separate. The metric and comparator differ from Jin. |
| [Valera-Calero et al., 2022, §3.5.3, Fig. 8](https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#sec3dot5dot3-ijerph-19-09904) | Sleep or rest up to three months, acupuncture subgroup, four trials and 350 participants. Standardized mean difference −0.31 (95% CI −0.93 to 0.30). Keep dry needling separate. The interval includes zero. A favorable extraction requires review. |

The two 2026 papers can trigger reassessment. They cannot be historical inputs to a 2025 statement. Earlier publication alone also fails to establish historical use. Link with “addresses the same question” unless a documented citation supports a stronger relationship. No automatic reversal of the guideline. Show attributed international differences separately when available.

## Case C · Does exercise in water outperform exercise on land?

**Practitioner answer.** The [French HAS guideline, June 2025, box 2, p. 17](https://www.has-sante.fr/upload/docs/application/pdf/2025-07/fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=17) describes progressive low to moderate intensity exercise on land and/or in water, according to local availability and preferences. Buoyancy may aid movement and tolerance. Do not infer superiority for pain or sleep from this rationale.

| Evidence | Assertion boundaries |
| --- | --- |
| [Bidonde et al., Cochrane 2014](https://www.cochrane.org/evidence/CD011336_aquatic-exercise-training-fibromyalgia) | Of 16 studies, nine compared water with control, five with land and two with another aquatic program. Keep the denominator for each question. |
| [Review analyses 1.3, 2.3 and 2.12](https://pmc.ncbi.nlm.nih.gov/articles/PMC10638613/) | Pain against control, seven studies and 382 participants, mean difference −6.59/100 (95% CI −10.71 to −2.48). Pain against land, four studies and 169 participants, −0.75/100 (95% CI −10.72 to 9.23). Neither equivalence nor superiority follows from the second interval. Total sleep time against land uses one study with 50 participants. |
| [Assis et al., 2006, abstract](https://pubmed.ncbi.nlm.nih.gov/16463414/) and review analysis 2.3 | A 36% mean pain reduction from baseline across both groups at week 15 is a within-group change. The trial is included in the review but does not contribute to pooled pain in analysis 2.3. |
| [Rivas Neira et al., 2024, abstract](https://pubmed.ncbi.nlm.nih.gov/38447497/) | 40 women randomized, per-protocol analysis. Store separate findings for pain intensity (primary) and sleep quality (secondary, PSQI) at week 12 (end of treatment) and week 18 (six weeks later). No differences detected at week 12. Authors report results favoring water at follow-up for these outcomes. Verify full text and analyzed denominators before reuse. |

Do not merge sleep duration and quality. Do not count the later trial in the earlier review. A change in significance between visits does not establish a treatment-by-time interaction. “Do other direct comparisons measure both outcomes after sessions end?” is a useful private query. The [question workflow](../architecture/RESEARCH_QUESTIONS.md) must keep its accessible indexed scope visible. These examples do not constitute an updated review.

## Fidelity tests for a future implementation

| Manipulation | Required behavior |
| --- | --- |
| Select the telephone support statement by itself | No refractory-pain condition, consultation booking, priority request or mandatory referral. |
| Keep only R19, then restore both options | Preserve R17 modality and its qualifying situation. No R18 attachment under R19, no forced exclusivity, no duplicate shared source. |
| Remove the position anchor or change its edition | Hold the dependent reading for verification. Keep the prior version inspectable. Do not convert an unavailable answer to a negative. |
| Add the 2026 findings to the 2025 position | Mark new related evidence. Preserve the issuer date and original evidence links. Never compute a guideline by majority vote. |
| Compare only acupuncture for sleep | Retain the uncertain subgroup result and the extraction discrepancy. Exclude dry needling and pain-only rows from that result. |
| Switch control to land, then pain to sleep | The estimates, denominators, instruments, rationale and cited analyses change together. Keep the relevant time points distinct. |
| Revise one conclusion and propose transfer | Invalidate dependent approvals only. Require new decisions and complete evidence for active reuse. Exclude private notes and unreviewed content. A source-only transfer has no machine propositions. |
| Reopen the selection outside the application | Resolve source identity, edition, exact locator, scope, decision, alternatives, caveats and exclusions. Verify the corrected relationship itself. No stronger inference may survive underneath cautious wording. |

A demonstration must disclose incomplete coverage. A usable research preview does not authorize clinical publication. These tests describe intended semantics. The separate pilot for exporting documentary choices has not established transfer of these full cases.

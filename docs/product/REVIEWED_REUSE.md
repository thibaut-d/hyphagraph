# From research synthesis to independent reuse

Status: the private named review supports references and per-item proposals. The live task list is [ALG-CORE-07](../../TODO.md). The recipient retains full responsibility for mapping, review and any subsequent use. No link to a partner system is configured.

## Operator walkthrough

1. In Researcher, retain a first finding. Use Contribute on a second finding, include the saved finding, then create a private dossier. Submit the version to a different verified account. The reviewer can share their identifier from Review.
2. Open the submission from Prepare. Choose Reuse. Only exactly located items qualify. When the selected research covers acupuncture and fibromyalgia, the current verified HAS R.106 is a separate optional item. It does not contribute to estimates. Selecting references exports publications and locations only, without assertions, suggestions or machine classifications.
3. For structured reuse the author proposes the actual wording, direction, population and conditions, comparator, time window, limits and a reason. The reviewer compares the proposal with the document and the unchanged extraction. They can accept, return, defer or exclude each item. Only a separate agreement on that exact item enables selection. The author and reviewer must be distinct. A verified account does not certify qualifications or establish whether a person performed the work.
4. Choose Reviewed statements, check the intended items and inspect the preview. Changing mode clears the selection. Only the dossier owner can download. The server recomputes the package and verifies the preview fingerprint on download. A change to a dependency, the reviewer grant, or an effective decision may require a new review. Earlier downloads cannot be recalled.
5. Check the original documents independently. Before importing, inspect the manifest and the Cypher files in the ZIP. In a separate Neo4j 5.26 database copy both CSV files into its import directory, then run `import.cypher` followed by `verify.cypher`. Compare counts and roles with the preview. Each package has its own identity. Reimport of the same selection merges by package and record ID.

The exported proposal and decision reasons are shared. Do not enter personal information there. Account IDs, private questions, cards, dossier titles, review questions and unselected statement text are omitted. Source IDs for other members of the same claim are pointers for further investigation. They do not prove disagreement, independence or completeness.

The original extraction is retained under the audit field, including available model and staging identifiers. The effective statement has the reviewed direction. Participant edges record exact roles. No binary treatment edge is generated. A corrected sleep finding with an unresolved benefit therefore has direction `uncertain`. The current HAS excerpt supports only `insufficient_to_recommend`. The first coverage is limited to five located findings and one linked French guideline. The historical guidance and subsequent research must remain distinguishable.

For reproducible testing, save the preview response as JSON next to the downloaded ZIP and run `python backend/scripts/verify_reviewed_reuse.py package.zip preview.json` on a Docker host with the repository. This verifier uses a disposable, offline Community instance and checks two imports. Only run it on a trusted package from this checkout.

## Goals, in order

1. Synthesize the evidence for a subject or a relationship. Make literature screening, extraction checking and preparation for a systematic review faster to evaluate. Retain the search scope, population, comparator, endpoint, time window, study identity, overlap and contrary findings. Do not equate this output with a systematic review or meta-analysis.
2. Help researchers discover connections and test leads against the underlying literature. A question remains private. An apparent link, a shared reference or an unexamined gap cannot become a scientific conclusion.
3. Help a separate clinical editorial team build its own graph. It chooses the content, definitions, corrections and approval process. A clinician-facing reading must distinguish official guidance, observed results and editorial interpretation.

One evidence graph supports the three uses. A personal selection holds versioned references and private notes. A recipient gets a finite, independently inspectable copy. Never add a second internal scientific store for a particular customer. No patient data or clinical decision engine is needed.

See the [practitioner knowledge model](PRACTITIONER_KNOWLEDGE.md) for the distinction between an attributed position, a conditional pathway and comparative findings, with three worked examples.

## Starting point before the transfer workflow

- The [personal synthesis](../architecture/RESEARCH_QUESTIONS.md) and [located passages](../architecture/PUBLICATION_PASSAGES.md) connect selected findings to documents. Exact passage coverage is limited. Curated transcriptions must stay distinguishable from observed machine extractions.
- Research reviews preserve changes, decisions and reasons. Corrections currently cover wording for flagged findings. Readiness to draft and editorial approval do not authorize a corrected structured export. A generic download of the original graph would lose this distinction.
- The separate KW-10 experiment demonstrated repeatable Neo4j imports for documentary choices. Reuse its tests and packaging principles after adapting the data boundary. It did not transfer corrected research selections from this product.

## One end-to-end rehearsal

Use adult fibromyalgia and acupuncture. Start from the practitioner question. A French institutional position must identify its issuer, jurisdiction, date, exact language and scope. Check [HAS R.106, page 30](https://www.has-sante.fr/upload/docs/application/pdf/2025-07/fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=30). Insufficient evidence to recommend an intervention must not be encoded as a contraindication. Keep later publications separate from the historical basis of guidance.

Then inspect [Valera-Calero et al., section 3.5.3](https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#sec3dot5dot3-ijerph-19-09904). Show how a favorable extraction overstates the acupuncture subgroup. Record the endpoint, timing, uncertainty and treatment scope. A non-significant result is not proof of no effect. Show a supported, openly labelled machine draft with its original run metadata. If origin cannot be proved for this finding, use a separately documented machine example. Never invent extraction provenance or present a scripted review as a human decision.

The recipient should be able to open the original first, make a selection, reject one proposal and amend another. Show the effective statement next to the original, rationale and accountable decision. A reviewer must be able to return the change. Use a second person only where one really participated. Test accounts are a workflow rehearsal.

## Transfer boundary

- Offer a source-only path if machine-authored statements are not admissible. Provide allowed references and locators, not generated claims, suggested edges or a misleading human-origin label. Ask whether even machine-assisted source screening is acceptable.
- For reviewed reuse, keep the machine original immutable. Bind a correction to its source, revision, full role set, scope, polarity, uncertainty, rationale and decision. The corrected meaning must survive import. Do not leave a positive edge active beneath a cautious caption.
- Preview a frozen selection with counts and exclusions. Include material caveats and pointers to contrary evidence. Block any claim whose required evidence, approval or dependencies are missing or stale. Exclude private notes and account details. Retain accountable local attribution and use permitted external identifiers.
- Use a statement node when a binary edge would lose meaning. Preserve participant roles, conditions, uncertainty and issuer. The recipient owns its mappings and can reject imported proposals. No automatic synchronization or direct writes to the recipient.
- Compare the preview, structured records and a disposable Neo4j import by stable IDs and semantic fields. Import twice without duplication. Verify exclusions, broken references, amended direction, changed evidence, revoked access, provenance and source retrieval from a clean environment. A test package must remain visibly unvalidated.

## Evaluation

Run a small comparison using unseen, comparable questions with the same evidence scope. Record active minutes per usable statement, omissions, unresolved disagreements, correction effort and source retrieval failures. Counterbalance order and use independent assessment when available. Report results separately for manual, source-only and assisted drafting. No time-saving estimate from automation alone. A first meeting should establish the permitted use of machine assistance, a target example, a sample interchange format and the recipient's acceptance process.

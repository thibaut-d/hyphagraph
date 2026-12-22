# Representing assertions and selecting evidence

[Workbench overview](README.md) · [Opt-in draft contracts](#checking-a-draft-offline) · Later integration remains proposed

A guide can describe an option without claiming that it improves an outcome. A study can measure an improvement without recommending an action. Preserve both meanings and make the distinction testable before displaying a single combined graph.

## Boundaries in the current repository

The [ordinary prompts](../../../backend/app/llm/prompts.py#L328) ask the model to skip recommendation-only or screening-only text unless the same span also contains an explicit finding. The [offline regression tests](../../../backend/tests/test_legacy_extraction.py) distinguish two paths if a relation is returned.

- With an explicit evidence context, the [batch validator](../../../backend/app/llm/schemas.py#L716) requires a recognized statement kind. It logs and drops an item with a missing kind or `statement_kind="recommendation"`, even when `study_design="guideline"`. Other valid items survive.
- With the entire context omitted, [preview normalization](../../../backend/app/services/document_extraction_processing.py#L321) can infer a guideline design from the span and default the kind to `finding`. The [claim service](../../../backend/app/services/inference/claims.py#L195) also treats missing kinds as findings on stored relations.

The workbench must require an explicit assertion kind before conversion. A guide's recommendation or screening rule must survive as such and remain ineligible for an effect vote. These tests describe simulated inputs. They do not measure how often a model would return either shape.

Add an opt-in extraction contract for workbench projects. Use the existing PostgreSQL revision, role and provenance architecture. Keep draft assertions isolated from active relations and automatic materialization. Preserve existing behavior and IDs for unscoped calls. The following names describe logical, typed contracts. Decide physical tables and migrations after checking current ownership.

## Shared contract and domain configuration

A versioned domain configuration declares concept vocabulary, approved aliases, predicates, required and optional roles, cardinality, compatible units, scope dimensions, allowed comparisons and display labels. Load it as validated data. Give every identifier a namespace. A versioned evidence policy controls admission to an output. Reading mode only changes presentation. No mode or filter grants access.

| Record | Required semantics |
| --- | --- |
| Snapshot | Freeze document revisions and digests, selected pages, cutoff, language, dictionary, domain, extraction schema and rules. Resolve references by revision even after a source changes. |
| Anchor | Bind a passage to an immutable document revision, page, section and digest. Record exact offsets in versioned normalized text and preserve the original locator. For tables retain headers, units and cell coordinates. For diagrams retain page region, branch label and connector endpoints. |
| Assertion | Keep a stable ID, immutable revision, original wording, normalized proposition, participant roles, scoped qualifiers and one or more anchors. Record origin, creator, time and parent revision. |
| Decision | Bind status, reason, reviewer, timestamp, scope and superseded decision to a specific revision. Keep extraction verification, evidence eligibility and expert approval separate. |

Use a discriminated union in the server contract. Findings carry subject, intervention or exposure, comparator, outcome, direction, time, units and applicable protocol. Definitions and criteria describe meaning and scope. Recommendations and restrictions retain actor, action, modality, polarity, prerequisites and exceptions. Rules, alternatives and ordered steps can reference other assertions. Instrument and score specifications retain version, inputs, thresholds, boundary operators, missing-input handling, interpretation limits and source permissions. The pilot documents these rules without evaluating individual cases.

Represent guards as typed trees with `all_of`, `any_of`, `not` and typed leaves. Keep ordered steps ordered. Preserve explicit exclusivity only when the text establishes it. Distinguish unknown, absent from the source, explicitly false and inapplicable. Unknown cannot satisfy a prerequisite. Validate references, choice membership, units and cycles. Flag ambiguous loops for review and bound traversal.

### Checking a draft offline

KW-02 adds a separate [domain configuration](../../../backend/app/schemas/workbench_domain.py),
[draft schema](../../../backend/app/schemas/workbench.py) and [validation service](../../../backend/app/services/workbench.py).
They have no route, provider, database writer or link to ordinary inference.

1. Supply a trusted `Domain` selected by ID and immutable version. A predicate declares an assertion kind, allowed participants and cardinalities. Define the subject, intervention or exposure and population as roles where applicable. Configure every comparison dimension needed for that question, including comparator identity, timing and protocol. Use canonical IDs for guards, destinations and outcomes. Only participant and category values accept configured aliases. Display labels never determine equality.
2. Run `parse_proposal` on each simulated extraction record. A missing or unsupported kind returns a `Hold`. Invalid fields on a known kind raise a validation error. Retain the input and the reason outside the accepted draft. A parsed assertion still needs reference checks.
3. Validate a `Draft` with one selected revision per assertion. Call `check_draft(draft, domain)` before comparing anything. It checks document and representation bindings, the SHA-256 digest of normalized UTF-8 text, exact half-open Unicode character offsets and the supplied excerpt. Table and diagram locators are structural only. Original file integrity, page attribution, access, predecessor history and human review require separate verification.
4. References and option bindings resolve within this selection. A predicate can require a branch for every associated step. Cycles, unknown dependencies and guard or dependency depths above 32 stop comparison for review. Unknown, unstated, explicitly false and inapplicable conditions remain distinct. No code evaluates a person's circumstances.
5. Compare checked records with `semantic_changes`. It names changed fields such as `modality`, `choices.operator` and `applies_to.option_ids`. Reordering alternatives or conjuncts preserves meaning. Reordering steps changes it. Opposite directions remain visible within one finding scope. This local comparison assumes shared IDs and performs no alignment across independently authored graphs.

Only a resolved finding exposes a `finding_scope`. Keep the original quantities alongside the scope. A trusted alternate unit needs a referenced affine conversion to its canonical unit. An unresolved dimension or unverified conversion blocks comparison. A scope identifies comparable inputs only. Eligibility, overlap checks and scoring remain separate. Do not use this key for authorization, caching or storage.

### Three linked assertions

The [machine-readable example](../../../frontend/src/workbench/__tests__/fixtures/referral.json) paraphrases [HAS, December 2024, page 6](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6). It contains the original three-assertion example, explicit links to the two public passage samples and four expected selections. The [handoff](handoff.md) explains how to replay it. This example file combines inputs and expected results for testing. It must never serve as a response to a reader or a blinded author.

| Local revision | Meaning in this example | Evidence and dependency |
| --- | --- | --- |
| R17-1 | A physician **may** seek specialist advice. Both prerequisites apply. Preserve the two options as `any_of` without adding an exclusivity rule. The choice depends on pain type. | Passage A for prerequisites and modality, B for destinations. Exceptions are unknown and grade is unverified. |
| R18-1 | Liaison letter | Passage B. Applies only to the `specialist` option of R17-1. |
| R19-1 | Request form | Passage B. Applies only to the `sdc` option of R17-1. |

The two passages refer to one document. B is abridged. A shared page, a display excerpt and an anchor with verified offsets carry different guarantees. The local revision IDs and sample anchors are illustrative. Ingestion must resolve the actual document digest and locations before review. No clinical approval is implied. Replacing R17 requires explicit revalidation of R18 and R19. Never infer that the letter applies to both destinations.

## From passage to auditable result

1. **Check coverage.** Record each expected page as processed, missing, unreadable, truncated or awaiting visual inspection. Preserve incomplete runs. Block a complete status if selected content is unresolved. A page with text may still contain an unread diagram.
2. **Stage and verify.** An LLM may extract candidate assertions and later render an eligible synthesis. Preserve raw output, model identifier, prompt digest and retrievable template, parameters, attempts and usage. Check anchors deterministically. Approximate matches, missing spans and unsupported types require review. Even an exact quote needs semantic verification before approval.
3. **Normalize.** Preserve original terms and values alongside approved mappings. Convert only compatible units using recorded conversions. Derive a scope key from canonical roles, predicate, comparator identity, outcome, population, protocol, exposure, horizon, unit and domain-specific conditions. Record unexplained scope differences as unresolved. Keep opposite finding directions comparable within the same scope. Include modality, polarity, guard structure, exceptions and choice bindings in the identity of a rule.
4. **Select.** Enforce project rights, revision status and the requested evidence scope on each assertion and its dependencies **before** aggregation, graph traversal, synthesis, counts, caching or export. Return include, exclude or hold with a reason and rule version. A missing essential exception blocks its dependent action and flags an incomplete path. Keep audit details within the reader's permissions.
5. **Compute.** Partition eligible findings by compatible scope before calling the existing [claim aggregation](../../../backend/app/services/inference/claims.py#L335) and [review selection](../../../backend/app/services/inference/review_overlap.py#L116). Supply snapshot-specific metadata. Use a scoped result ID so two scopes sharing a legacy claim ID stay distinct. Keep a single implementation of the scoring math. Other assertion kinds never vote on effects.
6. **Expose the calculation.** Record candidate and excluded IDs, distinct sources, study groups, duplicate decisions, contributions, effective weights, denominator, disagreements and rule versions. Distinguish no eligible evidence, a neutral finding, contradictory findings and a lone source. An aggregate cannot create a recommendation. Every generated sentence must resolve to retained assertion revisions or remain unpublished.

## Proposed health policy for discussion

Any visitor can read the same question in Practitioner or Researcher mode. Neither declares a profession. In Practitioner, prioritize validated guidance and its conditions. Keep documentary previews visibly separate from approval. In Researcher, show the detailed findings and unresolved disagreements. The optional evidence filter affects the analysis, comparison and export independently of the visitor's identity.

| Evidence scope | Selection |
| --- | --- |
| `allEvidence` | Allow traceable sources, including single studies, reviews, guidance and unresolved findings. Mark drafts visibly. Preserve contrary evidence. |
| `approvedOnly` | Require current, context-matched, medically approved guidance. The pilot allowlist for discussion includes HAS A and B. Hold C, ungraded and professional agreement (AE) by default. Allow an authorized, labelled AE exception without changing its grade. |

Institutional adoption can separately bind an exact revision, issuer and policy to a committee decision. Re-extraction never inherits adoption. In the approved scope, admit a synthesis as supporting evidence only when linked to eligible guidance, methodologically reviewed, based on multiple independent studies for that outcome, and assessed at moderate or high certainty under the proposed GRADE policy. Hold missing assessments. Exclude individual findings even when quoted inside a review, published later or assigned high internal trust. A withdrawal blocks use. A critical unresolved conflict blocks the affected strict branch and remains visible to authorized reviewers.

Keep issuer grade, [outcome-specific certainty](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-14), [review methods](https://doi.org/10.1136/bmj.j4008), internal trust, extraction fidelity and approval separate. Never convert between them automatically. For example, the [HAS fibromyalgia guide, page 5](https://www.has-sante.fr/upload/docs/application/pdf/2025-07/fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=5) uses professional agreement throughout. A strict A/B-only preview should explain why it is empty.

### Medical attribution and source priority

Apply this editorial rule to every medical preview, search answer, card, graph caption, comparison and notification in either reading mode. It is a health-domain policy. It never grants approval or changes the evidence filter.

1. Match the precise claim first. Check population, indication, intervention or test, comparator, outcome, timing, jurisdiction, version, supersession and withdrawal. A society's general report on a test cannot supply a disease-specific diagnostic criterion. Silence in a guideline gives no direction for or against.
2. Within scope, lead with current applicable official or professional recommendations for practice, then rigorously assessed systematic reviews and meta-analyses, then individual studies. Identify consensus, narrative reviews, criteria, task force reports and patient information by their actual role. A prestigious issuer alone confers no recommendation status. Preserve the issuer's grade and conditions separately from evidence certainty for each outcome.
3. Attribute strong wording to an explicit applicable recommendation, retaining its original force. A strong descriptive synthesis requires sufficient high-quality, direct, consistent meta-analytic evidence with independent underlying studies and documented reviewer judgment. Check overlap, bias, precision and contrary results. No count of papers triggers consensus. Only guidance can be quoted as a recommendation. For limited evidence, name the authors and design in the sentence, bound the result to that study and state the uncertainty. Omit unsupported claims.
4. Give one or two directly linked sources in the short answer, each adjacent to the statement it supports. Include issuer and jurisdiction where applicable, type, year and precise locator when available. Put additional results, methods, limitations and links one action away. Keep any material disagreement or restriction visible immediately. If two slots cannot represent it fairly, state the unresolved issue and link to the comparison. Never display a settled conclusion by suppressing dissent.

See [source examples](sources-and-decisions.md#des-90--scope-and-attribution-of-clinical-sources) and [medical review](review-and-evaluation.md#medical-wording-review).

## Independence and replay

Deduplicate repeated reports of the same study and outcome before counting replications. Preserve conflicting reports. Within one comparable claim, retain one weighted vote per source and direction under the shared engine. Track known study membership across reviews following [Cochrane's overlap discussion](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-v). Count shared trials once. Flag unknown membership. In strict views hold unresolved overlap from joint pooling. A pooled review vote does not establish independent replication.

Cache by access scope, snapshot, selected revisions, domain, evidence scope and policy versions, question, rule versions and decision state. On correction, withdrawal or policy change invalidate dependent current outputs, including summaries and exports. Preserve historical snapshots under access control with a superseded warning. Replay calculations from frozen inputs without a model call. Store model output for inspection because regeneration can differ.

## Controlled inputs for the first tests

Use the following synthetic pairs as examples of M08. All fields outside the named dimension stay fixed. Subject, test names and values are fixtures. The domain registry supplies the comparison keys, units and labels. The algorithm sees the same contract each time.

| Test input | Expected result |
| --- | --- |
| AI model A, exact match, test split, dataset D revision 1 versus D revision 2 | Two different scopes even when the displayed dataset name is identical. |
| Process P at a fixed feed rate, yield in percent versus cost in EUR per unit | Two outcomes and independent comparisons. Neither supplies a vote for the other. |
| Material M tested under protocol X at 20 °C, 293.15 K and 200 °C | With a verified conversion, the first two temperatures can share a scope. The third cannot. Without a trusted mapping, keep the comparison unresolved. |
| Conflicting evidence fixture, two repeated supporting rows from study A with weights 0.8 and 0.6, one opposing row from B with weight 0.4 | With no review pool and no within-group penalty, retain two votes. The weighted score is (0.8 − 0.4) / (0.8 + 0.4) = 1/3. Show both sources, all three records and the duplicate decision. The approved scope has no admissible evidence here. |

## Acceptance examples

| ID | Observable requirement |
| --- | --- |
| M01 | A missing diagram, truncated page or unresolved anchor prevents a complete, verified run. |
| M02 | A recommendation survives extraction. A missing kind is held. Neither changes an effect score. |
| M03 | Changing “may” to “must”, switching OR to AND or moving R18 to both branches produces an explicit semantic difference. |
| M04 | A single trial, including one embedded in a review, contributes nothing to strict scores, summaries, traversal or exports. |
| M05 | Two outcomes in one review with different certainty can receive different decisions. An AE exception stays labelled AE. |
| M06 | Duplicate reports and overlapping reviews do not inflate independent counts. Disagreement and uncertain overlap remain inspectable. |
| M07 | Withdrawing an exception blocks its dependent rule. Historical replay retains original weights and reasons with a warning. |
| M08 | Same model on two benchmark versions, same material at 20 °C and 200 °C, and same process measured by yield versus cost produce separate scopes using configuration alone. |
| M09 | A changed access role or evidence scope cannot load the prior cached projection. An empty selection makes no claim about effectiveness. |
| M10 | Replay returns the same scoped IDs and calculations without a model call. Existing unscoped results and historical IDs remain unchanged on a fixed corpus. |

# When does a sentence need a hyperedge?

Research proposal · 2026-12-13 · AlgiaGraph pilot

## Decision

Can we help readers find related results using only short assertions and embeddings? Measure where structured fields change a reader's ability to decide whether two results answer the same question. A lighter search view may be valuable even if synthesis still requires the graph.

Consider three invented statements about an exercise intervention.

1. Water exercise improved pain compared with no exercise.
2. Water exercise did not improve pain compared with exercise on land.
3. Water exercise improved sleep compared with no exercise.

All three belong near each other in search. Combining their effects would silently change either the comparator or the outcome. Conversely, opposite findings with the same scope should remain visible together.

## Small, reversible experiment

Use an offline snapshot of 20–30 public abstracts already processed by AlgiaGraph. Preserve article, study, claim and revision IDs, source span, extraction version and original wording. Check reuse rights before sharing text. Keep experimental outputs separate from graph revisions. No automatic entity merges or writes to the evidence store.

1. **Prepare references.** Label 60 pairs before inspecting system outputs. Record comparable, different scope or insufficient evidence, with the reason and supporting spans. Record agreement in direction and duplicate trial identity separately. Include synonyms, broader terms, polarity changes, different comparators, mixed endpoints, missing durations and repeated reports of one trial. Ask a second reader to label ten difficult cases independently and record disagreements.
2. **Freeze the split.** Assign whole studies to development or test before forming pairs. Aim for 20 development pairs and 40 held-out pairs. Keep all publications of each trial together. Document missing fields and report the actual counts. This pilot is too small to establish clinical validity.
3. **Retrieve.** Index one short sentence per finding with a pointer to the original passage. Compare lexical search and sentence embeddings on identical queries. Label the pooled candidates for relevance and report recall at five within that judged pool. Log retrieval misses separately from downstream errors.
4. **Compare on fixed pairs.** A uses a similarity threshold and an uncertainty band tuned on development data. B asks an LLM to classify the same pairs using assertions and excerpts. C adds the existing structured fields for population, intervention, comparator, endpoint and timing to B. Freeze the model, decision instructions and output budget across B and C. Check whether errors originate in extraction or comparison. Never infer equivalence from semantic proximity alone.
5. **Inspect disagreements.** Report raw false groupings, precision, recall, abstention rate and unsupported citations. Count abstentions on comparable pairs as misses for recall. Audit whether sources support both the wording and scope. Report initial processing cost separately from per-query cost and median and p95 latency. Compare error counts on the same pairs, including cases where structure hurts.

## Make changes observable

Save a run manifest with dataset revision, split, source IDs, commit, prompt and model versions, embedding settings, thresholds, token counts, elapsed time and costs. Preserve predictions, evidence pointers, reviewer corrections and reasons separately. Keep confidential inputs and credentials out of logs. Replay frozen decisions for deterministic checks. Run fresh model calls separately to measure variability.

Produce a regression report for each change, flag new false groupings and lost evidence links for review, and add fresh independent examples before further tuning. Show one corrected error and one unresolved case in the demo. Avoid combining a duplicate trial twice in downstream summaries.

## How to act on results

If embeddings recover relevant results cheaply, try them for candidate search. If structured context reduces false groupings at similar recall and coverage, keep it at the comparison step. If errors come from poor normalization, prioritize synonyms versus subclasses, outcome domains and trial identity. If the simpler system performs equally well, publish that finding and retain only the complexity justified by the task. All summaries remain traceable and recomputable, with human review of disputed cases.

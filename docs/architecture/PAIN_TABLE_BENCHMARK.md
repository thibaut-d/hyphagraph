# ALG-09 held-out pain table benchmark

## Protocol locked before looking at article tables

- Europe PMC, 2010–2025 inclusive, open access, acupuncture in title. Fibromyalgia in title and randomized/randomised trial in title, excluding protocols and meeting abstracts. For osteoarthritis in title, require indexed randomized controlled trial type and randomization in title, taking the first four returned, excluding explicit protocols and animals. This is a convenience sample. Fix the list below even if a report has no outcomes, only images, no compatible statistics or fails retrieval.
- Fibromyalgia: PMC8432086, PMC7146219, PMC3518980, PMC2852376.
- Knee osteoarthritis: PMC12239255, PMC12257676, PMC9351930, PMC7478827.
- ALG-08 accepts just two identifiers and is unchanged. The new offline script takes complete JATS XML articles as input. One rule set for all documents. Only synthetic layouts used for development. No DOI, table selection, per-article labels, exceptions or expected values in the reader.
- Count every printed group-level pain intensity VAS or numerical rating (NRS/NPRS) mean and SD pair, including baseline and follow-up. Count each printed cell once, even when repeated across tables. Exclude change scores, between-group effects, other outcomes and other summaries. Record separately when spread is unspecified, and do not infer SD from the ± sign alone. Use explicit table context to qualify SD. Preserve the article and table identifier and 1-based grid coordinates after span expansion.
- Read source tables separately before opening extractor output. Compare exact numbers and cell location. Inspect whether labels recover instrument, arm and visit. Report wrong, missed, held and unscorable results separately. Even correct pairs stay outside the catalogue. This tests structured table reading, not PDF conversion, article quality or treatment efficacy.

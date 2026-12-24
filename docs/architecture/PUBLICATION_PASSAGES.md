# Original publication passages

A passage identifies text at a fixed location in one edition of a publication. An extracted assertion, the original text, an assessment of how they align and an editorial decision have different origins. Keep them separate. Neither an exact text match nor an editorial decision certifies a clinical recommendation.

## Scope of the first index

| Finding | Document and location | Interpretation in the reader |
| --- | --- | --- |
| Pain at up to eight weeks | [Jin et al., PMC13033417.1, Figure 3A](https://pmc.ncbi.nlm.nih.gov/articles/PMC13033417/#s0003-s2004-s3001) | Distinguish the 718 participants in 16 trials for that outcome from 773 in the review. |
| Pain on the visual analogue scale | [Wang et al., Table 2](https://www.frontiersin.org/journals/neurology/articles/10.3389/fneur.2026.1869198/full#tab2) | Row A, fourth body cell. The mean difference has a separate column from the ranking. |
| Sleep up to three months | [Valera-Calero et al., PMC9408486.1, section 3.5.3](https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#sec3dot5dot3-ijerph-19-09904) | The favorable extraction overstates the acupuncture subgroup result. The interval includes zero. This does not establish no effect or a difference between subgroups. |

These are three explicit bindings, with editorial notes prepared without human validation. The application does not detect disagreements across the rest of the library automatically.

## Reproduce the text check

Use trusted original JATS XML files, including the two Europe PMC full texts and the Frontiers XML article. Preserve the bytes of each edition locally. From `backend/` with the project environment active, run

```sh
python -m scripts.verify_publication_passages 41919066.xml 42620831.xml PMC9408486.xml
```

The check requires every document SHA-256 from `data/publication_passages.json`. It matches title, DOI, PubMed ID when present, archive identifier or DOI in the passage URL and a unique XML block ID. Paragraphs directly under a section and rows in a table body use one-based positions. Table columns count physical cells. Do not infer header semantics or expand spans. Join descendant text, collapse whitespace to single spaces and count Unicode code points from zero. An excerpt must be unique within its paragraph or cell and match at the recorded offset.

For a new entry, inspect the full context including headings, subgroups and units. Resolve the DOI to the same PubMed record, check the website fragment, record the exact short excerpt and use `finding_key` on the intended relation. Run the check before committing any change. An updated file, even one with different formatting, requires a new check. The replay verifies the text and coordinates. Interpretation and the meaning of table headers require separate review. Original files are not shipped. Remote pages may change independently.

## Application and review behavior

The relation reader matches the complete scientific payload used for the key (kind, direction, scope, evidence context and sorted role/slug pairs) and the current confirmed publication URL, title and year. The API attaches the current revision IDs. The server reads a checked-in index without network calls. Unknown or modified findings have no original passage. The full record distinguishes this from missing extraction text.

The research reader exposes excerpts in one disclosure and links to the original section or table. The text export keeps location and edition with each selected assertion. The original direction, weights and counts stay unchanged. A warning accompanies affected groups and replaces the favorable badge on a flagged finding.

Submission fingerprints the passage and assessment for selected and omitted findings in the claim. A change invalidates clearance for that submission. An unresolved selected conflict blocks drafting clearance and subsequent card transitions on the server. Reviewers can still request corrections. An unlocated passage is not an implicit conflict or verification.

## Private corrections

The owner can respond to a returned current version at `POST /research-graphs/reviews/{review_id}/corrections`. Supply one relation ID and proposed wording for each selected conflict. The service rechecks the full evidence boundary, derives the original text and passage, and restricts the recipient to the same verified reviewer. It appends a numbered graph version, the submission and the correction in one transaction. Competing submissions cannot advance the same version twice. No public extraction, direction, weight, or claim calculation changes.

The private review includes both readings and a link back to the original decision. The graph library and generic exports continue to carry only scientific references and extractions. Opening the private review shows the proposed interpretation on the exact relation. The reviewer can return it again. A new proposal must change the previous reading. A ready decision must include `accept_correction_for` with the returned review ID. An ordinary ready request is insufficient. The decision covers the private reading on this version only. The draft editor displays that wording, and any subsequent evidence change still blocks the editorial workflow. This does not constitute a clinical recommendation or a correction of the shared knowledge base. See `TODO.md` for the work log.

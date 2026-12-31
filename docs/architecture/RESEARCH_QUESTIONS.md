# Research questions and common references

## Progressive reading of a public topic

The research graph uses two read-only views of the same serialized entity inference.
Deploy the API before the corresponding frontend. Existing clients can keep requesting
the full inference. The physician, list and work views use the full reading. Once it is
available the research graph reuses it for this topic.

- `GET /inferences/entity/{ref}/graph` supplies the unchanged claim groups, recorded
  role membership, source IDs, directions, comparator labels and passage warnings.
  Compact edges are for navigation only. The separate `study_rows` retain complete
  relations with article anchors or candidates for revision and excerpt checks.
  Ambiguous IDs cannot establish a study match.
- `GET /inferences/entity/{ref}/graph/evidence?snapshot={digest}&claim={id}` returns
  the complete rows for the selected group. Repeat `claim` once for a connected
  group. The browser requests these rows alongside the explanations. It discards
  responses to abandoned selections and checks the entity, digest, member IDs
  and source chains before displaying evidence.
- The snapshot is SHA-256 of the full response bytes for the same scope. A different
  snapshot or ambiguous row set produces HTTP 409. An unknown claim produces 404.
  Reload the reading before using these details. The digest is a consistency check,
  independent of review status and the document and excerpt hashes.

Both views inherit the existing graph stamp, visibility rules and bounded reading cache.
The overview and its optional row offsets share the existing byte limit with the
full response. Building the overview locates complete, byte-identical serialized
rows in source order. The index contains identifiers and positions only. Each
selection hashes the current full response before using any offsets. If the
index is absent, evicted, or belongs to another snapshot, selection reads the
current full response. Ambiguous or missing evidence still fails the request.
Measure cold projection, cache misses and concurrent use separately from transfer costs.

## Two levels of overlap

The branch reader compares whole bibliographies. The publication comparison view compares study inclusion tables. Each view labels its own scope. Neither assigns a particular trial to a pooled outcome by association, modifies the graph or computes an additional vote.

From the frontend directory, regenerate the bibliographic index with Python 3.10+ and trusted local copies of the JATS documents.

```sh
python scripts/index_bibliographies.py /path/to/pmid-xml-files /path/to/PMC9408486.xml
```

The first directory contains 42620831.xml, 41625751.xml and 41919066.xml as documented by `scripts/index_review_tables.py`. The fourth file is [Valera-Calero et al.](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC9408486/fullTextXML). The index records the original XML hash, reference anchor, printed number and supplied identifiers. Regenerate and review changes before expanding coverage. Unknown sources, repeated sources and missing identifiers cannot establish independence.

Reuse the same identifier check for both views. For whole bibliographies, count only one-to-one matches on DOI or PMID without conflicting identifiers. Author and year help locate a citation. They cannot establish a match. Keep unmatched records out of the count. The optional marker warning checks a first-author/year label against a different first-column table pointer. This is a prompt to inspect a table, never an automatic repair of an inclusion.

The [Jin bibliography](https://pmc.ncbi.nlm.nih.gov/articles/PMC13033417/#cit0063) and [Valera-Calero bibliography](https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#B47-ijerph-19-09904) cite [Karatay](https://pubmed.ncbi.nlm.nih.gov/29220534/) at 63 and 47. The latter [study table](https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#ijerph-19-09904-t003) prints 46 next to that author. The bibliographic identity does not show whether both outcomes were measured together.

## Reading a personal synthesis

In My graph, the Summary tab resolves the current pins against the evidence chain. A citation number identifies a finding in this view and in its text export. Repeated studies can have more than one finding. Keep the claim boundaries and pin order within each claim. Numbering can change when a different result is added or removed. Never store these numbers as identifiers.

A reading comes from the localized note of an exactly located passage. Show an unlocated assertion as an extraction with its own status. Opening a citation reveals the original excerpt, direct section link, source record, extraction details and route to the relation. Summarize opposing and mixed directions separately within each group. A flagged extraction remains visible for inspection but cannot establish agreement or opposition between publications. The calculation on the underlying graph is unchanged. No pooled effect or recommendation is generated.

Open questions are private. Request them on demand from the owner’s graph, including questions from earlier versions. Recompute the two citation numbers only for unchanged anchors matching claim, relation, revision and source. Mark all other questions as outside the selection or requiring verification. The graph version shown beside the question is the version it was attached to. No resolution status is inferred. Neither the wording nor its optional bibliographic focus enters the scientific text export or reviewer view.

The Jin and Wang reading notes now include the reported result and comparison. Existing fingerprints include the notes. When an older question or review is affected, the normal changed-evidence guard applies. Keep the original snapshot and require a new check before reuse.

## Exploring trials from a question

The owner can follow a current question to indexed trial reports. The text is a private prompt. The search uses both stored findings and their current roles. Editing the wording does not change the query. `GET /research-graphs/questions/{question_id}/trials` reuses the author, revision and evidence checks from editing. It returns no question text. Stale versions must be reopened and changed evidence cannot be traversed.

1. Resolve the two findings. Require a single common agent and condition with matching entity IDs and slugs, and two distinct targets. Look up the unordered target pair in `backend/data/trial_search.json`. A missing scope means no indexed search. These are curated links, not a general search of the literature.
2. Within each indexed report, intersect observed means by treatment arm, visit anchor and month offset. Use the same trial record for both measures. Baseline is distinct from end of treatment. An indirect measure stays separate even when every visit matches. Neither the number in an analysis arm nor simultaneous group means identify paired individuals.
3. In the client, follow both indexed bibliographies from the question. Retain reports linked unambiguously by DOI or PMID without conflicting identifiers. Each publication is counted once. The optional intersection requires both edges. A citation is not proof of inclusion in any pooled outcome. Preserve differing table markers. Do not rank studies by citation count.
4. Return to the question and its original branch. The search is read-only, scoped to indexed reports and never marks a question resolved or changes review data.

The initial scope is acupuncture and fibromyalgia with pain and sleep disturbance. The index is deliberately partial and unreviewed. Recheck the primary report and links on any index update.

| Primary source | Evidence and limits |
| --- | --- |
| [Karatay et al.](https://doi.org/10.1093/pm/pnx263) | Table 2, p. 621, NHP pain and NHP sleep. Same treatment arms at baseline, treatment end, one and three months. Show means for AcG. Table 1 pain VAS remains separate. |
| [Deluze et al.](https://pubmed.ncbi.nlm.nih.gov/1477566/) | Main outcome measures in the abstract name pain and sleep quality. The index does not establish common visits. |
| [Martin et al.](https://doi.org/10.4065/81.6.749) | Table 3, p. 755, FIQ pain and rest. Rest is a related item. Display the adjusted group data only as a lead. |

The two numeric records in `trial_observations.json` are revision 2. The added measurements do not participate in the existing pain contrasts or table extraction checks. No schema migration, inference change or clinical recommendation.

## Private graph notes

A signed-in author can save the two displayed findings with a question. If the clean saved graph contains both, attach to that version. Otherwise create a named graph containing the pair in the same transaction. Preserve any unrelated draft. A note may also be created without selecting a bibliographic focus.

- `POST /research-graphs/questions` checks the two distinct pins, claim membership, source and relation revisions and actual shared participant. Server-derived snapshots include the original passage if available.
- `GET /research-graphs/{graph_id}/questions` lists the owner's latest wordings across graph versions, with the original version number. Recheck evidence before offering the original path. If an anchor has changed, retain the recorded provenance and disable the route and editing.
- `POST /research-graphs/questions/{question_id}` appends wording only. The original evidence and path stay fixed. Stale edits require a fresh read.

The optional focus is an author bookmark. Only resolve it against a unique current match for this pair. Do not follow an arbitrary supplied URL or silently replace a lost reference. The question is never included in the graph name automatically, browser path, generic graph export, inference, practitioner draft or reviewer grant. Reopening restores the topic, root claim, two relation IDs and shared participant without applying unrelated filters from later navigation.

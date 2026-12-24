# Research questions and common references

## Two levels of overlap

The branch reader compares whole bibliographies. The publication comparison view compares study inclusion tables. Each view labels its own scope. Neither assigns a particular trial to a pooled outcome by association, modifies the graph or computes an additional vote.

From the frontend directory, regenerate the bibliographic index with Python 3.10+ and trusted local copies of the JATS documents.

```sh
python scripts/index_bibliographies.py /path/to/pmid-xml-files /path/to/PMC9408486.xml
```

The first directory contains 42620831.xml, 41625751.xml and 41919066.xml as documented by `scripts/index_review_tables.py`. The fourth file is [Valera-Calero et al.](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC9408486/fullTextXML). The index records the original XML hash, reference anchor, printed number and supplied identifiers. Regenerate and review changes before expanding coverage. Unknown sources, repeated sources and missing identifiers cannot establish independence.

Reuse the same identifier check for both views. For whole bibliographies, count only one-to-one matches on DOI or PMID without conflicting identifiers. Author and year help locate a citation. They cannot establish a match. Keep unmatched records out of the count. The optional marker warning checks a first-author/year label against a different first-column table pointer. This is a prompt to inspect a table, never an automatic repair of an inclusion.

The [Jin bibliography](https://pmc.ncbi.nlm.nih.gov/articles/PMC13033417/#cit0063) and [Valera-Calero bibliography](https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#B47-ijerph-19-09904) cite [Karatay](https://pubmed.ncbi.nlm.nih.gov/29220534/) at 63 and 47. The latter [study table](https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#ijerph-19-09904-t003) prints 46 next to that author. The bibliographic identity does not show whether both outcomes were measured together.

## Private graph notes

A signed-in author can save the two displayed findings with a question. If the clean saved graph contains both, attach to that version. Otherwise create a named graph containing the pair in the same transaction. Preserve any unrelated draft. A note may also be created without selecting a bibliographic focus.

- `POST /research-graphs/questions` checks the two distinct pins, claim membership, source and relation revisions and actual shared participant. Server-derived snapshots include the original passage if available.
- `GET /research-graphs/{graph_id}/questions` lists the owner's latest wordings across graph versions, with the original version number. Recheck evidence before offering the original path. If an anchor has changed, retain the recorded provenance and disable the route and editing.
- `POST /research-graphs/questions/{question_id}` appends wording only. The original evidence and path stay fixed. Stale edits require a fresh read.

The optional focus is an author bookmark. Only resolve it against a unique current match for this pair. Do not follow an arbitrary supplied URL or silently replace a lost reference. The question is never included in the graph name automatically, browser path, generic graph export, inference, practitioner draft or reviewer grant. Reopening restores the topic, root claim, two relation IDs and shared participant without applying unrelated filters from later navigation.

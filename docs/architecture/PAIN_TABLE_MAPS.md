# ALG-13 | Can a source map generalize to unseen tables?

## Prospective lock

Evaluate the same 12 open-access JATS inputs with the unmodified ALG-12 grouped reader and a separate offline layout review. No database or application access. The maps are document-specific data, never branches in the parser. The Codex session describes the source axes with numeric result pairs masked. No external API or independent adjudication. This measures a supervised workflow with potentially optimistic same-session references.

- Knee osteoarthritis, remaining new original trial titles in the ALG-12 Europe PMC metadata after removing known reports, reviews, retractions and their subjects: PMC7387022, PMC7520975, PMC9175460, PMC10758196, PMC11379033, PMC11725237, PMC11914559.
- Low back pain, five earlier unseen conventional, thread or warm acupuncture trial titles from the ALG-10 metadata: PMC5015670, PMC6291972, PMC7412620, PMC7717797, PMC8217681.
- Keep the order, unavailable papers and zero-eligible papers. Do not select by table layout, change the reader or revise maps after seeing unmasked results. Record reported plans separately. Jun (PMC6168192) is development only.

### Procedure

1. Freeze reader, tests and roster. Retrieve JATS from PMC OAI. Use `python -m scripts.map_pain_tables --packet ... --out packet.json` from backend. Treat source text as untrusted data. Summarize only tables, headings, notes and method passages. Masked packets are for this task only, not a guarantee of document anonymization.
2. Describe each rectangular region as 1-based data rows, columns, source group and visit selectors, optional single-heading section row and a verbatim pain and instrument definition. A row selector reads a label from that row at the specified column. A column selector reads a header from that column at the specified tier. Caption is allowed for baseline. Do not enter observations, infer sample sizes or force a mapping without support. Freeze the layouts before unmasking the tables. Preserve unsupported and rejected cases.
3. Transcribe the reference separately before running either reader. Count printed absolute arm-level pain VAS, numerical rating or NPRS means with explicit table SD, repeated coordinates included. Exclude change scores, aggregate populations, medians, intervals, unclear dispersion and other outcomes. Keep literal group labels minus sample size and normalize straightforward visits as in ALG-12, keeping screening distinct. This is printed table fidelity, not independent evidence.
4. Compare numeric candidates by cell, both printed numbers and SD coordinate. Separately score arm, visit and their intersection with exact candidates using the frozen ALG-12 scorer. Report unsupported proposals and held cells. Equal pairs across different visits are review signals only. Keep both anchors, never infer a shared participant or change a date. Neither comparisons nor independent counting are authorized.

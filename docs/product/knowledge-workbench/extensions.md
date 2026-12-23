# Evidence Workbench extensions

[Work log](../../../TODO.md#knowledge-workbench) · [Engineering](engineering.md) · [Review protocol](review-and-evaluation.md#measure-fidelity-and-effort-separately)

These extensions run in isolated services or the offline browser demonstration.
The public application has no new route. Simulated readings are separate from
the original private KW-11 ledger. No inference, funding or approval follows
from opening a bookmark, transferring a file or inspecting a diagram.

## KW-13 · Reopen a question

In Researcher mode, choose **Hypergraph**, switch to the list, open
**Saved graphs**, name the view and save it. Reload, select **Approved items
only** and reopen the saved view. The stricter filter still applies. From
the same dialog, **Apply filter here** explicitly changes the current question's
scope without navigating to a different question. Reopen the named view again
to recover the list. Zoom, pins, expanded details, the layer and selection are
part of the local state. The browser stores simulation settings, never a service
response. A policy change disables reopening. Older selections without a
recorded scope cannot supply a filter.

The picker checks branch, pin, participant, measurement and publication IDs
against the question and snapshot. A pin on another finding can survive a
change of outcome. A report must still support the selected finding.
If a saved row is unusable, its valid neighbors can still be opened. The
picker warns and disables writes to preserve the original storage. A broken
JSON container still blocks access. No automatic repair is attempted.

The [isolated API](../../../backend/app/api/workbench.py) has a different trust
boundary. All operations require access to the project and re-evaluate the
selection against current policy. The client stores a portable bookmark.
There is no new database table or cross-device synchronization.

| Operation | Input | Result |
| --- | --- | --- |
| `POST /bookmark` | Selection, current key, name, layout | Owner and project bound view. Only visible node coordinates within the canvas are accepted. |
| `POST /reopen` | Saved view | Fresh answer or refusal for a different actor, project, scope, revision or policy. Positions are presentation hints. |
| `POST /expand` | Current selection and key | Up to three whole attachments in order. Never split the connectors of a step. Keep focus and pinned branches. |
| `POST /window` | Selection, offset, limit, prior window version | Current graph, page of omission reasons, total, next offset and version. Defaults to 30 entries, maximum 100. Missing or obsolete versions stop continuation. |

Paths are relative to `/workbench/{project_id}`. The isolated choice projection
retains a 24-node and 32-link ceiling. A saved layout beyond 20 nodes switches
to the list. The expansion test begins with 27 attachments and one pin. After
six expansions 8 remain folded and the client must narrow the view. A single
oversized relation cannot be split. Download still resolves the full selection
on the server, independent of the current omission page.

### Manual CSV

The [pilot sample](../../../backend/tests/fixtures/workbench-manual.csv)
uses a synthetic three-assertion referral. The [adapter](../../../backend/app/services/workbench_csv.py)
maps one row per statement. Use an H0 author session and keep the exported
`CsvFile` envelope. Version, manifest digest, external snapshot, column mapping,
page checks and resolved anchors travel with the CSV. Preview the file with
`preview_csv` before calling `import_csv`. The latter repeats validation and
uses the existing idempotent H0 operation with an expected edition number.

| Fields | Preservation and limits |
| --- | --- |
| `external_id`, `kind` | Unique assertion ID and type. Never infer a kind from prose. |
| `source_id`, `page_or_section` | First cited document revision and page. The pilot expects a numeric page. Other anchors stay in the structured field. |
| `original_text` | Display wording, quoted for newlines, accents and delimiters. A leading spreadsheet operator is escaped. |
| `structured` | Complete typed revision JSON including roles, option links, modality, conditions, original wording and provenance. All flat values must match it. |

Renamed columns need explicit mappings. Extra, missing or duplicate columns
fail validation. Blank or absent structured fields require manual work and
block import of the entire file. Do not recover graph semantics from flattened
columns. The CSV omits project membership, source files, page authorization,
freeze state, review history, costs and approvals. An identical pinned manifest
can be used in a separate project. That project gets its own identity and
cannot freeze a draft with missing checks. The JSON review archive remains
the replay format for H1.

## KW-14 · Inspect structure without executing it

- With `kw14.1`, the proposal path can read a previously located table cell or
  directed diagram branch registered on a selected page. Wording must match
  the cell value or branch label exactly. The source anchor retains headers,
  units, coordinates or connector endpoints. A model cannot attest to visual
  inspection. Pages and visual anchors remain unresolved until checked.
  The service does not discover arbitrary regions in raw scans.
- A finding citing cells must cite its exact outcome unit. Other cited units
  must occur on quantity qualifiers. For example, yield in percent and duration
  in weeks can share a row. A mass unit in either position holds the entire
  proposal batch when no mass qualifier exists. This checks unit coverage only.
  A reviewer still needs to match values to columns and inspect the headers.
  No unit conversion is inferred.
- [Documentary descriptions](../../../backend/app/services/workbench_documentary.py)
  preserve instrument and score versions, thresholds, units, inputs, missing
  data handling, limitations and permissions. Sequences follow explicit step
  references even when storage order differs. No score or recommendation is
  computed for an individual.
- The optional extract list uses the latest eligible members under an expected
  projection key. It retains admission, verification, approval, source IDs,
  direction and contested scopes. Disabled extracts are absent, while enabled
  extracts for an empty projection are an empty tuple. The wording is the
  assertion's recorded wording. Consult the cited anchor to verify it.
- A reviewer can record an `align` event for a pending indeterminate group.
  Partition both arms exactly once, give a rationale for each correspondence
  and check all affected anchors. One-sided entries remain visible. Alignment
  alone never resolves H1, changes the original comparison or awards credit.
  A separate decision is required. Undo and authorized JSON replay preserve
  both readings. Historical events omit the empty partition from their hashes.

## KW-15 · Evaluation readiness

The [protocol rehearsal](../../../backend/app/services/workbench_protocol.py)
checks disjoint tuning, fidelity and timing passages. It consumes adjudicated
meaning IDs. A partial or unsupported proposal has its own ID and cannot count
as a hit. For each passage retain the raw units, confirmed machine-only
additions, corrections, rejections and residual critical differences.
Unresolved items suppress the passage's final metrics. Empty denominators
remain unavailable. Do not average passage ratios into a corpus score.

For effort, two readers take opposite modes on the first matched lot and swap
on the second. Record preparation, verification, correction, arbitration and
integration in active seconds. Record elapsed time and interruptions separately.
A paired difference is assisted minus manual active seconds, shown only when
both independently scored outputs meet the predefined quality target.
Role and passage identifiers can detect reuse but cannot prove independence.

The [synthetic test](../../../backend/tests/test_workbench_protocol.py) emits
one strict machine hit in three attempts, one shared missing unit and one
critical residual. The second timing lot lacks quality adjudication. No
participant data, human accuracy estimate or time saving has been measured.
The real protocol requires two reference readers, an independent adjudicator,
fresh material, blinded scoring and separate paired sessions.

## KW-16 · Refresh, governance and scale

The isolated question API and export manifest carry the same omission reasons.
When a prerequisite is withheld, `blocked_by` lists its immediate revision ID.
Follow those IDs across omission pages within the same version to reach a
direct withdrawal. Empty lists are omitted for compatibility. A synthetic
three-document test checks two dependency links, preservation of a separate
branch and rejection of the obsolete download. The omission list contains
no withdrawn passages. It does not identify a source outside the authorized
reading or issue a notification.

### Refresh policy for a connected service

This is a proposed operating procedure. The isolated adapter rejects changed
bytes. It does not poll sources, change a live graph or issue public alerts.

1. A source maintainer records the authority, jurisdiction, locator, retrieval
   time, usage rights, revision and complete file digest. Unchanged bytes
   are a repeat observation. A new digest, withdrawal or correction is a new
   event. Keep the prior revision readable for authorized audit.
2. Quarantine an unexpected format, missing locator, changed identifier or
   altered measurement protocol. A contributor compares the old and new
   passages without inheriting their evidence or approval status.
3. Traverse affected citation and dependency edges, deduplicating by source
   revision and assertion revision. Record the direct and indirect paths.
   Sharing a concept alone cannot trigger a scientific change. One review
   batch can inform several cards. Each card retains its own editorial decision.
4. An independent domain reviewer checks missing and conflicting assertions.
   Require a separate adjudicator for unresolved critical disagreements. The
   original contributor cannot approve their revision. A reviewer’s decision
   adds no scientific vote. Release to a practitioner view requires an editor
   to approve the exact wording, evidence version, jurisdiction and language.
5. For a withdrawal, invalidate dependent eligibility and recalculate both
   arms before restoring search, caches, bookmarks or exports. A credible
   safety conflict suspends affected wording for review. A routine update
   can leave the prior checked edition available with its date. Never
   retroactively rewrite a frozen release or an export already downloaded.
6. Write actor, timestamp, reason, previous state and input digests at every
   transition. Refuse stale decisions and record dissent. Resume a suspended
   card only after new approval. Reviewers must disclose conflicts and
   recuse themselves when independence is compromised.

### Second domain and interchange

The [offline adapter](../../../backend/scripts/kw16.py) checks whole-file
SHA-256 before parsing both source files in [the benchmark index](sources-and-decisions.md#image-classification-benchmark).
For reproduction, place the unmodified files from the pinned timm release
under `.temp/workbench/` with the prefix `kw16-` and run
`python -m scripts.kw16` from `backend/`. No test requires a remote download.

| Source | Rows in file excluding header | Selected rows | Top-1 accuracy in checkpoint order |
| --- | ---: | --- | --- |
| [B6, validation](https://github.com/huggingface/pytorch-image-models/blob/v1.0.22/results/results-imagenet.csv?plain=1#L1363-L1378) | 1,556 | 1363, 1378 | 76.542%, 76.156% |
| [B7, matched frequency](https://github.com/huggingface/pytorch-image-models/blob/v1.0.22/results/results-imagenetv2-matched-frequency.csv?plain=1#L1389-L1404) | 1,556 | 1389, 1404 | 63.540%, 63.190% |

The checkpoint order is `tf_efficientnet_b0.in1k`, then `resnet50.tv_in1k`.
Each reading retains its exact numeric string, header, coordinates, file
identity, checkpoint, protocol, input resolution, crop and interpolation.
These four values matched the existing browser example. Both files originate
from the same registry. Dataset splits remain distinct. No comparison across
different preprocessing settings is presented as an isolated model effect.

The adapter intentionally drops all other checkpoints, ranks, error rates,
top-5 accuracy, parameter counts and reported differences. It is read-only
and cannot reconstruct either file. Monitored upstream changes need a new
schema review. This test supports these two specific inputs only. No
external clinical interchange schema or production synchronization is assumed.

### Measurements

On the local Windows development machine on 23 December 2026, 31 timed
reads of the two pinned CSVs after one warm-up took 10.99 ms median and
13.76 ms nearest-rank p95 for paired verification, parsing and selection.

Run `python -m tests.bench_workbench_scale` from `backend/` with development
dependencies. Each row gives the median of 11 timed runs after one warm-up
on synthetic steps linked to one referral. Seven visible nodes stay fixed.
Selection includes validation and policy admission. Resolution starts from a
prepared reading. Payload sizes are UTF-8 bytes before transport compression.

| Assertions | Selection (ms) | Resolution (ms) | Full answer | First window |
| ---: | ---: | ---: | ---: | ---: |
| 3 | 0.835 | 0.527 | 2,635 | 2,771 |
| 30 | 5.151 | 0.992 | 3,839 | 3,976 |
| 300 | 46.246 | 3.202 | 16,186 | 4,143 |
| 3,000 | 761.701 | 36.325 | 142,383 | 4,170 |

The window deliberately adds metadata for small answers. At 3,000 assertions
it reduces the first response by approximately 97%. Authorization and full
selection still run before paging. This saves transfer bytes, not selection
CPU. The benchmark excludes database access, rendering, network time and
concurrent readers. It does not establish a service level or a safe deployment
size.

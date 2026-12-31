# 📘 Design Brief — HyphaGraph (MVP)

## Four journeys on the research site

### Entering the medical workbench

The neutral home page opens in Physician mode. Signed-in readers can select
their preferred home mode in Settings for this account on this browser.
Switching modes while reading leaves that preference unchanged. An explicit
link to a search, a catalogue, a study or a review keeps its own context.
Use [Researcher](https://algiagraph.com/?mode=research) to open the research
home directly.

Switching to Physician from a general topic graph opens the same ranked
clinical questions as choosing the theme on the home page. A graph and
a study question can share an identifier. A specific study, source or
result selected by the reader keeps its own context across modes.

### Reading a pair of published results

The six featured topics use the existing public reading in each mode. The
concept list remains ranked by the live API. The question is attached by topic
ID and slug. The reader checks both claim memberships, relation and source
revisions, original extraction, article locations and indexed hashes. A
changed selection hides the entire response, leaving the full graph available.

The bilingual [AI selections](../../frontend/src/components/research/studySelections.json)
are a dated documentary reading of two results per question. They include
the extraction model in the live trace and the digest of the archived AI
compilation. They do not create publications, private drafts, approvals or
graph decisions. Keep estimates as reported and give direct access to
the full study and other findings. The fibromyalgia timing issue and
the BASDAI direction discrepancy remain visible. The low-back-pain reading
traces [a retracted trial](https://pubmed.ncbi.nlm.nih.gov/38393296/) in
two reviews and draws no efficacy conclusion. Keep HAS exercises separate.

### Switching modes and contributing

Physician and Researcher are public reading modes. Changing the mode preserves the question, claim, relation and filters. The first physician question pairs the French HAS guidance for adult fibromyalgia (June 2025, section 10.4.5, page 172) with separately labelled evidence retrieved by exact graph identity. Without linked guidance, show the gap. Never use private editorial text as public guidance.

Prepare lists the signed-in user's graphs, submissions and outgoing requests. Review lists assignments and the user's reviewer identifier. A named, verified account is required for review. These are functions, not registration profiles or evidence of clinical qualification. A private editorial agreement never confers clinical validation.

To approve the wording of a physician card, the assigned reviewer needs
[documented expertise for that subject and version](PRACTITIONER_KNOWLEDGE.md#verify-a-reviewer).
Without it, Review still allows a request for changes. The public AI warning
returns on the next read when the check expires or is withdrawn.

Contribute on a research finding offers a direct correction request or a working dossier. The first freezes one finding and sends it to the designated reviewer. The second saves an explicit private selection. Only submission shares a specific version. A reply is recorded separately from a graph decision. Neither action updates the common graph.

### Reviewing a corrected graph

From the received selection, open the supporting passage, check the corrected qualifier against the original and either return the graph or clear it for drafting. If a previously submitted card was part of the original comparison, assess its actual text separately. Keep, revise and seek another opinion require a reason and have no default. Save both assessments together. The original card remains a historical record. The reviewer can reopen the precise text and the graph history after reloading.

Source excerpts are short, curated navigation aids in `backend/data/field_review_fragments.json`. Match the indexed article digest, PMID, PMCID, correction field and block. The independent [PMC XML](https://pmc-oa-opendata.s3.amazonaws.com/PMC8820460.1/PMC8820460.1.xml) used to verify the two Time Point cells has its own byte digest. For other passages, show the supplied location without inventing a quotation. A confirmation records the reviewer's statement, not proof of reading an external website.

### Correcting a working graph after a comparison

When a reviewer requests a graph revision, Prepare offers Correct graph on the affected shared review. Choose a retained result and edit its time point, comparator or outcome measure. The original value remains visible. A prior wording on the same field and supporting location can prefill the form. Check the paper and record a reason. The locator is an author annotation.

Saving creates a private successor. The qualified value appears in the working graph, summary and text export. The source assertion remains unchanged. The review handoff includes the full selection for context, highlights the changed field and addresses the prior reviewer. A new review starts without earlier drafting permission or card approval. Inspect the old opinion via Evidence and history. No corrected version is applied to public graph data by this flow.

### Comparing an import and its consequences

Open Compare versions from a shared review or its read-only card. Source compares the original assertion literally against two imported texts. Absence of an exact match does not imply absence of evidence. A bounded preview between the shared prefix and suffix can contain unchanged lines. Jump to the original article when a verified locator exists.

Graph and card compares the recorded extraction with its current revision, including timing and effect estimate. Inspect the contributor's interpretation and supporting location separately. Expand omitted evidence. Inspect the latest submitted wording and cited limitations. The private author draft is outside this comparison.

Opinion records separate keep, revise or unclear choices and a required reason. The reviewer can amend by adding another entry. The author sees the history and can prepare a new selection. The opinion cannot unlock or approve a card. Missing editions require manual inspection. This comparison concerns one publication and the findings in the submitted review boundary. It cannot determine a change in scientific consensus.

### Reassessing work after a publication changes

Prepare and Review group affected work by publication at load or refresh. Each graph appears once per affected source in the queue, using the latest version visible to the viewer. An author's newer private selection does not disclose its existence to a prior reviewer. Counts include only visible cards and never count text revisions as separate cards. Older submissions remain available in the existing lists.

1. Inspect the cause. The imported text, abstract, bibliographic reference, quality assessment and extraction may change independently. A new source record can warrant checking the interpretation even when the extracted finding has the same revision. An import date is not a new journal publication date.
2. Open one selection or its read-only card. Distinguish retained findings from context outside the selection. For cited corrections, identify which fields of the latest accessible card depend on the affected findings. The rest of the selection remains part of the review boundary. An omitted result may still affect the conclusion.
3. Only the owner can start a private successor. Inspect the edition references and confirm creation. Changed or unavailable selected findings require manual reselection. For unchanged pins, use the new source editions and leave affected proposals in history. Submit the new revision explicitly. The earlier reading, card, decisions and citations remain accessible on their own version.
4. A reviewer can inspect the blocked card but cannot edit or approve it. A new submission needs its own drafting decision. The system never infers a new clinical position from a document change.

This is an on-demand work queue. It does not send notifications or monitor external publishers. Refreshing compares recorded revision IDs. Opening a review and each write additionally check the full current claim group, including new results, source locations and conflicts.

### Keeping an unsent correction

From a finding, choose Contribute and Propose a correction. Give a reason and save privately without a reviewer. Prepare shows active drafts before dossiers. On the same relation revision, Contribute offers the author's current draft directly. A different user gets their own entry point. Resume on another device with the same account. Earlier versions are available in the active draft. The reviewer field starts empty and is never saved.

Save edits before sending a specific version. Submission requires an explicitly chosen, different verified account. Only the final request appears in Review. Changes to the evidence block editing and sending while leaving the saved text available for reference. A network failure offers retry. Archiving requires confirmation and leaves the version history in the account. The active list excludes archived and sent versions.

#### Mobile verification in development

1. Open the [pain finding](https://dev.algiagraph.com/?topic=acupuncture&context=fibromyalgia&claim=282437f2171d1406&relation=58b10d30-f3d4-40ba-b533-f1a4ee025d48) as a preparer. Select the time point, enter a question and a proposal, then save without a reviewer. Check Prepare and the shortcut on the original relation.
2. Open the same result with a different account. Confirm that neither the shortcut nor the draft appears. Return as the author in a fresh session. Edit the wording, save and reload. Check the first wording under Previous versions.
3. Send the second version to the other test account. Inspect table 2, row 9, column 4 and compare the extracted timing with the proposal. Only the submitted wording and original evidence should reach the reviewer. Reply with an explicit test label, confirm receipt in Prepare and verify the live result remains unchanged.

### Revising a proposal after feedback

1. Return to the same finding and choose Contribute. A pending request opens directly. After a reply, the author can read the response or start an independent correction. A current private draft takes priority. Prepare retains the earlier exchanges.
2. Open the response and choose Revise my suggestion. The private draft retains the field, evidence, question and proposed wording. The reviewer feedback is separate and the recipient starts empty. A superseded response links to the latest request.
3. Edit the question or proposed wording, save and explicitly choose a reviewer. Changing just the selected field is insufficient. A change to the recorded evidence blocks resubmission. Use the current result to start a fresh assessment.
4. Review shows the extracted value, earlier and revised wording where different, and a link to the previous exchange. The server exposes the link only to participants in both rounds. A new recipient sees the new request and its evidence alone. Authors must still check any text they choose to paste.

A reply closes one request. It cannot change a scientific assertion, validate a clinical card or authorize reuse. Test on protected dev with disposable accounts. Public checks are read-only.

### Using a reviewed suggestion in a practitioner draft

1. Open a reply in Prepare. For the latest answered suggestion with no active draft, choose Add to a selection. The author can name a new private selection or append to one on the same topic. Review the reply first. It may disagree with the author's wording. A question without proposed wording can be revised first.
2. Inspect the proposal next to the selection. Check the original extraction and publication. Removing the proposal keeps the documentary finding in a new revision. A separate copy of the pins starts without private proposals.
3. Submit the exact selection to a named reviewer. The reviewer can return it or explicitly accept the attached readings for drafting. Opening the private exchange still requires original participation. The common graph and research synthesis retain the extracted findings, including contradictions.
4. In the practitioner draft, cite a cleared proposal in the message or limitations. The editor inserts the wording when it fits. Longer wording can be paraphrased with the reference attached. Check the meaning before saving. Removing a reference keeps the author's text. Each saved version retains its own citations.
5. The editorial reviewer sees only submitted versions. Open the cited correction to inspect the frozen source, selected field and original extraction, then return to the exchange if authorized. The graph decision and the editorial decision have separate actors, timestamps and reasons. Nothing in this workflow publishes guidance or certifies clinical validity.

The optional supporting location is shared with the proposal. For a table result, identify a supplementary figure or a different table that clarifies the interpretation. The editor accepts a section link only for the same recorded PMC article. The author-supplied location appears separately from the extraction, including on historical cards. In the acupuncture example, compare the trials from supplementary figure 1B with table 1 for timing and table 2 for the pooled value.

### Checking one extracted field

The sender chooses the whole result or an available measure, comparator or time point. Display the selected value unchanged beside the proposal in the private exchange. Preserve the source and relation revision IDs, source title, original assertion, the three context strings, statistical support and the available evidence pointer in the same request. The server rebuilds the preview before sending and rejects drift. Only the sender chooses the field and the proposed change. Missing fields are unavailable as targets. A general request remains possible.

Use the same passage reader on both sides. Resolve the saved pointer against both frozen revisions. Older requests can lack this context. Never fill gaps from a newer edition. Keep a separate link to the current graph. The proposal and reply do not update a statement or certify its meaning.

#### Example for research review

[Acupuncture and fibromyalgia, pain at latest follow-up](https://algiagraph.com/?topic=acupuncture&context=fibromyalgia&claim=282437f2171d1406&relation=58b10d30-f3d4-40ba-b533-f1a4ee025d48). The extracted timeframe says “Latest follow-up (1 to 12 months after treatment, varies by trial)”. Proposed wording pending human review is “Last available follow-up in each contributing trial. Timing and reference points varied.”

[Table 2 of the review](https://pmc.ncbi.nlm.nih.gov/articles/PMC8820460/#t0002), body row 9, column 4 reports the standardized mean difference for pain. [Supplementary figure 1B](https://www.dovepress.com/get_supplementary_file.php?f=351320.zip) identifies four contributions, with 154 and 202 participants respectively in the two pooled groups. Match those studies to [Table 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC8820460/#t0001) before interpreting the time origin.

| Contributing trial | Experimental / control counts in figure 1B | Control information | Last scheduled assessment in Table 1 |
| --- | --- | --- | --- |
| [Assefi 2005](https://pubmed.ncbi.nlm.nih.gov/15998750/) | 25 / 71 | Three pooled control arms | Six months after treatment |
| [Karatay 2018](https://pubmed.ncbi.nlm.nih.gov/29220534/) | 24 / 25 | The review lists two controls. The count matches the sham group. Confirm arm coding separately. | Three months after treatment |
| [Martin 2006](https://pubmed.ncbi.nlm.nih.gov/16770975/) | 25 / 24 | Simulated acupuncture | Seven months after treatment |
| [Vas 2016](https://pubmed.ncbi.nlm.nih.gov/26879181/) | 80 / 82 | Sham acupuncture | Twelve months from the first session |

The dates come from the schedules and the review's last-visit rule. Figure 1B provides study identities and sample sizes. Its rows do not independently establish the visit date or identify every control arm. Preserve the effect estimate, comparator and original extraction during this timing check. This example records an AI-assisted review proposal only.

### Research synthesis by outcome

The Researcher view indexes the existing claim groups for a selected pair in either order. Include one agent, one condition and one target or outcome, at least one finding, and an unambiguous join to the recorded relations and sources. Group by agent, relation kind, target role and target slug for navigation only. Each comparator and qualifier stays on its original claim. The full list retains contextual claims, combinations, other roles and groups with incomplete links. The disagreement filter applies before indexing.

List outcomes with located passages first, then by distinct source coverage and finding count. Within an outcome show groups with more located passages first, then placebo or sham contrasts, then more sources. Ordering supports inspection and does not rank clinical value. A source may contribute several findings or supply context. Source counts are distinct within each outcome, not counts of independent trials. No new effect, certainty or agreement is inferred. A source conflict takes precedence over direction counts, with the original counts available inside the group.

Use the existing graph and publication comparison routes. The two-publication shortcut requires exactly two located records from different sources in a findings-only group. Distinct estimates, scales and comparator names remain visible. Missing passage anchors do not imply missing scientific evidence. The index is computed from the current reading without new queries or private material.

### Automatic publication locations

In Researcher, comparison and the working graph, expose four distinct locations in priority order.

1. Checked catalogue entries retain the edition, original excerpt and any scope or conflict warnings. The five existing publication anchors are unchanged.
2. An automatic PubMed location points to a single exact occurrence of the recorded assertion in a recognized imported abstract. The service requires a matching title header, PMID, canonical URL, import method and known document boundaries. Text must have 55–1,200 characters, at least six words of two or more letters, and sentence boundaries. Only outer whitespace is trimmed. The stored abstract digest, one-based paragraph and zero-based Unicode character range with exclusive end refer to the imported edition. PubMed may subsequently change the text or render it differently. Browser highlighting is optional.
3. A publisher XML location ties an attributed working note to a sentence in a paragraph, a physical table row or a figure caption in a pinned PMC edition. Open the excerpt from the outcome, then follow the PMC link to its section, table or figure. The current web edition can move or remove anchors. Keep extracted measure, comparator and time in a separate disclosure for inspection. Expand provenance for both revisions, the block offset and digests. The matching sentence may omit qualifications elsewhere in the paragraph.
4. An attributed transcription identifies one exact line of working notes appended after the abstract. The line number is one-based, relative to the notes after their attribution URL. Its cited PubMed or PMC link is a lead. The assertion can be inspected separately from the publication. This cannot establish a quotation or confirm the cited article's contents. Explicitly flag ambiguous matches.

An unknown layout, duplicate occurrence, incomplete identity or missing original does not justify an automatic quote. Use only the text already present on a reading. No approximate matching, numeric inference, new document exposure, human validation, evidence weight changes or new permissions to transfer a statement. Only the catalogue can populate the existing publication passage field. A location can apply to context as well as a finding. Counts refer to relation records, including multiple records that share a source.

Run `uv run python -m scripts.measure_abstract_locations` in the backend to measure the current corpus using the API read model and a read-only PostgreSQL snapshot. The population is non-rejected relations with current confirmed source and relation revisions. Confirmation is a storage status. The report separates findings, context, working transcriptions and unlocated records.

#### Replaying full-text locations

From `backend/`, run `uv run python -m scripts.index_article_locations SNAPSHOT.jsonl TRUSTED_XML_DIR [ADDITIONAL_XML ...]`. The December build used the PAIN-MA-294 post-import snapshot, the local PAIN-MA XML archive and the separately retained PMC4105202 edition. Default replay compares against `data/article_locations.json`. Use `--write PATH` only for an intentional rebuild. Review the diff and exceptions before deployment. An archive change can affect replay. The API does no remote fetching and the pointer file excludes article bodies.

Require matching PMID, PMCID, DOI and title, a unique edition and a matching scientific key including direction, scope, evidence and participant roles. Match the statistic and excerpt after whitespace normalization. Number paragraphs directly under their section and rows within the table body from one, including group headings. The row reproduces physical cells joined by pipes. A column requires a unique whole-cell match and a usable grid adjusted for row and column spans. Its heading describes that cell. A preceding label is only the immediately previous single-label row. No graph pixels are interpreted. A caption location concerns the caption alone.

Document SHA-256 covers raw XML bytes. The excerpt digest uses the service's compact UTF-8 JSON string encoding. Offsets count Unicode characters after normalization. The coverage report counts cells within rows and separates ambiguous records from remaining unmatched notes. Counts measure traceability only. Check comparator arms, measurement and timing against the full methods and tables before drawing any conclusion.

## 0. Content overview

```
Home
About

EntityList
EntityDetail
EntityGraph

SourceList
SourceDetail

RelationList
RelationDetail

CreateEntity
CreateRelation
EditRelation

Synthesis
Disagreements

Search
GraphExplorer

Account
Admin
```

## 1. Context and Product Vision

### 1.1 Context
HyphaGraph is a web application dedicated to **evidence-based knowledge synthesis** in domains where information is:

- heterogeneous  
- sometimes contradictory  
- incomplete or evolving  
- supported by sources of unequal quality  

Typical domains include medicine, science, public policy, or any field requiring **auditable reasoning**.

People can use the interface without prior knowledge of graphs, databases or formal logic.

#### Functional roles

The medical workbench has four functional roles. The French labels match the product vocabulary. Other domains can adapt the labels while keeping the same responsibilities.

| Role | Who | Purpose |
| --- | --- | --- |
| **Physician** (Médecin) | End user | Consult a practical answer, its conditions, limits, sources and validation status. |
| **Researcher** (Chercheur) | End user | Explore the hypergraph, compare conflicting findings, trace claims to passages and develop research questions or syntheses. |
| **Prepare** (Préparer) | Staff, volunteers or AI | Assemble or correct a draft graph or card, link each statement to evidence and submit a specific revision for review. |
| **Review** (Relire) | Staff, volunteers or AI | Check the submitted revision against the sources, identify omissions or discrepancies and suggest corrections. Only a qualified human reviewer can approve it. |

Anyone can switch between Physician and Researcher for the same question. Neither reading grants editorial rights. A physician or researcher may also volunteer to prepare or review work. Checking one's own draft does not constitute independent review.

**AI review is advisory.** Even if AI prepares a draft and a second AI finds no issues, the draft remains unvalidated. Only a human reviewer with sufficient expertise in the subject can approve a specific revision. Record preparation, review findings and approval separately, including the origin of machine contributions and the reason for the human decision. Graph approval does not approve the card or publish it.

---

### 1.2 UX Vision

> **Enable users to quickly understand what is known,  
> clearly see what this knowledge is based on,  
> and immediately identify where consensus is weak or disputed.**

Core UX principles:
- scientific honesty (no oversimplification)
- systematic traceability
- progressive disclosure of complexity
- clear separation between navigation, exploration, and evidence

---

## 2. General Design Principles

### 2.1 Fundamental Rules

- The interface must **never hide contradictions**
- Syntheses must **never appear as absolute truth**
- Every conclusion must be **traceable to its sources**
- Complexity should be **revealed progressively**, never imposed upfront

---

### 2.1b Visual Language

Based on the Horizon UI template (Figma community file, see `TODO-redesign.md`):
DM Sans, violet primary, navy text, white cards with 20px radius and a soft
shadow on a blue-grey page, light and dark modes. Tokens live in
`frontend/src/theme/`; shared building blocks in `frontend/src/components/ui/`
(`PageHeader`, `SectionCard`, `DataTableCard`, `StatCard`, `StatusBadge`,
`DirectionBadge`, loading / empty / error states, `AuthCard`). Text colours
must reach WCAG AA (4.5:1) in both modes; the template's pale greys and greens
are used only for fills and borders. Evidence direction is never shown by
colour alone (icon + label).

---

### 2.2 Clear UI Responsibilities

| UI Element | Responsibility |
|----------|----------------|
| Sidebar (main menu) | Global navigation |
| Navbar | Location (breadcrumb), search, colour mode, language, account |
| Pages | Context changes |
| Filter drawer (right side) | Filters / point of view |
| Cards / tables | Reading & decision |
| Detail views | Evidence & audit |

---

### 2.3 Responsive Design Requirements

The application must provide **optimal user experience on both desktop and mobile devices**.

#### 2.3.1 Breakpoint Strategy

The interface adapts to screen sizes using Material-UI breakpoints:

- **Mobile** (xs/sm): 0-899px — Optimized for touch and narrow screens
- **Desktop** (md+): 900px+ — Full feature display with mouse/keyboard
- **Wide** (lg+): 1200px+ — the sidebar is permanently visible; below 1200px it
  opens as a temporary drawer from the navbar menu button (290px of sidebar
  leaves too little content width between 900 and 1200px)

#### 2.3.2 Mobile Adaptations (xs/sm)

**Navigation:**
- Menu button in the navbar opens the sidebar as a temporary drawer (290px)
- All main pages accessible via drawer
- Language switcher integrated in drawer
- User profile information in drawer footer

**Layout:**
- Reduced padding and margins for content efficiency
- Smaller typography and icon sizes
- Stackable components (vertical flow)
- Touch-friendly hit targets (minimum 44px)

**Interactions:**
- Expandable/collapsible sections for complex menus
- Drawer auto-closes after navigation
- No hover states (touch-only)

#### 2.3.3 Desktop Experience (md+)

**Navigation:**
- Fixed sidebar on the left (from `lg`), sections Explore / Contribute /
  Administration, entity categories as collapsible sub-entries
- Navbar above the content: breadcrumb, global search field, colour mode,
  language, account
- All actions accessible without drawer

**Layout:**
- Optimal use of horizontal space
- Multi-column layouts where appropriate
- Sidebar filters remain visible when open

#### 2.3.4 Design Constraints

The responsive implementation must preserve:

- **Scientific honesty** — No information hidden on mobile
- **Traceability** — Evidence links functional on all devices
- **Clarity** — Navigation structure clear on any screen size
- **Performance** — Fast load times on mobile networks

---

## 3. Page Architecture

### 3.1 Root Pages (Main Menu)

Listed in the sidebar (`frontend/src/config/navigation.ts` is the single source):

- **Explore** (everyone): Home `/`, Entities `/entities` (+ UI categories),
  Sources `/sources`, Relations `/relations`, Inferences `/inferences`
- **Contribute** (signed in, collapsible): add a source, PubMed import, source
  discovery, bulk extraction, imports, create entity / relation, relations in bulk
- **Administration** (superusers): review queue, administration

Search (`/search`) is reached from the navbar field; account pages from the
navbar avatar or login button.

---

### 3.2 Contextual Pages (Secondary Navigation)

Accessible only through interactions within pages:

- Entity detail → `/entities/:entityId`
- Claim detail → `/entities/:entityId/claims/:claimId` (computed reading of one claim and its source chain)
- Claim evidence → `/entities/:entityId/claims/:claimId/evidence`
- Source detail → `/sources/:sourceId`

---

## 4. Main Navigation (Sidebar and Navbar)

### 4.1 Objective
Allow users to **switch global context at any time**.

### 4.2 Expected Content
- Sidebar: product name (returns to Home), the sections of §3.1, "Report a problem"
- Navbar: breadcrumb (section / page), global search entry, colour mode,
  language, user menu or login
- The page title stays in the page (its single `h1`), not in the navbar

### 4.3 Constraints
- Always visible
- No filters
- No domain-specific logic
- No hidden access to main pages

> The visual form follows the Horizon UI based design (`TODO-redesign.md`), as long as these rules are respected.

---

## 5. Drawer (Side Panel)

### 5.1 General Role
Filter drawers are **strictly reserved for filters** and open on the **right**.
They must **never be used for main navigation**. (Below `lg`, the sidebar itself
slides in from the left as a temporary drawer: that is the main navigation, not
a filter drawer.)

---

### 5.2 Drawer — Entities List (`/entities`)

#### Objective
Help physicians or experts **narrow down relevant entities** using clinical or scientific criteria.

#### Expected Filter Types
- Entity type (drug, disease, symptom, etc.)
- Clinical effects / derived properties
- Level of consensus
- Overall evidence quality
- Time relevance

#### Constraints
- Filters must use **domain language**
- Based on **derived properties**, not free text
- Filters affect displayed results, **not underlying calculations**

---

### 5.3 Drawer — Entity Detail (`/entities/:id`)

#### Objective
Allow users to **change their analytical point of view** on a single entity.

#### Expected Filter Types
- Evidence direction (supports / contradicts / heterogeneous)
- Study type
- Publication year
- Minimum source authority

#### Constraints
- Filters must never change:
  - consensus status
  - computed scores
- A clear indication must appear when evidence is hidden by filters

---

### 5.4 Drawer — Sources List (`/sources`)

#### Objective
Support **critical reading of the literature**.

#### Expected Filter Types
- Study type
- Publication year
- Authority score
- Domain / topic
- Role in the graph (pillar, supporting, contradictory)

---

## 6. Pages — Expected Content

### 6.1 Home

#### Objective
Quick orientation.

#### Expected Content
- Entry points to Entities
- Entry points to Sources
- (Optional) recent or highlighted items

---

### 6.2 Entities — List

#### Objective
Help users **identify relevant entities** efficiently.

#### Expected Content
- List of entity cards or rows
- For each entity:
  - name
  - type
  - 2–3 key clinical properties
  - consensus level
  - global evidence quality indicator
- Primary action: *View entity*

---

### 6.3 Entity — Detail

#### Objective
Answer the question:  
**“What do we actually know about this entity?”**

#### Required Sections
- Header (name, type)
- Short summary (human or LLM, clearly labeled)
- External references (Wikipedia, Vidal, etc.)
- Derived properties with consensus status
- Ranked key sources

#### Constraints
- Clear visual distinction between:
  - narrative summary
  - computed conclusions
- Every property must link to its evidence

---

### 6.4 Property — Detail (Drawer or Dialog)

#### Objective
Explain **how a conclusion is established**.

#### Expected Content
- Consensus status
- Score (if shown)
- Known limitations
- Access to evidence

---

### 6.5 Evidence / Hyperedges

#### Objective
Enable **scientific audit**.

#### Expected Content
- Table or list of evidence items
- Readable relation statement
- Direction (support / contradict)
- Conditions
- Associated source

---

### 6.6 Sources — List

#### Objective
Explore **literature independently from entities**.

#### Expected Content
- Source cards with:
  - title
  - study type
  - year
  - authority
  - usage in the graph
- Action: *View source*

---

### 6.7 Source — Detail

#### Objective
Support in-depth critical reading.

#### Expected Content
- Full metadata
- Abstract or summary
- External links
- Related hyperedges
- Linked entities

---

## 7. Freedom Given to the Designer

The designer has **full freedom** regarding:
- visual style
- typography
- component choice
- layout details
- micro-interactions

As long as:
- page roles are respected
- navigation and filters remain clearly separated
- traceability is always visible
- contradictions are never hidden

---

## 8. UX Success Criteria

The design is considered successful if:

- A physician understands within **30 seconds**:
  - what an entity is
  - whether consensus is strong or weak
- Any relation’s source can be reached in **two clicks or fewer**
- Narrative summaries cannot be confused with scientific conclusions
- Knowledge limitations are clearly perceived

---

### ✅ Conclusion

This design brief defines the **conceptual and functional framework** of the HyphaGraph interface.  
It ensures a UX that is:

- rigorous  
- honest  
- expert-friendly  

while deliberately leaving designers free to **translate these principles into an elegant, efficient, and distinctive interface**.

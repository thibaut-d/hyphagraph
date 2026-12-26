# Evidence workbench

[Four functional roles and approval rules](../UX.md#functional-roles) · [Open the portable demo and rehearse the four journeys](presentation.md)

**Design and delivery plan · [Local interactive UX prototype](design.md) · [Isolated services and extensions](extensions.md)**

[Start a Codex session](CODEX.md) · [Live backlog](../../../TODO.md#knowledge-workbench) · [Sources and decisions](sources-and-decisions.md) · [Visual walkthrough](walkthrough.md)

A reader asks which referral options a guide describes. They see the conditions, two alternatives and the paperwork attached to each one. An expert can trace each branch to the page, compare it with a separately authored account, reject an error and take the reviewed selection into Neo4j. Every step preserves the distinction between an extracted draft, a calculated result and an expert's decision.

![An early French design study showing two referral options, a distinct document for each and the source page.](figures/card.png)

*This early design study predates the [two reading modes](design.md#two-readings-of-one-question). Anyone can open the same question in Practitioner or Researcher mode. Switching requires no account and never validates a draft.*

## The problem to solve

HyphaGraph already turns documentary findings into inspectable claims. A user building a reference base needs more than an effect score. A guide may describe a sequence, an exception or an option without ever reporting an observed effect. Conversely, observing an effect cannot authorize a recommendation. Treating these statements like the same kind of evidence would lose important instructions and inflate apparent support.

Build a reusable workbench that produces a **source-linked draft, a checklist and a comparison report**. Keep the expert's own work independent until they choose to reveal the draft. Test whether this helps people detect omissions and save time, including the time spent rejecting false suggestions. Keep fully manual construction possible.

## Read by role

| If you need to… | Read | What you will find |
| --- | --- | --- |
| Understand the decisions | [Sources and decisions](sources-and-decisions.md) | Source locators, scope, inferences, alternatives and open questions |
| See the experience | [Walkthrough](walkthrough.md) | Five simulated screens, a pathway and an eight-minute scenario |
| Define admissible knowledge | [Model and evidence](model-and-evidence.md) | Typed assertions, semantic scope, evidence filters, provenance, safeguards and M01–M10 |
| Build the interactive views | [Views and Neo4j](views-and-neo4j.md) | Navigation, accessibility, projection, export contract and V01–V08 |
| Design the comparison | [Review and evaluation](review-and-evaluation.md) | H0, A0, H1 and R, alignment, coverage, cost, measurements and RQ01–RQ07 |
| Trace a single question before integration | [R17 handoff](handoff.md) | Reusable components, data ownership, replayable examples and gaps by KW dependency |
| Plan code changes | [Engineering boundaries](engineering.md) | Existing code, proposed operations, persistence and regression risks |
| Resume implementation | [Codex handoff](CODEX.md) and [TODO](../../../TODO.md#knowledge-workbench) | A bounded first task, next-task rule, test commands, priorities and dependencies |

## One engine, four readings

1. **Collect.** Freeze document revisions and selected passages. Account for text, figures, tables and unresolved coverage. Extraction can propose a claim. A reviewer can retrieve its original source.
2. **Represent.** Preserve participants, roles, qualifiers, modality, conditions, logical groups, alternatives, exceptions, ordered steps, measurement instruments and score definitions.
3. **Consolidate.** Determine eligibility before inference. Compute agreement and conflict from comparable findings. Retain the source's actual language for normative rules. Keep a versioned derivation record.
4. **Explore.** A question selects a small neighborhood. Switch between a domain card, a pathway, hyperedge contours and a compact graph. Carry selection, evidence and history across views. Export the displayed compact graph.
5. **Review.** Compare frozen human and machine artifacts, reconcile in a separate working copy, and test coverage against independently read passages. Return decisions, exceptions, omissions and costs alongside a portable package.

An LLM can extract assertions and render a source-bound synthesis. Matching, policy, arithmetic, traversal, comparison, layout membership and export must work without model calls. Humans decide ambiguous meaning and sign-off. An audit trail makes errors inspectable. It cannot certify extraction accuracy.

## A health pilot with a portable core

Use a narrow chronic pain corpus to test the complete loop first. These examples express the same internal operations under different domain configurations.

| Domain | Example question | Dimensions that must survive |
| --- | --- | --- |
| Health | Which options does this pathway describe? | Population, context, modality, alternatives, exceptions, date, issuer and instrument |
| AI evaluation | Does the reported gain hold for the same evaluation? | Model revision, benchmark version, split, metric, baseline and protocol |
| Industrial process | Which process performed better under comparable conditions? | Feedstock, machine settings, throughput, cost and units |
| Materials | Which specimens had greater strength under this test? | Composition, preparation, temperature, test method and stress units |

Treat pain, fatigue and quality of life as distinct outcomes. Reuse the repository's outcome-domain work for discovery. A domain-specific clinical grade must never become the default trust rule for other disciplines. Require the three non-medical controls to pass via configuration before expanding the medical corpus.

## Scope of the first prototype

The first end-to-end target is **one real, auditable extraction** on selected published passages, replayable offline, with a clearly simulated manual counterpart. A deliberately broken example must be labelled separately. Expand towards 20–40 assertions across two public guides and a review only after the three-passage cost calibration. The public design contains no patient case or partner data.

P0 is the bounded path through all four views, independent comparison, evidence controls and a small verified export. P1 extends scale, saved views, adapters and evaluation. P2 covers longer-term source monitoring and governance. [TODO.md](../../../TODO.md#knowledge-workbench) is the sole progress record. Nothing in this directory represents a completed feature or clinical validation.

Keep patient-specific scoring, live consultation workflows, diagnosis, prescribing, practice-system integration, remote deployment and automatic publication outside the pilot. Any future integration requires a verified sample of the target format and an explicit account of lost semantics.

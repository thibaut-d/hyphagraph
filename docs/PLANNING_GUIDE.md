# Planning and Handoff Guide

This file defines how AI agents should plan non-trivial HyphaGraph work.

The canonical live task tracker remains:

- `TODO.md`

Use `TODO.md` for current work, carry-over tasks, and milestone notes that must survive session loss.

Use this file as the format and behavior guide for updating it.

## Resume an assignment

Start with `git status --short --branch` and `git worktree list --porcelain`. Check [current assignments](../TODO.md) in the **main working tree** for ownership and shared resources. In a linked checkout, relative links open the local copy. Use that copy for the branch's implementation notes and checks. Do not copy the shared priority list into each branch.

| Question | Read next | Verify before acting |
| --- | --- | --- |
| Who is working on this? | Current assignment and [task history](../TODO.md) | Owner, active checkout, files and shared environment. Check recent changes before relying on an earlier handoff. |
| Is a workbench interaction implemented? | [Workbench tracker](../TODO.md#knowledge-workbench), [overview](product/knowledge-workbench/README.md) and [handoff](product/knowledge-workbench/handoff.md) | Match the acceptance criterion to a current view and test. Distinguish a design, a runnable prototype and a feature backed by real services. |
| Why does a result differ? | [Evidence trace](../.agents/skills/trace-evidence/SKILL.md) and [computed relations](architecture/COMPUTED_RELATIONS.md) | Compare the question, source revisions, filters, permissions and calculation before comparing totals. |
| Which version is visible on AlgiaGraph? | [Delivery notes](../TODO.md) and [deployment procedure](DEPLOY.md) | Match the deployed revision, time and public observation. A local build or data count alone cannot establish what is online. |
| Does a subject already have a plan? | [Dedicated trackers](../TODO.md#chantiers-dédiés) and [roadmap](product/ROADMAP.md) | Follow the existing plan. Keep actionable audit findings in the main TODO with links to the affected section. |

### Find the relevant passage

Search from the appropriate checkout. Check current assignments first, then read the enclosing section around the matching task. Replace the sample identifier with the assigned ID.

```sh
rg -n '^## ' TODO.md
rg -n -C 4 -F 'KW-01' TODO.md
```

Check the latest decision, the original acceptance criteria and any earlier step that supplies an interface or dataset. If a prerequisite exists only in a plan, record it as pending. If a task looks complete, open its evidence and check what changed before repeating the work.

### Leave a handoff

Update the existing entry by ID. Include the owner, branch or revision, environment, verified result, remaining uncertainty and next action. Link to the test or durable decision. Keep private details and raw reports out of the tracker. Preserve previous delivery records and close only the scope actually verified.

Keep application behavior, instance data and editorial approval separate. A change to a deployment or its corpus does not change the shared product contract by itself.

## When to write or update a plan

Write or refresh a plan when:
- the task touches multiple files or layers
- the task affects architecture-sensitive areas
- the request is ambiguous enough that assumptions matter
- you are producing an audit or review with follow-up work

Small local fixes do not need a long plan.

## Required planning fields

For non-trivial work, capture:

- objective
- impacted modules
- assumptions
- implementation or investigation steps
- validation steps
- risks
- status

## Suggested format

```md
## Title

Short task name.

### Objective
What must be achieved.

### Impacted modules
- `backend/...`
- `frontend/...`

### Assumptions
- ...

### Plan
1. Inspect the current behavior and boundary.
2. Add or adjust tests for the intended behavior.
3. Implement the smallest safe change.
4. Re-run the focused checks.

### Validation
- pytest target(s)
- Vitest target(s)
- manual verification if needed

### Risks
- provenance regression
- frontend/backend contract drift

### Status
planned
```

## HyphaGraph-specific reminders

When planning, explicitly check whether the change affects:

- provenance or revision history
- contradiction visibility
- explainability
- auth or permissions
- backend/service boundary discipline
- typed backend/frontend contracts

If yes, include that in validation and risk notes.

---
name: trace-evidence
description: Trace a HyphaGraph result to its recorded sources, investigate conflicting readings or missing provenance, and identify the first discrepancy across layers.
---

# Trace a result to its evidence

Use this procedure for a specific question. Read the [shared instructions](../../../AGENTS.md) and choose the existing [review](../../../docs/commands/review.md) or [audit](../../../docs/commands/audit.md) workflow for reporting.

1. **Fix the comparison.** Record the question, environment, software revision, data snapshot when known, access level and active filters. Separate a mockup, a fixture, a local response and a deployed observation. Mark unavailable details as unknown.
2. **Establish the expected cases.** From the authorized source records, identify supporting, conflicting and missing evidence where available. Check the original passage, revision and attribution. Distinguish a source from its extracted statements and a statement from a computed claim. A generated explanation alone cannot establish any of them.
3. **Check grouping.** Follow the [claim model](../../../docs/architecture/COMPUTED_RELATIONS.md) and [aggregation code](../../../backend/app/services/inference/claims.py). Compare roles, entity IDs, comparator and subgroup. Check whether a repeated source, a changed revision or an unintended merge explains the discrepancy. Preserve contradictory observations.
4. **Follow the result to the reader.** For an explanation, compare the [service](../../../backend/app/services/explanation_service.py), [client](../../../frontend/src/api/explanations.ts) and [view](../../../frontend/src/views/ExplanationView.tsx). For a different surface, follow its actual request. Verify the source link, displayed uncertainty and revision visible to the intended role. Never expose restricted material to demonstrate a permissions issue.
5. **Locate the first divergence.** Select the closest [aggregation](../../../backend/tests/test_inference_claims.py), [provenance](../../../backend/tests/test_revision_provenance.py), [explanation](../../../backend/tests/test_explanation_service.py) or [rendering](../../../frontend/src/views/__tests__/ExplanationView.test.tsx) test. Report expected and observed behavior, evidence, untested cases and a check that would detect the defect.

Keep this investigation read-only unless a change is requested. For a structured audit, follow the repository's report and TODO rules. Do not modify records, rebuild a shared graph or deploy to establish a diagnosis.

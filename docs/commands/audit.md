# Audit Command

Use this command to evaluate a repository area against HyphaGraph's architecture and AI-readability rules.

## Steps

1. Read [the checklist](../audit.md) for audit categories and search patterns.
2. Define the scope, target revision and expected cases independently of the output under review.
3. For a question about a computed result, follow [trace-evidence](../../.agents/skills/trace-evidence/SKILL.md). Record any cases that could not be checked.
4. Run only the most relevant audit categories for that scope.
5. Classify findings as Critical, Major, or Minor.
6. Prefer concrete file-level findings over general commentary.
7. Write a report in `.temp/` when the audit is substantial.
8. Record durable follow-up items in `TODO.md`.

## Minimum focus areas

At minimum consider:
- naming clarity
- boundary discipline
- typed contracts
- provenance and explainability where relevant
- contradiction visibility where relevant
- tests and validation gaps

## Output format

Provide:
- scope
- findings ordered by severity
- concrete file examples
- recommended fixes in priority order
- report path if one was written

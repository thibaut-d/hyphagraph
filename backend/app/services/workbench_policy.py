"""Apply a versioned evidence policy before grouping or building a current view."""

from graphlib import TopologicalSorter
from typing import Literal

from app.schemas.workbench import Draft, Finding, Guidance, Hold
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_policy import Assessment, Decision, Member, PolicyInput, Rules
from app.services.workbench import Checked, Scope, _check_dependencies, check_draft

Verdict = tuple[Literal["include", "hold", "exclude"], str]


def _strict(
    row: Checked,
    assessment: Assessment,
    rules: Rules,
    authority: tuple[str, str],
) -> Verdict:
    item = row.assertion
    evidence = assessment.evidence
    if isinstance(item, Finding) and evidence and evidence.design == "trial":
        return "exclude", "individual_finding"
    if assessment.critical_conflict:
        return "hold", "critical_conflict"
    if assessment.status != "current" or not assessment.verified or not assessment.context_matched:
        return "hold", "unverified_context_or_revision"
    if isinstance(item, Finding):
        if not evidence or not evidence.guidance:
            return "hold", "missing_guidance_link"
        if (
            not evidence.methods_approved
            or not evidence.methods
            or evidence.methods.systematic_search is not True
        ):
            return "hold", "unconfirmed_methods"
        if not evidence.membership_complete:
            return "hold", "unresolved_overlap"
        if len(evidence.studies) < rules.minimum_studies:
            return "exclude", "insufficient_independent_studies"
        if not evidence.certainty:
            return "hold", "missing_outcome_certainty"
        if evidence.certainty not in rules.accepted_certainty:
            return "exclude", "insufficient_outcome_certainty"
        return "include", "supporting_synthesis"
    if not assessment.approved:
        return "hold", "missing_approval"
    if isinstance(item, Guidance):
        for allowed in rules.authorities:
            if (allowed.issuer, allowed.jurisdiction) != authority:
                continue
            if item.grade in allowed.grades:
                return "include", "approved_guidance"
            if item.grade in allowed.exception_grades and assessment.exception_authorization:
                return "include", "authorized_grade_exception"
            return "hold", "grade_not_admitted"
        return "hold", "unrecognized_authority"
    return "include", "approved_component"


def _decide(
    row: Checked,
    assessment: Assessment | None,
    inputs: PolicyInput,
    documents: tuple[str, ...],
    authority: tuple[str, str],
    strict: bool,
) -> Verdict:
    if set(documents).intersection(inputs.withdrawn_documents):
        return "exclude", "withdrawn_document"
    if not assessment:
        return "hold", "missing_assessment"
    if assessment.status in ("withdrawn", "superseded"):
        return "exclude", assessment.status
    if isinstance(row.scope, Hold):
        return "hold", row.scope.reason
    if len(documents) != 1:
        return "hold", "ambiguous_source"
    if isinstance(row.assertion, Finding):
        if not assessment.evidence:
            return "hold", "missing_finding_metadata"
        if strict and row.assertion.direction in ("uncertain", "mixed"):
            return "hold", "unresolved_direction"
    if strict:
        return _strict(row, assessment, inputs.rules, authority)
    return "include", "documentary"


def select_members(
    draft: Draft, domain: Domain, inputs: PolicyInput, scope: str
) -> tuple[tuple[Decision, ...], tuple[Member, ...], dict[str, Scope]]:
    rules = inputs.rules
    if (domain.id, domain.version) != (rules.domain_id, rules.domain_version):
        raise ValueError("foreign policy domain")
    if scope not in (rules.broad_scope, rules.strict_scope):
        raise ValueError("unknown evidence scope")
    strict = scope == rules.strict_scope
    rows = {r.assertion.revision_id: r for r in check_draft(draft, domain)}
    assessments = {a.revision_id: a for a in inputs.assessments}
    sources = {d.revision_id: (d.issuer, d.jurisdiction) for d in draft.documents}
    anchors = {a.id: a.document_revision_id for a in draft.anchors}
    if assessments.keys() - rows.keys() or set(inputs.withdrawn_documents) - sources.keys():
        raise ValueError("assessment outside snapshot")

    graph = {key: set(row.dependencies) for key, row in rows.items()}
    for key, decision_input in assessments.items():
        graph[key].update(decision_input.requires)
        if evidence := decision_input.evidence:
            if not isinstance(rows[key].assertion, Finding):
                raise ValueError("only a finding can carry effect metadata")
            if evidence.guidance:
                target = rows.get(evidence.guidance)
                if target is None or not isinstance(target.assertion, Guidance):
                    raise ValueError("expected a guidance revision")
                if strict:
                    graph[key].add(evidence.guidance)
        if decision_input.exception_authorization and not isinstance(rows[key].assertion, Guidance):
            raise ValueError("grade exceptions require guidance")
    _check_dependencies(graph)
    decisions: dict[str, Decision] = {}
    admitted = []
    scopes: dict[str, Scope] = {}
    for key in TopologicalSorter(graph).static_order():
        row = rows[key]
        assessment = assessments.get(key)
        documents = tuple(sorted({anchors[a] for a in row.assertion.anchor_ids}))
        status, reason = _decide(row, assessment, inputs, documents, sources[documents[0]], strict)
        required = tuple(sorted(graph[key]))
        blocked = tuple(k for k in required if decisions[k].status != "include")
        if status == "include" and blocked:
            status, reason = "hold", "incomplete_dependency"
        decisions[key] = Decision(
            revision_id=key, status=status, reason=reason, dependencies=required, blocked_by=blocked
        )
        if status == "include" and assessment:
            if (
                row.finding_scope
                and isinstance(row.assertion, Finding)
                and row.assertion.direction not in ("mixed", "uncertain")
            ):
                scopes[key] = row.finding_scope
            evidence = assessment.evidence
            if evidence and not strict and evidence.guidance:
                # The optional supporting link belongs only to the strict branch.
                evidence = evidence.model_copy(update={"guidance": None})
            admitted.append(
                Member(
                    assertion=row.assertion,
                    documents=documents,
                    dependencies=required,
                    status=assessment.status,
                    admission=reason,
                    exception_authorization=assessment.exception_authorization,
                    verified=assessment.verified,
                    approved=assessment.approved,
                    evidence=evidence,
                )
            )
    return (
        tuple(decisions[k] for k in sorted(decisions)),
        tuple(sorted(admitted, key=lambda member: member.assertion.revision_id)),
        scopes,
    )

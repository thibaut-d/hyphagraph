"""Post-hoc calibration checks only. These observations cannot approve a draft."""

from decimal import Decimal

from app.schemas.workbench import (
    Category,
    Condition,
    Draft,
    Finding,
    Group,
    GuardState,
    Guidance,
    Quantity,
    Step,
)

# The source-bound outcomes in sources-and-decisions.md, AC2 and AC3.
# Read the first outcome of table 3 independently of the eight trials in the narrative.
_FINDINGS = {
    "zhang.xml": ("h:sham", "h:after_treatment", "h:moderate", "-1.04", "-1.70", "-0.38"),
    "araya.xml": ("h:sham_or_placebo", "h:overall", "h:very_low", "-1.13", "-2.09", "-0.17"),
}


def _finding(name: str, draft: Draft) -> dict[str, bool]:
    comparator, window, certainty, point, low, high = _FINDINGS[name]
    if len(draft.assertions) != 1 or not isinstance(draft.assertions[0], Finding):
        return {"single_finding": False}
    item = draft.assertions[0]
    quantities = {
        v.dimension: (v.value, v.unit) for v in item.qualifiers if isinstance(v, Quantity)
    }
    categories = {v.dimension: v.concept for v in item.qualifiers if isinstance(v, Category)}
    return {
        "pain_comparison": item.predicate == "h:mean_difference"
        and item.outcome == "h:pain"
        and item.unit == "unit:cm"
        and {(r.role, r.concept) for r in item.roles}
        == {("h:intervention", "h:acupuncture"), ("h:comparator", comparator)},
        "direction": item.direction == "supports",
        "estimate": quantities.get("h:estimate") == (Decimal(point), "unit:cm"),
        "interval": quantities.get("h:lower95") == (Decimal(low), "unit:cm")
        and quantities.get("h:upper95") == (Decimal(high), "unit:cm"),
        "studies": quantities.get("h:studies") == (Decimal(9), "unit:count"),
        "certainty": categories.get("h:certainty") == certainty,
        "time": categories.get("h:time") == window,
        "anchor": item.anchor_ids == (f"kw11:{name}:0",),
    }


def _guidance(draft: Draft) -> dict[str, bool]:
    roots = [a for a in draft.assertions if isinstance(a, Guidance)]
    steps = [a for a in draft.assertions if isinstance(a, Step)]
    if len(roots) != 1 or len(steps) != 2 or len(draft.assertions) != 3:
        return {"one_guidance_two_steps": False}
    root = roots[0]
    choices = root.choices
    if not choices:
        return {"destinations": False}
    options = {opt.id: opt.destination for opt in choices.options}
    bindings = set()
    for step in steps:
        link = step.applies_to
        if (
            link
            and link.revision_id == root.revision_id
            and len(link.option_ids) == 1
            and len(step.roles) == 1
        ):
            bindings.add((options.get(link.option_ids[0]), step.roles[0].concept))
    guard = root.guard
    return {
        "permission": root.modality == "may"
        and root.polarity == "positive"
        and root.actor_role == "h:actor",
        "prerequisites": isinstance(guard, Group)
        and guard.op == "all_of"
        and len(guard.terms) == 2
        and {t.concept for t in guard.terms if isinstance(t, Condition)}
        == {"h:adequate_level_1_care", "h:refractory_pain"},
        "alternatives": choices.operator == "any_of"
        and len(options) == 2
        and choices.selection_context == "h:pain_type",
        "no_added_exclusivity": choices.exclusivity_anchor_id is None,
        "document_bindings": bindings
        == {
            ("h:local_pain_service", "h:request_form_annex_3"),
            ("h:hospital_specialty_service", "h:liaison_letter"),
        },
        "anchors": set(root.anchor_ids) == {"kw11:has.pdf:0", "kw11:has.pdf:1"}
        and all(s.anchor_ids == ("kw11:has.pdf:1",) for s in steps),
        # The actual prompt asks for not_stated when the excerpt omits these fields.
        "no_grade_or_exception_claim": root.grade == "not_stated"
        and isinstance(root.exceptions, GuardState)
        and root.exceptions.value == "not_stated",
    }


def observations(name: str, draft: Draft) -> dict[str, bool]:
    """Only for the three checked KW-11 inputs after normal structural validation."""
    if name == "has.pdf":
        return _guidance(draft)
    return _finding(name, draft)

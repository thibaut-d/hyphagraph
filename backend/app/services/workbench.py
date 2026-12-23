"""Pure checks for a selected workbench draft. No repository, model or inference calls."""

import json
from collections import Counter
from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from decimal import localcontext
from graphlib import CycleError, TopologicalSorter
from hashlib import sha256
from typing import get_args

from pydantic import TypeAdapter

from app.schemas.workbench import (
    Anchor,
    Assertion,
    Category,
    Condition,
    Document,
    Draft,
    Finding,
    Group,
    Guard,
    Guidance,
    Hold,
    Instrument,
    Negation,
    Participant,
    Passage,
    Qualifier,
    Quantity,
    Reference,
    Revision,
    Rule,
    Step,
    Unresolved,
)
from app.schemas.workbench_domain import CategoryAxis, Domain, Kind, Predicate, QuantityAxis, unique

_PROPOSAL: TypeAdapter[Assertion] = TypeAdapter(Assertion)
_MAX_DEPTH = 32


def parse_proposal(payload: Mapping[str, object]) -> Assertion | Hold:
    """Parse one proposal before linking. The caller retains the original payload."""
    kind = payload.get("kind")
    if kind is None or kind == "":
        return Hold(reason="missing_kind", field="kind")
    if kind not in get_args(Kind):
        return Hold(reason="unsupported_kind", field="kind")
    return _PROPOSAL.validate_python(payload)


@dataclass(frozen=True)
class Scope:
    domain_id: str
    version: str
    predicate: str
    roles: tuple[Participant, ...]
    qualifiers: tuple[Qualifier, ...]
    # The remaining normalized fields express the rule or measured outcome.
    details: tuple[tuple[str, str], ...]


@dataclass(frozen=True)
class Checked:
    assertion: Assertion
    scope: Scope | Hold
    dependencies: tuple[str, ...] = ()

    @property
    def finding_scope(self) -> Scope | None:
        """A comparison key only. Eligibility and effect weighting are separate decisions."""
        if isinstance(self.assertion, Finding) and isinstance(self.scope, Scope):
            return self.scope
        return None


def check_anchors(records: tuple[Document, ...], anchors: tuple[Anchor, ...]) -> None:
    unique((d.revision_id for d in records), "document revision")
    unique((a.id for a in anchors), "anchor")
    documents = {d.revision_id: d for d in records}
    for document in records:
        if sha256(document.normalized_text.encode("utf-8")).hexdigest() != document.text_digest:
            raise ValueError(f"text digest mismatch for {document.revision_id}")
    for anchor in anchors:
        doc = documents.get(anchor.document_revision_id)
        if (
            doc is None
            or doc.representation_id != anchor.representation_id
            or doc.document_digest != anchor.document_digest
            or doc.text_digest != anchor.text_digest
        ):
            raise ValueError(f"unbound document representation for {anchor.id}")
        loc = anchor.location
        if isinstance(loc, Passage) and doc.normalized_text[loc.start : loc.end] != loc.excerpt:
            raise ValueError(f"passage mismatch for {anchor.id}")


def _check_sources(draft: Draft) -> None:
    check_anchors(draft.documents, draft.anchors)
    anchors = {a.id for a in draft.anchors}
    for item in draft.assertions:
        if not anchors.issuperset(item.anchor_ids):
            raise ValueError(f"unknown anchor on {item.revision_id}")


def _guard(guard: Guard, concepts: set[str], refs: set[str], depth: int = 1) -> Guard:
    if depth > _MAX_DEPTH:
        raise ValueError("guard too deep for automatic comparison")
    if isinstance(guard, Condition) and guard.concept not in concepts:
        raise ValueError(f"unknown condition {guard.concept}")
    if isinstance(guard, Reference):
        refs.add(guard.revision_id)
    if isinstance(guard, Group):
        terms = [_guard(t, concepts, refs, depth + 1) for t in guard.terms]
        return guard.model_copy(
            update={"terms": tuple(sorted(terms, key=lambda t: t.model_dump_json()))}
        )
    if isinstance(guard, Negation):
        return guard.model_copy(update={"term": _guard(guard.term, concepts, refs, depth + 1)})
    return guard


def _fields(values: Mapping[str, object], prefix: str = "") -> Iterator[tuple[str, str]]:
    """Name nested changes such as choices.operator. Preserve lists as ordered values."""
    for name in sorted(values):
        path = prefix + name
        value = values[name]
        if isinstance(value, dict):
            yield from _fields(value, path + ".")
        else:
            yield path, json.dumps(value, sort_keys=True)


def _details(
    item: Assertion, concepts: set[str], revisions: dict[str, Assertion], refs: set[str]
) -> tuple[tuple[str, str], ...]:
    """Normalize unordered expressions for comparison without rewriting the input revision."""
    updates: dict[str, object] = {}
    if isinstance(item, Guidance | Rule):
        updates["guard"] = _guard(item.guard, concepts, refs)
    if isinstance(item, Guidance):
        if not any(r.role == item.actor_role for r in item.roles):
            raise ValueError("guidance actor is missing")
        updates["exceptions"] = _guard(item.exceptions, concepts, refs)
        if choices := item.choices:
            if choices.selection_context not in concepts or any(
                o.destination not in concepts for o in choices.options
            ):
                raise ValueError("unknown choice concept")
            if (
                choices.exclusivity_anchor_id
                and choices.exclusivity_anchor_id not in item.anchor_ids
            ):
                raise ValueError("unsupported exclusivity")
            options = tuple(sorted(choices.options, key=lambda o: o.id))
            updates["choices"] = choices.model_copy(update={"options": options})
    if isinstance(item, Step) and item.applies_to:
        binding = item.applies_to
        parent = revisions.get(binding.revision_id)
        if not isinstance(parent, Guidance) or parent.choices is None:
            raise ValueError(f"missing choice revision {binding.revision_id}")
        unique(binding.option_ids, "option binding")
        if set(binding.option_ids) - {o.id for o in parent.choices.options}:
            raise ValueError("option outside referenced revision")
        refs.add(binding.revision_id)
        updates["applies_to"] = binding.model_copy(
            update={"option_ids": tuple(sorted(binding.option_ids))}
        )
    if isinstance(item, Rule):
        unique(item.ordered_steps, "ordered step")
        if any(not isinstance(revisions.get(step), Step) for step in item.ordered_steps):
            raise ValueError("unknown ordered step")
        refs.update(item.ordered_steps)
    if isinstance(item, Instrument):
        unique(item.inputs, "instrument input")
        if set(item.inputs) - concepts:
            raise ValueError("unknown instrument input")

    # Preserve new type-specific fields by default. Keep provenance and direction out of grouping.
    fields = item.model_copy(update=updates).model_dump(
        mode="json", exclude={*Revision.model_fields, "direction"}
    )
    return tuple(_fields(fields))


def _participants(
    item: Assertion, spec: Predicate, aliases: dict[str, str]
) -> tuple[Participant, ...]:
    permitted = {r.role: r for r in spec.roles}
    roles = []
    for p in item.roles:
        concept = aliases.get(p.concept)
        if p.role not in permitted or concept is None or concept not in permitted[p.role].allowed:
            raise ValueError(f"invalid participant {p.role} {p.concept}")
        roles.append(Participant(role=p.role, concept=concept))
    counts = Counter(p.role for p in roles)
    if len(set(roles)) != len(roles) or any(
        not r.minimum <= counts[r.role] <= r.maximum for r in spec.roles
    ):
        raise ValueError(f"invalid role cardinality for {spec.id}")
    return tuple(sorted(roles, key=lambda p: (p.role, p.concept)))


def _quantity(q: Quantity, axis: QuantityAxis) -> Quantity | Hold:
    if q.unit == axis.unit:
        return q
    alternate = next((a for a in axis.alternatives if a.unit == q.unit), None)
    if alternate is None:
        raise ValueError(f"incompatible unit for {axis.id}")
    if not (rule := alternate.conversion):
        return Hold(reason="unverified_unit", field=axis.id)
    # Exact for the bounded decimal coefficients in this contract.
    with localcontext() as context:
        context.prec = 64
        value = q.value * rule.multiplier + rule.offset
    return Quantity(kind="quantity", dimension=q.dimension, value=value, unit=axis.unit)


def _qualifiers(
    item: Assertion, spec: Predicate, aliases: dict[str, str]
) -> tuple[Qualifier, ...] | Hold:
    values = {q.dimension: q for q in item.qualifiers}
    if set(values) != {d.id for d in spec.dimensions}:
        raise ValueError("supply each configured dimension or mark it unresolved")
    normalized: list[Qualifier] = []
    hold = None
    for axis in sorted(spec.dimensions, key=lambda d: d.id):
        q = values[axis.id]
        if isinstance(q, Unresolved):
            hold = Hold(reason="unresolved_dimension", field=axis.id)
        elif isinstance(q, Category) and isinstance(axis, CategoryAxis):
            concept = aliases.get(q.concept)
            if concept is None or concept not in axis.allowed:
                raise ValueError(f"invalid category for {axis.id}")
            normalized.append(Category(kind="category", dimension=axis.id, concept=concept))
        elif isinstance(q, Quantity) and isinstance(axis, QuantityAxis):
            result = _quantity(q, axis)
            if isinstance(result, Hold):
                hold = result
            else:
                normalized.append(result)
        else:
            raise ValueError(f"wrong qualifier type for {axis.id}")
    return hold or tuple(normalized)


def _check_dependencies(graph: dict[str, set[str]]) -> None:
    if any(ref not in graph for refs in graph.values() for ref in refs):
        raise ValueError("reference outside selected revisions")
    depths: dict[str, int] = {}
    try:
        for node in TopologicalSorter(graph).static_order():
            depths[node] = 1 + max((depths[r] for r in graph[node]), default=0)
            if depths[node] > _MAX_DEPTH:
                raise ValueError("dependency chain too deep for automatic comparison")
    except CycleError as exc:
        raise ValueError(f"review cyclic dependencies {exc.args[1]}") from exc


def _exclusivity_hold(item: Guidance, draft: Draft, confirmed: frozenset[str]) -> Hold | None:
    """A distinct passage is necessary. Its meaning is for the reviewer to verify."""
    key = item.choices.exclusivity_anchor_id if item.choices else None
    if not key:
        return None
    anchors = {a.id: a for a in draft.anchors}
    evidence = anchors[key]
    location = evidence.location
    missing = Hold(reason="missing_separate_evidence", field=key)
    others = set(item.anchor_ids) - {key}
    if not others or not isinstance(location, Passage):
        return missing
    for step in draft.assertions:
        if (
            isinstance(step, Step)
            and step.applies_to
            and step.applies_to.revision_id == item.revision_id
        ):
            others.update(step.anchor_ids)
    for other in others:
        source = anchors[other]
        passage = source.location
        if (
            not isinstance(passage, Passage)
            or source.document_revision_id != evidence.document_revision_id
        ):
            return missing
        if passage.excerpt == location.excerpt or (
            passage.start < location.end and location.start < passage.end
        ):
            return missing
    if item.origin != "manual" or item.revision_id not in confirmed:
        return Hold(reason="unverified_exclusivity", field=key)
    return None


def check_draft(
    draft: Draft, domain: Domain, *, confirmed_exclusivity: frozenset[str] = frozenset()
) -> tuple[Checked, ...]:
    """Validate all edges and units against the selected revisions and trusted configuration."""
    if (draft.domain_id, draft.domain_version) != (domain.id, domain.version):
        raise ValueError("domain version mismatch")
    _check_sources(draft)
    unique((a.revision_id for a in draft.assertions), "revision")
    unique((a.assertion_id for a in draft.assertions), "selected assertion")
    revisions = {a.revision_id: a for a in draft.assertions}
    specs = {p.id: p for p in domain.predicates}
    aliases = {name: c.id for c in domain.concepts for name in (c.id, *c.aliases)}
    concepts = {c.id for c in domain.concepts}
    graph: dict[str, set[str]] = {}
    checked = []
    for item in draft.assertions:
        if item.parent_revision_id in revisions:
            raise ValueError("predecessor cannot be a selected revision")
        spec = specs.get(item.predicate)
        if spec is None or spec.kind != item.kind:
            raise ValueError(f"unexpected predicate or assertion kind {item.predicate}")
        if isinstance(item, Finding) and not any(
            (item.outcome, item.unit) == (o.concept, o.unit) for o in spec.outcomes
        ):
            raise ValueError("incompatible outcome or unit")
        if isinstance(item, Step) and spec.requires_choice and item.applies_to is None:
            raise ValueError("missing required choice binding")
        roles = _participants(item, spec, aliases)
        refs = graph[item.revision_id] = set()
        details = _details(item, concepts, revisions, refs)
        qualifiers = _qualifiers(item, spec, aliases)
        if isinstance(item, Guidance):
            qualifiers = _exclusivity_hold(item, draft, confirmed_exclusivity) or qualifiers
        scope = (
            qualifiers
            if isinstance(qualifiers, Hold)
            else Scope(domain.id, domain.version, item.predicate, roles, qualifiers, details)
        )
        checked.append(Checked(item, scope, tuple(sorted(refs))))
    _check_dependencies(graph)
    return tuple(checked)


def semantic_changes(before: Checked, after: Checked) -> tuple[str, ...]:
    """Report changed fields, keeping opposite results comparable within a shared scope."""
    a, b = before.scope, after.scope
    if isinstance(a, Hold) or isinstance(b, Hold):
        raise ValueError("resolve held dimensions before comparison")
    changes = [
        name
        for name in ("domain_id", "version", "predicate", "roles", "qualifiers")
        if getattr(a, name) != getattr(b, name)
    ]
    left, right = dict(a.details), dict(b.details)
    changes.extend(k for k in sorted(left.keys() | right.keys()) if left.get(k) != right.get(k))
    if isinstance(before.assertion, Finding) and isinstance(after.assertion, Finding):
        if before.assertion.direction != after.assertion.direction:
            changes.append("direction")
    return tuple(changes)

"""Deterministic, conservative matching over the admitted parts of two frozen drafts."""

import json
from collections import defaultdict
from dataclasses import replace

from app.schemas.workbench import Guidance, Step
from app.schemas.workbench_comparison import Alignment, Outcome
from app.schemas.workbench_policy import Member
from app.services.workbench import Checked, Scope, semantic_changes
from app.services.workbench_project import _digest


def _topic(row: Checked) -> tuple[object, ...]:
    if not isinstance(row.scope, Scope):
        raise ValueError("unresolved comparison input")
    return row.assertion.kind, row.scope.predicate, row.scope.roles


def _nested(value: object, links: dict[str, str]) -> object:
    if isinstance(value, dict):
        return {
            k: links.get(v) if k == "revision_id" else _nested(v, links) for k, v in value.items()
        }
    if isinstance(value, list):
        return sorted(
            (_nested(v, links) for v in value), key=lambda v: json.dumps(v, sort_keys=True)
        )
    return value


def _translated(row: Checked, links: dict[str, str]) -> Checked:
    """Replace only typed references. Coincidentally matching local IDs prove nothing."""
    assert isinstance(row.scope, Scope)
    details = []
    for key, value in row.scope.details:
        if key.endswith(".revision_id") or key == "ordered_steps":
            ref = json.loads(value)
            mapped = [links.get(r) for r in ref] if isinstance(ref, list) else links.get(ref)
            value = json.dumps(mapped, sort_keys=True)
        elif key.endswith(".terms"):
            value = json.dumps(_nested(json.loads(value), links), sort_keys=True)
        details.append((key, value))
    return replace(row, scope=replace(row.scope, details=tuple(details)))


def _classify(left: Checked, right: Checked, changes: tuple[str, ...]) -> Outcome:
    if not changes:
        return "exact"
    a, b = left.assertion, right.assertion
    if isinstance(a, Guidance) and isinstance(b, Guidance):
        if (a.choices is None) != (b.choices is None) and all(
            c.split(".")[0] == "choices" for c in changes
        ):
            return "partial"
        if changes == ("choices.options",) and a.choices and b.choices:
            first, second = set(a.choices.options), set(b.choices.options)
            if first < second or second < first:
                return "partial"
        if all(c.startswith("exceptions.") for c in changes):
            if any(
                getattr(rule.exceptions, "value", None) in ("unknown", "not_stated")
                for rule in (a, b)
            ):
                return "partial"
    if changes == ("qualifiers",):
        return "indeterminate"
    return "divergent"


def _verified_split(single: Checked, parts: list[Checked], links: dict[str, str]) -> bool:
    """A step split across disjoint options of the same matched parent is lossless."""
    whole = single.assertion
    if not isinstance(whole, Step) or not whole.applies_to:
        return False
    options: set[str] = set()
    for part in parts:
        step = part.assertion
        if not isinstance(step, Step) or not step.applies_to:
            return False
        if set(semantic_changes(single, _translated(part, links))) != {"applies_to.option_ids"}:
            return False
        if options.intersection(step.applies_to.option_ids):
            return False
        options.update(step.applies_to.option_ids)
    return options == set(whole.applies_to.option_ids)


def _evidence(left: list[Member], right: list[Member]) -> tuple[str, ...]:
    changes = []
    if {a for m in left for a in m.assertion.anchor_ids} != {
        a for m in right for a in m.assertion.anchor_ids
    }:
        changes.append("anchors")
    if {m.assertion.original_wording for m in left} != {
        m.assertion.original_wording for m in right
    }:
        changes.append("wording")
    if {getattr(m.assertion, "grade", None) for m in left} != {
        getattr(m.assertion, "grade", None) for m in right
    }:
        changes.append("grade")
    if {m.evidence for m in left} != {m.evidence for m in right}:
        changes.append("assessment")
    return tuple(changes)


def align(
    manual: tuple[Member, ...],
    machine: tuple[Member, ...],
    left: dict[str, Checked],
    right: dict[str, Checked],
    namespace: str,
) -> tuple[Alignment, ...]:
    """Partition by canonical roles first. Never choose between competing candidates by order."""
    h = {m.assertion.revision_id: m for m in manual}
    a = {m.assertion.revision_id: m for m in machine}
    buckets: dict[tuple[object, ...], tuple[list[str], list[str]]] = defaultdict(lambda: ([], []))
    for key in sorted(h):
        buckets[_topic(left[key])][0].append(key)
    for key in sorted(a):
        buckets[_topic(right[key])][1].append(key)
    groups: list[tuple[list[str], list[str]]] = []
    for hs, ms in buckets.values():
        if not hs or not ms:
            groups.extend(([key], []) for key in hs)
            groups.extend(([], [key]) for key in ms)
            continue
        if len(hs) > 1 and len(ms) > 1:
            # Only mutual unique passage matches can separate a many-to-many group.
            options = {
                k: [
                    j
                    for j in ms
                    if set(h[k].assertion.anchor_ids).intersection(a[j].assertion.anchor_ids)
                ]
                for k in hs
            }
            for k, matches in options.items():
                if (
                    len(matches) == 1
                    and sum(matches[0] in others for others in options.values()) == 1
                ):
                    groups.append(([k], matches))
                    hs.remove(k)
                    ms.remove(matches[0])
        if hs or ms:
            groups.append((hs, ms))
    links = {ms[0]: hs[0] for hs, ms in groups if len(hs) == len(ms) == 1}
    reverse = {v: k for k, v in links.items()}
    result = []
    for hs, ms in groups:
        changes: tuple[str, ...] = ()
        evidence: tuple[str, ...] = ()
        outcome: Outcome
        if not hs or not ms:
            outcome = "manual_only" if hs else "machine_only"
            reason = "no_matching_topic_and_roles"
        else:
            evidence = _evidence([h[k] for k in hs], [a[k] for k in ms])
            if len(hs) == len(ms) == 1:
                one, two = left[hs[0]], right[ms[0]]
                diff = semantic_changes(one, _translated(two, links))
                changes = tuple(c for c in diff if c != "grade")
                if any(k not in links for k in two.dependencies) or any(
                    k not in reverse for k in one.dependencies
                ):
                    outcome, reason = "indeterminate", "unmatched_reference"
                else:
                    outcome = _classify(one, two, changes)
                    reason = "normalized_comparison"
            elif (len(hs) == 1 and _verified_split(left[hs[0]], [right[k] for k in ms], links)) or (
                len(ms) == 1 and _verified_split(right[ms[0]], [left[k] for k in hs], reverse)
            ):
                outcome, reason = "exact", "verified_option_partition"
            else:
                outcome, reason = "indeterminate", "competing_candidates"
        result.append(
            Alignment(
                id=_digest([namespace, hs, ms]),
                manual=tuple(hs),
                machine=tuple(ms),
                outcome=outcome,
                changes=changes,
                evidence_changes=evidence,
                reason=reason,
            )
        )
    return tuple(result)

"""Resolve one sealed, flat prerequisite group and one documented choice."""

from uuid import UUID

from app.schemas.workbench import Condition, GuardState, Guidance, Step
from app.schemas.workbench import Group as GuardGroup
from app.schemas.workbench_domain import unique
from app.schemas.workbench_policy import Member, Reading
from app.schemas.workbench_project import Manifest
from app.schemas.workbench_question import (
    Answer,
    Edge,
    Group,
    Omission,
    PassageView,
    Selection,
    Topology,
    Vertex,
)
from app.services.workbench_project import Conflict, _digest
from app.services.workbench_reading import WorkbenchReading


def _group(member: Member, participants: list[str]) -> Group:
    item = member.assertion
    return Group(
        assertion=item.assertion_id,
        revision=item.revision_id,
        participants=tuple(participants),
        anchors=item.anchor_ids,
        documents=member.documents,
    )


def _topology(root: Member, details: list[Member]) -> Topology:
    item = root.assertion
    if not (
        isinstance(item, Guidance)
        and item.kind == "recommendation"
        and item.choices
        and not item.choices.exclusivity_anchor_id
        and isinstance(item.guard, GuardGroup)
        and isinstance(item.exceptions, GuardState)
        and len(item.roles) == 1
        and not item.qualifiers
        and not root.dependencies
    ):
        raise Conflict("unsupported or incomplete choice structure")
    key = item.revision_id
    nodes = [Vertex(id=key, concept=item.predicate, role="choice", revision=key)]
    edges = []
    participants = []
    groups = []
    for term in item.guard.terms:
        if not isinstance(term, Condition):
            raise Conflict("nested conditions require a different projection")
        nodes.append(Vertex(id=term.concept, concept=term.concept, role="condition", revision=key))
        participants.append(term.concept)
        edges.append(
            Edge(
                id="requires:" + term.concept,
                start=term.concept,
                end=key,
                predicate="requires",
                revision=key,
            )
        )
    for option in item.choices.options:
        nodes.append(Vertex(id=option.id, concept=option.destination, role="option", revision=key))
        participants.append(option.id)
        edges.append(
            Edge(
                id="option:" + option.id, start=key, end=option.id, predicate="option", revision=key
            )
        )
    groups.append(_group(root, participants))
    for member in details:
        step = member.assertion
        if not (
            isinstance(step, Step)
            and step.applies_to
            and step.applies_to.revision_id == key
            and len(step.roles) == 1
            and not step.qualifiers
            and set(member.dependencies) == {key}
        ):
            raise Conflict("unresolved attachment")
        revision = step.revision_id
        nodes.append(
            Vertex(id=revision, concept=step.roles[0].concept, role="attachment", revision=revision)
        )
        for option_id in step.applies_to.option_ids:
            edges.append(
                Edge(
                    id="binding:" + _digest([revision, option_id]),
                    start=option_id,
                    end=revision,
                    predicate="attachment",
                    revision=revision,
                )
            )
        groups.append(_group(member, [*step.applies_to.option_ids, revision]))
    unique((n.id for n in nodes), "vertex")
    unique((e.id for e in edges), "edge")
    if len(nodes) > 24 or len(edges) > 32:
        raise Conflict("narrow this selection before rendering")
    return Topology(
        root=key,
        actor=item.roles[0].concept,
        modality=item.modality,
        polarity=item.polarity,
        guard=item.guard.op,
        choice=item.choices.operator,
        context=item.choices.selection_context,
        exceptions=item.exceptions.value,
        grade=item.grade,
        nodes=tuple(nodes),
        links=tuple(edges),
        groups=tuple(groups),
    )


def resolve_choice(selection: Selection, reading: Reading, question: str) -> Answer:
    view = reading.projection
    if (
        reading.warning
        or selection.snapshot_id != view.snapshot_id
        or selection.evidence_scope != view.evidence_scope
    ):
        raise Conflict("selection does not match current projection")
    known = {d.revision_id for d in reading.decisions}
    requested = {selection.root, *selection.expanded, *selection.pinned}
    if selection.focus:
        requested.add(selection.focus)
    if requested - known:
        raise ValueError("unknown revision")
    available = {m.assertion.revision_id: m for m in view.members}
    omitted = [
        Omission(revision=d.revision_id, reason=d.reason)
        for d in reading.decisions
        if d.status != "include"
    ]
    graph = None
    key = None
    focus = None
    root = available.get(selection.root)
    if root:
        visible = set(selection.expanded) | set(selection.pinned)
        details = []
        for revision, m in available.items():
            if revision == selection.root:
                continue
            item = m.assertion
            if (
                not isinstance(item, Step)
                or not item.applies_to
                or item.applies_to.revision_id != selection.root
            ):
                omitted.append(Omission(revision=revision, reason="outside_question"))
            elif revision not in visible:
                omitted.append(Omission(revision=revision, reason="folded"))
            else:
                details.append(m)
        graph = _topology(root, details)
        focus = (
            selection.focus
            if selection.focus in {g.revision for g in graph.groups}
            else selection.root
        )
        key = _digest(["choice.1", view.key, selection.locale, graph.model_dump(mode="json")])
    return Answer(
        key=key,
        selection=selection,
        policy_version=view.policy_version,
        round=view.number,
        question=question,
        focus=focus,
        state="ready" if graph else "empty",
        graph=graph,
        omitted=tuple(omitted),
    )


class WorkbenchQuestion(WorkbenchReading):
    async def resolve(self, project_id: UUID, selection: Selection) -> Answer:
        async with self._revealed(project_id) as (db, project, pair):
            frozen = pair.manual if selection.arm == "H0" else pair.machine
            reading = await self._read_locked(
                db, project, frozen, selection.arm, selection.evidence_scope
            )
            return resolve_choice(
                selection, reading, Manifest.model_validate(project.manifest).question
            )

    async def inspect(
        self,
        project_id: UUID,
        selection: Selection,
        expected_key: str,
        revision: str,
        anchor_id: str,
    ) -> PassageView:
        async with self._revealed(project_id) as (db, project, pair):
            frozen = pair.manual if selection.arm == "H0" else pair.machine
            reading = await self._read_locked(
                db, project, frozen, selection.arm, selection.evidence_scope
            )
            manifest = Manifest.model_validate(project.manifest)
            answer = resolve_choice(selection, reading, manifest.question)
            if not answer.graph or expected_key != answer.key:
                raise Conflict("stale or empty selection")
            if not any(
                g.revision == revision and anchor_id in g.anchors for g in answer.graph.groups
            ):
                raise LookupError("passage outside selection")
            anchor = next(a for a in manifest.anchors if a.id == anchor_id)
            source = next(
                d for d in manifest.documents if d.revision_id == anchor.document_revision_id
            )
            member = next(
                m for m in reading.projection.members if m.assertion.revision_id == revision
            )
            return PassageView(
                revision=revision,
                issuer=source.issuer,
                jurisdiction=source.jurisdiction,
                language=source.language,
                anchor=anchor,
                verified=member.verified,
                approval=member.approved,
            )

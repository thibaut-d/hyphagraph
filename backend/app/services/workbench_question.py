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
    Expansion,
    Group,
    Layout,
    Omission,
    PassageView,
    Restored,
    SavedQuestion,
    Selection,
    Topology,
    Vertex,
    Window,
    WindowRequest,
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
        Omission(revision=d.revision_id, reason=d.reason, blocked_by=d.blocked_by)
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


def page_answer(answer: Answer, request: WindowRequest) -> Window:
    """Page the audit list only. The full answer remains authoritative for export."""
    if request.selection != answer.selection:
        raise Conflict("foreign selection")
    version = _digest(
        [answer.key, answer.round, answer.policy_version, answer.selection.model_dump(mode="json")]
    )
    if (request.offset or request.version is not None) and request.version != version:
        raise Conflict("missing or stale window version")
    total = len(answer.omitted)
    if request.offset and request.offset >= total:
        raise ValueError("offset outside omission list")
    end = request.offset + request.limit
    return Window(
        answer=answer.model_copy(update={"omitted": answer.omitted[request.offset : end]}),
        total_omitted=total,
        offset=request.offset,
        next_offset=end if end < total else None,
        version=version,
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

    @staticmethod
    def _layout(answer: Answer, expected_key: str, layout: Layout) -> Layout:
        if not answer.graph or answer.key != expected_key:
            raise Conflict("stale or empty selection")
        vertices = {node.id for node in answer.graph.nodes}
        if layout.positions.keys() - vertices:
            raise ValueError("layout outside current selection")
        if any(abs(v) > 10000 for xy in layout.positions.values() for v in xy):
            raise ValueError("position outside canvas")
        if len(vertices) > 20:
            return layout.model_copy(update={"view": "list"})
        return layout

    async def bookmark(
        self, project_id: UUID, selection: Selection, expected_key: str, name: str, layout: Layout
    ) -> SavedQuestion:
        answer = await self.resolve(project_id, selection)
        return SavedQuestion(
            version="view.1",
            name=name.strip(),
            owner=self.actor_id,
            project=project_id,
            selection=selection,
            key=expected_key,
            layout=self._layout(answer, expected_key, layout),
        )

    async def reopen(self, project_id: UUID, saved: SavedQuestion) -> Restored:
        if (saved.owner, saved.project) != (self.actor_id, project_id):
            raise PermissionError("foreign saved view")
        answer = await self.resolve(project_id, saved.selection)
        return Restored(answer=answer, layout=self._layout(answer, saved.key, saved.layout))

    async def expand(self, project_id: UUID, selection: Selection, expected_key: str) -> Expansion:
        """Append up to three complete eligible steps in recorded order. Never split a binding."""
        async with self._revealed(project_id) as (db, project, pair):
            frozen = pair.manual if selection.arm == "H0" else pair.machine
            reading = await self._read_locked(
                db, project, frozen, selection.arm, selection.evidence_scope
            )
            question = Manifest.model_validate(project.manifest).question
            answer = resolve_choice(selection, reading, question)
            graph = answer.graph
            if graph is None or expected_key != answer.key:
                raise Conflict("stale or empty selection")
            pending = [o.revision for o in answer.omitted if o.reason == "folded"]
            members = {m.assertion.revision_id: m.assertion for m in reading.projection.members}
            extra: list[str] = []
            links = len(graph.links)
            blocked = False
            for key in pending[:3]:
                item = members[key]
                if not isinstance(item, Step) or not item.applies_to:
                    raise Conflict("unresolved attachment")
                links += len(item.applies_to.option_ids)
                if len(graph.nodes) + len(extra) >= 24 or links > 32:
                    blocked = True
                    break
                extra.append(key)
            if extra:
                updated = selection.model_copy(update={"expanded": (*selection.expanded, *extra)})
                answer = resolve_choice(updated, reading, question)
            return Expansion(
                answer=answer, remaining=len(pending) - len(extra), refocus_required=blocked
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

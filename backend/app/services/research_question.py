"""A researcher's question is private even if the underlying graph is shared."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import aliased

from app.models.research_graph import ResearchGraph, ResearchGraphRevision, ResearchQuestion
from app.models.source_revision import SourceRevision
from app.schemas.inference import InferenceRead
from app.schemas.research_graph import FindingRef, GraphCreate
from app.schemas.research_question import Anchor, Ask, CreatedQuestion, Question, Reword
from app.services.inference_service import InferenceService
from app.services.research_graph import ChangedEvidence, ResearchGraphService, _snapshot, utc
from app.services.trial_search import TrialSearch, search_reports
from app.utils.errors import AppException, ErrorCode


def missing():
    return AppException(404, ErrorCode.NOT_FOUND, "Private question or graph unavailable")


def result(note: ResearchQuestion, number: int, changed: bool = False) -> Question:
    return Question(
        id=note.id,
        previous_id=note.previous_id,
        number=number,
        created_at=utc(note.created_at),
        text=note.text,
        via=note.via,
        focus=note.focus,
        evidence=note.evidence,
        changed=changed,
    )


class ResearchQuestions:
    def __init__(self, graphs: ResearchGraphService):
        self.graphs = graphs
        self.db = graphs.db

    async def _sources(self, pins: list[FindingRef]):
        rows = await self.db.scalars(
            select(SourceRevision).where(
                SourceRevision.source_id.in_({pin.source for pin in pins}),
                SourceRevision.is_current.is_(True),
                SourceRevision.status == "confirmed",
            )
        )
        return {s.source_id: s for s in rows}

    @staticmethod
    def _anchors(
        reading: InferenceRead,
        sources: dict[UUID, SourceRevision],
        pins: list[FindingRef],
        via: UUID,
    ):
        ResearchGraphService.validate_pins(reading, pins)
        relations = {r.id: r for group in reading.relations_by_kind.values() for r in group}
        anchors = []
        for pin in pins:
            row = relations[pin.relation]
            source = sources.get(pin.source)
            if (
                not source
                or not any(role.entity_id == via for role in row.roles)
                or (row.passage and row.passage.source_revision_id != source.id)
            ):
                raise ChangedEvidence()
            anchors.append(
                Anchor(
                    pin=pin,
                    source_revision=source.id,
                    title=source.title,
                    url=source.url,
                    year=source.year,
                    passage=row.passage,
                )
            )
        return anchors

    def _owned(self):
        return (
            select(ResearchQuestion, ResearchGraphRevision, ResearchGraph)
            .join(ResearchGraphRevision, ResearchGraphRevision.id == ResearchQuestion.revision_id)
            .join(ResearchGraph, ResearchGraph.id == ResearchGraphRevision.graph_id)
            .where(
                ResearchGraph.owner_id == self.graphs.owner,
                ResearchQuestion.author_id == self.graphs.owner,
                ResearchGraph.entity_id.is_not(None),
            )
        )

    async def ask(self, data: Ask) -> CreatedQuestion:
        pins = list(data.pins)
        if data.graph_id:
            row = (
                await self.db.execute(
                    select(ResearchGraph, ResearchGraphRevision)
                    .join(ResearchGraphRevision, ResearchGraph.id == ResearchGraphRevision.graph_id)
                    .where(
                        ResearchGraph.id == data.graph_id,
                        ResearchGraph.owner_id == self.graphs.owner,
                        ResearchGraph.entity_id == data.entity_id,
                        ResearchGraphRevision.number == data.number,
                    )
                )
            ).one_or_none()
            if not row:
                raise missing()
            graph, version = row
            saved = _snapshot(graph, version)
            if any(pin not in saved.pins for pin in pins):
                raise ChangedEvidence()
        reading = await InferenceService(self.db).infer_for_entity(data.entity_id)
        evidence = self._anchors(reading, await self._sources(pins), pins, data.via)
        if not data.graph_id:
            graph, version = await self.graphs.stage_graph(
                GraphCreate(entity_id=data.entity_id, name=data.name, pins=pins)
            )
        note = ResearchQuestion(
            revision_id=version.id,
            author_id=self.graphs.owner,
            via=data.via,
            text=data.text,
            focus=data.focus,
            evidence=[a.model_dump(mode="json") for a in evidence],
        )
        self.db.add(note)
        await self.db.flush()
        output = CreatedQuestion(
            question=result(note, version.number), graph=await self.graphs.snapshot(graph, version)
        )
        await self.db.commit()
        return output

    async def for_graph(self, graph_id: UUID) -> list[Question]:
        entity = await self.db.scalar(
            select(ResearchGraph.entity_id).where(
                ResearchGraph.id == graph_id, ResearchGraph.owner_id == self.graphs.owner
            )
        )
        if not entity:
            raise missing()
        newer = aliased(ResearchQuestion)
        rows = (
            await self.db.execute(
                self._owned()
                .where(
                    ResearchGraph.id == graph_id,
                    ~select(newer.id).where(newer.previous_id == ResearchQuestion.id).exists(),
                )
                .order_by(ResearchQuestion.created_at.desc())
            )
        ).all()
        if not rows:
            return []
        notes = [result(note, version.number) for note, version, _ in rows]
        reading = await InferenceService(self.db).infer_for_entity(entity)
        sources = await self._sources([a.pin for q in notes for a in q.evidence])
        for q in notes:
            try:
                current = self._anchors(reading, sources, [a.pin for a in q.evidence], q.via)
                q.changed = tuple(current) != q.evidence
            except ChangedEvidence:
                q.changed = True
        return notes

    async def _current(self, question_id: UUID, *, lock: bool):
        stmt = self._owned().where(ResearchQuestion.id == question_id)
        if lock:
            stmt = stmt.with_for_update(of=ResearchQuestion)
        row = (await self.db.execute(stmt)).one_or_none()
        if not row:
            raise missing()
        note, version, graph = row
        if await self.db.scalar(
            select(ResearchQuestion.id).where(ResearchQuestion.previous_id == question_id)
        ):
            raise AppException(
                409, ErrorCode.DATABASE_CONSTRAINT_VIOLATION, "Question already revised"
            )
        current = result(note, version.number)
        pins = [a.pin for a in current.evidence]
        reading = await InferenceService(self.db).infer_for_entity(graph.entity_id)
        if (
            tuple(self._anchors(reading, await self._sources(pins), pins, note.via))
            != current.evidence
        ):
            raise ChangedEvidence()
        return note, version, current, reading

    async def search(self, question_id: UUID) -> TrialSearch | None:
        _, _, current, reading = await self._current(question_id, lock=False)
        relations = {r.id: r for group in reading.relations_by_kind.values() for r in group}
        a, b = current.evidence
        return search_reports(relations[a.pin.relation], relations[b.pin.relation])

    async def edit(self, question_id: UUID, data: Reword) -> Question:
        note, version, current, _ = await self._current(question_id, lock=True)
        edited = ResearchQuestion(
            revision_id=version.id,
            author_id=self.graphs.owner,
            via=note.via,
            text=data.text,
            focus=note.focus,
            evidence=note.evidence,
            previous_id=note.id,
        )
        self.db.add(edited)
        await self.db.flush()
        output = result(edited, version.number)
        await self.db.commit()
        return output

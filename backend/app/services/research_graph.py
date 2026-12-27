"""Private, append-only working graph selections, separate from the knowledge base."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research_graph import FindingRequest, SelectionReading
from app.models.research_graph import ResearchGraph as Graph
from app.models.research_graph import ResearchGraphRevision as Revision
from app.schemas.finding_request import Evidence
from app.schemas.inference import InferenceRead
from app.schemas.research_graph import (
    EvidenceChange,
    FindingRef,
    GraphAppend,
    GraphCreate,
    GraphFieldEdit,
    GraphSnapshot,
    GraphVersion,
    Reassess,
    SelectedReading,
)
from app.services.inference.claims import statement_kind
from app.services.inference_service import InferenceService
from app.services.research_impact import changes_for, source_versions
from app.utils.errors import AppException, ErrorCode


class ChangedEvidence(AppException):
    def __init__(self):
        super().__init__(422, ErrorCode.VALIDATION_ERROR, "Finding is unavailable or changed")


def utc(value: datetime) -> datetime:
    # TimestampMixin writes UTC. SQLite strips the timezone on a round trip.
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _missing() -> AppException:
    return AppException(404, ErrorCode.NOT_FOUND, "Research graph or version not found")


def _version(
    graph: Graph,
    revision: Revision,
    changes: list[EvidenceChange] | None = None,
    actor: UUID | None = None,
) -> GraphVersion:
    if graph.entity_id is None:
        raise _missing()
    return GraphVersion(
        graph_id=graph.id,
        entity_id=graph.entity_id,
        name=graph.name,
        number=revision.number,
        based_on=revision.based_on,
        created_at=utc(revision.created_at),
        count=len(revision.pins),
        changes=changes or [],
        can_reassess=bool(changes and revision.is_current and actor == graph.owner_id),
    )


def _snapshot(graph: Graph, revision: Revision) -> GraphSnapshot:
    return GraphSnapshot(
        **_version(graph, revision).model_dump(),
        pins=revision.pins,
        field_edits=revision.field_edits or [],
    )


class ResearchGraphService:
    def __init__(self, db: AsyncSession, owner: UUID):
        self.db = db
        self.owner = owner

    def _owned(self):
        return (
            select(Graph, Revision)
            .join(Revision, Revision.graph_id == Graph.id)
            .where(Graph.owner_id == self.owner, Graph.entity_id.is_not(None))
        )

    async def library(self, entity_id: UUID | None = None) -> list[GraphVersion]:
        query = self._owned().where(Revision.is_current.is_(True))
        if entity_id is not None:
            query = query.where(Graph.entity_id == entity_id)
        rows = await self.db.execute(query.order_by(Revision.created_at.desc(), Graph.id))
        entries = rows.all()
        changes = await changes_for(self.db, [r for _, r in entries])
        return [
            _version(graph, revision, changes.get(revision.id), self.owner)
            for graph, revision in entries
        ]

    async def history(self, graph_id: UUID) -> list[GraphVersion]:
        rows = await self.db.execute(
            self._owned().where(Graph.id == graph_id).order_by(Revision.number.desc())
        )
        versions = [_version(graph, revision) for graph, revision in rows]
        if not versions:
            raise _missing()
        return versions

    async def owned_version(self, graph_id: UUID, number: int) -> tuple[Graph, Revision]:
        result = await self.db.execute(
            self._owned().where(Graph.id == graph_id, Revision.number == number)
        )
        row = result.one_or_none()
        if row is None:
            raise _missing()
        return row[0], row[1]

    async def read(self, graph_id: UUID, number: int) -> GraphSnapshot:
        return await self.snapshot(*await self.owned_version(graph_id, number))

    async def snapshot(self, graph: Graph, revision: Revision) -> GraphSnapshot:
        """Caller authorizes the graph revision. A separate grant controls exchange links."""
        snapshot = _snapshot(graph, revision)
        snapshot.changes = (await changes_for(self.db, [revision])).get(revision.id, [])
        snapshot.can_reassess = bool(
            snapshot.changes and revision.is_current and self.owner == graph.owner_id
        )
        rows = await self.db.execute(
            select(SelectionReading, FindingRequest)
            .join(FindingRequest, FindingRequest.id == SelectionReading.request_id)
            .where(SelectionReading.revision_id == revision.id)
            .order_by(SelectionReading.relation_id)
        )
        for link, request in rows:
            evidence = Evidence.model_validate(request.evidence)
            if (
                request.author_id != graph.owner_id
                or evidence.entity_id != graph.entity_id
                or not request.answered_at
                or not request.proposal
                or evidence.pin.relation != link.relation_id
                or evidence.pin not in snapshot.pins
            ):
                raise ChangedEvidence()
            snapshot.readings.append(
                SelectedReading(
                    evidence=evidence,
                    wording=request.proposal,
                    support=link.support,
                    request_id=request.id
                    if self.owner in (request.author_id, request.reviewer_id)
                    else None,
                )
            )
        return snapshot

    async def checked_reading(self, entity: UUID, pins: list[FindingRef]) -> InferenceRead:
        # Reuse canonical claim grouping. Do not trust client-supplied membership.
        reading = await InferenceService(self.db).infer_for_entity(entity)
        self.validate_pins(reading, pins)
        return reading

    @staticmethod
    def validate_pins(reading: InferenceRead, pins: list[FindingRef]) -> None:
        membership = {
            (claim.claim_id, rid)
            for claim in reading.claim_inferences
            for rid in claim.relation_ids
        }
        relations = {r.id: r for group in reading.relations_by_kind.values() for r in group}
        for pin in pins:
            relation = relations.get(pin.relation)
            if (
                relation is None
                or (pin.claim, pin.relation) not in membership
                or relation.source_id != pin.source
                or statement_kind(relation) != "finding"
                or {role.relation_revision_id for role in relation.roles} != {pin.revision}
            ):
                raise ChangedEvidence()

    async def stage_graph(self, data: GraphCreate) -> tuple[Graph, Revision]:
        """Stage a graph after validating its pins, allowing an atomic first note."""
        graph = Graph(name=data.name, owner_id=self.owner, entity_id=data.entity_id)
        self.db.add(graph)
        await self.db.flush()
        return graph, await self._store(graph, data.pins, 1, None)

    async def create(self, data: GraphCreate) -> GraphSnapshot:
        await self.checked_reading(data.entity_id, data.pins)
        graph, revision = await self.stage_graph(data)
        result = _snapshot(graph, revision)
        await self.db.commit()
        return result

    async def append(self, graph_id: UUID, data: GraphAppend) -> GraphSnapshot:
        graph = await self.db.scalar(
            select(Graph).where(Graph.id == graph_id, Graph.owner_id == self.owner)
        )
        if graph is None or graph.entity_id is None:
            raise _missing()
        if data.based_on > data.expected_version:
            raise AppException(422, ErrorCode.VALIDATION_ERROR, "Invalid base version")
        await self.checked_reading(graph.entity_id, data.pins)
        revision = await self.stage_revision(graph, data)
        result = await self.snapshot(graph, revision)
        await self.db.commit()
        return result

    async def reassess(
        self, graph_id: UUID, data: Reassess, edit: GraphFieldEdit | None = None
    ) -> GraphSnapshot:
        """Create a private successor only for the editions the owner actually inspected."""
        graph, base = await self.owned_version(graph_id, data.expected_version)
        if not base.is_current:
            raise AppException(
                409, ErrorCode.DATABASE_CONSTRAINT_VIOLATION, "A newer version exists"
            )
        snapshot = await self.snapshot(graph, base)
        if (
            not snapshot.can_reassess
            or any(c.reselect for c in snapshot.changes)
            or data.editions != {c.source_id: c.current for c in snapshot.changes}
        ):
            raise ChangedEvidence()
        await self.checked_reading(snapshot.entity_id, snapshot.pins)
        child = await self.stage_revision(
            graph,
            GraphAppend(
                expected_version=base.number,
                based_on=base.number,
                pins=snapshot.pins,
                drop_readings=[rid for c in snapshot.changes for rid in c.selected],
            ),
        )
        if edit:
            if edit.evidence.pin not in snapshot.pins or child.source_versions.get(
                str(edit.evidence.pin.source)
            ) != str(edit.evidence.source_revision):
                raise ChangedEvidence()
            child.field_edits = [*(child.field_edits or []), edit.model_dump(mode="json")]
            await self.db.flush()
        # Recheck the whole boundary, including omitted publications, before committing.
        if (await changes_for(self.db, [base])).get(base.id, []) != snapshot.changes:
            raise ChangedEvidence()
        result = await self.snapshot(graph, child)
        if result.changes:
            raise ChangedEvidence()
        await self.db.commit()
        return result

    async def stage_revision(self, graph: Graph, data: GraphAppend) -> Revision:
        """Append already checked pins. The caller commits all related changes together."""
        # Compare-and-swap the current pointer in the same transaction as the insert.
        # Version numbers are contiguous and no version can be individually deleted.
        previous = await self.db.scalar(
            update(Revision)
            .where(
                Revision.graph_id == graph.id,
                Revision.is_current.is_(True),
                Revision.number == data.expected_version,
            )
            .values(is_current=False)
            .returning(Revision.id)
        )
        if previous is None:
            raise AppException(
                409, ErrorCode.DATABASE_CONSTRAINT_VIOLATION, "A newer version exists"
            )
        child = await self._store(graph, data.pins, data.expected_version + 1, data.based_on)
        # Restore from the chosen base, never from a later revision or a different graph.
        rows = await self.db.execute(
            select(SelectionReading, Revision.pins, FindingRequest.evidence)
            .join(FindingRequest, FindingRequest.id == SelectionReading.request_id)
            .join(Revision, Revision.id == SelectionReading.revision_id)
            .where(Revision.graph_id == graph.id, Revision.number == data.based_on)
        )
        kept = {
            p.relation: p.model_dump(mode="json")
            for p in data.pins
            if p.relation not in data.drop_readings
        }
        base = await self.db.scalar(
            select(Revision).where(Revision.graph_id == graph.id, Revision.number == data.based_on)
        )
        if base and base.field_edits:
            # Follow only unchanged pins on the same edition. Approvals never follow.
            child.field_edits = [
                edit
                for edit in base.field_edits
                if kept.get(UUID(edit["evidence"]["pin"]["relation"])) == edit["evidence"]["pin"]
                and child.source_versions.get(edit["evidence"]["pin"]["source"])
                == edit["evidence"]["source_revision"]
            ]
        for link, original, evidence in rows:
            if (
                kept.get(link.relation_id) in original
                and child.source_versions.get(evidence["pin"]["source"])
                == evidence["source_revision"]
            ):
                self.db.add(
                    SelectionReading(
                        revision_id=child.id,
                        relation_id=link.relation_id,
                        request_id=link.request_id,
                        support=link.support,
                    )
                )
        await self.db.flush()
        return child

    async def _store(
        self,
        graph: Graph,
        pins: list[FindingRef],
        number: int,
        based_on: int | None,
    ) -> Revision:
        sources = {pin.source for pin in pins}
        editions = await source_versions(self.db, sources)
        if len(editions) != len(sources):
            raise ChangedEvidence()
        revision = Revision(
            source_versions=editions,
            graph_id=graph.id,
            created_by_user_id=self.owner,
            number=number,
            based_on=based_on,
            is_current=True,
            pins=[pin.model_dump(mode="json") for pin in pins],
        )
        self.db.add(revision)
        await self.db.flush()
        return revision

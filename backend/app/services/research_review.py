"""A handoff is an explicit grant on one selection, never on a user's library."""

from uuid import UUID

from sqlalchemy import or_, select

from app.models.research_graph import (
    ResearchDecision,
    ResearchGraph,
    ResearchReview,
)
from app.models.research_graph import (
    ResearchGraphRevision as Revision,
)
from app.models.source_revision import SourceRevision
from app.models.user import User
from app.schemas.research_graph import GraphSnapshot
from app.schemas.research_review import (
    CardCommand,
    DecideCard,
    Decision,
    RecordedDecision,
    ReviewDetail,
    ReviewEntry,
    Submission,
)
from app.services import practitioner_card
from app.services.publication_passages import digest
from app.services.research_graph import (
    ChangedEvidence,
    ResearchGraphService,
    _snapshot,
    _version,
    utc,
)
from app.utils.errors import AppException, ErrorCode


def _missing() -> AppException:
    return AppException(404, ErrorCode.NOT_FOUND, "Review unavailable")


def _conflict() -> AppException:
    return AppException(409, ErrorCode.DATABASE_CONSTRAINT_VIOLATION, "Reload the review")


class ResearchReviewService:
    def __init__(self, graphs: ResearchGraphService):
        self.graphs = graphs
        self.db = graphs.db
        self.actor = graphs.owner

    async def _context(self, snapshot: GraphSnapshot) -> list[dict[str, str]]:
        # Freeze the IDs of omitted evidence too. A new counterexample changes the review.
        reading = await self.graphs.checked_reading(snapshot.entity_id, snapshot.pins)
        selected = {pin.claim for pin in snapshot.pins}
        members = sorted(
            (claim.claim_id, rid)
            for claim in reading.claim_inferences
            if claim.claim_id in selected
            for rid in claim.relation_ids
        )
        relations = {r.id: r for group in reading.relations_by_kind.values() for r in group}
        sources = {relations[rid].source_id for _, rid in members if rid in relations}
        rows = await self.db.execute(
            select(SourceRevision.source_id, SourceRevision.id).where(
                SourceRevision.source_id.in_(sources), SourceRevision.is_current.is_(True)
            )
        )
        versions = dict(rows.all())
        context = []
        for claim, rid in members:
            relation = relations.get(rid)
            if not relation or relation.source_id not in versions:
                raise ChangedEvidence()
            revisions = {role.relation_revision_id for role in relation.roles}
            if len(revisions) != 1 or None in revisions:
                raise ChangedEvidence()
            context.append(
                {
                    "claim": claim,
                    "relation": str(rid),
                    "revision": str(revisions.pop()),
                    "source": str(relation.source_id),
                    "source_revision": str(versions[relation.source_id]),
                }
            )
            if passage := relation.passage:
                if (
                    passage.source_revision_id != versions[relation.source_id]
                    or str(passage.relation_revision_id) != context[-1]["revision"]
                ):
                    raise ChangedEvidence()
                context[-1]["passage"] = digest(passage.model_dump(mode="json"))
                context[-1]["assessment"] = passage.assessment
        return context

    def _visible(self):
        return (
            select(ResearchReview, ResearchGraph, Revision)
            .join(Revision, Revision.id == ResearchReview.revision_id)
            .join(ResearchGraph, ResearchGraph.id == Revision.graph_id)
            .where(
                ResearchGraph.entity_id.is_not(None),
                ResearchGraph.owner_id.is_not(None),
                or_(ResearchGraph.owner_id == self.actor, ResearchReview.reviewer_id == self.actor),
            )
        )

    async def inbox(self) -> list[ReviewEntry]:
        rows = await self.db.execute(
            self._visible()
            .outerjoin(ResearchDecision, ResearchDecision.review_id == ResearchReview.id)
            .add_columns(ResearchDecision.action, ResearchDecision.id)
            .order_by(ResearchDecision.action.is_not(None), ResearchReview.created_at.desc())
        )
        entries = rows.all()
        stages = await practitioner_card.stages(
            self.db, self.actor, [key for *_, key in entries if key is not None]
        )
        return [
            ReviewEntry(
                card_stage=stages.get(key),
                id=review.id,
                received=review.reviewer_id == self.actor,
                submitted_at=utc(review.created_at),
                question=review.question,
                version=_version(graph, revision),
                action=action,
            )
            for review, graph, revision, action, key in entries
        ]

    async def submit(self, data: Submission) -> ReviewDetail:
        result = await self.db.execute(
            select(ResearchGraph, Revision)
            .join(Revision, Revision.graph_id == ResearchGraph.id)
            .where(
                ResearchGraph.id == data.graph_id,
                ResearchGraph.owner_id == self.actor,
                Revision.number == data.number,
            )
            .with_for_update(of=Revision)
        )
        row = result.one_or_none()
        if row is None:
            raise _missing()
        graph, revision = row
        if not revision.is_current or await self.db.scalar(
            select(ResearchReview.id).where(ResearchReview.revision_id == revision.id)
        ):
            raise _conflict()
        reviewer = await self.db.get(User, data.reviewer_id)
        if (
            not reviewer
            or not reviewer.is_active
            or not reviewer.is_verified
            or reviewer.id == self.actor
        ):
            raise AppException(422, ErrorCode.VALIDATION_ERROR, "Choose another verified reviewer")
        snapshot = _snapshot(graph, revision)
        review = ResearchReview(
            revision_id=revision.id,
            reviewer_id=reviewer.id,
            question=data.question,
            context=await self._context(snapshot),
        )
        self.db.add(review)
        await self.db.flush()
        result = self._detail(review, snapshot, None, review.context, self.actor)
        await self.db.commit()
        return result

    def _detail(
        self,
        review: ResearchReview,
        snapshot: GraphSnapshot,
        decision: ResearchDecision | None,
        current: list[dict[str, str]] | None,
        author_id: UUID | None,
    ) -> ReviewDetail:
        selected = {str(pin.relation) for pin in snapshot.pins}
        return ReviewDetail(
            id=review.id,
            received=review.reviewer_id == self.actor,
            submitted_at=utc(review.created_at),
            question=review.question,
            version=snapshot,
            action=decision.action if decision else None,
            author_id=author_id,
            reviewer_id=review.reviewer_id,
            changed=current != review.context,
            passage_hold=any(
                item["relation"] in selected and item.get("assessment") == "conflict"
                for item in current or []
            ),
            decision=RecordedDecision(
                actor_id=decision.actor_id,
                created_at=utc(decision.created_at),
                action=decision.action,
                reason=decision.reason,
            )
            if decision
            else None,
        )

    async def read(self, review_id: UUID) -> ReviewDetail:
        return await self._review(review_id, None)

    async def decide(self, review_id: UUID, command: Decision) -> ReviewDetail:
        return await self._review(review_id, command)

    async def edit_card(self, review_id: UUID, card: CardCommand) -> ReviewDetail:
        return await self._review(review_id, None, card)

    async def _review(
        self, review_id: UUID, command: Decision | None, card: CardCommand | None = None
    ) -> ReviewDetail:
        query = self._visible().where(ResearchReview.id == review_id)
        if command or card:
            participant = (
                ResearchReview.reviewer_id
                if command or isinstance(card, DecideCard)
                else ResearchGraph.owner_id
            )
            query = query.where(participant == self.actor).with_for_update(of=ResearchReview)
        row = (await self.db.execute(query)).one_or_none()
        if not row:
            raise _missing()
        review, graph, revision = row
        decision = await self.db.scalar(
            select(ResearchDecision).where(ResearchDecision.review_id == review.id)
        )
        if command and decision:
            raise _conflict()
        snapshot = _snapshot(graph, revision)
        try:
            current = await self._context(snapshot)
        except ChangedEvidence:
            current = None
        result = self._detail(review, snapshot, decision, current, graph.owner_id)
        if card or (command and command.action == "ready"):
            if result.changed:
                raise ChangedEvidence()
            if result.passage_hold:
                raise AppException(
                    422,
                    ErrorCode.VALIDATION_ERROR,
                    "Selected extraction conflicts with the original passage",
                )
        if command:
            decision = ResearchDecision(
                review_id=review.id, actor_id=self.actor, **command.model_dump()
            )
            self.db.add(decision)
            await self.db.flush()
            result = self._detail(review, snapshot, decision, current, graph.owner_id)
        if card:
            if not decision or decision.action != "ready":
                raise _conflict()
            reviewer = await self.db.get(User, review.reviewer_id) if review.reviewer_id else None
            if (
                not reviewer
                or not reviewer.is_active
                or not reviewer.is_verified
                or reviewer.id != decision.actor_id
                or reviewer.id == graph.owner_id
            ):
                raise _conflict()
            await practitioner_card.apply(self.db, self.actor, decision.id, card)
        if decision and decision.action == "ready":
            result.cards = await practitioner_card.history(self.db, self.actor, decision.id)
            if not result.changed and not result.passage_hold:
                result.card_stage = practitioner_card.current_stage(result.cards)
        if command or card:
            await self.db.commit()
        return result

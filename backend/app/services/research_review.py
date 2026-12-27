"""A handoff is an explicit grant on one selection, never on a user's library."""

from uuid import UUID

from sqlalchemy import or_, select

from app.models.research_graph import (
    EvidenceOpinion,
    PhysicianRun,
    ResearchCorrection,
    ResearchDecision,
    ResearchGraph,
    ResearchReview,
    ReuseEvent,
)
from app.models.research_graph import (
    ResearchGraphRevision as Revision,
)
from app.models.source_revision import SourceRevision
from app.models.user import User
from app.schemas.evidence_comparison import RecordedOpinion
from app.schemas.relation import RelationRead
from app.schemas.research_graph import GraphAppend, GraphSnapshot
from app.schemas.research_review import (
    CardCommand,
    CorrectedReading,
    Correction,
    DecideCard,
    DecisionCommand,
    FieldReview,
    PublishCard,
    RecordedDecision,
    Resubmission,
    ReviewDetail,
    ReviewEntry,
    SaveCard,
    Submission,
    WithdrawCard,
)
from app.services import practitioner_card
from app.services.field_review import prepare_check, verify_check
from app.services.finding_evidence import current_evidence
from app.services.publication_passages import digest
from app.services.research_graph import (
    ChangedEvidence,
    ResearchGraphService,
    _version,
    utc,
)
from app.services.research_impact import changes_for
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

    async def evidence(
        self, snapshot: GraphSnapshot, *, include_omitted: bool = False
    ) -> tuple[list[dict[str, str]], dict[UUID, RelationRead], dict[UUID, RelationRead]]:
        if snapshot.changes:
            raise ChangedEvidence()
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
        for proposal in snapshot.readings:
            evidence = proposal.evidence
            actual = await current_evidence(self.db, evidence, relations[evidence.pin.relation])
            if actual != evidence.model_copy(update={"focus": None}):
                raise ChangedEvidence()
        for edit in snapshot.field_edits:
            evidence = edit.evidence
            if (
                evidence.pin not in snapshot.pins
                or await current_evidence(self.db, evidence, relations[evidence.pin.relation])
                != evidence
            ):
                raise ChangedEvidence()
            latest = await self.db.scalar(
                select(EvidenceOpinion)
                .where(
                    EvidenceOpinion.review_id == edit.review_id,
                    EvidenceOpinion.boundary["source"].as_string() == str(evidence.pin.source),
                )
                .order_by(EvidenceOpinion.created_at.desc(), EvidenceOpinion.id)
                .limit(1)
            )
            if (
                not latest
                or latest.token != edit.opinion_token
                or latest.actor_id != edit.reviewer_id
            ):
                raise ChangedEvidence()
        sources = {relations[rid].source_id for _, rid in members if rid in relations}
        rows = await self.db.execute(
            select(SourceRevision.source_id, SourceRevision.id).where(
                SourceRevision.source_id.in_(sources), SourceRevision.is_current.is_(True)
            )
        )
        versions = dict(rows.all())
        context = []
        pins = {pin.relation for pin in snapshot.pins}
        flagged = {}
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
                if rid in pins and passage.assessment == "conflict":
                    flagged[rid] = relation
        ids = {rid for _, rid in members} if include_omitted else pins
        return context, flagged, {rid: relations[rid] for rid in ids}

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
        changes = await changes_for(self.db, [r for _, _, r, _, _ in entries])
        stages = await practitioner_card.stages(
            self.db, self.actor, [key for *_, key in entries if key is not None]
        )
        pending = {}
        if entries:
            rows = await self.db.execute(
                select(ReuseEvent.review_id, ReuseEvent.relation_id, ReuseEvent.action)
                .where(ReuseEvent.review_id.in_([r.id for r, *_ in entries]))
                .order_by(ReuseEvent.number)
            )
            for key, relation, state in rows:
                pending.setdefault(key, {})[relation] = state
        return [
            ReviewEntry(
                reuse_pending=(
                    sum(
                        state == ("propose" if review.reviewer_id == self.actor else "return")
                        for state in pending.get(review.id, {}).values()
                    )
                    if revision.is_current and action != "revise" and revision.id not in changes
                    else 0
                ),
                has_card=key in stages,
                card_stage=stages.get(key) if revision.id not in changes else None,
                id=review.id,
                received=review.reviewer_id == self.actor,
                submitted_at=utc(review.created_at),
                question=review.question,
                version=_version(graph, revision, changes.get(revision.id), self.actor),
                action=action,
            )
            for review, graph, revision, action, key in entries
        ]

    async def check_reviewer(self, reviewer_id: UUID) -> None:
        reviewer = await self.db.get(User, reviewer_id)
        if (
            not reviewer
            or not reviewer.is_active
            or not reviewer.is_verified
            or reviewer.id == self.actor
        ):
            raise AppException(422, ErrorCode.VALIDATION_ERROR, "Choose another verified reviewer")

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
        await self.check_reviewer(data.reviewer_id)
        snapshot = await self.graphs.snapshot(graph, revision)
        if any(edit.reviewer_id != data.reviewer_id for edit in snapshot.field_edits):
            raise _conflict()
        current, _, _ = await self.evidence(snapshot)
        review = ResearchReview(
            revision_id=revision.id,
            reviewer_id=data.reviewer_id,
            question=data.question,
            context=current,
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
        correction: Correction | None = None,
    ) -> ReviewDetail:
        selected = {str(pin.relation) for pin in snapshot.pins}
        addressed = {str(item.relation) for item in correction.items} if correction else set()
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
            correction=correction,
            passage_hold=any(
                item["relation"] in selected - addressed and item.get("assessment") == "conflict"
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

    async def correct(self, review_id: UUID, data: Resubmission) -> ReviewDetail:
        """Return a version to the same reviewer without modifying scientific records."""
        row = (
            await self.db.execute(
                self._visible()
                .where(ResearchReview.id == review_id, ResearchGraph.owner_id == self.actor)
                .with_for_update(of=ResearchReview)
            )
        ).one_or_none()
        if not row:
            raise _missing()
        parent, graph, revision = row
        decision = await self.db.scalar(
            select(ResearchDecision).where(ResearchDecision.review_id == parent.id)
        )
        if (
            not revision.is_current
            or not decision
            or decision.action != "revise"
            or not parent.reviewer_id
            or decision.actor_id != parent.reviewer_id
        ):
            raise _conflict()
        await self.check_reviewer(parent.reviewer_id)
        snapshot = await self.graphs.snapshot(graph, revision)
        current, flagged, _ = await self.evidence(snapshot)
        if current != parent.context:
            raise ChangedEvidence()
        proposals = {item.relation: item.wording for item in data.items}
        if len(proposals) != len(data.items) or proposals.keys() != flagged.keys():
            raise AppException(
                422, ErrorCode.VALIDATION_ERROR, "Address each selected conflict once"
            )
        items = []
        previous = await self.db.get(ResearchCorrection, parent.id)
        prior = (
            {item.relation: item.wording for item in Correction.model_validate(previous).items}
            if previous
            else {}
        )
        for rid, relation in flagged.items():
            text = (relation.evidence_context or {}).get("assertion_text")
            if not isinstance(text, str) or not text.strip() or not relation.passage:
                raise ChangedEvidence()
            if proposals[rid] == text.strip():
                raise AppException(
                    422, ErrorCode.VALIDATION_ERROR, "The original extraction is unchanged"
                )
            items.append(
                CorrectedReading(
                    relation=rid, wording=proposals[rid], original=text, passage=relation.passage
                )
            )
        if prior == proposals:
            raise AppException(
                422, ErrorCode.VALIDATION_ERROR, "Revise the previous interpretation"
            )
        child = await self.graphs.stage_revision(
            graph,
            GraphAppend(
                expected_version=snapshot.number, based_on=snapshot.number, pins=snapshot.pins
            ),
        )
        review = ResearchReview(
            revision_id=child.id,
            reviewer_id=parent.reviewer_id,
            question=parent.question,
            context=current,
        )
        self.db.add(review)
        await self.db.flush()
        correction = Correction(parent_id=parent.id, items=items)
        self.db.add(
            ResearchCorrection(
                review_id=review.id,
                parent_id=parent.id,
                items=[item.model_dump(mode="json") for item in items],
            )
        )
        result = self._detail(
            review,
            await self.graphs.snapshot(graph, child),
            None,
            current,
            graph.owner_id,
            correction,
        )
        await self.db.commit()
        return result

    async def read(self, review_id: UUID) -> ReviewDetail:
        return await self._review(review_id, None)

    async def decide(self, review_id: UUID, command: DecisionCommand) -> ReviewDetail:
        return await self._review(review_id, command)

    async def edit_card(self, review_id: UUID, card: CardCommand) -> ReviewDetail:
        return await self._review(review_id, None, card)

    async def _review(
        self, review_id: UUID, command: DecisionCommand | None, card: CardCommand | None = None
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
        snapshot = await self.graphs.snapshot(graph, revision)
        stored = await self.db.get(ResearchCorrection, review.id)
        correction = Correction.model_validate(stored) if stored else None
        check = (
            FieldReview.model_validate(decision.field_check)
            if decision and decision.field_check
            else None
        )
        try:
            current, _, selected = await self.evidence(snapshot)
            if snapshot.field_edits and not decision:
                check = await prepare_check(self.db, review, snapshot)
        except ChangedEvidence:
            current = None
            selected = {}
        result = self._detail(review, snapshot, decision, current, graph.owner_id, correction)
        opinions = await self.db.scalars(
            select(EvidenceOpinion)
            .where(EvidenceOpinion.review_id == review.id)
            .order_by(EvidenceOpinion.created_at.desc(), EvidenceOpinion.id)
        )
        result.opinions = [RecordedOpinion.model_validate(row) for row in opinions]
        attached = {item.evidence.pin.relation for item in snapshot.readings}
        if command:
            fields = (
                [edit.evidence.pin.relation for edit in snapshot.field_edits]
                if command.action == "ready"
                else []
            )
            if sorted(command.accept_fields) != sorted(fields):
                raise AppException(
                    422, ErrorCode.VALIDATION_ERROR, "Explicit field decision required"
                )
            accepted = attached if command.action == "ready" else set()
            if set(command.accept_readings) != accepted or len(command.accept_readings) != len(
                accepted
            ):
                raise AppException(
                    422, ErrorCode.VALIDATION_ERROR, "Explicit reading decision required"
                )
            expected = correction.parent_id if correction and command.action == "ready" else None
            if command.accept_correction_for != expected:
                raise AppException(
                    422, ErrorCode.VALIDATION_ERROR, "Explicit correction decision required"
                )
        if (card and not isinstance(card, WithdrawCard)) or (command and command.action == "ready"):
            if result.changed:
                raise ChangedEvidence()
            if result.passage_hold:
                raise AppException(
                    422,
                    ErrorCode.VALIDATION_ERROR,
                    "Selected extraction conflicts with the original passage",
                )
        if command:
            if command.action == "ready" and snapshot.field_edits:
                reviewer = await self.db.get(User, self.actor)
                if (
                    not reviewer
                    or not reviewer.is_active
                    or not reviewer.is_verified
                    or self.actor == graph.owner_id
                ):
                    raise _conflict()
                verify_check(check, command.field_check)
            elif command.field_check:
                raise AppException(422, ErrorCode.VALIDATION_ERROR, "Unexpected field check")
            decision = ResearchDecision(
                field_check=check.model_dump(mode="json") if check and check.recorded else None,
                review_id=review.id,
                actor_id=self.actor,
                action=command.action,
                reason=command.reason,
            )
            self.db.add(decision)
            await self.db.flush()
            result = self._detail(review, snapshot, decision, current, graph.owner_id, correction)
        result.field_review = check if not decision or decision.field_check else None
        if decision and decision.action == "revise":
            result.resubmitted_id = await self.db.scalar(
                select(ResearchCorrection.review_id).where(
                    ResearchCorrection.parent_id == review.id
                )
            )
            result.can_correct = bool(
                not result.received
                and revision.is_current
                and not result.changed
                and review.reviewer_id
                and not result.resubmitted_id
                and (result.passage_hold or correction)
            )
        if decision and decision.action == "ready" and not result.received and not result.changed:
            result.publishable = await practitioner_card.publishable(self.db, selected)
        if card:
            if not decision or decision.action != "ready":
                raise _conflict()
            reviewer = await self.db.get(User, review.reviewer_id) if review.reviewer_id else None
            if not isinstance(card, WithdrawCard) and (
                not reviewer
                or not reviewer.is_active
                or not reviewer.is_verified
                or reviewer.id != decision.actor_id
                or reviewer.id == graph.owner_id
            ):
                raise _conflict()
            if isinstance(card, SaveCard):
                cited = {c.relation for c in card.citations}
                if not cited.issubset(attached) or len(cited) != len(card.citations):
                    raise AppException(
                        422, ErrorCode.VALIDATION_ERROR, "Cite each cleared reading at most once"
                    )
            if isinstance(card, PublishCard) and not result.publishable:
                raise ChangedEvidence()
            if isinstance(card, SaveCard) and card.ai_run_id is not None:
                run = await self.db.scalar(
                    select(PhysicianRun).where(
                        PhysicianRun.id == card.ai_run_id,
                        PhysicianRun.revision_id == revision.id,
                        PhysicianRun.author_id == self.actor,
                    )
                )
                if (
                    not run
                    or not run.proposal
                    or run.context != current
                    or any(
                        c.get("origin", "passage") != "passage" for c in run.proposal["citations"]
                    )
                ):
                    raise ChangedEvidence()
            await practitioner_card.apply(self.db, self.actor, decision.id, card)
        if decision and decision.action == "ready":
            result.cards = await practitioner_card.history(self.db, self.actor, decision.id)
            result.has_card = bool(result.cards)
            if not result.received:
                result.publication = await practitioner_card.publication(self.db, decision.id)
            if not result.changed and not result.passage_hold:
                result.card_stage = practitioner_card.current_stage(result.cards)
        if command or card:
            await self.db.commit()
        return result

"""An explicit two-account handoff, isolated from inference and publication."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models.research_graph import ResearchGraphRevision, ResearchReview, ReuseEvent
from app.models.source_revision import SourceRevision
from app.models.staged_extraction import StagedExtraction
from app.models.user import User
from app.schemas.reuse import ReuseCommand, Selection
from app.services.publication_passages import digest
from app.services.relation_service import RelationService
from app.services.research_graph import ChangedEvidence, utc
from app.services.research_review import ResearchReviewService
from app.services.reuse_guidance import linked_guidance
from app.services.reuse_package import project
from app.utils.errors import AppException, ErrorCode


def invalid():
    return AppException(422, ErrorCode.VALIDATION_ERROR, "Check selection and review state")


def conflict():
    return AppException(409, ErrorCode.DATABASE_CONSTRAINT_VIOLATION, "Refresh the selection")


class Reuse:
    def __init__(self, journal: ResearchReviewService):
        self.journal = journal
        self.db = journal.db

    async def workspace(self, key: UUID) -> dict:
        detail = await self.journal.read(key)
        if detail.changed or detail.action == "revise" or detail.version.field_edits:
            raise ChangedEvidence()
        active = set(
            await self.db.scalars(
                select(User.id).where(
                    User.id.in_([detail.author_id, detail.reviewer_id]), User.is_active.is_(True)
                )
            )
        )
        if len(active) != 2:
            raise invalid()
        reviewer = await self.db.get(User, detail.reviewer_id)
        if not reviewer or not reviewer.is_verified:
            raise invalid()
        review = await self.db.get(ResearchReview, key)
        revision = await self.db.get(ResearchGraphRevision, review.revision_id)
        if not revision.is_current:
            raise ChangedEvidence()

        pinned = {str(p.relation): p for p in detail.version.pins}
        originals = []
        service = RelationService(self.db)
        for record in review.context:
            pin = pinned.get(record["relation"])
            if not pin or "passage" not in record:
                continue
            row = await service.get(pin.relation)
            if (
                not row.passage
                or digest(row.passage.model_dump(mode="json")) != record["passage"]
                or str(row.passage.source_revision_id) != record["source_revision"]
                or row.passage.relation_revision_id != pin.revision
            ):
                raise ChangedEvidence()
            originals.append((row, None))
        subjects = [{r.entity_slug for r in row.roles} for row, _ in originals]
        originals.extend(await linked_guidance(self.db, subjects))
        history = {}
        for event in await self.db.scalars(
            select(ReuseEvent).where(ReuseEvent.review_id == key).order_by(ReuseEvent.number)
        ):
            history.setdefault(event.relation_id, []).append(event)

        corrections = (
            {c.relation: c.wording for c in detail.correction.items} if detail.correction else {}
        )
        items = []
        for row, guidance in originals:
            source = await self.db.scalar(
                select(SourceRevision).where(
                    SourceRevision.source_id == row.source_id,
                    SourceRevision.is_current.is_(True),
                    SourceRevision.status == "confirmed",
                )
            )
            if not source or (row.passage and row.passage.source_revision_id != source.id):
                raise ChangedEvidence()
            context = row.evidence_context or {}
            text = context.get("assertion_text")
            revisions = {r.relation_revision_id for r in row.roles}
            if len(revisions) != 1 or not text or not all(r.entity_slug for r in row.roles):
                raise ChangedEvidence()
            passage = guidance or row.passage.model_dump(mode="json")
            document = {k: passage[k] for k in ("url", "locator", "document_sha256")}
            document.update(
                id=str(source.source_id),
                revision=str(source.id),
                title=source.title,
                year=source.year,
            )
            if guidance:
                document.update(
                    {k: guidance[k] for k in ("issuer", "jurisdiction", "edition", "language")}
                )
            else:
                document.update(
                    doi=passage["doi"],
                    block=passage["block"],
                    position=passage["position"],
                    column=passage["column"],
                    start=passage["start"],
                )
            runs = (
                await self.db.scalars(
                    select(StagedExtraction)
                    .where(
                        StagedExtraction.materialized_relation_id == row.id,
                        StagedExtraction.source_id == row.source_id,
                    )
                    .order_by(StagedExtraction.id)
                )
            ).all()
            pin = pinned.get(str(row.id))
            evidence = dict(
                relation=str(row.id),
                revision=str(revisions.pop()),
                document=document,
                category="guidance" if guidance else "finding",
                claim=pin.claim if pin else None,
                excerpt=passage["excerpt"],
                assessment=passage.get("assessment", "guidance"),
                note=passage.get("note"),
                original=text,
                original_direction=context.get("finding_polarity") or row.direction,
                kind=row.kind,
                scope=row.scope,
                corrected_wording=corrections.get(row.id),
                model=row.created_with_llm,
                recorded_at=utc(row.updated_at).isoformat(),
                extractions=[
                    dict(
                        id=str(run.id),
                        model=run.llm_model,
                        provider=run.llm_provider,
                        created_at=utc(run.created_at).isoformat(),
                    )
                    for run in runs
                ],
                roles=sorted(
                    [
                        dict(
                            id=str(r.id),
                            entity=str(r.entity_id),
                            label=r.entity_slug,
                            role=r.role_type,
                        )
                        for r in row.roles
                    ],
                    key=lambda r: r["id"],
                ),
            )
            previous = history.get(row.id, [])
            if previous and previous[-1].evidence != evidence:
                raise ChangedEvidence()
            events = [
                dict(
                    id=str(e.id),
                    action=e.action,
                    meaning=e.meaning,
                    reason=e.reason,
                    at=utc(e.created_at).isoformat(),
                )
                for e in previous
            ]
            fingerprint = digest([str(key), evidence, events])
            items.append(dict(evidence=evidence, events=events, fingerprint=fingerprint))
        return dict(
            items=items,
            missing=len(pinned) - sum(i["evidence"]["category"] == "finding" for i in items),
            received=detail.received,
            version=detail.version.number,
        )

    async def record(self, key: UUID, command: ReuseCommand) -> dict:
        workspace = await self.workspace(key)
        proposal = command.action == "propose"
        if workspace["received"] == proposal:
            raise AppException(404, ErrorCode.NOT_FOUND, "Action unavailable")
        item = next(
            (i for i in workspace["items"] if i["evidence"]["relation"] == str(command.relation)),
            None,
        )
        if not item or item["fingerprint"] != command.fingerprint:
            raise conflict()
        evidence = item["evidence"]
        events = item["events"]
        state = events[-1]["action"] if events else None
        if proposal != bool(command.meaning):
            raise invalid()
        if proposal:
            if state not in (None, "return", "defer"):
                raise invalid()
            meaning = command.meaning
            guidance = evidence["category"] == "guidance"
            if guidance != (meaning.direction == "insufficient_to_recommend"):
                raise invalid()
            if evidence["assessment"] == "conflict" and (
                meaning.direction != "uncertain" or meaning.wording == evidence["original"].strip()
            ):
                raise invalid()
        elif state not in ("propose", "accept") or (
            state == "accept" and command.action == "accept"
        ):
            raise invalid()
        event = ReuseEvent(
            review_id=key,
            relation_id=command.relation,
            actor_id=self.journal.actor,
            number=len(events) + 1,
            action=command.action,
            reason=command.reason,
            meaning=command.meaning.model_dump() if proposal else None,
            evidence=evidence,
        )
        self.db.add(event)
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            if "uq_reuse_sequence" in str(
                exc.orig
            ) or "UNIQUE constraint failed: reuse_events" in str(exc.orig):
                raise conflict() from exc
            raise
        return {"action": command.action}

    async def preview(self, key: UUID, selection: Selection) -> dict:
        workspace = await self.workspace(key)
        if workspace["received"]:
            raise AppException(404, ErrorCode.NOT_FOUND, "Owner only")
        selected = {str(i) for i in selection.relations}
        chosen = [item for item in workspace["items"] if item["evidence"]["relation"] in selected]
        if len(chosen) != len(selected):
            raise invalid()
        if selection.mode == "statements":
            if any(not i["events"] or i["events"][-1]["action"] != "accept" for i in chosen):
                raise invalid()
        review = await self.db.get(ResearchReview, key)
        return project(chosen, selection.mode, workspace, review.context)

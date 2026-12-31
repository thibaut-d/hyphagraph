"""Dated publication events for cards that already passed the public evidence checks."""

from typing import TypeVar
from uuid import UUID

from sqlalchemy import ColumnElement, Select, and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.models.has_publication import HasPublication
from app.models.research_graph import (
    EditorialDecision,
    PhysicianPublication,
    PractitionerDraft,
)
from app.schemas.research_review import PriorPublication, PublicationChange, PublishedCard
from app.services.research_graph import utc

Card = TypeVar("Card", bound=PublishedCard)


async def with_publication_history(
    db: AsyncSession,
    cards: list[Card],
    *,
    verified_study_decisions: Select[tuple[UUID | None]] | None,
) -> list[Card]:
    """Compare only publications in the same immutable evidence series.

    Replacement and explicit withdrawal share the same record. Report only
    publication dates, never a reason or an assumed period of availability.
    No old text, draft number, review or previous identifier leaves the query.
    """
    if not cards:
        return []
    visible = {card.id: card for card in cards}
    pub: type[HasPublication] | type[PhysicianPublication]
    active: type[HasPublication] | type[PhysicianPublication]
    same_series: ColumnElement[bool]
    fields: dict[PublicationChange, object] = {}
    if verified_study_decisions is None:
        pub = HasPublication
        active = aliased(pub)
        # A HAS run binds the complete proposal. Only the care entry can change.
        same_series = and_(pub.run_id == active.run_id, pub.content_sha256 == active.content_sha256)
        eligible = and_(pub.correction.is_(None), pub.revoked_at.is_(None))
    else:
        pub = PhysicianPublication
        active = aliased(pub)
        same_series = pub.clearance_id == active.clearance_id
        eligible = or_(
            EditorialDecision.id.is_(None), EditorialDecision.id.in_(verified_study_decisions)
        )
        fields = {
            "question": PractitionerDraft.question,
            "scope": PractitionerDraft.scope,
            "wording": PractitionerDraft.wording,
            "limits": PractitionerDraft.limits,
            "origin": PractitionerDraft.ai_run_id.is_not(None),
        }
    fields["entry"] = pub.entry
    current = pub.id == active.id
    order = (pub.created_at, pub.withdrawn_at.asc().nulls_last(), pub.id)
    differences = [
        func.lead(value).over(partition_by=active.id, order_by=order) != value
        for value in fields.values()
    ]
    query = (
        select(active.id, pub.created_at, current, *differences)
        .select_from(pub)
        .join(active, and_(same_series, pub.publisher_id == active.publisher_id))
        .where(
            active.id.in_(visible.keys()),
            active.withdrawn_at.is_(None),
            or_(
                current,
                and_(
                    eligible,
                    pub.withdrawn_by == active.publisher_id,
                    pub.created_at <= pub.withdrawn_at,
                    pub.withdrawn_at <= active.created_at,
                ),
            ),
        )
        .order_by(active.id, *order)
    )
    if pub is PhysicianPublication:
        query = query.join(
            PractitionerDraft,
            and_(
                PractitionerDraft.id == PhysicianPublication.draft_id,
                PractitionerDraft.clearance_id == PhysicianPublication.clearance_id,
                PractitionerDraft.author_id == pub.publisher_id,
            ),
        ).outerjoin(EditorialDecision, EditorialDecision.draft_id == PractitionerDraft.id)
    still_public = set()
    for card_id, date, is_current, *changed in await db.execute(query):
        if is_current:
            still_public.add(card_id)
        else:
            visible[card_id].previous_publications.append(
                PriorPublication(
                    published_at=utc(date),
                    changes_in_next=[
                        name for name, diff in zip(fields, changed, strict=True) if diff
                    ],
                )
            )
    # A release withdrawn while its sources were checked must disappear too.
    return [card for card in cards if card.id in still_public]

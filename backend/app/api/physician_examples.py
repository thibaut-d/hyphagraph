"""Anonymous read-only examples, separate from account-private research graphs."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.has_publication import PublishedGuidance
from app.schemas.research_review import Entry, PublishedCard
from app.services.has_publications import public_guidance
from app.services.physician_examples import Example, physician_examples
from app.services.physician_publications import published_cards

router = APIRouter(tags=["physician"])


@router.get("/physician/examples")
def examples() -> list[Example]:
    return physician_examples()


@router.get("/physician/publications")
async def publications(
    response: Response,
    entry: Entry | None = None,
    topic: UUID | None = None,
    db: AsyncSession = Depends(get_db),
) -> list[PublishedGuidance | PublishedCard]:
    if (entry is None) == (topic is None):
        raise HTTPException(422, "Specify one physician entry or one topic")
    response.headers["Cache-Control"] = "no-store"
    cards = await published_cards(db, entry=entry, topic=topic)
    if entry:
        cards.extend(await public_guidance(db, entry))
        cards.sort(key=lambda card: card.published_at, reverse=True)
    return cards

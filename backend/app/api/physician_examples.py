"""Anonymous read-only examples, separate from account-private research graphs."""

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.research_review import Entry, PublishedCard
from app.services.physician_examples import Example, physician_examples
from app.services.physician_publications import published_cards

router = APIRouter(tags=["physician"])


@router.get("/physician/examples")
def examples() -> list[Example]:
    return physician_examples()


@router.get("/physician/publications")
async def publications(
    entry: Entry, response: Response, db: AsyncSession = Depends(get_db)
) -> list[PublishedCard]:
    response.headers["Cache-Control"] = "no-store"
    return await published_cards(db, entry)

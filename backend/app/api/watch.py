"""Follow what is new on a subject (public, read-only)."""
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.service_dependencies import get_watch_service
from app.schemas.watch import (
    WatchDesign,
    WatchLink,
    WatchPeriod,
    WatchPublications,
    WatchReadings,
    WatchSubjectOption,
)
from app.services.watch_service import WatchService

router = APIRouter()

Subjects = Annotated[list[str], Query(alias="subject", max_length=20, description="Entity slug or id, repeatable")]
Link = Annotated[WatchLink, Query(description="any subject, or all of them in one finding")]
Narrower = Annotated[bool, Query(description="also the subtypes of each subject")]
Service = Annotated[WatchService, Depends(get_watch_service)]


@router.get("/subjects", response_model=list[WatchSubjectOption])
async def search_subjects(
    service: Service,
    query: Annotated[str, Query(max_length=100)] = "",
    limit: Annotated[int, Query(ge=1, le=50)] = 12,
):
    """Subjects by any of their names; without a query, those most published on."""
    return await service.search_subjects(query, limit)


@router.get("/publications", response_model=WatchPublications)
async def publications(
    service: Service,
    subjects: Subjects = [],
    link: Link = "any",
    narrower: Narrower = True,
    months: WatchPeriod = 3,
    design: WatchDesign | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    """Publications that entered PubMed in the period, with their findings on the subjects."""
    return await service.publications(
        subjects, link=link, narrower=narrower, months=months, design=design, limit=limit, offset=offset,
    )


@router.get("/readings", response_model=WatchReadings)
async def readings(
    service: Service,
    subjects: Subjects = [],
    link: Link = "any",
    narrower: Narrower = True,
    months: WatchPeriod = 3,
    design: WatchDesign | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    """Findings whose direction was corrected in the period, by source."""
    return await service.readings(
        subjects, link=link, narrower=narrower, months=months, design=design, limit=limit, offset=offset,
    )

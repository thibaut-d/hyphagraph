"""Private documentary checks. Expose no draft wording or author data."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.service_dependencies import get_reviewer_checks
from app.schemas.reviewer_check import CheckRecord, RevokeCheck, VerifyReviewer
from app.services.reviewer_checks import ReviewerChecks

router = APIRouter(prefix="/users/{reviewer_id}/reviewer-checks")


Service = Annotated[ReviewerChecks, Depends(get_reviewer_checks)]


@router.get("")
async def history(reviewer_id: UUID, service: Service) -> list[CheckRecord]:
    return await service.history(reviewer_id)


@router.post("", status_code=201)
async def verify(reviewer_id: UUID, body: VerifyReviewer, service: Service) -> CheckRecord:
    return await service.verify(reviewer_id, body)


@router.post("/{check_id}/revoke")
async def revoke(
    reviewer_id: UUID, check_id: UUID, body: RevokeCheck, service: Service
) -> CheckRecord:
    return await service.revoke(reviewer_id, check_id, body)

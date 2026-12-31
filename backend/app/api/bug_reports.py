"""
Bug report API.

  GET  /bug-reports/captcha      — math CAPTCHA for anonymous reporters
  POST /bug-reports               — submit a report (auth optional)
  GET  /bug-reports               — list all reports (superuser only)
"""
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_active_superuser, get_optional_current_user
from app.models.user import User
from app.schemas.bug_report import (
    BugReportCreate,
    BugReportPage,
    BugReportRead,
    BugReportUpdate,
    CaptchaChallenge,
)
from app.services.bug_report_service import BugReportService, captcha_rejected
from app.utils.rate_limit import limiter

router = APIRouter(prefix="/bug-reports", tags=["bug-reports"])


def _get_service(db: AsyncSession = Depends(get_db)) -> BugReportService:
    return BugReportService(db)


@router.get("/captcha", response_model=CaptchaChallenge)
def get_captcha():
    """Return a math CAPTCHA challenge for anonymous bug reporters."""
    return BugReportService.generate_captcha()


@router.post("", status_code=status.HTTP_201_CREATED, response_model=BugReportRead)
@limiter.limit("10/minute")
async def submit_bug_report(
    request: Request,
    payload: BugReportCreate,
    current_user: Optional[User] = Depends(get_optional_current_user),
    service: BugReportService = Depends(_get_service),
):
    """
    Submit a report: bug, suggestion or inaccurate content.

    - Authenticated users: no CAPTCHA required.
    - Anonymous users: must supply captcha_token + captcha_answer.
    - Ten per minute and per address, so that a shared connection stays usable.
    """
    nonce = None
    if current_user is None:
        nonce = BugReportService.verify_captcha(
            payload.captcha_token or "", payload.captcha_answer or ""
        )
        if nonce is None:
            raise captcha_rejected()
    return await service.create(
        payload, user_id=current_user.id if current_user else None, captcha_nonce=nonce
    )


@router.get("", response_model=BugReportPage)
async def list_bug_reports(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    kind: Optional[Literal["bug", "suggestion", "content", "unclassified"]] = None,
    resolved: Optional[bool] = None,
    _: User = Depends(get_current_active_superuser),
    service: BugReportService = Depends(_get_service),
):
    """List reports with totals. Superuser only."""
    return await service.list_reports(
        page=page, page_size=page_size, kind=kind, resolved=resolved
    )


@router.patch("/{report_id}", response_model=BugReportRead)
async def update_bug_report(
    report_id: UUID,
    payload: BugReportUpdate,
    current_user: User = Depends(get_current_active_superuser),
    service: BugReportService = Depends(_get_service),
):
    """Update a bug report (e.g. mark resolved). Superuser only."""
    return await service.resolve(
        report_id=report_id,
        resolved=payload.resolved,
        admin_id=current_user.id,
    )

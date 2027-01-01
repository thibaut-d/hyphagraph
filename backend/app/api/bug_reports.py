"""
Bug report API.

  GET  /bug-reports/captcha      — math CAPTCHA for anonymous reporters
  POST /bug-reports               — submit a report (auth optional)
  GET  /bug-reports               — list all reports (superuser only)
  PATCH /bug-reports/{id}         — status and internal note (superuser only)
"""
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request, status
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
    ReportOrigin,
)
from app.services.bug_report_service import (
    BugReportService,
    captcha_rejected,
    notify_new_report,
)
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
    background: BackgroundTasks,
    current_user: Optional[User] = Depends(get_optional_current_user),
    service: BugReportService = Depends(_get_service),
):
    """
    Submit a report (bug, suggestion, inaccurate content) or a contact message.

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
    report = await service.create(
        payload, user_id=current_user.id if current_user else None, captcha_nonce=nonce
    )
    # After the response: a slow or failing mail server never affects the reporter.
    background.add_task(notify_new_report, report)
    return report


@router.get("", response_model=BugReportPage)
async def list_bug_reports(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    kind: Optional[Literal["bug", "suggestion", "content", "contact", "unclassified"]] = None,
    report_status: Optional[Literal["open", "new", "in_progress", "fixed", "declined"]] = Query(
        None, alias="status"
    ),
    origin: Optional[ReportOrigin] = None,
    _: User = Depends(get_current_active_superuser),
    service: BugReportService = Depends(_get_service),
):
    """List reports with totals. Superuser only."""
    return await service.list_reports(
        page=page, page_size=page_size, kind=kind, report_status=report_status, origin=origin
    )


@router.patch("/{report_id}", response_model=BugReportRead)
async def update_bug_report(
    report_id: UUID,
    payload: BugReportUpdate,
    current_user: User = Depends(get_current_active_superuser),
    service: BugReportService = Depends(_get_service),
):
    """Set the handling status or the internal note. Superuser only."""
    return await service.follow_up(report_id, payload, admin_id=current_user.id)

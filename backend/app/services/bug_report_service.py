"""
Service for user reports and the server-side math CAPTCHA.

CAPTCHA design:
  - Generate two single-digit operands and a random +/- operation.
  - Token format (base64url): "{expiry_unix}:{nonce}:{hex_hmac}", where the HMAC
    covers the answer. The answer itself never leaves the server.
  - 10-minute validity window.
  - The nonce is stored with the report under a unique index, so one solved
    challenge creates one report.
"""
import hashlib
import hmac
import logging
import random
import secrets
import time
from base64 import urlsafe_b64decode, urlsafe_b64encode
from datetime import datetime, timedelta, timezone
from html import escape
from typing import get_args
from uuid import UUID

from fastapi import status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.bug_report import BugReport
from app.models.user import User
from app.schemas.bug_report import (
    BugReportCreate,
    BugReportPage,
    BugReportRead,
    BugReportUpdate,
    CaptchaChallenge,
    ReportStatus,
)
from app.utils.email import send_email
from app.utils.errors import AppException, ErrorCode

logger = logging.getLogger(__name__)

_CAPTCHA_TTL = 600  # 10 minutes
CONTACT_RETENTION = timedelta(days=90)
OPEN_STATUSES = ("new", "in_progress")


def captcha_rejected() -> AppException:
    return AppException(
        status_code=status.HTTP_400_BAD_REQUEST,
        error_code=ErrorCode.VALIDATION_ERROR,
        message="Invalid, expired or already used CAPTCHA answer",
        field="captcha_answer",
    )


def _read(report: BugReport, user_email: str | None = None) -> BugReportRead:
    fields = BugReportRead.model_fields.keys() - {"user_email"}
    return BugReportRead(
        user_email=user_email, **{name: getattr(report, name) for name in fields}
    )


class BugReportService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ------------------------------------------------------------------
    # CAPTCHA
    # ------------------------------------------------------------------

    @staticmethod
    def generate_captcha() -> CaptchaChallenge:
        a = random.randint(1, 9)
        b = random.randint(1, 9)
        if random.choice([True, False]) and a >= b:
            question, answer = f"{a} - {b}", a - b
        else:
            question, answer = f"{a} + {b}", a + b

        expiry = int(time.time()) + _CAPTCHA_TTL
        token = BugReportService._sign_captcha(str(answer), expiry, secrets.token_hex(8))
        return CaptchaChallenge(token=token, question=question)

    @staticmethod
    def verify_captcha(token: str, answer: str) -> str | None:
        """Return the challenge nonce if the answer is right and the token still valid."""
        try:
            raw = urlsafe_b64decode(token.encode()).decode()
            expiry_str, nonce, stored_sig = raw.split(":")
            expiry = int(expiry_str)
        except ValueError:
            logger.warning(
                "CAPTCHA decode failed — malformed token (possible tampering attempt)"
            )
            return None

        if int(time.time()) > expiry:
            return None
        expected_sig = BugReportService._hmac(answer.strip(), expiry, nonce)
        if not hmac.compare_digest(expected_sig.encode(), stored_sig.encode()):
            return None
        return nonce

    @staticmethod
    def _sign_captcha(answer: str, expiry: int, nonce: str) -> str:
        sig = BugReportService._hmac(answer, expiry, nonce)
        return urlsafe_b64encode(f"{expiry}:{nonce}:{sig}".encode()).decode()

    @staticmethod
    def _hmac(answer: str, expiry: int, nonce: str) -> str:
        msg = f"{answer}:{expiry}:{nonce}".encode()
        return hmac.new(settings.SECRET_KEY.encode(), msg, hashlib.sha256).hexdigest()

    # ------------------------------------------------------------------
    # Create
    # ------------------------------------------------------------------

    async def create(
        self, data: BugReportCreate, *, user_id: UUID | None, captcha_nonce: str | None = None
    ) -> BugReportRead:
        subject = data.subject
        report = BugReport(
            user_id=user_id,
            kind=data.kind,
            origin=data.origin,
            message=data.message,
            contact_email=data.contact_email,
            language=data.language,
            page_url=data.page_url,
            user_agent=data.user_agent,
            subject_type=subject.type if subject else None,
            subject_id=subject.id if subject else None,
            subject_version=subject.version if subject else None,
            subject_title=subject.title if subject else None,
            captcha_nonce=captcha_nonce,
        )
        self.db.add(report)
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            if captcha_nonce and await self.db.scalar(
                select(BugReport.id).where(BugReport.captcha_nonce == captcha_nonce)
            ):
                raise captcha_rejected() from exc
            raise
        await self.db.refresh(report)
        logger.info("Report created: id=%s kind=%s user_id=%s", report.id, report.kind, user_id)
        return _read(report)

    # ------------------------------------------------------------------
    # List (admin)
    # ------------------------------------------------------------------

    async def list_reports(
        self,
        page: int = 1,
        page_size: int = 50,
        kind: str | None = None,
        report_status: str | None = None,
        origin: str | None = None,
    ) -> BugReportPage:
        """Newest first. kind="unclassified": no kind. report_status="open": new or in progress."""
        scope = []
        if kind == "unclassified":
            scope.append(BugReport.kind.is_(None))
        elif kind:
            scope.append(BugReport.kind == kind)
        if origin:
            scope.append(BugReport.origin == origin)
        rows = await self.db.execute(
            select(BugReport.status, func.count()).where(*scope).group_by(BugReport.status)
        )
        counts = dict.fromkeys(get_args(ReportStatus), 0) | {s: n for s, n in rows.all()}

        if report_status == "open":
            statuses = OPEN_STATUSES
        elif report_status:
            statuses = (report_status,)
        else:
            statuses = tuple(counts)
        scope.append(BugReport.status.in_(statuses))
        rows = await self.db.execute(
            select(BugReport, User.email)
            .outerjoin(User, User.id == BugReport.user_id)
            .where(*scope)
            .order_by(BugReport.created_at.desc(), BugReport.id)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return BugReportPage(
            items=[_read(report, email) for report, email in rows.all()],
            total=sum(counts[s] for s in statuses),
            open_count=sum(counts[s] for s in OPEN_STATUSES),
            counts=counts,
        )

    # ------------------------------------------------------------------
    # Follow up (admin)
    # ------------------------------------------------------------------

    async def follow_up(
        self, report_id: UUID, changes: BugReportUpdate, admin_id: UUID
    ) -> BugReportRead:
        row = (
            await self.db.execute(
                select(BugReport, User.email)
                .outerjoin(User, User.id == BugReport.user_id)
                .where(BugReport.id == report_id)
            )
        ).one_or_none()
        if row is None:
            raise AppException(
                status_code=status.HTTP_404_NOT_FOUND,
                error_code=ErrorCode.NOT_FOUND,
                message="Report not found",
            )
        report, email = row
        if changes.status:
            closed = changes.status not in OPEN_STATUSES
            # Moving between two closed states keeps the date the retention period runs from.
            if closed != report.resolved:
                report.resolved_at = datetime.now(timezone.utc) if closed else None
                report.resolved_by = admin_id if closed else None
            report.status = changes.status
            report.resolved = closed
        if "internal_note" in changes.model_fields_set:
            report.internal_note = (changes.internal_note or "").strip() or None
        await self.db.commit()
        await self.db.refresh(report)
        logger.info("Report %s followed up by %s: status=%s", report_id, admin_id, report.status)
        return _read(report, email)


async def notify_new_report(report: BugReportRead) -> None:
    """Email the report to the administrator.

    The contact address stays on the site: a copy in a mailbox would outlive CONTACT_RETENTION.
    """
    if not settings.EMAIL_ENABLED:
        return
    if not settings.ADMIN_EMAIL:
        logger.error("Report %s: no notification sent, ADMIN_EMAIL is not set", report.id)
        return
    kind = {
        "bug": "Bug",
        "suggestion": "Suggestion",
        "content": "Contenu inexact",
        "contact": "Contact",
    }.get(report.kind or "", "Non classé")
    title = "nouveau message de contact" if report.kind == "contact" else "nouveau signalement"
    url = f"{settings.FRONTEND_URL.rstrip('/')}/admin?tab=reports"
    details = [("Type", kind)]
    if report.origin == "ai_assisted":
        details.append(("Origine", "signalé avec une IA"))
    if report.subject_title:
        details.append(("À propos de", report.subject_title))
    if report.page_url:
        details.append(("Page", report.page_url))
    if report.contact_email:
        details.append(("Réponse", "souhaitée, adresse dans les signalements"))
    details.append(("Référence", str(report.id)))
    text = "\n".join(
        [report.message, "", *(f"{name} : {value}" for name, value in details)]
        + ["", f"Ouvrir les signalements : {url}"]
    )
    # Anyone can write a report: nothing in it may become markup in the email.
    html = (
        f'<p style="white-space: pre-wrap">{escape(report.message)}</p>'
        f"<p>{'<br>'.join(f'{name} : {escape(value)}' for name, value in details)}</p>"
        f'<p><a href="{url}">Ouvrir les signalements</a></p>'
    )
    if not await send_email(
        settings.ADMIN_EMAIL, f"{settings.EMAIL_FROM_NAME} : {title}", html, text
    ):
        logger.error("Report %s is saved but its notification was not sent", report.id)


async def purge_report_contacts(db: AsyncSession) -> int:
    """Erase the contact address of reports closed for longer than CONTACT_RETENTION."""
    result = await db.execute(
        update(BugReport)
        .where(
            BugReport.contact_email.is_not(None),
            BugReport.resolved.is_(True),
            BugReport.resolved_at < datetime.now(timezone.utc) - CONTACT_RETENTION,
        )
        .values(contact_email=None)
    )
    await db.commit()
    return result.rowcount

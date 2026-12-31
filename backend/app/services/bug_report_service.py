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
    CaptchaChallenge,
)
from app.utils.errors import AppException, ErrorCode

logger = logging.getLogger(__name__)

_CAPTCHA_TTL = 600  # 10 minutes
CONTACT_RETENTION = timedelta(days=90)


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
        resolved: bool | None = None,
    ) -> BugReportPage:
        """Newest first. kind="unclassified" selects reports without a kind."""
        scope = []
        if kind == "unclassified":
            scope.append(BugReport.kind.is_(None))
        elif kind:
            scope.append(BugReport.kind == kind)
        counts = await self.db.execute(
            select(BugReport.resolved, func.count()).where(*scope).group_by(BugReport.resolved)
        )
        by_state = {state: count for state, count in counts.all()}
        open_count, resolved_count = by_state.get(False, 0), by_state.get(True, 0)

        if resolved is not None:
            scope.append(BugReport.resolved.is_(resolved))
        rows = await self.db.execute(
            select(BugReport, User.email)
            .outerjoin(User, User.id == BugReport.user_id)
            .where(*scope)
            .order_by(BugReport.created_at.desc(), BugReport.id)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        total = {None: open_count + resolved_count, True: resolved_count, False: open_count}
        return BugReportPage(
            items=[_read(report, email) for report, email in rows.all()],
            total=total[resolved],
            open_count=open_count,
            resolved_count=resolved_count,
        )

    # ------------------------------------------------------------------
    # Resolve (admin)
    # ------------------------------------------------------------------

    async def resolve(
        self, report_id: UUID, resolved: bool, admin_id: UUID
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
        report.resolved = resolved
        report.resolved_at = datetime.now(timezone.utc) if resolved else None
        report.resolved_by = admin_id if resolved else None
        await self.db.commit()
        await self.db.refresh(report)
        logger.info(
            "Report %s marked resolved=%s by admin %s", report_id, resolved, admin_id
        )
        return _read(report, email)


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

"""User reports: CAPTCHA, submission API, administration list and contact retention."""
import base64
import re
import time
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.config import settings
from app.database import get_db
from app.dependencies.auth import get_current_active_superuser, get_optional_current_user
from app.main import app
from app.models.bug_report import BugReport
from app.models.user import User
from app.schemas.bug_report import BugReportCreate
from app.services.bug_report_service import BugReportService, purge_report_contacts
from app.utils.rate_limit import limiter

URL = "/api/bug-reports"
MESSAGE = "Something is broken on this page"


def solve(question: str) -> str:
    a, op, b = re.fullmatch(r"(\d) ([+-]) (\d)", question).groups()
    return str(int(a) + int(b) if op == "+" else int(a) - int(b))


# ---------------------------------------------------------------------------
# CAPTCHA (pure logic, no DB)
# ---------------------------------------------------------------------------


class TestCaptcha:
    def test_each_challenge_accepts_its_own_answer(self):
        challenges = [BugReportService.generate_captcha() for _ in range(20)]
        assert len({c.token for c in challenges}) == 20
        nonces = {BugReportService.verify_captcha(c.token, solve(c.question)) for c in challenges}
        assert len(nonces) == 20 and None not in nonces

    def test_token_does_not_reveal_the_answer(self):
        """Same expiry and nonce, two answers: only the keyed signature differs."""
        tokens = [BugReportService._sign_captcha(a, 1, "n") for a in ("5", "6")]
        plain = [base64.urlsafe_b64decode(t).decode().split(":") for t in tokens]
        assert plain[0][:-1] == plain[1][:-1] == ["1", "n"]

    def test_whitespace_in_answer_stripped(self):
        c = BugReportService.generate_captcha()
        assert BugReportService.verify_captcha(c.token, f"  {solve(c.question)} ")

    def test_wrong_answer_rejected(self):
        c = BugReportService.generate_captcha()
        assert BugReportService.verify_captcha(c.token, "9999") is None

    def test_expired_token_rejected(self):
        token = BugReportService._sign_captcha("5", int(time.time()) - 1, "nonce")
        assert BugReportService.verify_captcha(token, "5") is None

    def test_extended_expiry_rejected(self):
        token = BugReportService._sign_captcha("5", int(time.time()) - 1, "nonce")
        _, nonce, sig = base64.urlsafe_b64decode(token).decode().split(":")
        forged = f"{int(time.time()) + 600}:{nonce}:{sig}".encode()
        assert BugReportService.verify_captcha(base64.urlsafe_b64encode(forged).decode(), "5") is None

    @pytest.mark.parametrize(
        "token", ["", "not-base64!!!", "é", base64.urlsafe_b64encode(b"nodividers").decode()]
    )
    def test_malformed_token_rejected_and_logged(self, token):
        with patch("app.services.bug_report_service.logger.warning") as warning:
            assert BugReportService.verify_captcha(token, "5") is None
        warning.assert_called_once()


# ---------------------------------------------------------------------------
# API
# ---------------------------------------------------------------------------


@pytest_asyncio.fixture
async def user(db_session):
    user = User(
        id=uuid4(),
        email="reader@example.com",
        hashed_password="x",
        is_active=True,
        is_verified=True,
    )
    db_session.add(user)
    await db_session.commit()
    return user


@pytest_asyncio.fixture
async def client(db_session):
    async def session():
        yield db_session

    app.dependency_overrides[get_db] = session
    limiter.reset()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()
    limiter.reset()


async def anonymous(client, **fields):
    challenge = (await client.get(URL + "/captcha")).json()
    return {
        "message": MESSAGE,
        "captcha_token": challenge["token"],
        "captcha_answer": solve(challenge["question"]),
        **fields,
    }


@pytest.mark.asyncio
async def test_anonymous_report_keeps_the_reading_and_its_version(client, db_session):
    payload = await anonymous(
        client,
        kind="content",
        contact_email="doctor@example.com",
        language="fr",
        page_url="https://example.com/?facet=x",
        subject={"type": "consultation", "id": "x", "version": "abc", "title": "Question"},
    )
    response = await client.post(URL, json=payload)
    assert response.status_code == 201, response.text
    row = (await db_session.execute(select(BugReport))).scalar_one()
    assert (row.kind, row.contact_email, row.language) == ("content", "doctor@example.com", "fr")
    assert (row.subject_type, row.subject_id, row.subject_version, row.subject_title) == (
        "consultation",
        "x",
        "abc",
        "Question",
    )
    assert row.user_id is None


@pytest.mark.asyncio
async def test_solved_captcha_creates_one_report_only(client, db_session):
    payload = await anonymous(client)
    assert (await client.post(URL, json=payload)).status_code == 201
    again = await client.post(URL, json=payload)
    assert again.status_code == 400
    assert again.json()["error"]["field"] == "captcha_answer"
    assert len((await db_session.execute(select(BugReport))).all()) == 1


@pytest.mark.asyncio
async def test_anonymous_report_without_captcha_rejected(client):
    response = await client.post(URL, json={"message": MESSAGE})
    assert response.status_code == 400


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "fields",
    [
        {"message": "short"},
        {"kind": "praise"},
        {"contact_email": "not-an-address"},
        {"page_url": "javascript:alert(1)"},
        {"subject": {"type": "consultation", "id": "x"}},
    ],
)
async def test_invalid_fields_rejected(client, fields):
    response = await client.post(URL, json=await anonymous(client, **fields))
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_two_authenticated_reports_need_no_captcha(client, user):
    app.dependency_overrides[get_optional_current_user] = lambda: user
    for _ in range(2):
        response = await client.post(URL, json={"message": MESSAGE, "kind": "bug"})
        assert response.status_code == 201
        assert response.json()["user_id"] == str(user.id)


@pytest.mark.asyncio
async def test_submissions_limited_per_minute(client, user, monkeypatch):
    monkeypatch.setattr(limiter, "enabled", True)  # .env.test turns rate limiting off
    app.dependency_overrides[get_optional_current_user] = lambda: user
    codes = [
        (await client.post(URL, json={"message": MESSAGE})).status_code for _ in range(11)
    ]
    assert codes == [201] * 10 + [429]


@pytest.mark.asyncio
async def test_administration_requires_superuser(client, user):
    assert (await client.get(URL)).status_code == 401
    assert (await client.patch(f"{URL}/{uuid4()}", json={"status": "fixed"})).status_code == 401


@pytest.mark.asyncio
async def test_list_filters_and_counts_beyond_the_page(client, db_session, user):
    app.dependency_overrides[get_current_active_superuser] = lambda: user
    service = BugReportService(db_session)
    created = [
        await service.create(BugReportCreate(message=MESSAGE, kind=kind), user_id=user.id)
        for kind in ("bug", "bug", "bug", "suggestion", None)
    ]
    closed = await client.patch(f"{URL}/{created[0].id}", json={"status": "fixed"})
    await client.patch(f"{URL}/{created[1].id}", json={"status": "in_progress"})
    assert closed.status_code == 200 and closed.json()["resolved_by"] == str(user.id)

    everything = (await client.get(URL, params={"page_size": 2})).json()
    assert len(everything["items"]) == 2
    assert (everything["total"], everything["open_count"]) == (5, 4)
    assert everything["counts"] == {"new": 3, "in_progress": 1, "fixed": 1, "declined": 0}
    assert everything["items"][0]["user_email"] == "reader@example.com"

    bugs = (await client.get(URL, params={"kind": "bug", "status": "open"})).json()
    assert (bugs["total"], bugs["open_count"], bugs["counts"]["fixed"]) == (2, 2, 1)
    assert {r["kind"] for r in bugs["items"]} == {"bug"}
    old = (await client.get(URL, params={"kind": "unclassified"})).json()
    assert [r["id"] for r in old["items"]] == [str(created[4].id)]

    seen = set()
    for page in (1, 2, 3):
        data = (await client.get(URL, params={"page_size": 2, "page": page})).json()
        seen |= {r["id"] for r in data["items"]}
    assert len(seen) == 5


@pytest.mark.asyncio
async def test_report_written_with_an_ai_is_marked_and_filtered(client, db_session, user):
    study = {"type": "study", "id": str(uuid4()), "title": "Trial"}
    with_ai = await client.post(
        URL, json=await anonymous(client, kind="content", subject=study, origin="ai_assisted")
    )
    assert with_ai.status_code == 201, with_ai.text
    assert with_ai.json()["origin"] == "ai_assisted" and with_ai.json()["subject_type"] == "study"
    # A page loaded before this release sends no origin
    alone = await client.post(URL, json=await anonymous(client, kind="bug"))
    assert alone.json()["origin"] == "reader"
    assert (await client.post(URL, json=await anonymous(client, origin="robot"))).status_code == 422

    app.dependency_overrides[get_current_active_superuser] = lambda: user
    for origin, report in (("ai_assisted", with_ai), ("reader", alone)):
        page = (await client.get(URL, params={"origin": origin})).json()
        assert [r["id"] for r in page["items"]] == [report.json()["id"]]
        assert (page["total"], page["open_count"]) == (1, 1)
    assert (await client.get(URL, params={"origin": "robot"})).status_code == 422


@pytest.mark.asyncio
async def test_report_changes_no_relation(client, db_session):
    from app.models.relation_revision import RelationRevision
    from fixtures.graph import Graph

    graph = Graph(db_session)
    await graph.entity("duloxetine", {"fr": "Duloxétine"})
    await graph.entity("fibromyalgia", {"fr": "Fibromyalgie"})
    source = await graph.source("Trial")
    await graph.relation(source, [("agent", "duloxetine"), ("target", "fibromyalgia")])

    async def revisions():
        rows = await db_session.scalars(select(RelationRevision).order_by(RelationRevision.id))
        return [(r.id, r.direction, r.is_current, r.created_at) for r in rows]

    before = await revisions()
    subject = {"type": "study", "id": str(source), "title": "Trial"}
    response = await client.post(
        URL, json=await anonymous(client, kind="content", subject=subject, origin="ai_assisted")
    )
    assert response.status_code == 201
    assert before and await revisions() == before


@pytest.mark.asyncio
async def test_unknown_report_not_found(client, user):
    app.dependency_overrides[get_current_active_superuser] = lambda: user
    response = await client.patch(f"{URL}/{uuid4()}", json={"status": "fixed"})
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_status_and_note_change_independently(client, db_session, user):
    app.dependency_overrides[get_current_active_superuser] = lambda: user
    report = await BugReportService(db_session).create(BugReportCreate(message=MESSAGE), user_id=None)

    async def patch_report(**changes):
        response = await client.patch(f"{URL}/{report.id}", json=changes)
        assert response.status_code == 200, response.text
        return response.json()

    assert (report.status, report.resolved) == ("new", False)
    noted = await patch_report(internal_note="  Check table 2 ")
    assert (noted["internal_note"], noted["status"]) == ("Check table 2", "new")
    declined = await patch_report(status="declined")
    assert declined["resolved"] and declined["internal_note"] == "Check table 2"
    fixed = await patch_report(status="fixed")
    assert fixed["resolved_at"] == declined["resolved_at"]
    reopened = await patch_report(status="in_progress")
    assert (reopened["resolved"], reopened["resolved_at"], reopened["resolved_by"]) == (
        False,
        None,
        None,
    )
    assert (await patch_report(internal_note=""))["internal_note"] is None


@pytest.mark.asyncio
@pytest.mark.parametrize("payload", [{}, {"status": "done"}, {"resolved": True}])
async def test_invalid_follow_up_rejected(client, user, payload):
    app.dependency_overrides[get_current_active_superuser] = lambda: user
    assert (await client.patch(f"{URL}/{uuid4()}", json=payload)).status_code == 422


# ---------------------------------------------------------------------------
# Notification
# ---------------------------------------------------------------------------

SEND = "app.services.bug_report_service.send_email"


@pytest.fixture
def mail_enabled(monkeypatch):
    monkeypatch.setattr(settings, "EMAIL_ENABLED", True)
    monkeypatch.setattr(settings, "ADMIN_EMAIL", "admin@example.com")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://example.com/")


@pytest.mark.asyncio
async def test_notification_carries_the_report_but_not_the_address(client, mail_enabled):
    message = 'Dose <b>fausse</b> & "unité"\nligne 2'
    payload = await anonymous(
        client,
        kind="content",
        message=message,
        contact_email="doctor@example.com",
        page_url="https://example.com/?a=1&b=<i>",
        subject={"type": "consultation", "id": "x", "title": "Titre <script>"},
    )
    with patch(SEND, AsyncMock(return_value=True)) as send:
        response = await client.post(URL, json=payload)
    send.assert_awaited_once()
    to, subject, html, text = send.await_args.args
    assert to == "admin@example.com"
    for expected in (
        message,
        "Contenu inexact",
        "Titre <script>",
        "https://example.com/?a=1&b=<i>",
        "Réponse : souhaitée",
        response.json()["id"],
        "https://example.com/admin?tab=reports",
    ):
        assert expected in text
    assert "Dose &lt;b&gt;fausse&lt;/b&gt; &amp; &quot;unité&quot;\nligne 2" in html
    assert "Titre &lt;script&gt;" in html
    for markup in ("<b>", "<i>", "<script>"):
        assert markup not in html
    assert message not in subject
    assert "doctor@example.com" not in " ".join(send.await_args.args)


@pytest.mark.asyncio
async def test_failed_notification_is_logged_and_keeps_the_report(client, db_session, mail_enabled):
    with (
        patch(SEND, AsyncMock(return_value=False)),
        patch("app.services.bug_report_service.logger.error") as error,
    ):
        response = await client.post(URL, json=await anonymous(client))
    assert response.status_code == 201
    error.assert_called_once()
    assert len((await db_session.execute(select(BugReport))).all()) == 1


@pytest.mark.asyncio
async def test_no_notification_while_email_is_disabled(client, monkeypatch):
    monkeypatch.setattr(settings, "EMAIL_ENABLED", False)
    with patch(SEND, AsyncMock()) as send:
        assert (await client.post(URL, json=await anonymous(client))).status_code == 201
    send.assert_not_awaited()


# ---------------------------------------------------------------------------
# Retention
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_contact_erased_90_days_after_closing_only(db_session):
    now = datetime.now(timezone.utc)

    def report(name, closed_days):
        return BugReport(
            message=name,
            contact_email="doctor@example.com",
            created_at=now - timedelta(days=400),
            resolved=closed_days is not None,
            resolved_at=None if closed_days is None else now - timedelta(days=closed_days),
        )

    db_session.add_all([report("old", 91), report("recent", 89), report("open", None)])
    await db_session.commit()
    assert await purge_report_contacts(db_session) == 1
    db_session.expire_all()
    rows = (await db_session.execute(select(BugReport))).scalars().all()
    assert {r.message: bool(r.contact_email) for r in rows} == {
        "old": False,
        "recent": True,
        "open": True,
    }


def test_wiping_the_graph_keeps_reports():
    from scripts.wipe_graph_data import KEEP_TABLES, WIPE_TABLES

    assert "bug_reports" in KEEP_TABLES
    assert "bug_reports" not in WIPE_TABLES


@pytest.mark.asyncio
async def test_a_report_about_a_claim_has_its_own_type(client):
    claim = {"type": "claim", "id": "fibromyalgia/9e2906d0304ebc2e", "title": "Duloxetine"}
    sent = await client.post(URL, json=await anonymous(client, kind="content", subject=claim))
    assert sent.status_code == 201, sent.text
    assert sent.json()["subject_type"] == "claim"

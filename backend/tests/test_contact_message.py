"""Messages sent from the public contact page, stored with the reports."""
from unittest.mock import AsyncMock, patch

import pytest
from sqlalchemy import select

from app.dependencies.auth import get_current_active_superuser
from app.models.bug_report import BugReport
from tests.test_bug_report_service import (  # noqa: F401 (fixtures)
    SEND,
    URL,
    anonymous,
    client,
    mail_enabled,
    user,
)

EMAIL = "researcher@example.com"


@pytest.mark.asyncio
async def test_contact_message_is_stored_and_listed(client, user):  # noqa: F811
    payload = await anonymous(client, kind="contact", contact_email=EMAIL)
    assert (await client.post(URL, json=payload)).status_code == 201
    await client.post(URL, json=await anonymous(client, kind="bug"))

    from app.main import app

    app.dependency_overrides[get_current_active_superuser] = lambda: user
    page = (await client.get(URL, params={"kind": "contact"})).json()
    assert [(r["kind"], r["contact_email"]) for r in page["items"]] == [("contact", EMAIL)]


@pytest.mark.asyncio
async def test_contact_message_without_a_reply_address_is_refused(client, db_session):  # noqa: F811
    response = await client.post(URL, json=await anonymous(client, kind="contact"))
    assert response.status_code == 422
    assert (await db_session.execute(select(BugReport))).all() == []


@pytest.mark.asyncio
async def test_contact_notification_is_named_and_hides_the_address(client, mail_enabled):  # noqa: F811
    payload = await anonymous(client, kind="contact", contact_email=EMAIL)
    with patch(SEND, AsyncMock(return_value=True)) as send:
        await client.post(URL, json=payload)
    _, subject, _, text = send.await_args.args
    assert subject.endswith("nouveau message de contact")
    assert "Type : Contact" in text
    assert EMAIL not in " ".join(send.await_args.args)

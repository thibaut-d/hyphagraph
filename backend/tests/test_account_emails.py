"""Account emails are written in the language the reader uses on the site."""
from email import message_from_bytes, policy
from unittest.mock import AsyncMock, patch

import pytest
from aiosmtplib.email import flatten_message
from httpx import ASGITransport, AsyncClient

from app.config import settings
from app.main import app
from app.utils.email import send_password_reset_email, send_verification_email


@pytest.fixture
def outbox(monkeypatch):
    """Capture messages as the bytes the SMTP server would receive."""
    monkeypatch.setattr(settings, "EMAIL_ENABLED", True)
    monkeypatch.setattr(settings, "EMAIL_FROM", "contact@example.com")
    monkeypatch.setattr(settings, "EMAIL_FROM_NAME", "AlgiaGraph")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://site.test")
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.test")
    sent = []

    async def capture(message, **_):
        sent.append(message_from_bytes(flatten_message(message), policy=policy.default))

    monkeypatch.setattr("app.utils.email.aiosmtplib.send", capture)
    return sent


def bodies(message):
    return [message.get_body((kind,)).get_content() for kind in ("plain", "html")]


@pytest.mark.parametrize(
    ("send", "language", "subject", "action", "expiry", "link"),
    [
        (send_password_reset_email, "fr", "Réinitialisez votre mot de passe AlgiaGraph",
         "Choisir un nouveau mot de passe", "expire dans 1 heure", "/reset-password?token=t0k"),
        (send_password_reset_email, "en", "Reset your AlgiaGraph password",
         "Reset password", "expires in 1 hour", "/reset-password?token=t0k"),
        (send_verification_email, "fr", "Confirmez votre adresse e-mail pour AlgiaGraph",
         "Confirmer mon adresse", "expire dans 24 heures", "/verify-email?token=t0k"),
        (send_verification_email, "en", "Verify your AlgiaGraph account",
         "Verify email address", "expires in 24 hours", "/verify-email?token=t0k"),
    ],
)
async def test_account_email_language(outbox, send, language, subject, action, expiry, link):
    assert await send("reader@example.com", "t0k", language)

    [message] = outbox
    assert message["Subject"] == subject
    text, html = bodies(message)
    for body in (text, html):
        assert expiry in body
        assert f"https://site.test{link}" in body
    assert action in html
    assert f'<html lang="{language}">' in html


@pytest.mark.parametrize(
    ("path", "sender"),
    [
        ("request-password-reset", "send_password_reset_email"),
        ("resend-verification", "send_verification_email"),
        ("register", "send_verification_email"),
    ],
)
@pytest.mark.parametrize(("sent", "expected"), [({"language": "fr"}, "fr"), ({}, "en")])
async def test_request_language_reaches_the_email(monkeypatch, path, sender, sent, expected):
    monkeypatch.setattr(settings, "EMAIL_ENABLED", True)
    monkeypatch.setattr(settings, "EMAIL_VERIFICATION_REQUIRED", True)
    payload = {"email": "reader@example.com", **sent}
    if path == "register":
        payload |= {"password": "longenough1", "password_confirmation": "longenough1"}

    with (
        patch("app.api.auth.UserService") as service_class,
        patch(f"app.api.auth.{sender}", AsyncMock()) as send,
        patch("app.api.auth.log_registration", AsyncMock()),
    ):
        service = service_class.return_value = AsyncMock()
        user = {
            "id": "7f0c2f2e-6d0b-4a53-9a55-0d4a3f6f1c11",
            "email": "reader@example.com",
            "is_active": True,
            "is_superuser": False,
            "is_verified": False,
            "created_at": "2027-01-01T00:00:00Z",
        }
        from app.schemas.auth import UserRead

        service.create.return_value = service.get_by_email.return_value = UserRead(**user)
        service.request_password_reset.return_value = "t0k"
        service.create_verification_token.return_value = "t0k"
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post(f"/api/auth/{path}", json=payload)

    assert response.status_code in (201, 204)
    send.assert_awaited_once_with("reader@example.com", "t0k", expected)


async def test_unknown_language_is_refused():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post(
            "/api/auth/request-password-reset", json={"email": "a@example.com", "language": "xx"}
        )
    assert response.status_code == 422

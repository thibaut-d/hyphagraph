"""
Email service for sending verification emails and notifications.

Supports SMTP-based email sending with async support.
"""
import asyncio
import logging
import secrets
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

import aiosmtplib

from app.config import settings

logger = logging.getLogger(__name__)


def generate_verification_token() -> str:
    """
    Generate a secure random verification token.

    Returns:
        URL-safe random token (32 bytes = 43 characters in base64)
    """
    return secrets.token_urlsafe(32)


async def send_email(
    to_email: str,
    subject: str,
    html_content: str,
    text_content: str | None = None,
) -> bool:
    """
    Send an email using SMTP.

    Args:
        to_email: Recipient email address
        subject: Email subject
        html_content: HTML email body
        text_content: Plain text email body (optional, falls back to HTML)

    Returns:
        True if email sent successfully, False otherwise
    """
    if not settings.EMAIL_ENABLED:
        logger.info(f"Email sending disabled. Would have sent to {to_email}: {subject}")
        return False

    if not settings.SMTP_HOST:
        logger.error("SMTP_HOST not configured but EMAIL_ENABLED is True")
        return False

    try:
        # Create message
        message = MIMEMultipart("alternative")
        message["From"] = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>"
        message["To"] = to_email
        message["Subject"] = subject

        # Add text and HTML parts
        if text_content:
            part1 = MIMEText(text_content, "plain")
            message.attach(part1)

        part2 = MIMEText(html_content, "html")
        message.attach(part2)

        # Send email with timeout to prevent hanging
        try:
            if settings.SMTP_TLS:
                # Use STARTTLS
                await asyncio.wait_for(
                    aiosmtplib.send(
                        message,
                        hostname=settings.SMTP_HOST,
                        port=settings.SMTP_PORT,
                        username=settings.SMTP_USER,
                        password=settings.SMTP_PASSWORD,
                        start_tls=True,
                    ),
                    timeout=10.0  # 10 second timeout for email sending
                )
            else:
                # Use SSL or no encryption
                await asyncio.wait_for(
                    aiosmtplib.send(
                        message,
                        hostname=settings.SMTP_HOST,
                        port=settings.SMTP_PORT,
                        username=settings.SMTP_USER,
                        password=settings.SMTP_PASSWORD,
                        use_tls=True if settings.SMTP_PORT == 465 else False,
                    ),
                    timeout=10.0  # 10 second timeout for email sending
                )
        except asyncio.TimeoutError:
            logger.error(f"Email sending to {to_email} timed out after 10 seconds")
            return False

        logger.info(f"Email sent successfully to {to_email}")
        return True

    except Exception as e:
        logger.error(f"Failed to send email to {to_email}: {e}")
        return False


# {site} is the public name of the instance, {hours} the lifetime of the link.
_VERIFICATION_TEXTS = {
    "en": {
        "subject": "Verify your {site} account",
        "title": "Welcome to {site}!",
        "intro": "Thank you for registering. Please verify your email address to complete your registration.",
        "action": "Verify email address",
        "fallback": "If the button doesn't work, copy and paste this link into your browser:",
        "expiry": "This link expires in {hours} hours.",
        "ignore": "If you didn't create an account with {site}, you can safely ignore this email.",
    },
    "fr": {
        "subject": "Confirmez votre adresse e-mail pour {site}",
        "title": "Bienvenue sur {site}",
        "intro": "Merci pour votre inscription. Confirmez votre adresse e-mail pour la terminer.",
        "action": "Confirmer mon adresse",
        "fallback": "Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur\u00a0:",
        "expiry": "Ce lien expire dans {hours} heures.",
        "ignore": "Si vous n’avez pas créé de compte sur {site}, ignorez cet e-mail.",
    },
}

_PASSWORD_RESET_TEXTS = {
    "en": {
        "subject": "Reset your {site} password",
        "title": "Reset your password",
        "intro": "We received a request to reset your {site} password.",
        "action": "Reset password",
        "fallback": "If the button doesn't work, copy and paste this link into your browser:",
        "expiry": "This link expires in 1 hour.",
        "ignore": "If you didn't request this, you can safely ignore this email. Your password will remain unchanged.",
    },
    "fr": {
        "subject": "Réinitialisez votre mot de passe {site}",
        "title": "Réinitialisez votre mot de passe",
        "intro": "Nous avons reçu une demande de réinitialisation de votre mot de passe {site}.",
        "action": "Choisir un nouveau mot de passe",
        "fallback": "Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur\u00a0:",
        "expiry": "Ce lien expire dans 1 heure.",
        "ignore": "Si vous n’avez pas fait cette demande, ignorez cet e-mail. Votre mot de passe reste inchangé.",
    },
}


async def _send_account_email(
    to_email: str, texts: dict[str, dict[str, str]], language: str, url: str, button_color: str
) -> bool:
    """Send an email with a single action link, written in the given language."""
    values = {
        "site": settings.EMAIL_FROM_NAME,
        "hours": settings.EMAIL_VERIFICATION_TOKEN_EXPIRE_HOURS,
    }
    text = {key: value.format(**values) for key, value in texts[language].items()}

    html_content = f"""<!DOCTYPE html>
<html lang="{language}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{text["title"]}</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #f4f4f4; padding: 20px; border-radius: 5px;">
        <h1 style="color: #2c3e50; margin-top: 0;">{text["title"]}</h1>

        <p>{text["intro"]}</p>

        <div style="text-align: center; margin: 30px 0;">
            <a href="{url}"
               style="background-color: {button_color}; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
                {text["action"]}
            </a>
        </div>

        <p style="color: #666; font-size: 14px;">{text["fallback"]}</p>
        <p style="background-color: #fff; padding: 10px; border-radius: 3px; word-break: break-all; font-size: 12px;">
            {url}
        </p>

        <p style="color: #666; font-size: 14px; margin-top: 30px;">{text["expiry"]}</p>

        <p style="color: #999; font-size: 12px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd;">
            {text["ignore"]}
        </p>
    </div>
</body>
</html>
"""
    text_content = "\n\n".join(
        [text["title"], text["intro"], f"{text['action']}\n{url}", text["expiry"], text["ignore"]]
    )

    return await send_email(
        to_email=to_email,
        subject=text["subject"],
        html_content=html_content,
        text_content=text_content,
    )


async def send_verification_email(to_email: str, verification_token: str, language: str) -> bool:
    """Send the email verification link. Returns True if the email was sent."""
    url = f"{settings.FRONTEND_URL}/verify-email?token={verification_token}"
    return await _send_account_email(to_email, _VERIFICATION_TEXTS, language, url, "#3498db")


async def send_password_reset_email(to_email: str, reset_token: str, language: str) -> bool:
    """Send the password reset link. Returns True if the email was sent."""
    url = f"{settings.FRONTEND_URL}/reset-password?token={reset_token}"
    return await _send_account_email(to_email, _PASSWORD_RESET_TEXTS, language, url, "#e74c3c")

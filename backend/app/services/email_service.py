"""SMTP delivery for account onboarding messages."""
import smtplib
from email.message import EmailMessage
from email.utils import formataddr

from ..config import get_settings


def send_temporary_password_email(
    recipient: str,
    username: str,
    temporary_password: str,
) -> None:
    settings = get_settings()
    if not settings.smtp_host or not settings.smtp_from_email:
        raise RuntimeError("SMTP is not configured. Set SMTP_HOST and SMTP_FROM_EMAIL.")

    message = EmailMessage()
    message["Subject"] = "Your GIS-HMS administrator account"
    message["From"] = formataddr((settings.smtp_from_name, settings.smtp_from_email))
    message["To"] = recipient
    message.set_content(
        f"Your GIS-HMS account is ready.\n\n"
        f"Username: {username}\n"
        f"Temporary password: {temporary_password}\n\n"
        "Sign in using these credentials. You will be required to choose a new password "
        "and complete your personal information before accessing the dashboard.\n\n"
        "If you did not expect this message, contact your system administrator."
    )

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
        if settings.smtp_starttls:
            smtp.starttls()
        if settings.smtp_username:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)

"""
Direct Brevo email engine with HTML template support — replaces the n8n webhook integration.

Every notification that used to call core.services.webhooks.send_webhook()
now calls send_mail() here directly. Sends over Brevo's HTTPS API.

Supports Django template rendering for HTML emails with NAMETS branding.
Now logs every email attempt to EmailLog for tracking.

Delivery policy:
- Brevo is the primary provider for every category (transactional and bulk).
  Its sender is always the verified website sender from DEFAULT_FROM_EMAIL.
- Gmail SMTP is only a fallback when real (non-placeholder) credentials are
  configured. Placeholder credentials from example .env files are skipped
  quietly instead of producing noisy failed attempts.
- Links, unsubscribe URLs and branding use the canonical public origin.
"""

import logging
import re
import requests
from django.conf import settings
from django.template.loader import render_to_string
from django.core.mail import send_mail as django_send_mail, get_connection
from django.utils import timezone

# Import models for logging
from .models import EmailLog, DailyEmailCounter
from .site_urls import public_origin, public_url

logger = logging.getLogger(__name__)

# ===== Daily limits =====
BREVO_DAILY_LIMIT = 300
GMAIL_DAILY_LIMIT = 500
# Kept for backwards compatibility: these categories used to force Brevo-first.
# Brevo is now the primary provider for all categories.
CRITICAL_CATEGORIES = {'credentials', 'reset', 'task', 'voting', 'unsubscribe'}

DEFAULT_SENDER_NAME = 'NAMETS'
DEFAULT_SENDER_EMAIL = 'namets.notifications@gmail.com'

_EMAIL_RE = re.compile(r'^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$')
_PLACEHOLDER_MARKERS = (
    'your-email',
    'your_email',
    'youremail',
    'your-app',
    'your_app',
    'placeholder',
    'example.com',
    'changeme',
    'change-me',
    'replace-me',
    'replace_me',
)


def get_logo_url():
    """
    Get the logo URL with a fallback.
    If the primary URL fails, use a backup URL.
    """
    # Primary URL from settings (your .env file)
    primary_url = getattr(settings, 'LOGO_URL', None)

    # Backup URL (hardcoded as a safety net)
    fallback_url = 'https://res.cloudinary.com/dgkin4erd/image/upload/v1788637376/Namets_oaapzr.jpg'

    # If no primary URL is set, use the fallback
    if not primary_url:
        return fallback_url

    # Check if the primary URL is valid (optional but recommended)
    try:
        response = requests.head(primary_url, timeout=3)
        if response.status_code == 200:
            return primary_url
    except Exception:
        # If the primary URL fails, use the fallback
        return fallback_url

    return fallback_url


def render_email_template(template_name, context):
    """
    Render an HTML email template with NAMETS branding.

    template_name: the template path (e.g., 'emails/announcement.html')
    context: dict of template variables
    """
    origin = public_origin()
    base_context = {
        'logo_url': get_logo_url(),
        'site_url': origin,
        'public_origin': origin,
        'unsubscribe_url': f'{origin}/communications/unsubscribe/',
        'privacy_url': f'{origin}/privacy/',
        'login_url': f'{origin}/app/login',
    }
    base_context.update(context or {})
    return render_to_string(template_name, base_context)


def _parse_from_address(raw=None):
    """Parse DEFAULT_FROM_EMAIL into (display_name, email).

    Accepts ``NAMETS <sender@example.com>``, a bare address, or an address in
    angle brackets without a display name. Falls back to the verified NAMETS
    sender when the setting is missing or malformed.
    """
    raw = (raw if raw is not None else getattr(settings, 'DEFAULT_FROM_EMAIL', '')) or ''
    raw = str(raw).strip()
    name = DEFAULT_SENDER_NAME
    email = ''
    if '<' in raw and '>' in raw:
        name_part, _, rest = raw.partition('<')
        email = rest.split('>', 1)[0].strip()
        name = name_part.strip().strip('"').strip("'") or DEFAULT_SENDER_NAME
    elif '@' in raw:
        email = raw.strip()
    email = email.strip()
    if not _EMAIL_RE.match(email):
        email = DEFAULT_SENDER_EMAIL
    # Header-injection guard for display names.
    name = re.sub(r'[\r\n<>]+', ' ', name).strip() or DEFAULT_SENDER_NAME
    return name, email


def _brevo_api_key():
    key = (getattr(settings, 'BREVO_API_KEY', '') or '').strip()
    return key or None


def _gmail_credentials():
    """Return (username, password) for Gmail, or None if not usable.

    Treats blank values and leftover example placeholders (e.g.
    ``your-email@gmail.com``) as unconfigured so fallback attempts stay clean.
    """
    user = (getattr(settings, 'GMAIL_EMAIL_USER', '') or '').strip()
    password = (getattr(settings, 'GMAIL_APP_PASSWORD', '') or '').strip()
    if not user or not password:
        return None
    low_user, low_pass = user.lower(), password.lower()
    if any(marker in low_user or marker in low_pass for marker in _PLACEHOLDER_MARKERS):
        return None
    if not _EMAIL_RE.match(user):
        return None
    return user, password


# ===== Brevo send helper =====
def _send_via_brevo(subject, recipients, html_message, text_message, category):
    """Send via Brevo API using the configured website sender."""
    api_key = _brevo_api_key()
    if not api_key:
        raise Exception("BREVO_API_KEY not configured")

    sender_name, sender_email = _parse_from_address()

    payload = {
        'sender': {'name': sender_name, 'email': sender_email},
        'to': [{'email': email} for email in recipients],
        'subject': subject,
        'htmlContent': html_message,
        'textContent': text_message or html_message,
    }

    response = requests.post(
        'https://api.brevo.com/v3/smtp/email',
        headers={
            'api-key': api_key,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
        },
        json=payload,
        timeout=10,
    )
    if response.status_code not in (200, 201):
        raise Exception(f"Brevo API error {response.status_code}: {response.text[:200]}")
    return True


# ===== Gmail send helper (explicit fallback only) =====
def _send_via_gmail(subject, recipients, html_message, text_message, category):
    """Send via Gmail SMTP when real credentials are configured."""
    creds = _gmail_credentials()
    username = creds[0] if creds else (getattr(settings, 'GMAIL_EMAIL_USER', '') or '')
    password = creds[1] if creds else (getattr(settings, 'GMAIL_APP_PASSWORD', '') or '')
    if not username or not password:
        raise Exception("Gmail credentials not configured")

    connection = get_connection(
        backend='django.core.mail.backends.smtp.EmailBackend',
        host='smtp.gmail.com',
        port=587,
        username=username,
        password=password,
        use_tls=True,
    )
    sender_name, _ = _parse_from_address()
    return django_send_mail(
        subject,
        text_message or html_message,
        f'{sender_name} <{username}>',
        recipients,
        html_message=html_message,
        connection=connection
    ) > 0


def _provider_skip_reason(provider):
    """Return why a provider should be skipped, or None if it can be tried."""
    if provider == 'brevo':
        if not _brevo_api_key():
            return 'BREVO_API_KEY not configured'
        return None
    if provider == 'gmail':
        if _gmail_credentials() is None:
            # Recognised example placeholders are skipped quietly. Blank
            # credentials are still attempted so misconfiguration is visible
            # (and test doubles for the fallback path keep working).
            user = (getattr(settings, 'GMAIL_EMAIL_USER', '') or '').strip()
            password = (getattr(settings, 'GMAIL_APP_PASSWORD', '') or '').strip()
            low_user, low_pass = user.lower(), password.lower()
            if (
                any(m in low_user or m in low_pass for m in _PLACEHOLDER_MARKERS)
                or (user and not _EMAIL_RE.match(user))
            ):
                return 'placeholder Gmail credentials'
        return None
    return None


# ===== Fallback email sender (the new main function) =====
def send_email_with_fallback(subject, message, recipient_list, html_message=None, category='general'):
    """
    Send email via Brevo first, with Gmail as a configured fallback.
    Returns True if at least one recipient received the email.

    Brevo is used for every category; Gmail never takes priority. If Brevo is
    at its daily limit or fails, Gmail is tried only when real credentials are
    configured.
    """
    if not recipient_list:
        return False

    # Get today's counter
    counter, _ = DailyEmailCounter.objects.get_or_create(date=timezone.now().date())

    # Brevo is always the primary provider for every category.
    order = ['brevo', 'gmail']
    success_count = 0
    attempted = 0

    for provider in order:
        skip_reason = _provider_skip_reason(provider)
        if skip_reason:
            logger.debug("Email provider %s skipped: %s", provider, skip_reason)
            continue

        # Check daily limit
        if provider == 'brevo' and counter.brevo_count >= BREVO_DAILY_LIMIT:
            logger.warning("Brevo daily limit (%s) reached. Switching to Gmail.", BREVO_DAILY_LIMIT)
            continue
        if provider == 'gmail' and counter.gmail_count >= GMAIL_DAILY_LIMIT:
            logger.warning("Gmail daily limit (%s) reached.", GMAIL_DAILY_LIMIT)
            continue

        attempted += 1
        try:
            if provider == 'brevo':
                _send_via_brevo(subject, recipient_list, html_message or message, message, category)
            else:
                _send_via_gmail(subject, recipient_list, html_message or message, message, category)

            # Success — update counter and log
            if provider == 'brevo':
                counter.brevo_count += 1
            else:
                counter.gmail_count += 1
            counter.save()

            for email in recipient_list:
                EmailLog.objects.create(
                    recipient_email=email,
                    subject=subject,
                    category=category,
                    provider=provider.capitalize(),
                    status='sent',
                )

            success_count += len(recipient_list)
            logger.info("Email sent to %d recipient(s) via %s: %s", len(recipient_list), provider, subject)
            return True

        except Exception as e:
            # Log failure for this provider
            error_msg = str(e)[:500]
            logger.error("Email failed via %s: %s", provider, error_msg)
            for email in recipient_list:
                EmailLog.objects.create(
                    recipient_email=email,
                    subject=subject,
                    category=category,
                    provider=provider.capitalize(),
                    status='failed',
                    error_message=error_msg,
                )
            continue

    # No provider succeeded. Always leave one explicit failure row so delivery
    # problems are observable even when every provider was skipped.
    final_error = 'Both providers exhausted or failed' if attempted else 'No email provider configured'
    for email in recipient_list:
        EmailLog.objects.create(
            recipient_email=email,
            subject=subject,
            category=category,
            provider='failed',
            status='failed',
            error_message=final_error,
        )
    return False


# ===== send_mail now uses fallback =====
def send_mail(subject, recipients, html_message=None, text_message=None,
              template_name=None, context=None, category='general'):
    """
    Send an email via Brevo's API with full logging.

    Now uses the fallback system (Brevo → Gmail).

    Returns True if Brevo accepted the send, False otherwise.
    Logs every attempt (success or failure) to EmailLog.
    """
    # If template provided, render it
    if template_name and context is not None:
        html_message = render_email_template(template_name, context)

    if not html_message:
        logger.error("No HTML content provided for email: %s", subject)
        for email in recipients:
            EmailLog.objects.create(
                recipient_email=email,
                subject=subject,
                category=category,
                provider='failed',
                status='failed',
                error_message='No HTML content provided',
            )
        return False

    # Use the new fallback system
    return send_email_with_fallback(
        subject=subject,
        message=text_message or html_message,
        recipient_list=recipients,
        html_message=html_message,
        category=category,
    )


# ===== send_templated_email (uses send_mail with fallback) =====
def send_templated_email(subject, recipients, template_name, context, text_message=None, category='general'):
    """
    Convenience function to send a templated email with logging.
    """
    return send_mail(
        subject=subject,
        recipients=recipients,
        template_name=template_name,
        context=context,
        text_message=text_message,
        category=category,
    )

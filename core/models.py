import os

from django.core.files.storage import FileSystemStorage
from django.db import models
from django.utils import timezone

from .validators import validate_logo


# Create your models here.
class SiteSettings(models.Model):
    # ============ BRANDING & LOOK ============
    # BUG-DRIFT-01: restored from the original repo; all 14 columns already
    # exist on the live DB.
    logo = models.FileField(
        upload_to='branding/', blank=True,
        validators=[validate_logo],
        help_text='SVG, PNG, JPG or WebP, up to 1 MB. Leave empty to use the '
                  'built-in NAMETS emblem.')
    watermark_enabled = models.BooleanField(
        default=True,
        help_text='Show the logo faintly behind printed pages and downloaded PDFs.')
    watermark_opacity = models.PositiveSmallIntegerField(
        default=8, help_text='Percent, 3 to 30.')
    print_motto = models.CharField(
        max_length=160, blank=True,
        default='Technology for Creative Islamic Life')
    print_footer = models.CharField(
        max_length=200, blank=True,
        default='National Association of Muslim Engineering and Technology Students')
    THEME_CHOICES = [('auto', 'Follow the device'), ('light', 'Light'),
                     ('dark', 'Dark')]
    ACCENT_CHOICES = [('emerald', 'Emerald'), ('gold', 'Gold'),
                      ('sapphire', 'Sapphire'), ('teal', 'Teal'),
                      ('violet', 'Violet'), ('rose', 'Rose'),
                      ('custom', 'Custom colour')]
    GOLD_CHOICES = [('gold', 'Classic gold'), ('bronze', 'Warm bronze'),
                    ('champagne', 'Champagne'), ('emerald', 'Emerald'),
                    ('sapphire', 'Sapphire'), ('rose', 'Rose'),
                    ('custom', 'Custom colour')]
    DENSITY_CHOICES = [('comfortable', 'Comfortable'), ('compact', 'Compact'),
                       ('roomy', 'Roomy')]
    MOTION_CHOICES = [('on', 'On'), ('off', 'Off')]
    LAYOUT_CHOICES = [('rail', 'Rail'), ('wide', 'Wide'), ('compact', 'Compact')]
    default_theme = models.CharField(max_length=6, choices=THEME_CHOICES,
                                    default='auto')
    default_accent = models.CharField(max_length=16, choices=ACCENT_CHOICES,
                                      default='emerald')
    default_accent_custom = models.CharField(
        max_length=7, blank=True, default='',
        help_text='Hex colour such as #166E4E used when the default accent is custom.')
    default_gold = models.CharField(max_length=16, choices=GOLD_CHOICES,
                                    default='gold')
    default_gold_custom = models.CharField(
        max_length=7, blank=True, default='',
        help_text='Hex colour for sidebar/menu icons when the default gold is custom.')
    default_density = models.CharField(
        max_length=12, choices=DENSITY_CHOICES, default='comfortable')
    default_motion = models.CharField(
        max_length=4, choices=MOTION_CHOICES, default='on')
    default_layout = models.CharField(
        max_length=10, choices=LAYOUT_CHOICES, default='rail')
    site_name = models.CharField(max_length=80, default='NAMETS')
    site_tagline = models.CharField(
        max_length=160, blank=True, default='Technology for Creative Islamic Life')
    support_email = models.EmailField(blank=True, default='nametsabu@gmail.com')
    islamic_pattern = models.BooleanField(
        default=True,
        help_text='Show the geometric Islamic pattern in page backgrounds '
                  'and headers.')
    show_bismillah = models.BooleanField(default=True)

    # ============ HOMEPAGE HERO ============
    HERO_CHOICES = [
        ('slides', 'Option 1 — photo slides'),
        ('glass', 'Option 2 — glass hero with two pictures'),
    ]
    hero_style = models.CharField(max_length=8, choices=HERO_CHOICES,
                                  default='slides')
    hero_glass_headline = models.CharField(
        max_length=120, blank=True, default='Faith, knowledge and service')
    hero_glass_text = models.CharField(
        max_length=300, blank=True,
        default='NAMETS brings Muslim students together to learn, serve and '
                'grow in deen and dunya.')
    hero_image_a = models.ImageField(
        upload_to='hero/glass/', blank=True,
        help_text='Left picture (optional; falls back to your first slide).')
    hero_image_b = models.ImageField(
        upload_to='hero/glass/', blank=True,
        help_text='Right picture (optional; falls back to your second slide).')

    # ============ MEMBERSHIP / TUTOR APPLICATIONS ============
    tutor_applications_open = models.BooleanField(
        default=False,
        help_text="Allow tutor applications?"
    )
    membership_applications_open = models.BooleanField(
        default=False,
        help_text="Allow membership applications?"
    )

    # ============ ISLAMIYYA ============
    islamiyya_registration_open = models.BooleanField(default=False)
    islamiyya_whatsapp_link = models.URLField(
        blank=True,
        null=True,
        help_text="Default WhatsApp group link for Islamiyya after verification"
    )

    # ============ TUTOR EVALUATIONS ============
    tutor_evaluations_open = models.BooleanField(
        default=False,
        help_text="Allow students to submit tutor evaluations?"
    )

    # ============ UNVERIFIED ACCOUNTS (email not yet verified) ============
    unverified_can_subscribe = models.BooleanField(
        default=False,
        help_text="Allow unverified accounts to subscribe to announcement/event/prayer reminders."
    )
    unverified_can_ask = models.BooleanField(
        default=True,
        help_text="Allow unverified accounts to ask questions on Q&A."
    )
    unverified_can_tutorial = models.BooleanField(
        default=True,
        help_text="Allow unverified accounts to register for tutorials."
    )
    unverified_can_apply = models.BooleanField(
        default=False,
        help_text="Allow unverified accounts to submit tutor/membership applications."
    )

    # ============ HOMEPAGE LOADER ============
    LOADER_CHOICES = [
        ('mix', 'A different one each time'),
        ('night', 'The Kaaba at night'),
        ('dawn', 'The Kaaba at dawn'),
        ('lanterns', 'Lanterns'),
        ('pattern', 'Gold star pattern'),
    ]
    loader_enabled = models.BooleanField(
        default=True,
        help_text='Play the opening animation when the home page loads.')
    loader_style = models.CharField(
        max_length=8, choices=LOADER_CHOICES, default='mix',
        help_text='The opening animation of the home page. Members can choose their own in Settings.')
    loader_speed = models.PositiveSmallIntegerField(
        default=100, help_text='Animation speed in percent (50 slow to 200 fast).')
    loader_adaptive = models.BooleanField(
        default=True,
        help_text='Adapt loader timing to measured network latency (slower on slow networks, faster on fast ones).')
    loader_fast_ms = models.PositiveIntegerField(
        default=150,
        help_text='Latency at or below this value (milliseconds) counts as a fast network.')
    loader_slow_ms = models.PositiveIntegerField(
        default=600,
        help_text='Latency at or above this value (milliseconds) counts as a slow network.')
    loader_fast_seconds = models.FloatField(
        default=2.2,
        help_text='Loader hold at 100% speed on a fast network (seconds).')
    loader_slow_seconds = models.FloatField(
        default=3.8,
        help_text='Loader hold at 100% speed on a slow network (seconds).')

    # ============ BROWSER NOTIFICATIONS ============
    browser_notifications_enabled = models.BooleanField(
        default=True,
        help_text="Master switch for browser (Web Notification) alerts — prayer "
                  "times and reminders. Turn OFF during examinations or holidays "
                  "to silence NAMETS browser notifications site-wide; users keep "
                  "their own category choices for when it is switched back on."
    )

    # ============ INTRO TEXTS ============
    tutor_intro_text = models.TextField(
        blank=True,
        default="Do you aspire to help your brothers and sisters overcome "
                "academic challenges? Join us as a tutor!"
    )
    membership_intro_text = models.TextField(
        blank=True,
        default="Join NAMETS – work fisabillah, only God can repay. "
                "We need dedicated brothers and sisters."
    )
    evaluation_intro_text = models.TextField(
        blank=True,
        default="Help us improve by evaluating your tutor."
    )

    # ============================================================
    # CBT — Computer-Based Testing (all toggles + defaults)
    # ============================================================
    cbt_enabled = models.BooleanField(
        default=False,
        help_text="Master switch. When OFF, students see 'CBT is currently disabled'."
    )
    cbt_show_on_public_nav = models.BooleanField(
        default=True,
        help_text="Show the CBT link in the public Academics navigation."
    )
    cbt_allow_difficulty_choice = models.BooleanField(
        default=True,
        help_text="Let students pick difficulty (Easy / Medium / Hard / Mixed)."
    )
    cbt_allow_topic_filter = models.BooleanField(
        default=False,
        help_text="Let students restrict the test to a specific topic."
    )
    cbt_show_answers = models.BooleanField(
        default=True,
        help_text="Show correct answers + explanations on the result page."
    )
    cbt_allow_retake = models.BooleanField(
        default=True,
        help_text="Show a 'Retake Test' button on the result page."
    )
    cbt_ai_report_enabled = models.BooleanField(
        default=True,
        help_text="Generate a personalized AI report on the result page (Gemini)."
    )
    cbt_default_question_count = models.PositiveIntegerField(
        default=20,
        help_text="Default number of questions when a student starts a test."
    )
    cbt_default_time_minutes = models.PositiveIntegerField(
        default=20,
        help_text="Default test duration in minutes (used in 'fixed total time' mode)."
    )
    CBT_TIMING_MODE_CHOICES = [
        ('per_question', 'Per-question timing (recommended)'),
        ('fixed', 'Fixed total time'),
    ]
    cbt_timing_mode = models.CharField(
        max_length=20, choices=CBT_TIMING_MODE_CHOICES, default='per_question',
        help_text="Per-question: total time = seconds per question by difficulty, summed. "
                  "Fixed: every test gets cbt_default_time_minutes regardless of question count."
    )
    cbt_seconds_easy = models.PositiveIntegerField(
        default=30,
        help_text="Seconds allocated per EASY question in per-question mode."
    )
    cbt_seconds_medium = models.PositiveIntegerField(
        default=60,
        help_text="Seconds allocated per MEDIUM question in per-question mode."
    )
    cbt_seconds_hard = models.PositiveIntegerField(
        default=90,
        help_text="Seconds allocated per HARD question in per-question mode."
    )
    cbt_min_questions = models.PositiveIntegerField(
        default=5,
        help_text="Minimum number of questions a student can request."
    )
    cbt_max_questions = models.PositiveIntegerField(
        default=50,
        help_text="Maximum number of questions a student can request."
    )
    cbt_grace_seconds = models.PositiveIntegerField(
        default=30,
        help_text="Grace window for late submission (network lag). Not shown to students."
    )
    cbt_tab_switch_warning_threshold = models.PositiveIntegerField(
        default=3,
        help_text="Show the honesty reminder once, after this many tab switches."
    )
    cbt_pre_test_verse = models.TextField(
        default="وَٱللَّهُ يَعْلَمُ وَأَنتُمْ لَا تَعْلَمُونَ\n\n"
                "\"And Allah knows, while you do not know.\" — Al-Baqarah 2:216",
        help_text="Ayah or Hadith shown on the pre-test screen. Keep it short."
    )
    cbt_pre_test_message = models.TextField(
        default="This test is for your own benefit. Allah sees your effort — "
                "be honest with yourself. Answer sincerely, and may this benefit you.",
        help_text="Short honesty reminder shown before the test starts."
    )

    class Meta:
        verbose_name = "Site Settings"
        verbose_name_plural = "Site Settings"

    def __str__(self):
        return "NAMETS Site Settings"


class DailyEmailCounter(models.Model):
    date = models.DateField(unique=True, default=timezone.now)
    brevo_count = models.IntegerField(default=0)
    gmail_count = models.IntegerField(default=0)

    @classmethod
    def get_today(cls):
        obj, _ = cls.objects.get_or_create(date=timezone.now().date())
        return obj


class EmailLog(models.Model):
    recipient_email = models.EmailField()
    subject = models.CharField(max_length=200)
    category = models.CharField(max_length=50)
    provider = models.CharField(max_length=20)   # Brevo, Gmail, or failed
    status = models.CharField(max_length=20)     # sent, failed
    error_message = models.TextField(blank=True)
    # Kept only for a failed email that holds no password or private link, so it can be sent again.
    body = models.TextField(blank=True, default='')
    sent_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.subject} → {self.recipient_email}"

import os
from django.db import models
from django.utils import timezone


def _slug_for_path(value, fallback='slide'):
    base = (value or fallback)[:40]
    base = ''.join(c if c.isalnum() or c in '-_' else '_' for c in base).strip('_')
    return base or fallback


import os
import uuid
from django.db import models
from django.utils import timezone


# ---------- upload path helpers ----------
def hero_desktop_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower() or '.webp'
    return f"hero/desktop/{uuid.uuid4().hex}{ext}"


def hero_mobile_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower() or '.webp'
    return f"hero/mobile/{uuid.uuid4().hex}{ext}"


def hero_video_desktop_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower() or '.mp4'
    return f"hero/video/desktop/{uuid.uuid4().hex}{ext}"


def hero_video_mobile_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower() or '.mp4'
    return f"hero/video/mobile/{uuid.uuid4().hex}{ext}"


HERO_VIDEO_EXTENSIONS = ('.mp4', '.webm', '.mov')
HERO_VIDEO_MAX_BYTES = {
    'video_desktop': 8 * 1024 * 1024,
    'video_mobile': 6 * 1024 * 1024,
}


class HeroSlide(models.Model):
    """
    Rotating hero banner on the public homepage.
    Each slide carries paired desktop + mobile images, and can optionally
    carry paired short looping videos (live-photo style) that play over the
    still image fallback. Optionally up to two call-to-action buttons.

    Files stored under MEDIA_ROOT/hero/...
    """

    # ---------- text ----------
    title = models.CharField(
        max_length=200, blank=True,
        help_text="Main headline. Leave blank to hide."
    )
    subtitle = models.CharField(
        max_length=300, blank=True,
        help_text="Supporting line under the headline. Leave blank to hide."
    )

    # ---------- images ----------
    desktop_image = models.ImageField(
        upload_to=hero_desktop_path,
        help_text="Desktop image — 16:9, WebP recommended (1920 × 1080)",
    )
    mobile_image = models.ImageField(
        upload_to=hero_mobile_path,
        help_text="Mobile image — 4:5, WebP recommended (1080 × 1350)",
    )

    # ---------- optional motion (short looping "live photo" video) ----------
    video_desktop = models.FileField(
        upload_to=hero_video_desktop_path, blank=True,
        help_text=(
            "Optional desktop motion clip — MP4 (H.264) or WebM, muted, "
            "4–8 seconds, 1280×720–1920×1080, max 8 MB. The desktop image "
            "stays on screen as the poster/fallback."
        ),
    )
    video_mobile = models.FileField(
        upload_to=hero_video_mobile_path, blank=True,
        help_text=(
            "Optional mobile motion clip — MP4 (H.264) or WebM, muted, "
            "4–8 seconds, 720×900–1080×1350, max 6 MB. Required whenever "
            "a desktop video is supplied."
        ),
    )

    # ---------- primary button (optional) ----------
    primary_button_text = models.CharField(
        max_length=60, blank=True,
        help_text="e.g. 'Learn more'. Leave blank to hide the primary button."
    )
    primary_button_url = models.CharField(
        max_length=300, blank=True,
        help_text="e.g. /academics/ or https://…"
    )

    # ---------- secondary button (optional) ----------
    secondary_button_text = models.CharField(
        max_length=60, blank=True,
        help_text="e.g. 'View events'. Leave blank to hide the secondary button."
    )
    secondary_button_url = models.CharField(
        max_length=300, blank=True,
        help_text="e.g. /events/ or https://…"
    )

    # ---------- scheduling / ordering ----------
    is_active = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    active_from  = models.DateTimeField(null=True, blank=True)
    active_until = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', '-created_at']
        verbose_name = 'Hero slide'
        verbose_name_plural = 'Hero slides'

    def __str__(self):
        return self.title or f"Hero slide #{self.pk}"

    # ---------- image URL helpers ----------
    def _local_url(self, field, kind):
        """Prefer optimized copies committed under static/images/hero, then a
        local MEDIA_ROOT file, then the configured storage (Cloudinary).
        This keeps the homepage showcase working even if object storage
        credentials are broken."""
        from django.conf import settings
        name = getattr(field, 'name', '') or ''
        if name:
            base = os.path.basename(name)
            static_path = os.path.join(
                settings.BASE_DIR, 'static', 'images', 'hero', kind, base)
            if os.path.exists(static_path):
                return f'/static/images/hero/{kind}/{base}'
            media_root = getattr(settings, 'MEDIA_ROOT', '') or ''
            if media_root and os.path.exists(os.path.join(media_root, name)):
                return f"{getattr(settings, 'MEDIA_URL', '/media/')}{name}"
        try:
            from core.media import optimize_cloudinary_url
            width = 1920 if kind == 'desktop' else 900
            return optimize_cloudinary_url(field.url or '', width=width)
        except Exception:
            return ''

    @property
    def desktop_url(self):
        return self._local_url(self.desktop_image, 'desktop')

    @property
    def mobile_url(self):
        return self._local_url(self.mobile_image, 'mobile')

    def _video_url(self, field, variant):
        name = getattr(field, 'name', '') or ''
        if not name:
            return ''
        from django.conf import settings
        base = os.path.basename(name)
        static_path = os.path.join(
            settings.BASE_DIR, 'static', 'images', 'hero', 'video', variant, base)
        if os.path.exists(static_path):
            return f'/static/images/hero/video/{variant}/{base}'
        media_root = getattr(settings, 'MEDIA_ROOT', '') or ''
        if media_root and os.path.exists(os.path.join(media_root, name)):
            return f"{getattr(settings, 'MEDIA_URL', '/media/')}{name}"
        try:
            return field.url or ''
        except Exception:
            return ''

    @property
    def video_desktop_url(self):
        return self._video_url(self.video_desktop, 'desktop')

    @property
    def video_mobile_url(self):
        return self._video_url(self.video_mobile, 'mobile')

    @property
    def has_video(self):
        return bool(self.video_desktop_url and self.video_mobile_url)

    def clean(self):
        super().clean()
        from django.core.exceptions import ValidationError
        errors = []
        d = self.video_desktop
        m = self.video_mobile
        if bool(d) != bool(m):
            errors.append(
                'Motion video: upload both a desktop and a mobile video, or leave both blank.')
        for field_name, label in (('video_desktop', 'Desktop video'),
                                  ('video_mobile', 'Mobile video')):
            field = getattr(self, field_name)
            if not field:
                continue
            ext = os.path.splitext(getattr(field, 'name', '') or '')[1].lower()
            if ext not in HERO_VIDEO_EXTENSIONS:
                errors.append(
                    f'{label}: use MP4 (H.264), WebM or MOV — got “{ext or "unknown"}”.')
            try:
                size = field.size
            except Exception:
                size = None
            limit = HERO_VIDEO_MAX_BYTES[field_name]
            if size is not None and size > limit:
                errors.append(
                    f'{label}: keep the clip under {limit // (1024 * 1024)} MB '
                    f'(uploaded {size / (1024 * 1024):.1f} MB). Compress it to 720p/1080p, '
                    'muted, 4–8 seconds, no audio track.')
        if errors:
            raise ValidationError(errors)

    # ---------- button helpers ----------
    @property
    def has_primary_button(self):
        return bool(self.primary_button_text and self.primary_button_url)

    @property
    def has_secondary_button(self):
        return bool(self.secondary_button_text and self.secondary_button_url)

    @property
    def has_any_button(self):
        return self.has_primary_button or self.has_secondary_button

    # ---------- text helpers ----------
    @property
    def has_custom_text(self):
        """True if this slide carries its own title or subtitle."""
        return bool((self.title or '').strip() or (self.subtitle or '').strip())

    # ---------- manager ----------
    @classmethod
    def active(cls):
        now = timezone.now()
        return (
            cls.objects
            .filter(is_active=True)
            .filter(models.Q(active_from__isnull=True) | models.Q(active_from__lte=now))
            .filter(models.Q(active_until__isnull=True) | models.Q(active_until__gte=now))
            .order_by('order', '-created_at')
        )

class DataJob(models.Model):
    """An export or import run from the member-data centre.

    Exports are regenerated from the live tables when downloaded, so the job
    is a durable record of what was exported without keeping copies of
    personal data on disk. Imports keep the uploaded workbook until they are
    confirmed or cancelled.
    """

    EXPORT, IMPORT = 'export', 'import'
    KIND_CHOICES = [(EXPORT, 'Export'), (IMPORT, 'Import')]

    QUEUED, READY, RUNNING = 'queued', 'ready', 'running'
    SUCCEEDED, FAILED, CANCELLED = 'succeeded', 'failed', 'cancelled'
    STATUS_CHOICES = [
        (QUEUED, 'Queued'), (READY, 'Ready to confirm'),
        (RUNNING, 'Running'), (SUCCEEDED, 'Done'),
        (FAILED, 'Failed'), (CANCELLED, 'Cancelled'),
    ]

    kind = models.CharField(max_length=8, choices=KIND_CHOICES)
    dataset = models.CharField(max_length=40)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES,
                              default=QUEUED, db_index=True)
    created_by = models.ForeignKey(
        'accounts.User', null=True, blank=True, on_delete=models.SET_NULL,
        related_name='data_jobs')
    created_at = models.DateTimeField(default=timezone.now, db_index=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    original_filename = models.CharField(max_length=255, blank=True)
    upload = models.FileField(
        upload_to='datahub/imports/%Y/%m/', blank=True,
        # Never send an import workbook (personal data) to the public media
        # CDN. It lives on the server only until the import is applied.
        storage=FileSystemStorage())
    options = models.JSONField(default=dict, blank=True)
    preview = models.JSONField(default=dict, blank=True)
    result = models.JSONField(default=dict, blank=True)
    rows_total = models.PositiveIntegerField(default=0)
    rows_inserted = models.PositiveIntegerField(default=0)
    rows_updated = models.PositiveIntegerField(default=0)
    rows_skipped = models.PositiveIntegerField(default=0)
    rows_failed = models.PositiveIntegerField(default=0)
    message = models.TextField(blank=True)

    class Meta:
        ordering = ['-created_at', '-id']

    def __str__(self):
        return f'{self.get_kind_display()} {self.dataset} #{self.pk}'

    def as_dict(self):
        return {
            'id': self.id, 'kind': self.kind, 'dataset': self.dataset,
            'status': self.status, 'status_label': self.get_status_display(),
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'finished_at': self.finished_at.isoformat() if self.finished_at else None,
            'created_by': (self.created_by.get_full_name() or self.created_by.email)
                          if self.created_by_id else '',
            'original_filename': self.original_filename,
            'rows_total': self.rows_total,
            'rows_inserted': self.rows_inserted,
            'rows_updated': self.rows_updated,
            'rows_skipped': self.rows_skipped,
            'rows_failed': self.rows_failed,
            'message': self.message,
        }


class UiTranslation(models.Model):
    """Cached, daily-refreshed complete SPA translation bundle per language.

    Generated server-side with Gemini from the build-time UI string catalogue
    (core/data/ui_catalog.json). Serving translations from this table keeps the
    Gemini key off the client and ensures one refresh per language per day.
    """

    STATUS_MISSING = 'missing'
    STATUS_REFRESHING = 'refreshing'
    STATUS_READY = 'ready'
    STATUS_ERROR = 'error'
    STATUS_CHOICES = [
        (STATUS_MISSING, 'Missing'),
        (STATUS_REFRESHING, 'Refreshing'),
        (STATUS_READY, 'Ready'),
        (STATUS_ERROR, 'Error'),
    ]

    lang = models.CharField(max_length=8, unique=True)
    source_hash = models.CharField(max_length=64, blank=True, default='')
    status = models.CharField(max_length=12, choices=STATUS_CHOICES,
                              default=STATUS_MISSING, db_index=True)
    strings = models.JSONField(default=dict, blank=True)
    source_count = models.PositiveIntegerField(default=0)
    translated_count = models.PositiveIntegerField(default=0)
    generated_at = models.DateTimeField(null=True, blank=True)
    last_attempt_at = models.DateTimeField(null=True, blank=True)
    last_error = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['lang']

    def __str__(self):
        return f'UI translations · {self.lang} · {self.status}'

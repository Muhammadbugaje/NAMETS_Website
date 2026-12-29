from django.conf import settings
from django.db import models
from django.utils import timezone
from django.contrib.auth import get_user_model
from cloudinary.models import CloudinaryField

# subscribers models from inbuilt django user model
import uuid

# Create your models here.
User = get_user_model()

class Announcement(models.Model):
    CATEGORY_CHOICES = [
        ('general', 'General'),
        ('ramadan', 'Ramadan'),
        ('taaleem', 'Ta’aleem'),
        ('sale', 'Lapcoat / Sales'),
    ]

    title = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    content = models.TextField(blank=True, null=True)
    image = CloudinaryField('image', folder='announcements', blank=True, null=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='general')
    is_pinned = models.BooleanField(default=False)
    publish_at = models.DateTimeField(default=timezone.now)
    expire_at = models.DateTimeField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    send_email = models.BooleanField(
        default=False,
        help_text="Send email notification when this event is created?"
    )
    email_sent = models.BooleanField(default=False)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_pinned', '-publish_at']

    def __str__(self):
        return self.title

    def is_expired(self):
        if self.expire_at and self.expire_at < timezone.now():
            return True
        return False

    @property
    def is_scheduled(self):
        return bool(self.publish_at and self.publish_at > timezone.now())


class Link(models.Model):
    LINK_TYPES = [
        ('zoom', 'Zoom Meeting'),
        ('google_meet', 'Google Meet'),
        ('youtube', 'YouTube Live'),
        ('instagram', 'Instagram Live'),
        ('facebook', 'Facebook Live'),
        ('whatsapp', 'WhatsApp Group/Channel'),
        ('website', 'Website / Registration'),
        ('pdf', 'PDF Document'),
        ('drive', 'Google Drive'),
        ('other', 'Other Link'),
    ]
    
    announcement = models.ForeignKey(
        'Announcement',
        on_delete=models.CASCADE,
        related_name='links',
        null=True,
        blank=True
    )

    url = models.URLField(max_length=500)
    link_type = models.CharField(max_length=20, choices=LINK_TYPES, default='other')
    description = models.CharField(max_length=200, blank=True, help_text="Optional description (e.g., 'Click to join')")
    is_primary = models.BooleanField(default=False, help_text="Mark as the main link for this announcement")
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-is_primary', 'link_type']
    
    def __str__(self):
        return f"{self.get_link_type_display()}: {self.url[:50]}"
    
    def get_icon(self):
        icons = {
            'zoom': 'fa-video',
            'google_meet': 'fa-google',
            'youtube': 'fa-youtube',
            'instagram': 'fa-instagram',
            'facebook': 'fa-facebook',
            'whatsapp': 'fa-whatsapp',
            'website': 'fa-globe',
            'pdf': 'fa-file-pdf',
            'drive': 'fa-google-drive',
            'other': 'fa-link',
        }
        return icons.get(self.link_type, 'fa-link')
    
    def get_color(self):
        colors = {
            'zoom': '#2D8CFF',
            'google_meet': '#34A853',
            'youtube': '#FF0000',
            'instagram': '#E4405F',
            'facebook': '#1877F2',
            'whatsapp': '#25D366',
            'website': '#0F3D2E',
            'pdf': '#E53E3E',
            'drive': '#4285F4',
            'other': '#718096',
        }
        return colors.get(self.link_type, '#718096')



class PrayerSchedule(models.Model):
    date = models.DateField(unique=True)
    fajr_adhan = models.TimeField()
    fajr_iqama = models.TimeField()
    dhuhr_adhan = models.TimeField()
    dhuhr_iqama = models.TimeField()
    asr_adhan = models.TimeField()
    asr_iqama = models.TimeField()
    maghrib_adhan = models.TimeField()
    maghrib_iqama = models.TimeField()
    isha_adhan = models.TimeField()
    isha_iqama = models.TimeField()
    is_active = models.BooleanField(default=True)
    send_email = models.BooleanField(
        default=False,
        help_text="Send email notification when this event is created?"
    )

    class Meta:
        ordering = ['-date']

    def __str__(self):
        return f"Prayer Schedule {self.date}"


class Subscriber(models.Model):
    email = models.EmailField(unique=True)
    is_verified = models.BooleanField(default=False)
    subscribed_at = models.DateTimeField(auto_now_add=True)
    token = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    is_active = models.BooleanField(default=True)

    # Preferences
    notify_announcements = models.BooleanField(default=True)
    notify_events = models.BooleanField(default=True)
    notify_prayer_changes = models.BooleanField(default=False)  # prayer times don't change often

    # For tracking last notification sent
    last_notified = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return self.email

    def get_unsubscribe_url(self):
        from django.urls import reverse
        return reverse('communications:unsubscribe', args=[self.token])


class DonationCampaign(models.Model):
    title = models.CharField(max_length=200)
    description = models.TextField()
    bank_details = models.TextField()
    goal_amount = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title
    
    
class MosqueInfo(models.Model):
    """General information about the Engineering Mosque."""
    location = models.CharField(max_length=200, help_text="Building/area where mosque is located")
    description = models.TextField(blank=True, help_text="Brief description or history")
    imam_name = models.CharField(max_length=120, blank=True)
    imam_phone = models.CharField(max_length=40, blank=True)
    imam_email = models.EmailField(blank=True)
    chairman_name = models.CharField(max_length=120, blank=True)
    chairman_phone = models.CharField(max_length=40, blank=True)
    chairman_email = models.EmailField(blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=40, blank=True)
    photo = CloudinaryField('image', folder='mosque/', blank=True, null=True,
                            help_text='Optional mosque picture. If empty, the homepage showcase picture is used.')

    class Meta:
        verbose_name_plural = "Mosque info"

    def __str__(self):
        return "Engineering Mosque Information"


class MosquePhoto(models.Model):
    """Admin-uploaded mosque cover or slideshow picture.

    Bytes live in the database and are served through the public mosque API
    so uploads work in every environment without external media storage.
    """
    KIND_COVER = 'cover'
    KIND_SLIDE = 'slide'
    KIND_CHOICES = [(KIND_COVER, 'Cover photo'), (KIND_SLIDE, 'Slideshow photo')]

    image = models.BinaryField()
    filename = models.CharField(max_length=255, blank=True, default='mosque.jpg')
    content_type = models.CharField(max_length=80, blank=True, default='image/jpeg')
    size = models.PositiveIntegerField(default=0)
    caption = models.CharField(max_length=200, blank=True, default='')
    kind = models.CharField(max_length=8, choices=KIND_CHOICES, default=KIND_SLIDE)
    order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='mosque_photos')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', '-created_at', '-pk']

    def __str__(self):
        return f'Mosque {self.kind} photo {self.pk}'

    @property
    def url(self):
        return f'/api/v1/mosque/photos/{self.pk}'


class MosqueRule(models.Model):
    """Rules and guidelines for the mosque."""
    title = models.CharField(max_length=200)
    content = models.TextField()
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['order']

    def __str__(self):
        return self.title
    
class MagazineIssue(models.Model):
    title = models.CharField(max_length=200)  # e.g., "Al-Irshad Vol. 1"
    slug = models.SlugField(unique=True)
    description = models.TextField(blank=True)
    cover_image = CloudinaryField('image', folder='magazine/covers/', blank=True, null=True)
    pdf_file = CloudinaryField('file', folder='magazine/pdfs/', blank=True, null=True)
    published_date = models.DateField()
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['-published_date']

    def __str__(self):
        return self.title

class Article(models.Model):
    issue = models.ForeignKey(MagazineIssue, on_delete=models.CASCADE, related_name='articles', blank=True, null=True)
    title = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    category = models.CharField(max_length=100, blank=True)  # e.g., "Islam & Health"
    author = models.CharField(max_length=200, blank=True)
    content = models.TextField()
    image = CloudinaryField('image', folder='articles/', blank=True, null=True)
    published_at = models.DateTimeField(default=timezone.now)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['-published_at']

    def __str__(self):
        return self.title
    
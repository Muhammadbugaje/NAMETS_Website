from django.db import models
from django.utils import timezone
from cloudinary.models import CloudinaryField

# Create your models here.

class Gallery(models.Model):
    CATEGORY_CHOICES = [
        ('community', 'Community'),
        ('education', 'Education'),
        ('islamiyya', 'Islamiyya'),
        ('events', 'Conventions & Events'),
        ('graduation', 'Graduation'),
        ('outreach', "Da'wah & Outreach"),
        ('welfare', 'Welfare & Charity'),
        ('culture', 'Culture & Arts'),
        ('sports', 'Sports & Recreation'),
        ('other', 'Other'),
    ]

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(
        max_length=32, choices=CATEGORY_CHOICES, blank=True, default='',
        help_text='Used to keep the homepage showcase varied — one photo per category.',
    )
    date = models.DateField(default=timezone.now)
    cover_image = CloudinaryField('image',folder='gallery', blank=True, null=True, help_text="Optional cover image")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date', '-created_at']
        verbose_name_plural = "Galleries"

    def __str__(self):
        return self.title

class GalleryImage(models.Model):
    gallery = models.ForeignKey(Gallery, on_delete=models.CASCADE, related_name='images')
    image = CloudinaryField('image', folder='gallery', blank=True, null=True)
    caption = models.CharField(max_length=200, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order']

    def __str__(self):
        return f"Image for {self.gallery.title}"
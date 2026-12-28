from django.conf import settings
from django.db import models
from django.utils import timezone


class SupportRequest(models.Model):
    """A public ICT support / complaint request that staff can resolve."""

    CATEGORY_CHOICES = [
        ('password_reset', 'Password or sign-in help'),
        ('email_verification', 'Email verification'),
        ('account_access', 'Account access / suspension'),
        ('profile_update', 'Profile or records correction'),
        ('technical', 'Website or app problem'),
        ('complaint', 'Complaint or feedback'),
        ('other', 'Other'),
    ]
    STATUS_CHOICES = [
        ('open', 'Open'),
        ('in_review', 'In review'),
        ('resolved', 'Resolved'),
        ('closed', 'Closed'),
    ]

    email = models.EmailField(db_index=True)
    full_name = models.CharField(max_length=160, blank=True)
    identifier = models.CharField(
        max_length=160, blank=True,
        help_text='Matric number, username, phone number or other identifying detail.')
    category = models.CharField(
        max_length=32, choices=CATEGORY_CHOICES, default='other', db_index=True)
    subject = models.CharField(max_length=180, blank=True)
    details = models.TextField(blank=True)
    status = models.CharField(
        max_length=16, choices=STATUS_CHOICES, default='open', db_index=True)
    admin_notes = models.TextField(blank=True)
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='handled_support_requests')
    notified_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-pk']

    def __str__(self):
        return f'{self.ticket} · {self.email} · {self.get_category_display()}'

    @property
    def ticket(self):
        return f'NAMETS-SR-{self.pk or 0:05d}'

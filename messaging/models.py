"""Workspace messaging — NBTE-style threads, participants and read state.

Adapted from the NBTE ICT messaging app: direct and group conversations,
per-participant ``last_read_at`` receipts, private database-backed message
attachments and lightweight notifications for recipients.
"""

from django.conf import settings
from django.db import models
from django.utils import timezone


class Conversation(models.Model):
    KIND_DIRECT = 'direct'
    KIND_GROUP = 'group'
    KIND_CHOICES = [
        (KIND_DIRECT, 'Direct message'),
        (KIND_GROUP, 'Group conversation'),
    ]

    kind = models.CharField(max_length=10, choices=KIND_CHOICES, default=KIND_DIRECT)
    subject = models.CharField(max_length=180, blank=True, default='')
    direct_key = models.CharField(max_length=80, blank=True, default='', db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='conversations_started')
    last_message_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-last_message_at', '-updated_at', '-pk']
        indexes = [
            models.Index(fields=['kind', 'direct_key']),
            models.Index(fields=['-last_message_at']),
        ]

    def __str__(self):
        return self.subject or f'Conversation {self.pk}'


class ConversationParticipant(models.Model):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name='participants')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='conversation_memberships')
    last_read_at = models.DateTimeField(null=True, blank=True)
    is_muted = models.BooleanField(default=False)
    joined_at = models.DateTimeField(default=timezone.now)

    class Meta:
        unique_together = ('conversation', 'user')
        ordering = ['joined_at', 'pk']

    def __str__(self):
        return f'{self.user} in {self.conversation_id}'


class Message(models.Model):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='workspace_messages')
    body = models.TextField(blank=True, default='')
    # Client-generated idempotency key. The composer reuses the same id when
    # a send is retried, so a response lost in transit can never create a
    # duplicate message on the server (or a false "failed" bubble).
    client_id = models.CharField(max_length=80, blank=True, default='', db_index=True)
    edited_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ['created_at', 'id']
        indexes = [
            models.Index(fields=['conversation', '-created_at']),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['conversation', 'sender', 'client_id'],
                condition=~models.Q(client_id=''),
                name='unique_message_client_id',
            ),
        ]

    def __str__(self):
        return f'Message {self.pk} in {self.conversation_id}'


class MessageAttachment(models.Model):
    """Private attachment stored in the database (never on public media)."""

    message = models.ForeignKey(
        Message, on_delete=models.CASCADE, related_name='attachments')
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='message_attachments')
    filename = models.CharField(max_length=255)
    content_type = models.CharField(
        max_length=120, blank=True, default='application/octet-stream')
    size = models.PositiveIntegerField(default=0)
    data = models.BinaryField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'id']

    def __str__(self):
        return f'{self.filename} (message {self.message_id})'

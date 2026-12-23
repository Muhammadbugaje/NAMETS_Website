"""Exco internal and external memos.

Modelled on the NBTE ICT System memo workflow:

* reference numbers ``MEMO-YYYY-NNNNN`` are allocated once, at creation;
* memos are drafted, submitted into an approval/sign-off chain, may be
  returned for revision, rejected or cancelled, and are delivered on
  publication;
* every decision is appended to ``MemoApproval`` (never overwritten) with a
  snapshot of the signer's signature for external memos;
* recipients get ``MemoRecipient`` rows with read/acknowledge/archive state.

Internal memos need one Exco approver (Secretary General, or Wakeel when the
Secretary General is the sender). External memos leave NAMETS and require
the sign-off of both the Wakeel and the Secretary General, each with their
active profile signature on file. Editing the active signature later never
changes an issued memo because the published document snapshots signatories
and signatures.
"""

from django.conf import settings
from django.db import models
from django.utils import timezone

from accounts.models import Office


class Memo(models.Model):
    KIND_INTERNAL = 'internal'
    KIND_EXTERNAL = 'external'
    KIND_CHOICES = [
        (KIND_INTERNAL, 'Internal memo (within NAMETS)'),
        (KIND_EXTERNAL, 'External memo (to an institution)'),
    ]

    PRIORITY_NORMAL = 'normal'
    PRIORITY_HIGH = 'high'
    PRIORITY_URGENT = 'urgent'
    PRIORITY_CHOICES = [
        (PRIORITY_NORMAL, 'Normal'),
        (PRIORITY_HIGH, 'High'),
        (PRIORITY_URGENT, 'Urgent'),
    ]

    STATUS_DRAFT = 'draft'
    STATUS_AWAITING = 'awaiting'
    STATUS_RETURNED = 'returned'
    STATUS_PUBLISHED = 'published'
    STATUS_REJECTED = 'rejected'
    STATUS_CANCELLED = 'cancelled'
    STATUS_CHOICES = [
        (STATUS_DRAFT, 'Draft'),
        (STATUS_AWAITING, 'Awaiting approval'),
        (STATUS_RETURNED, 'Returned for revision'),
        (STATUS_PUBLISHED, 'Published'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_CANCELLED, 'Cancelled'),
    ]
    OPEN_STATUSES = {STATUS_DRAFT, STATUS_AWAITING, STATUS_RETURNED}

    VISIBILITY_SELECTED = 'selected'
    VISIBILITY_ALL_EXCO = 'all_exco'
    VISIBILITY_CHOICES = [
        (VISIBILITY_SELECTED, 'Selected Exco members'),
        (VISIBILITY_ALL_EXCO, 'All Exco members'),
    ]

    reference = models.CharField(max_length=24, unique=True, db_index=True)
    client_id = models.CharField(
        max_length=64, blank=True, default='', db_index=True,
        help_text='Optional client-generated idempotency key for safe form retries.')
    kind = models.CharField(max_length=10, choices=KIND_CHOICES,
                            default=KIND_INTERNAL, db_index=True)
    subject = models.CharField(max_length=255)
    body = models.TextField()
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
        related_name='memos_sent')
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES,
                                default=PRIORITY_NORMAL)

    visibility = models.CharField(max_length=12, choices=VISIBILITY_CHOICES,
                                  default=VISIBILITY_SELECTED)
    target_users = models.ManyToManyField(
        settings.AUTH_USER_MODEL, blank=True,
        related_name='memos_addressed_drafts',
        help_text='Chosen internal recipients while the memo is being drafted.')
    external_recipients = models.JSONField(
        default=list, blank=True,
        help_text='External letters only: [{organisation, name, email, address}]')

    requires_acknowledgment = models.BooleanField(default=False)

    status = models.CharField(max_length=12, choices=STATUS_CHOICES,
                              default=STATUS_DRAFT, db_index=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='memos_submitted')
    published_at = models.DateTimeField(null=True, blank=True, db_index=True)
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='memos_published')
    returned_at = models.DateTimeField(null=True, blank=True)
    rejected_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    resubmitted_count = models.PositiveSmallIntegerField(default=0)
    revision = models.PositiveSmallIntegerField(
        default=1,
        help_text='Approval round. Incremented when a returned memo is '
                  'resubmitted so earlier decisions do not pre-approve it.')

    issue_snapshot = models.JSONField(
        default=dict, blank=True,
        help_text='Immutable snapshot of signatories, signatures and letter '
                  'data captured at publication.')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['status', '-created_at']),
            models.Index(fields=['sender', '-created_at']),
            models.Index(fields=['kind', '-created_at']),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['sender', 'client_id'],
                condition=~models.Q(client_id=''),
                name='memo_unique_client_id_per_sender'),
        ]

    def __str__(self):
        return f'{self.reference} — {self.subject}'

    @property
    def is_external(self):
        return self.kind == self.KIND_EXTERNAL

    @property
    def is_published(self):
        return self.status == self.STATUS_PUBLISHED

    @property
    def is_editable(self):
        return self.status in (self.STATUS_DRAFT, self.STATUS_RETURNED)

    @property
    def required_roles(self):
        if self.kind == self.KIND_EXTERNAL:
            return ['wakeel', 'secretary_general']
        return ['wakeel'] if self._sender_is_secretary_general else ['secretary_general']

    @property
    def _sender_is_secretary_general(self):
        return user_holds_office(self.sender, 'Secretary General')

    @property
    def recipient_count(self):
        return self.memo_recipients.count()

    @property
    def body_preview(self):
        text = ' '.join((self.body or '').split())
        if len(text) <= 140:
            return text
        return text[:137].rstrip() + '…'


def user_holds_office(user, office_name):
    """Lightweight office check usable from model properties."""
    if not user or not getattr(user, 'pk', None):
        return False
    return user.office_assignments.filter(
        is_active=True, office__name__iexact=office_name).exists()


class MemoApproval(models.Model):
    """Append-only decision made on a memo. Never overwritten."""

    ROLE_WAKEEL = 'wakeel'
    ROLE_SECRETARY_GENERAL = 'secretary_general'
    ROLE_CHOICES = [
        (ROLE_WAKEEL, 'Wakeel'),
        (ROLE_SECRETARY_GENERAL, 'Secretary General'),
    ]

    DECISION_APPROVED = 'approved'
    DECISION_RETURNED = 'returned'
    DECISION_REJECTED = 'rejected'
    DECISION_CHOICES = [
        (DECISION_APPROVED, 'Approved'),
        (DECISION_RETURNED, 'Returned for revision'),
        (DECISION_REJECTED, 'Rejected'),
    ]

    memo = models.ForeignKey(Memo, on_delete=models.CASCADE,
                             related_name='approvals')
    role = models.CharField(max_length=24, choices=ROLE_CHOICES)
    approver = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='memo_approvals')
    approver_name = models.CharField(max_length=200, blank=True)
    approver_title = models.CharField(max_length=120, blank=True)
    decision = models.CharField(max_length=12, choices=DECISION_CHOICES)
    note = models.TextField(blank=True)
    round = models.PositiveSmallIntegerField(default=1)
    signature_data = models.TextField(
        blank=True,
        help_text='Base64 PNG of the signer at sign-off (external memos).')
    signature_sha256 = models.CharField(max_length=64, blank=True)
    decided_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['decided_at', 'id']
        indexes = [
            models.Index(fields=['memo', 'role']),
            models.Index(fields=['memo', '-decided_at']),
        ]

    def __str__(self):
        return f'{self.memo_id} {self.role} {self.decision}'


class MemoRecipient(models.Model):
    """Materialised recipient row created when a memo is published."""

    memo = models.ForeignKey(Memo, on_delete=models.CASCADE,
                             related_name='memo_recipients')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='memo_receipts')
    delivered_at = models.DateTimeField(default=timezone.now)
    read_at = models.DateTimeField(null=True, blank=True, db_index=True)
    acknowledged_at = models.DateTimeField(null=True, blank=True)
    is_archived = models.BooleanField(default=False)
    hidden_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ('memo', 'user')
        ordering = ['-delivered_at', '-pk']
        indexes = [models.Index(fields=['user', 'is_archived', '-delivered_at'])]

    def __str__(self):
        return f'{self.user} on {self.memo.reference}'


class MemoAttachment(models.Model):
    """Private attachment stored in the database (never on public media)."""

    memo = models.ForeignKey(Memo, on_delete=models.CASCADE,
                             related_name='attachments')
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='memo_attachments')
    filename = models.CharField(max_length=255)
    content_type = models.CharField(max_length=120, blank=True,
                                    default='application/octet-stream')
    size = models.PositiveIntegerField(default=0)
    data = models.BinaryField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'id']

    def __str__(self):
        return f'{self.filename} ({self.memo.reference})'


class MemoPolicy(models.Model):
    """Workspace-wide memo sending policy (singleton).

    Capability defaults decide who may open internal and external memos when
    no route rule matches. Additional per-office route rules (below) can
    override these defaults, restrict recipients by office/rank, or deny a
    sender group outright.
    """

    allow_exco_internal = models.BooleanField(
        default=True, help_text='Let Exco members send internal memos.')
    allow_exco_external = models.BooleanField(
        default=True, help_text='Let Exco members (without an office) send external memos.')
    allow_office_internal = models.BooleanField(
        default=True, help_text='Let office holders send internal memos.')
    allow_office_external = models.BooleanField(
        default=True, help_text='Let office holders send external memos.')
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='+')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Memo policy'
        verbose_name_plural = 'Memo policies'

    def __str__(self):
        return 'Memo sending policy'

    @classmethod
    def current(cls):
        obj = cls.objects.order_by('pk').first()
        if obj is None:
            obj = cls.objects.create()
        return obj

    def as_dict(self):
        return {
            'allow_exco_internal': self.allow_exco_internal,
            'allow_exco_external': self.allow_exco_external,
            'allow_office_internal': self.allow_office_internal,
            'allow_office_external': self.allow_office_external,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class MemoRouteRule(models.Model):
    """Rank / role routing rule evaluated before the default policy.

    A rule matches a sender when the sender holds ``sender_office`` (blank =
    any office holder or Exco member) and their highest office rank is at
    least ``sender_min_rank`` (0 = no rank requirement).

    A *blanket* rule (no recipient office and rank 0) allows or denies the
    whole memo kind for that sender group. A *scoped* rule limits or excludes
    recipients matching ``recipient_office`` and/or ``recipient_min_rank``.
    Lower ``priority`` numbers are evaluated first.
    """

    KIND_INTERNAL = 'internal'
    KIND_EXTERNAL = 'external'
    KIND_BOTH = 'both'
    KIND_CHOICES = [
        (KIND_INTERNAL, 'Internal memos'),
        (KIND_EXTERNAL, 'External memos'),
        (KIND_BOTH, 'Both kinds'),
    ]

    label = models.CharField(max_length=140)
    kind = models.CharField(max_length=10, choices=KIND_CHOICES, default=KIND_INTERNAL)
    sender_office = models.ForeignKey(
        Office, null=True, blank=True, on_delete=models.CASCADE,
        related_name='memo_rules_sent')
    sender_min_rank = models.PositiveSmallIntegerField(default=0)
    recipient_office = models.ForeignKey(
        Office, null=True, blank=True, on_delete=models.CASCADE,
        related_name='memo_rules_received')
    recipient_min_rank = models.PositiveSmallIntegerField(default=0)
    allow = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    priority = models.PositiveSmallIntegerField(default=10)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='memo_rules_created')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['priority', 'id']
        indexes = [
            models.Index(fields=['is_active', 'kind', 'priority']),
        ]

    def __str__(self):
        return self.label

    @property
    def is_blanket(self):
        return self.recipient_office_id is None and self.recipient_min_rank == 0

    def as_dict(self):
        return {
            'id': self.pk,
            'label': self.label,
            'kind': self.kind,
            'kind_label': self.get_kind_display(),
            'sender_office': self.sender_office_id,
            'sender_office_name': self.sender_office.name if self.sender_office_id else '',
            'sender_min_rank': self.sender_min_rank,
            'recipient_office': self.recipient_office_id,
            'recipient_office_name': self.recipient_office.name if self.recipient_office_id else '',
            'recipient_min_rank': self.recipient_min_rank,
            'allow': self.allow,
            'is_active': self.is_active,
            'priority': self.priority,
            'is_blanket': self.is_blanket,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

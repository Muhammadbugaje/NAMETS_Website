"""One place that decides whether an online payment completes an order.

Every checkout page load records a PaymentAttempt, so a payment made from any
of them (first tab, refreshed tab, back button) still finds its order. The
webhook and the return page both call `settle`, which checks the amount and
currency Paystack reports before anything is marked paid. Money that does not
match is never dropped: the attempt is kept as "needs review" for a person.
"""
import logging
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction

from core.email_utils import send_templated_email

from .models import (
    Booking, BookingListing, FormPurchase, PaymentAttempt, ShopItem, ShopOrder,
)

logger = logging.getLogger(__name__)

PAID, ALREADY, REVIEW, UNKNOWN = 'paid', 'already', 'review', 'unknown'


def to_kobo(amount):
    return int((Decimal(str(amount)) * 100).quantize(Decimal('1'), ROUND_HALF_UP))


def _model(kind):
    if kind == 'islamiyya':
        from academics.models import IslamiyyaRegistration
        return IslamiyyaRegistration
    return {'shop': ShopOrder, 'booking': Booking, 'form': FormPurchase}[kind]


def _amount_due(kind, obj):
    if kind == 'form':
        return obj.amount_paid
    if kind == 'islamiyya':
        from academics.views import _get_current_islamiyya_settings
        current = obj.session_settings or _get_current_islamiyya_settings()
        return current.registration_fee if current else None
    return obj.total_amount


def start_attempt(kind, obj, reference):
    """Remember this checkout page before the customer can pay on it."""
    attempt = PaymentAttempt.objects.create(
        reference=reference, kind=kind, object_id=obj.pk,
        amount_kobo=to_kobo(_amount_due(kind, obj)))
    obj.payment_reference = reference
    obj.save(update_fields=['payment_reference'])
    return attempt


def _find_attempt(reference):
    attempt = (PaymentAttempt.objects.select_for_update()
               .filter(reference=reference).first())
    if attempt:
        return attempt
    # Checkouts opened before attempts were recorded.
    for kind in ('shop', 'booking', 'form', 'islamiyya'):
        obj = _model(kind).objects.filter(payment_reference=reference).first()
        due = _amount_due(kind, obj) if obj else None
        if due is not None:
            attempt, _ = PaymentAttempt.objects.get_or_create(
                reference=reference,
                defaults={'kind': kind, 'object_id': obj.pk, 'amount_kobo': to_kobo(due)})
            return PaymentAttempt.objects.select_for_update().get(pk=attempt.pk)
    return None


def _problem(kind, obj, attempt, received, currency):
    """Why this payment cannot complete the order, or '' when it can."""
    if currency != 'NGN':
        return f'Paid in {currency or "an unknown currency"}, expected NGN.'
    if received < attempt.amount_kobo:
        return f'Paid ₦{received / 100:,.2f}, expected ₦{attempt.amount_kobo / 100:,.2f}.'
    status = obj.payment_status if kind == 'islamiyya' else obj.status
    if status != 'pending':
        return f'The order was already "{status}" when this payment arrived.'
    if kind == 'shop':
        obj.item = ShopItem.objects.select_for_update().get(pk=obj.item_id)
        if obj.item.available_quantity < obj.quantity:
            return f'Only {obj.item.available_quantity} left in stock, {obj.quantity} ordered.'
    if kind == 'booking':
        obj.listing = BookingListing.objects.select_for_update().get(pk=obj.listing_id)
        if obj.listing.quantity_available < obj.quantity:
            return f'Only {obj.listing.quantity_available} places left, {obj.quantity} booked.'
    return ''


def settle(reference, data):
    """Apply a successful Paystack charge. Returns (outcome, kind, object)."""
    try:
        received = int(data.get('amount') or 0)
    except (TypeError, ValueError):
        received = 0
    currency = str(data.get('currency') or '').upper()

    with transaction.atomic():
        attempt = _find_attempt(reference)
        if attempt is None:
            logger.error('Paystack payment with no matching order: %s', reference)
            return UNKNOWN, None, None
        obj = (_model(attempt.kind).objects.select_for_update()
               .filter(pk=attempt.object_id).first())
        if attempt.status == 'paid':
            return ALREADY, attempt.kind, obj
        if attempt.status in ('review', 'resolved'):
            return REVIEW, attempt.kind, obj
        if obj is not None and attempt.kind != 'islamiyya' \
                and obj.status == 'paid' and obj.payment_reference == reference:
            # Settled before attempts were recorded; not a second payment.
            attempt.status = 'paid'
            attempt.received_kobo = received
            attempt.save()
            return ALREADY, attempt.kind, obj

        attempt.received_kobo = received
        attempt.currency = currency[:10]
        problem = ('The order no longer exists.' if obj is None
                   else _problem(attempt.kind, obj, attempt, received, currency))
        if problem:
            attempt.status = 'review'
            attempt.note = problem
            attempt.save()
            logger.error('Payment %s needs review: %s', reference, problem)
            return REVIEW, attempt.kind, obj

        if attempt.kind == 'islamiyya':
            from academics.views import _complete_islamiyya_payment
            _complete_islamiyya_payment(
                obj, Decimal(received) / 100, method='paystack', reference=reference)
        else:
            obj.mark_paid(reference)
        attempt.status = 'paid'
        attempt.save()
    send_receipt(attempt.kind, obj)
    return PAID, attempt.kind, obj


def send_receipt(kind, obj):
    """Email the code. The payment stands even if the email cannot be sent."""
    if kind == 'shop':
        args = (f'Payment confirmed: {obj.item.name}', obj.buyer_email,
                'emails/shop_order_confirmation.html', {'order': obj})
    elif kind == 'booking':
        args = (f'Booking confirmed: {obj.listing.title}', obj.booker_email,
                'emails/booking_confirmation.html', {'booking': obj})
    elif kind == 'form':
        args = (f'Access code: {obj.form.title}', obj.buyer_email,
                'emails/form_purchase_confirmation.html', {'purchase': obj})
    else:
        return False
    return send_order_email(*args)


def send_order_email(subject, recipient, template_name, context):
    try:
        return send_templated_email(
            subject=subject, recipients=[recipient], template_name=template_name,
            context=context, category='general')
    except Exception:
        logger.exception('Order email failed: %s', template_name)
        return False

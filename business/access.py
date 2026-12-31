"""Who may open or cancel a guest's order.

Order numbers run in sequence (SHOP-2026-0001), so a number alone proves
nothing. A visitor gets access by placing the order in this browser or by
looking it up with its code and the email or phone used. Signed-in owners and
staff are recognised directly.
"""
from .models import Booking, FormPurchase, FreeClaim, ShopOrder

SESSION_KEY = 'my_orders'
KINDS = {
    ShopOrder: 'shop_order', Booking: 'booking',
    FreeClaim: 'free_claim', FormPurchase: 'form_purchase',
}


def contact_of(obj):
    for prefix in ('buyer', 'booker', 'claimant'):
        if hasattr(obj, f'{prefix}_email'):
            return getattr(obj, f'{prefix}_email'), getattr(obj, f'{prefix}_phone')
    return '', ''


def _phone_key(phone):
    """0801…, 801… and +234 801… are the same Nigerian number."""
    digits = ''.join(c for c in str(phone or '') if c.isdigit())
    return digits[-10:] if len(digits) >= 10 else digits


def same_email(a, b):
    return bool(a and b) and a.strip().lower() == b.strip().lower()


def same_phone(a, b):
    return bool(_phone_key(a)) and _phone_key(a) == _phone_key(b)


def grant(request, obj):
    key = f'{KINDS[type(obj)]}:{obj.pk}'
    keys = [k for k in request.session.get(SESSION_KEY, []) if k != key]
    request.session[SESSION_KEY] = (keys + [key])[-50:]


def allowed(request, obj):
    kind = KINDS[type(obj)]
    if f'{kind}:{obj.pk}' in request.session.get(SESSION_KEY, []):
        return True
    user = request.user
    if not user.is_authenticated:
        return False
    if user.has_perm(f'business.view_{type(obj)._meta.model_name}'):
        return True
    return bool(user.email_verified) and same_email(user.email, contact_of(obj)[0])

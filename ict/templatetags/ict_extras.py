from django import template

register = template.Library()


@register.filter
def get_item(mapping, key):
    try:
        return mapping.get(key, 0)
    except Exception:
        return 0


@register.filter
def can_manage_support(user):
    from ict.services import can_manage_support as impl
    try:
        return impl(user)
    except Exception:
        return False

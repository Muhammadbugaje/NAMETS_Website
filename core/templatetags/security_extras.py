"""A-05 S-05 — sanitising template filters.

`clean_html`   replaces raw `|safe` on rich-text sinks (announcements, events,
               articles, course descriptions, e-mail bodies): bleach-sanitised,
               then marked safe so downstream filters (linebreaks) don't
               double-escape it.

`json_safe`    replaces raw `|safe` on JSON-in-<script> sinks: escapes `<`, `>`,
               `&` as \\uXXXX so a value like `</script><script>...` can never
               close the script block, while remaining valid JSON.
"""
from django import template
from django.utils.safestring import mark_safe

from core.security import clean_html as _clean_html

register = template.Library()


@register.filter(name='clean_html')
def clean_html(value):
    """Bleach-sanitised HTML: scripts/handlers/frames removed, legit markup kept."""
    return mark_safe(_clean_html(value or ''))


@register.filter(name='json_safe')
def json_safe(value):
    """Script-parser-safe JSON text (see module docstring)."""
    if value is None:
        return ''
    s = value if isinstance(value, str) else str(value)
    return mark_safe(s.replace('&', '\\u0026').replace('<', '\\u003c').replace('>', '\\u003e'))

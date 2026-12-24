"""Template flags for the legacy Django dashboard shell (permission-aware nav)."""
from __future__ import annotations


def exco_workspace(request):
    user = getattr(request, 'user', None)
    if not user or not getattr(user, 'is_authenticated', False):
        return {'exco_access': {}}
    cached = getattr(user, '_exco_access_cache', None)
    if cached is not None:
        return {'exco_access': cached}
    try:
        from islamcenter import certificates as certs
        access = {
            'certificate_studio': certs.can_access_certificate_studio(user),
            'can_publish_certificates': certs.can_publish_certificates(user),
            'can_design_certificates': certs.can_design_certificate(user),
            'can_manage_certificates': certs.can_manage_certificates(user),
        }
        try:
            user._exco_access_cache = access
        except Exception:
            pass
        return {'exco_access': access}
    except Exception:
        return {'exco_access': {}}

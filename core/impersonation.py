"""Super-admin impersonation helpers.

Allows a superuser to temporarily act as another (active) user for support
and testing. The target is stored in the session and swapped in by
``core.middleware.ImpersonationMiddleware``.

While impersonating:
  * ``request.user`` is the impersonated user
  * ``request.impersonator`` is the real superuser
  * ``request.is_impersonating`` is True
  * state-changing requests are blocked by the read-only guard, except for
    stopping impersonation and logging out.
"""

IMPERSONATE_SESSION_KEY = "impersonate_user_id"


def get_impersonator(request):
    """Return the real (superuser) account when acting as someone else."""
    return getattr(request, "impersonator", None)


def is_impersonating(request):
    """True when the current request has an active impersonation session."""
    return bool(getattr(request, "is_impersonating", False))

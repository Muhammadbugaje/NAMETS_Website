"""Impersonation middleware and read-only guard.

Must be registered AFTER ``AuthenticationMiddleware`` so the real session
user is available to swap for the target, and BEFORE any middleware/view
that needs ``request.user``. The read-only guard deliberately allows the
logout and stop-impersonation endpoints while blocking every other
state-changing request during an impersonation session.
"""

from django.contrib.auth import get_user_model
from django.http import HttpResponseForbidden, JsonResponse
from django.urls import NoReverseMatch, reverse

from .impersonation import IMPERSONATE_SESSION_KEY

SAFE_METHODS = ("GET", "HEAD", "OPTIONS")
_ALWAYS_ALLOWED_PATHS = ("/accounts/logout/", "/admin/logout/")


def _stop_path():
    try:
        return reverse("core:impersonate_stop")
    except NoReverseMatch:
        return "/impersonate/stop/"


def _allowed_write_paths():
    paths = set(_ALWAYS_ALLOWED_PATHS)
    paths.add(_stop_path())
    try:
        paths.add(reverse("accounts:logout"))
    except NoReverseMatch:
        pass
    return paths


class ImpersonationMiddleware:
    """Swap ``request.user`` for the session's impersonation target."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.impersonator = None
        request.is_impersonating = False

        target_id = request.session.get(IMPERSONATE_SESSION_KEY)
        real_user = getattr(request, "user", None)

        if target_id:
            can_impersonate = bool(
                real_user
                and getattr(real_user, "is_authenticated", False)
                and getattr(real_user, "is_active", True)
                and getattr(real_user, "is_superuser", False)
            )
            if not can_impersonate:
                # Stale or forged key without a real superuser session.
                request.session.pop(IMPERSONATE_SESSION_KEY, None)
            else:
                User = get_user_model()
                try:
                    target_pk = int(target_id)
                except (TypeError, ValueError):
                    target_pk = None
                target = (
                    User.objects.filter(pk=target_pk, is_active=True).first()
                    if target_pk
                    else None
                )
                if target is not None and target.pk != real_user.pk:
                    request.impersonator = real_user
                    request.user = target
                    request.is_impersonating = True
                else:
                    # Missing, inactive or self target: clear the stale key.
                    request.session.pop(IMPERSONATE_SESSION_KEY, None)

        if request.is_impersonating and request.method not in SAFE_METHODS:
            path = request.path
            if path not in _allowed_write_paths():
                return self._blocked(request)

        return self.get_response(request)

    @staticmethod
    def _blocked(request):
        message = (
            "Impersonation is read-only. Return to your own account before "
            "making changes."
        )
        if request.path.startswith("/api/"):
            return JsonResponse({"detail": message, "code": "read_only"}, status=403)
        return HttpResponseForbidden(
            "<!doctype html><html><head><meta charset='utf-8'>"
            "<title>Read-only impersonation session</title></head>"
            "<body><h1>Read-only impersonation session</h1>"
            f"<p>{message}</p></body></html>",
            content_type="text/html; charset=utf-8",
        )

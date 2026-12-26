"""Views for starting / stopping superuser impersonation and the picker."""

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.core.paginator import Paginator
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from accounts.models import Department, Office, OfficeAssignment, User
from governance.models import AuditLog

from .impersonation import IMPERSONATE_SESSION_KEY, get_impersonator, is_impersonating


def _audit_impersonation(request, actor, target, event):
    """Record an impersonation start/stop. Never raises."""
    try:
        if actor is not None and not getattr(actor, "is_authenticated", False):
            actor = None
        full_name = ""
        if target is not None:
            full_name = (target.get_full_name() or "").strip() or target.email
        object_repr = f"Impersonation {event}"
        if full_name:
            object_repr += f": {full_name}"
        xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
        ip = (
            xff.split(",")[-1].strip()
            if xff
            else (request.META.get("REMOTE_ADDR") or "")
        ) or None
        AuditLog.objects.create(
            user=actor,
            action="other",
            target_model="User",
            target_id=target.pk if target is not None else None,
            object_repr=object_repr[:300],
            changes={
                "impersonation": event,
                "event": event,
                "target_user_id": target.pk if target is not None else None,
                "target_email": target.email if target is not None else "",
                "actor_user_id": actor.pk if actor is not None else None,
                "actor_email": actor.email if actor is not None else "",
            },
            ip_address=ip,
            user_agent=request.META.get("HTTP_USER_AGENT", "")[:300],
        )
    except Exception:  # pragma: no cover - audit must never break the flow
        pass


@login_required
def pick_user(request):
    """Superuser-only picker: active accounts, searchable and paginated."""
    if is_impersonating(request):
        raise PermissionDenied(
            "Return to your own account before starting a new impersonation."
        )
    if not request.user.is_superuser:
        raise PermissionDenied("Only superusers can impersonate.")

    users = (
        User.objects.filter(is_active=True)
        .exclude(pk=request.user.pk)
        .select_related("department")
    )
    q = (request.GET.get("q") or "").strip()
    kind = (request.GET.get("kind") or "").strip()
    department = (request.GET.get("department") or "").strip()
    office = (request.GET.get("office") or "").strip()

    if q:
        users = users.filter(
            Q(first_name__icontains=q)
            | Q(last_name__icontains=q)
            | Q(email__icontains=q)
            | Q(username__icontains=q)
            | Q(matric_number__icontains=q)
        )
    valid_kinds = {value for value, _label in User.KIND_CHOICES}
    if kind in valid_kinds:
        users = users.filter(kind=kind)
    else:
        kind = ""
    if department.isdigit():
        users = users.filter(department_id=int(department))
    else:
        department = ""
    if office.isdigit():
        users = users.filter(
            office_assignments__office_id=int(office),
            office_assignments__is_active=True,
        ).distinct()
    else:
        office = ""

    users = users.prefetch_related(
        Prefetch(
            "office_assignments",
            queryset=OfficeAssignment.objects.filter(is_active=True).select_related("office"),
            to_attr="active_assignments",
        )
    ).order_by("first_name", "last_name", "email")

    paginator = Paginator(users, 25)
    page = paginator.get_page(request.GET.get("page"))
    params = request.GET.copy()
    params.pop("page", None)
    pages_query = params.urlencode()

    return render(request, "core/impersonate.html", {
        "page": page,
        "page_obj": page,
        "is_paginated": page.has_other_pages(),
        "total_users": paginator.count,
        "q": q,
        "kind": kind,
        "department": department,
        "office": office,
        "kinds": User.KIND_CHOICES,
        "departments": Department.objects.order_by("name"),
        "offices": Office.objects.order_by("-rank", "name"),
        "pages_query": pages_query,
    })


@login_required
@require_POST
def start(request, pk):
    """Begin acting as an active user. Superuser only."""
    if is_impersonating(request):
        raise PermissionDenied(
            "Return to your own account before starting a new impersonation."
        )
    if not request.user.is_superuser:
        raise PermissionDenied("Only superusers can impersonate.")
    target = get_object_or_404(User, pk=pk, is_active=True)
    if target.pk == request.user.pk:
        messages.error(request, "You are already yourself.")
        return redirect("core:impersonate_pick")

    actor = request.user
    request.session[IMPERSONATE_SESSION_KEY] = target.pk
    _audit_impersonation(request, actor, target, "start")
    messages.success(
        request,
        f"Now acting as {target.get_full_name() or target.email}. "
        f"Use the banner at the top to return.",
    )
    return redirect("dashboards:dashboard")


@login_required
@require_POST
def stop(request):
    """End impersonation and return to the real superuser account."""
    target = request.user if is_impersonating(request) else None
    actor = get_impersonator(request) if is_impersonating(request) else request.user
    had_session = IMPERSONATE_SESSION_KEY in request.session
    request.session.pop(IMPERSONATE_SESSION_KEY, None)
    if target is not None or (had_session and getattr(actor, "is_superuser", False)):
        _audit_impersonation(request, actor, target, "stop")
    messages.success(request, "Returned to your own account.")
    return redirect("dashboards:dashboard")

"""Central task visibility and office-hierarchy rules.

Every task surface (legacy governance views, Work Desk API, dashboards,
workspace search, exports/imports, proofs and notifications) must use these
helpers so permissions cannot drift between interfaces.

Rules
-----
* Active staff, superusers and Exco accounts (``kind == 'exco'``) have a
  global override and can see every task.
* Any user always sees tasks they are personally involved in:
  ``assigned_to``, ``assigned_by`` or ``completed_by``.
* Active office holders see tasks assigned to their active office, to any
  office their active office can manage (via ``Office.can_manage``), and tasks
  assigned to active members of those offices.
* Inactive office assignments grant nothing beyond direct involvement.
"""
from __future__ import annotations

from dataclasses import dataclass

from django.db.models import Q


def is_active_user(user):
    """Return True for an authenticated, active user."""
    return bool(
        user is not None
        and getattr(user, 'is_authenticated', False)
        and getattr(user, 'is_active', True)
    )


def can_manage_all(user):
    """Global override: active superuser, staff or Exco member."""
    if not is_active_user(user):
        return False
    return bool(
        getattr(user, 'is_superuser', False)
        or getattr(user, 'is_staff', False)
        or getattr(user, 'kind', '') == 'exco'
    )


def active_office_ids(user):
    """Office IDs the user actively holds (inactive assignments ignored)."""
    if not is_active_user(user) or getattr(user, 'office_assignments', None) is None:
        return []
    return list(
        user.office_assignments.filter(is_active=True)
        .values_list('office_id', flat=True)
        .distinct()
    )


def active_offices(user):
    """Queryset of offices the user actively holds."""
    from accounts.models import Office

    ids = active_office_ids(user)
    if not ids:
        return Office.objects.none()
    return Office.objects.filter(pk__in=ids)


def managed_office_ids(user):
    """Active offices plus every office they can manage via hierarchy."""
    if not is_active_user(user):
        return []
    from accounts.models import Office

    active = list(active_offices(user))
    if not active:
        return []

    # Protected office (e.g. ICT / Wakeel) manages every office.
    if any(o.is_protected for o in active):
        return list(Office.objects.values_list('pk', flat=True))

    offices = list(Office.objects.all())
    result = {o.pk for o in active}
    for office in active:
        for target in offices:
            if office.can_manage(target):
                result.add(target.pk)
    return sorted(result)


def active_member_ids_for_offices(office_ids):
    """Active users holding an active assignment in the given offices."""
    ids = list(office_ids or [])
    if not ids:
        return []
    from accounts.models import OfficeAssignment

    return list(
        OfficeAssignment.objects.filter(
            office_id__in=ids,
            is_active=True,
            user__is_active=True,
        )
        .values_list('user_id', flat=True)
        .distinct()
    )


@dataclass(frozen=True)
class ActorScope:
    """Pre-computed visibility context for a single actor."""

    user: object
    active: bool
    manage_all: bool
    active_office_ids: tuple
    managed_office_ids: tuple
    member_ids: tuple


def actor_scope(user):
    if not is_active_user(user):
        return ActorScope(user, False, False, (), (), ())
    manage = can_manage_all(user)
    active_ids = tuple(active_office_ids(user))
    if manage:
        managed = tuple(active_ids)
        members = ()
    else:
        managed = tuple(managed_office_ids(user))
        members = tuple(active_member_ids_for_offices(managed)) if managed else ()
    return ActorScope(user, True, manage, active_ids, managed, members)


def _involves_user(task, user):
    """True when the user is personally involved in the task."""
    if task is None or user is None or getattr(user, 'pk', None) is None:
        return False
    uid = user.pk
    return bool(
        task.assigned_to_id == uid
        or task.assigned_by_id == uid
        or task.completed_by_id == uid
    )


def _office_reveals(task, scope):
    """True when an active/managed office or one of its members owns the task."""
    if task is None or not scope.active or scope.manage_all:
        return False
    if not scope.managed_office_ids:
        return False
    if task.assigned_office_id and task.assigned_office_id in scope.managed_office_ids:
        return True
    if task.assigned_to_id and task.assigned_to_id in scope.member_ids:
        return True
    return False


def visible_qs(user, qs=None, scope=None):
    """Filter a Task queryset to the tasks ``user`` is permitted to see."""
    if qs is None:
        from .models import Task

        qs = Task.objects.all()
    if not is_active_user(user):
        return qs.none()
    scope = scope or actor_scope(user)
    if scope.manage_all:
        return qs
    uid = user.pk
    condition = (
        Q(assigned_to_id=uid)
        | Q(assigned_by_id=uid)
        | Q(completed_by_id=uid)
    )
    if scope.managed_office_ids:
        condition |= Q(assigned_office_id__in=scope.managed_office_ids)
    if scope.member_ids:
        condition |= Q(assigned_to_id__in=scope.member_ids)
    return qs.filter(condition).distinct()


def can_see(user, task, scope=None):
    """Whether ``user`` may view the given task."""
    if task is None or not is_active_user(user):
        return False
    scope = scope or actor_scope(user)
    if scope.manage_all:
        return True
    if _involves_user(task, user):
        return True
    return _office_reveals(task, scope)


def can_act(user, task, scope=None):
    """Whether ``user`` may update/complete/prove the given task."""
    return can_see(user, task, scope=scope)


def can_delete(user, task):
    """Whether ``user`` may delete the given task (manage-all or creator)."""
    if task is None or not is_active_user(user):
        return False
    return bool(can_manage_all(user) or task.assigned_by_id == user.pk)


def can_use_workdesk(user):
    """Exco/staff/superuser or an active office holder may run the desk."""
    if not is_active_user(user):
        return False
    if can_manage_all(user):
        return True
    return bool(active_office_ids(user))


def assignable_office_ids(user):
    """Offices the actor may assign a task to."""
    if not is_active_user(user):
        return []
    if can_manage_all(user):
        from accounts.models import Office

        return list(Office.objects.values_list('pk', flat=True))
    if not can_use_workdesk(user):
        return []
    return list(managed_office_ids(user))


def assignable_offices_qs(user):
    """Queryset of offices the actor may assign a task to."""
    from accounts.models import Office

    if not is_active_user(user):
        return Office.objects.none()
    if can_manage_all(user):
        return Office.objects.all()
    if not can_use_workdesk(user):
        return Office.objects.none()
    return Office.objects.filter(pk__in=assignable_office_ids(user))


def assignable_user_ids(user):
    """Active users the actor may assign a task to."""
    if not is_active_user(user):
        return []
    if can_manage_all(user):
        from django.contrib.auth import get_user_model

        return list(
            get_user_model().objects.filter(is_active=True)
            .values_list('pk', flat=True)
        )
    if not can_use_workdesk(user):
        return []
    return active_member_ids_for_offices(assignable_office_ids(user))


def assignable_users_qs(user, exclude_self=False):
    """Queryset of active users the actor may assign a task to."""
    from django.contrib.auth import get_user_model

    User = get_user_model()
    if not is_active_user(user):
        return User.objects.none()
    if can_manage_all(user):
        qs = User.objects.filter(is_active=True)
    elif can_use_workdesk(user):
        qs = User.objects.filter(
            is_active=True,
            pk__in=assignable_user_ids(user),
        )
    else:
        qs = User.objects.none()
    if exclude_self and getattr(user, 'pk', None):
        qs = qs.exclude(pk=user.pk)
    return qs


def can_assign_to_user(user, target, allowed_ids=None):
    """Whether ``user`` may assign a task to ``target``."""
    if not is_active_user(user) or target is None:
        return False
    if not getattr(target, 'is_active', True):
        return False
    if can_manage_all(user):
        return True
    if not can_use_workdesk(user):
        return False
    allowed = (
        set(allowed_ids)
        if allowed_ids is not None
        else set(assignable_user_ids(user))
    )
    return target.pk in allowed


def can_assign_to_office(user, office, allowed_ids=None):
    """Whether ``user`` may assign a task to ``office``."""
    if not is_active_user(user) or office is None:
        return False
    if can_manage_all(user):
        return True
    if not can_use_workdesk(user):
        return False
    allowed = set(
        allowed_ids if allowed_ids is not None else assignable_office_ids(user)
    )
    return office.pk in allowed

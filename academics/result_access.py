"""Who may see whose marks. Every page that lists results goes through here.

* Superusers, staff, Exco, and holders of an office that grants
  ``academics.view_result`` see every result.
* A tutor sees the results of the courses they are linked to, by email.
* Everyone else sees only their own, matched by matric number or email.

Anyone can register an account with somebody else's email address, so an email
only counts once it is confirmed, or when NAMETS set the account up itself.
"""
from django.db.models import Q

from .models import Course, Result, Tutor


def email_is_theirs(user):
    return bool(
        (user.email or '').strip()
        and (getattr(user, 'email_verified', False) or user.is_staff or user.is_superuser
             or getattr(user, 'kind', '') in ('exco', 'tutor')))


def sees_every_result(user):
    from accounts.models import OfficeAssignment
    from governance.visibility import can_manage_all, is_active_user
    if not is_active_user(user):
        return False
    return (can_manage_all(user) or user.has_perm('academics.view_result')
            or OfficeAssignment.objects.filter(
                user=user, is_active=True,
                office__permissions__codename='view_result',
                office__permissions__content_type__app_label='academics').exists())


def taught_course_ids(user):
    if not getattr(user, 'is_authenticated', False) or not email_is_theirs(user):
        return []
    return list(Tutor.objects.filter(email__iexact=user.email.strip(), is_active=True,
                                     courses__isnull=False)
                .values_list('courses__id', flat=True).distinct())


def sees_whole_course(user, course_id):
    return sees_every_result(user) or course_id in taught_course_ids(user)


def own_results(user):
    if not getattr(user, 'is_authenticated', False):
        return Result.objects.none()
    mine = Q()
    matric = (getattr(user, 'matric_number', '') or '').strip()
    if matric:
        mine |= Q(registration_number__iexact=matric)
    if email_is_theirs(user):
        mine |= Q(student_email__iexact=user.email.strip())
    return Result.objects.filter(mine) if mine else Result.objects.none()


def visible_results(user, results=None):
    """Narrow ``results`` (default: all of them) to what this person may see."""
    results = Result.objects.all() if results is None else results
    if sees_every_result(user):
        return results
    return results.filter(Q(pk__in=own_results(user).values('pk'))
                          | Q(evaluation__course_id__in=taught_course_ids(user)))


def matric_change_problem(user, new):
    """Why a member may not give themselves this matric number, or ''.

    The number opens results, so nobody may take one that is already in use, or
    move on to another once theirs has opened some. ICT can still correct it.
    """
    from django.contrib.auth import get_user_model
    new, old = (new or '').strip(), (user.matric_number or '').strip()
    if new.lower() == old.lower() or sees_every_result(user):
        return ''
    if old and Result.objects.filter(registration_number__iexact=old).exists():
        return 'Your matric number is linked to your results. Ask ICT through Support to change it.'
    if new and get_user_model().objects.filter(
            matric_number__iexact=new).exclude(pk=user.pk).exists():
        return 'Another account already uses this matric number. Ask ICT through Support if it is yours.'
    return ''

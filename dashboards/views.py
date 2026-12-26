from __future__ import annotations

import os

from django.conf import settings
from django.contrib.auth.decorators import login_required
from django.contrib.admin.views.decorators import staff_member_required
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib import messages
from django.urls import reverse
from django.utils.timesince import timesince
from django.db import models, transaction
from django.db.models import Count, Q, Sum, F, OuterRef, Subquery
from django.utils import timezone
from django.core.paginator import Paginator
from django.contrib.auth.models import Permission
from django.http import JsonResponse
from django.views.decorators.http import require_POST

from accounts.models import OfficeAssignment, Office, User
from core.dashboard_widgets import widgets_for_permissions
from core.querystats import batch_queryset_counts as _batch_queryset_counts
from namets_notifications.models import Notification

# --- Model imports for stats ---
from communications.models import (
    Announcement, PrayerSchedule, DonationCampaign,
    MagazineIssue, Article, Subscriber
)
from events.models import Event
from lostfound.models import Item
from gallery.models import Gallery
from community.models import (
    Patron, Executive, Developer, Question,
    TutorApplication, MembershipApplication,
    SocialMediaLink, NAMETSDocument
)


from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.shortcuts import render, redirect
from accounts.models import Department


from business.models import Transaction, ShopOrder, EquipmentBorrow, Booking, FreeClaim

from academics.models import (
    Course, Tutor, Session,
    IslamiyyaRegistration, TutorialEnrollment,
    UserResourceSubmission,
    TutorEvaluation, CompetitionResult,
    CBTCourse, QuestionBank,
)

# --- Messaging models ---
from dashboards.models import Message, MessageRecipient


# ============================================================
#  HELPER: Compute KPI Stats (dictionary for base_dashboard)
# ============================================================

def _get_kpi_stats(user):
    """
    Returns a dictionary of stats for the KPI cards in base_dashboard.html.
    Keys match those used in the template: announcements_count, events_count, etc.
    """
    stats = {}

    # Unread notifications (always shown)
    stats['unread_notifications'] = Notification.objects.filter(recipient=user, is_read=False).count()

    # Only add stats for models the user has permission to view
    if user.has_perm('communications.view_announcement'):
        stats['announcements_count'] = Announcement.objects.filter(is_active=True).count()
    if user.has_perm('events.view_event'):
        stats['events_count'] = Event.objects.filter(is_active=True).count()
    if user.has_perm('lostfound.view_item'):
        stats['lostfound_count'] = Item.objects.filter(is_active=True).count()
    if user.has_perm('gallery.view_gallery'):
        stats['gallery_count'] = Gallery.objects.count()
    if user.has_perm('community.view_patron'):
        stats['patrons_count'] = Patron.objects.filter(is_active=True).count()
    if user.has_perm('community.view_executive'):
        stats['executives_count'] = Executive.objects.filter(is_active=True).count()
    if user.has_perm('community.view_developer'):
        stats['developers_count'] = Developer.objects.filter(is_active=True).count()
    if user.has_perm('community.view_question'):
        stats['questions_pending'] = Question.objects.filter(is_public=False).count()
    if user.has_perm('community.view_tutorapplication'):
        stats['tutor_applications_pending'] = TutorApplication.objects.filter(is_processed=False).count()
    if user.has_perm('community.view_membershipapplication'):
        stats['membership_applications_pending'] = MembershipApplication.objects.filter(is_processed=False).count()
    if user.has_perm('communications.view_subscriber'):
        stats['subscribers_count'] = Subscriber.objects.filter(is_active=True).count()
    if user.has_perm('communications.view_prayerschedule'):
        stats['prayer_schedules_count'] = PrayerSchedule.objects.filter(is_active=True).count()
    if user.has_perm('communications.view_donationcampaign'):
        stats['donation_campaigns_count'] = DonationCampaign.objects.filter(is_active=True).count()
    if user.has_perm('communications.view_magazineissue'):
        stats['magazines_count'] = MagazineIssue.objects.filter(is_active=True).count()
    if user.has_perm('communications.view_article'):
        stats['articles_count'] = Article.objects.filter(is_active=True).count()
    if user.has_perm('community.view_socialmedialink'):
        stats['social_links_count'] = SocialMediaLink.objects.filter(is_active=True).count()
    if user.has_perm('community.view_nametsdocument'):
        stats['documents_count'] = NAMETSDocument.objects.filter(is_active=True).count()
    if user.has_perm('accounts.view_user') or user.has_perm('ict.view_user'):
        stats['users_count'] = User.objects.filter(is_active=True).count()

    # ===== BUSINESS APP =====
    if user.has_perm('business.view_transaction'):
        stats['transactions_count'] = Transaction.objects.count()
    if user.has_perm('business.view_shoporder'):
        stats['pending_shop_orders'] = ShopOrder.objects.filter(status='pending').count()
    if user.has_perm('business.view_equipmentborrow'):
        stats['overdue_borrows'] = EquipmentBorrow.objects.filter(
            status='borrowed',
            expected_return_date__lt=timezone.now()
        ).count()
    if user.has_perm('business.view_booking'):
        stats['pending_bookings'] = Booking.objects.filter(status='pending').count()
    if user.has_perm('business.view_freeclaim'):
        stats['pending_free_claims'] = FreeClaim.objects.filter(status='pending').count()

    # ===== ACADEMICS =====
    if user.has_perm('academics.view_course'):
        stats['courses_count'] = Course.objects.filter(is_active=True).count()
    if user.has_perm('academics.view_tutor'):
        stats['tutors_count'] = Tutor.objects.filter(is_active=True).count()
    if user.has_perm('academics.view_session'):
        stats['upcoming_sessions_count'] = Session.objects.filter(
            is_active=True,
            date__gte=timezone.now().date()
        ).count()
    if user.has_perm('academics.view_islamiyyaregistration'):
        stats['islamiyya_pending'] = IslamiyyaRegistration.objects.filter(
            payment_status='pending'
        ).count()
        stats['islamiyya_paid'] = IslamiyyaRegistration.objects.filter(
            payment_status='paid'
        ).count()
    if user.has_perm('academics.view_userresourcesubmission'):
        stats['pending_resources_count'] = UserResourceSubmission.objects.filter(
            status='pending'
        ).count()
    if user.has_perm('academics.view_tutorevaluation'):
        stats['tutor_evaluations_count'] = TutorEvaluation.objects.count()
    if user.has_perm('academics.view_competitionresult'):
        stats['competition_results_count'] = CompetitionResult.objects.filter(
            is_active=True
        ).count()

    # ===== CBT =====
    if user.has_perm('academics.view_cbtcourse'):
        stats['cbt_courses_count'] = CBTCourse.objects.filter(is_active=True).count()

    if user.has_perm('academics.view_questionbank'):
        qs_active = QuestionBank.objects.filter(is_active=True)
        stats['cbt_questions_count'] = qs_active.count()

        stats['cbt_questions_low_quality'] = qs_active.filter(
            times_answered__gte=5,
            times_correct__lt=F('times_answered') * 0.4,
        ).count()

        agg = QuestionBank.objects.aggregate(total=Sum('times_answered'))
        stats['cbt_attempts_total'] = agg['total'] or 0

    # ===== GOVERNANCE =====
    if user.has_perm('governance.view_task'):
        from governance.models import Task as GovTask
        my_open = GovTask.for_user(user, include_office=True).filter(
            status__in=['pending', 'in_progress']
        )
        stats['governance_my_open_tasks'] = my_open.count()
        stats['governance_my_overdue_tasks'] = my_open.filter(
            deadline__lt=timezone.now(),
            deadline__isnull=False,
        ).count()

    if user.has_perm('governance.view_proposal'):
        from governance.models import Proposal
        active = Proposal.objects.filter(status='voting')
        stats['governance_active_proposals'] = active.count()
        pending = 0
        for p in active:
            if p.user_can_vote(user):
                pending += 1
        stats['governance_pending_votes'] = pending

    if user.has_perm('governance.view_nominationintake'):
        from governance.models import NominationIntake
        stats['governance_pending_nominations'] = NominationIntake.objects.filter(
            status__in=['pending', 'shortlisted']
        ).count()

    return stats


# ============================================================
#  HELPER: Compute Mini Stats (list for office_dashboard)
# ============================================================

def _get_mini_stats(user, office=None):
    """
    Returns a list of stat items for the mini stats row in office_dashboard.html.
    Each item: {'icon': 'fa-bullhorn', 'count': 5, 'label': 'Announcements'}
    """
    stats = []

    if user.has_perm('communications.view_announcement'):
        stats.append({
            'icon': 'fa-bullhorn',
            'count': Announcement.objects.filter(is_active=True).count(),
            'label': 'Announcements'
        })

    if user.has_perm('events.view_event'):
        stats.append({
            'icon': 'fa-calendar-days',
            'count': Event.objects.filter(is_active=True, start_datetime__gte=timezone.now()).count(),
            'label': 'Upcoming Events'
        })

    if user.has_perm('community.view_membershipapplication'):
        stats.append({
            'icon': 'fa-user-plus',
            'count': MembershipApplication.objects.filter(is_processed=False).count(),
            'label': 'Membership Apps (Pending)'
        })

    if user.has_perm('community.view_tutorapplication'):
        stats.append({
            'icon': 'fa-chalkboard-user',
            'count': TutorApplication.objects.filter(is_processed=False).count(),
            'label': 'Tutor Apps (Pending)'
        })

    if user.has_perm('lostfound.view_item'):
        stats.append({
            'icon': 'fa-magnifying-glass',
            'count': Item.objects.filter(is_active=True, status='lost').count(),
            'label': 'Lost Items'
        })

    if user.has_perm('communications.view_subscriber'):
        stats.append({
            'icon': 'fa-envelope',
            'count': Subscriber.objects.filter(is_active=True).count(),
            'label': 'Subscribers'
        })

    if user.has_perm('community.view_question'):
        stats.append({
            'icon': 'fa-circle-question',
            'count': Question.objects.filter(is_public=False).count(),
            'label': 'Questions (Pending)'
        })

    # ===== BUSINESS APP =====
    if user.has_perm('business.view_transaction'):
        stats.append({
            'icon': 'fa-coins',
            'count': Transaction.objects.count(),
            'label': 'Transactions'
        })

    if user.has_perm('business.view_shoporder'):
        stats.append({
            'icon': 'fa-cart-shopping',
            'count': ShopOrder.objects.filter(status='pending').count(),
            'label': 'Pending Orders'
        })

    if user.has_perm('business.view_equipmentborrow'):
        stats.append({
            'icon': 'fa-clock',
            'count': EquipmentBorrow.objects.filter(
                status='borrowed',
                expected_return_date__lt=timezone.now()
            ).count(),
            'label': 'Overdue Equipment'
        })

    if user.has_perm('business.view_booking'):
        stats.append({
            'icon': 'fa-ticket',
            'count': Booking.objects.filter(status='pending').count(),
            'label': 'Pending Bookings'
        })

    if user.has_perm('business.view_freeclaim'):
        stats.append({
            'icon': 'fa-gift',
            'count': FreeClaim.objects.filter(status='pending').count(),
            'label': 'Pending Claims'
        })

    # ===== CBT (mini row) =====
    if user.has_perm('academics.view_questionbank'):
        stats.append({
            'icon': 'fa-brain',
            'count': QuestionBank.objects.filter(is_active=True).count(),
            'label': 'CBT Questions'
        })

    # ===== GOVERNANCE (mini row) =====
    if user.has_perm('governance.view_task'):
        from governance.models import Task as GovTask
        stats.append({
            'icon': 'fa-list-check',
            'count': GovTask.for_user(user, include_office=True).filter(
                status__in=['pending', 'in_progress']
            ).count(),
            'label': 'My Open Tasks'
        })

    if user.has_perm('governance.view_proposal'):
        from governance.models import Proposal
        active = Proposal.objects.filter(status='voting')
        pending = sum(1 for p in active if p.user_can_vote(user))
        stats.append({
            'icon': 'fa-square-poll-vertical',
            'count': pending,
            'label': 'Awaiting My Vote'
        })

    return stats



# ============================================================
#  HELPER: Full set of permission-gated workspace stat cards
# ============================================================

def _get_legacy_stat_cards(user, skip_keys=None, counts=None):
    """Every stat that used to live in the bottom KPI/Quick Stats grids,
    expressed as ``xh-stat`` cards for the unified top grid.

    ``counts`` reuses aggregates already computed by the home overview
    (users, Islamiyya, applications, events, ...), while all remaining
    single-table counts are fetched together in one batched query. Task
    cards skipped by the overview are not recomputed.
    """
    from governance.models import Task as GovTask, Proposal, NominationIntake

    cards = []
    now = timezone.now()
    skip_keys = set(skip_keys or ())
    resolved = dict(counts or {})

    def can(perm):
        return _home_can(user, perm)

    def add(key, label, value, icon, tone, url, hint=''):
        cards.append({
            'key': key, 'label': label, 'value': value, 'icon': icon,
            'tone': tone, 'url': url, 'hint': hint,
        })

    def url(name, default):
        return _home_url(name, default=default)

    # Single-table stats that can all be resolved by one UNION ALL query.
    pending_specs = {}

    def need(perm, key, queryset_factory):
        if can(perm) and key not in resolved:
            pending_specs[key] = queryset_factory()

    need('communications.view_magazineissue', 'magazines',
         lambda: MagazineIssue.objects.filter(is_active=True))
    need('communications.view_article', 'articles',
         lambda: Article.objects.filter(is_active=True))
    need('events.view_event', 'events_total',
         lambda: Event.objects.filter(is_active=True))
    need('community.view_patron', 'patrons',
         lambda: Patron.objects.filter(is_active=True))
    need('community.view_executive', 'executives',
         lambda: Executive.objects.filter(is_active=True))
    need('community.view_developer', 'developers',
         lambda: Developer.objects.filter(is_active=True))
    need('community.view_question', 'pending_questions',
         lambda: Question.objects.filter(is_public=False))
    need('community.view_tutorapplication', 'tutor_apps_pending',
         lambda: TutorApplication.objects.filter(is_processed=False))
    need('community.view_membershipapplication', 'membership_apps_pending',
         lambda: MembershipApplication.objects.filter(is_processed=False))
    need('communications.view_subscriber', 'subscribers',
         lambda: Subscriber.objects.filter(is_active=True))
    need('communications.view_prayerschedule', 'prayer_schedules',
         lambda: PrayerSchedule.objects.filter(is_active=True))
    need('communications.view_donationcampaign', 'donation_campaigns',
         lambda: DonationCampaign.objects.filter(is_active=True))
    need('community.view_socialmedialink', 'social_links',
         lambda: SocialMediaLink.objects.filter(is_active=True))
    need('community.view_nametsdocument', 'documents',
         lambda: NAMETSDocument.objects.filter(is_active=True))
    need('business.view_transaction', 'transactions',
         lambda: Transaction.objects.all())
    need('business.view_shoporder', 'pending_orders',
         lambda: ShopOrder.objects.filter(status='pending'))
    need('business.view_equipmentborrow', 'overdue_equipment',
         lambda: EquipmentBorrow.objects.filter(
             status='borrowed', expected_return_date__lt=now))
    need('business.view_booking', 'pending_bookings',
         lambda: Booking.objects.filter(status='pending'))
    need('business.view_freeclaim', 'pending_claims',
         lambda: FreeClaim.objects.filter(status='pending'))
    need('academics.view_course', 'courses',
         lambda: Course.objects.filter(is_active=True))
    need('academics.view_tutor', 'tutors',
         lambda: Tutor.objects.filter(is_active=True))
    need('academics.view_session', 'upcoming_sessions',
         lambda: Session.objects.filter(is_active=True, date__gte=now.date()))
    need('academics.view_islamiyyaregistration', 'islamiyya_pending',
         lambda: IslamiyyaRegistration.objects.filter(payment_status='pending'))
    need('academics.view_islamiyyaregistration', 'islamiyya_paid',
         lambda: IslamiyyaRegistration.objects.filter(payment_status='paid'))
    need('academics.view_userresourcesubmission', 'pending_resources',
         lambda: UserResourceSubmission.objects.filter(status='pending'))
    need('academics.view_tutorevaluation', 'tutor_evaluations',
         lambda: TutorEvaluation.objects.all())
    need('academics.view_competitionresult', 'competition_results',
         lambda: CompetitionResult.objects.filter(is_active=True))
    need('academics.view_cbtcourse', 'cbt_courses',
         lambda: CBTCourse.objects.filter(is_active=True))
    need('governance.view_nominationintake', 'pending_nominations',
         lambda: NominationIntake.objects.filter(status__in=['pending', 'shortlisted']))
    need('lostfound.view_item', 'lost_items',
         lambda: Item.objects.filter(is_active=True, status='lost'))

    resolved.update(_batch_queryset_counts(pending_specs))

    def n(key):
        return resolved.get(key, 0)

    if can('communications.view_magazineissue'):
        add('magazines', 'Magazine Issues', n('magazines'),
            'fa-book-open', 'teal',
            url('communications:admin_magazine_list', '/communications/admin/magazines/'),
            'Active issues')
    if can('communications.view_article'):
        add('articles', 'Articles', n('articles'),
            'fa-pen-to-square', 'purple',
            url('communications:admin_article_list', '/communications/admin/articles/'),
            'Published')
    if can('events.view_event'):
        add('events_all', 'Events', n('events_total'),
            'fa-calendar-days', 'blue',
            url('events:event_admin_list', '/events/admin/'),
            'All active events')
    if can('community.view_patron'):
        add('patrons', 'Patrons', n('patrons'),
            'fa-user', 'purple',
            url('community:admin_patron_list', '/community/admin/patrons/'),
            'Supporters')
    if can('community.view_executive'):
        add('executives', 'Executives', n('executives'),
            'fa-landmark', 'orange',
            url('community:admin_executive_list', '/community/admin/executives/'),
            'Leadership')
    if can('community.view_developer'):
        add('developers', 'Developers', n('developers'),
            'fa-laptop-code', 'pink',
            url('community:admin_developer_list', '/community/admin/developers/'),
            'Builders')
    if can('community.view_question'):
        add('pending_questions', 'Questions (Pending)', n('pending_questions'),
            'fa-circle-question', 'orange',
            url('community:admin_question_list', '/community/admin/questions/') + '?status=pending',
            'Awaiting answers')
    if can('community.view_tutorapplication'):
        add('pending_tutor_applications', 'Tutor Apps (Pending)',
            n('tutor_apps_pending'),
            'fa-chalkboard-user', 'purple',
            url('community:admin_tutor_application_list', '/community/admin/tutor-applications/') + '?status=pending',
            'Applications')
    if can('community.view_membershipapplication'):
        add('pending_membership_applications', 'Membership Apps (Pending)',
            n('membership_apps_pending'),
            'fa-user-check', 'pink',
            url('community:admin_membership_application_list', '/community/admin/membership-applications/') + '?status=pending',
            'Applications')
    if can('communications.view_subscriber'):
        add('subscribers', 'Subscribers', n('subscribers'),
            'fa-envelope', 'green',
            url('communications:admin_subscriber_list', '/communications/admin/subscribers/'),
            'Newsletter')
    if can('communications.view_prayerschedule'):
        add('prayer_schedules', 'Prayer Schedules', n('prayer_schedules'),
            'fa-mosque', 'blue',
            url('communications:admin_prayer_list', '/communications/admin/prayer/'),
            'Active timetables')
    if can('communications.view_donationcampaign'):
        add('donation_campaigns', 'Donation Campaigns', n('donation_campaigns'),
            'fa-hands-praying', 'gold',
            url('communications:admin_donation_list', '/communications/admin/donations/'),
            'Active campaigns')
    if can('community.view_socialmedialink'):
        add('social_links', 'Social Links', n('social_links'),
            'fa-globe', 'blue',
            url('community:admin_social_link_list', '/community/admin/social-links/'),
            'Connected profiles')
    if can('community.view_nametsdocument'):
        add('documents', 'Documents', n('documents'),
            'fa-file-lines', 'red',
            url('community:admin_document_list', '/community/admin/documents/'),
            'Library files')
    if can('business.view_transaction'):
        add('transactions', 'Transactions', n('transactions'),
            'fa-coins', 'green',
            url('business:admin_transaction_list', '/business/admin/transactions/'),
            'Payments')
    if can('business.view_shoporder'):
        add('pending_orders', 'Pending Orders', n('pending_orders'),
            'fa-cart-shopping', 'orange',
            url('business:admin_shop_order_list', '/business/admin/shop-orders/') + '?status=pending',
            'Shop')
    if can('business.view_equipmentborrow'):
        add('overdue_equipment', 'Overdue Equipment', n('overdue_equipment'),
            'fa-clock', 'red',
            url('business:admin_equipment_borrow_list', '/business/admin/equipment-borrows/') + '?status=overdue',
            'Needs return')
    if can('business.view_booking'):
        add('pending_bookings', 'Pending Bookings', n('pending_bookings'),
            'fa-ticket', 'purple',
            url('business:admin_booking_list', '/business/admin/bookings/') + '?status=pending',
            'Requests')
    if can('business.view_freeclaim'):
        add('pending_claims', 'Pending Claims', n('pending_claims'),
            'fa-gift', 'teal',
            url('business:admin_free_claim_list', '/business/admin/free-claims/') + '?status=pending',
            'Giveaways')
    if can('academics.view_course'):
        add('courses', 'Courses', n('courses'),
            'fa-book-quran', 'green',
            url('academics:admin_course_list', '/academics/admin/courses/'),
            'Active courses')
    if can('academics.view_tutor'):
        add('tutors', 'Tutors', n('tutors'),
            'fa-chalkboard-user', 'purple',
            url('academics:admin_tutor_list', '/academics/admin/tutors/'),
            'Teaching staff')
    if can('academics.view_session'):
        add('upcoming_sessions', 'Upcoming Sessions', n('upcoming_sessions'),
            'fa-calendar-days', 'blue',
            url('academics:admin_session_list', '/academics/admin/sessions/'),
            'Scheduled')
    if can('academics.view_islamiyyaregistration'):
        add('islamiyya_pending', 'Islamiyya Pending', n('islamiyya_pending'),
            'fa-hourglass-half', 'orange',
            url('academics:admin_islamiyya_verification_queue', '/academics/admin/islamiyya/queue/'),
            'Verification queue')
        add('islamiyya_paid', 'Islamiyya Paid', n('islamiyya_paid'),
            'fa-mosque', 'teal',
            url('academics:admin_islamiyya_registration_list', '/academics/admin/islamiyya/') + '?status=paid',
            'Confirmed')
    if can('academics.view_userresourcesubmission'):
        add('pending_resources', 'Pending Resources', n('pending_resources'),
            'fa-inbox', 'red',
            url('academics:admin_resource_list', '/academics/admin/resources/') + '?status=pending',
            'Review queue')
    if can('academics.view_tutorevaluation'):
        add('tutor_evaluations', 'Tutor Evaluations', n('tutor_evaluations'),
            'fa-star', 'gold',
            url('academics:admin_tutor_evaluation_list', '/academics/admin/tutor-evaluations/'),
            'Feedback')
    if can('academics.view_competitionresult'):
        add('competition_results', 'Competition Results', n('competition_results'),
            'fa-trophy', 'pink',
            url('academics:admin_competition_list', '/academics/admin/competition/'),
            'Published')
    if can('academics.view_cbtcourse'):
        add('cbt_courses', 'CBT Courses', n('cbt_courses'),
            'fa-book', 'teal',
            url('academics:admin_cbt_course_list', '/academics/admin/cbt/courses/'),
            'Active courses')
    if can('academics.view_questionbank'):
        cbt = QuestionBank.objects.aggregate(
            total=Count('id', filter=Q(is_active=True)),
            low=Count('id', filter=Q(
                is_active=True,
                times_answered__gte=5,
                times_correct__lt=F('times_answered') * 0.4,
            )),
            attempts=Sum('times_answered'),
        )
        add('cbt_questions', 'CBT Questions',
            cbt['total'] or 0,
            'fa-circle-question', 'blue',
            url('academics:admin_question_list', '/academics/admin/cbt/questions/'),
            'Question bank')
        add('cbt_low_quality', 'CBT Qs — Needs Review',
            cbt['low'] or 0,
            'fa-magnifying-glass-chart', 'red',
            url('academics:admin_question_list', '/academics/admin/cbt/questions/') + '?quality=low',
            'Low accuracy')
        add('cbt_attempts', 'CBT Total Attempts',
            cbt['attempts'] or 0,
            'fa-brain', 'purple',
            url('academics:admin_cbt_dashboard', '/academics/admin/cbt/'),
            'Attempts')
    if can('governance.view_task'):
        need_open = 'open_tasks' not in skip_keys
        need_overdue = 'overdue_tasks' not in skip_keys
        if need_open or need_overdue:
            agg = GovTask.for_user(user, include_office=True).aggregate(
                open=Count('id', filter=Q(status__in=['pending', 'in_progress'])),
                overdue=Count('id', filter=Q(
                    status__in=['pending', 'in_progress'],
                    deadline__lt=now, deadline__isnull=False)),
            )
            if need_open:
                add('open_tasks', 'My Open Tasks', agg['open'] or 0,
                    'fa-circle-check', 'blue',
                    url('governance:task_list', '/governance/tasks/') + '?assignee=me',
                    'Assigned to you')
            if need_overdue:
                add('overdue_tasks', 'My Overdue Tasks', agg['overdue'] or 0,
                    'fa-clock', 'red',
                    url('governance:task_list', '/governance/tasks/') + '?overdue=1',
                    'Past deadline')
    if can('governance.view_proposal'):
        active = list(Proposal.objects.filter(status='voting'))
        add('active_proposals', 'Active Proposals', len(active),
            'fa-square-poll-vertical', 'green',
            url('governance:proposal_list', '/governance/proposals/') + '?status=voting',
            'Open voting')
        add('awaiting_vote', 'Awaiting My Vote',
            sum(1 for p in active if p.user_can_vote(user)),
            'fa-hourglass-half', 'gold',
            url('governance:proposal_list', '/governance/proposals/') + '?pending_vote=1',
            'Your ballot')
    if can('governance.view_nominationintake'):
        add('pending_nominations', 'Pending Nominations', n('pending_nominations'),
            'fa-user-check', 'orange',
            url('governance:nomination_list', '/governance/nominations/') + '?status=pending',
            'Nominations')
    if can('lostfound.view_item'):
        add('lost_items', 'Lost Items', n('lost_items'),
            'fa-magnifying-glass', 'blue',
            url('lostfound:admin_item_list', '/lostfound/admin/'),
            'Reported lost')
    return cards

# ============================================================
#  HELPER: Office-wide task aggregation
# ============================================================
# "Office tasks" = any governance Task that touches this office, either:
#   • assigned_office == this office, OR
#   • assigned_to is an active member of this office
# ============================================================

def _office_member_ids(office):
    if not office:
        return []
    return list(
        OfficeAssignment.objects.filter(
            office=office, is_active=True, user__is_active=True
        ).values_list('user_id', flat=True)
    )


def _get_office_task_stats(office, member_ids=None, user=None):
    """Return counts of tasks related to this office in one aggregate query."""
    empty = {'total': 0, 'open': 0, 'overdue': 0, 'completed': 0, 'cancelled': 0}
    if not office:
        return empty

    from governance.models import Task
    from governance.visibility import visible_qs

    if member_ids is None:
        member_ids = _office_member_ids(office)

    qs = Task.objects.filter(
        Q(assigned_office=office) | Q(assigned_to_id__in=member_ids)
    )
    if user is not None:
        qs = visible_qs(user, qs)
    now = timezone.now()
    agg = qs.aggregate(
        total=Count('id'),
        open=Count('id', filter=Q(status__in=['pending', 'in_progress'])),
        overdue=Count('id', filter=Q(
            status__in=['pending', 'in_progress'],
            deadline__lt=now, deadline__isnull=False,
        )),
        completed=Count('id', filter=Q(status='completed')),
        cancelled=Count('id', filter=Q(status='cancelled')),
    )
    return {key: int(agg.get(key) or 0) for key in empty}


def _get_office_tasks(office, limit=15, member_ids=None, user=None):
    """Return the most relevant tasks for this office (active first)."""
    if not office:
        return []

    from governance.models import Task
    from governance.visibility import visible_qs

    if member_ids is None:
        member_ids = _office_member_ids(office)

    qs = Task.objects.filter(
        Q(assigned_office=office) | Q(assigned_to_id__in=member_ids)
    )
    if user is not None:
        qs = visible_qs(user, qs)
    return list(
        qs.select_related('assigned_to', 'assigned_office', 'assigned_by')
        .order_by('status', 'deadline', '-priority', '-created_at')[:limit]
    )





# ============================================================
#  RENDER OFFICE DASHBOARD (Helper)
# ============================================================

# ============================================================
#  EXECUTIVE HOME OVERVIEW — strictly permission-scoped
# ============================================================

HOME_NOTIFICATION_ICONS = {
    'announcement': 'fa-bullhorn',
    'event': 'fa-calendar-days',
    'membership': 'fa-user-plus',
    'tutor_app': 'fa-chalkboard-user',
    'islamiyya': 'fa-book-quran',
    'lostfound': 'fa-magnifying-glass',
    'qa': 'fa-circle-question',
    'gallery': 'fa-images',
    'general': 'fa-circle-info',
    'message': 'fa-comment-dots',
    'task': 'fa-list-check',
    'proposal': 'fa-square-poll-vertical',
    'vote': 'fa-check-to-slot',
    'nomination': 'fa-award',
    'oath': 'fa-handshake',
    'handover': 'fa-graduation-cap',
    'governance': 'fa-landmark',
    'shop_order': 'fa-bag-shopping',
    'booking': 'fa-ticket',
    'free_claim': 'fa-gift',
    'form_purchase': 'fa-file-invoice',
    'equipment': 'fa-screwdriver-wrench',
    'cbt': 'fa-brain',
    'resource': 'fa-folder-open',
}

HOME_PAYMENT_TONES = {
    'pending': 'gold', 'paid': 'green', 'refunded': 'red', 'waived': 'blue',
}
HOME_TUTORIAL_TONES = {
    'enrolled': 'blue', 'completed': 'green', 'cancelled': 'gray',
}
HOME_ISLAM_TONES = {
    'active': 'green', 'completed': 'blue', 'paused': 'gold',
}

HOME_FALLBACK_VISUALS = (
    ('/static/images/hero/desktop/Welcome_to_NAMETS_1789562990.webp',
     'Welcome to NAMETS', 'A community built on knowledge, worship and service.', 'Community'),
    ('/static/images/hero/desktop/246f21d4a5144172870fb3587b57dc11.webp',
     'Learning together', 'Tutorials, Islamiyya and Islam Center programmes.', 'Learning'),
    ('/static/images/hero/desktop/607cc7b849df49528a4bb8622f8ca2e4.webp',
     'Moments at NAMETS', 'Programmes, events and gatherings across the association.', 'Highlights'),
)


def _home_can(user, permission):
    """True when a user holds a permission directly, via a group, or via an
    active office. Superusers always pass. Keeps the home dashboard aligned
    with the API/workspace permission rules.

    Results (and the user's active-office permission set) are memoised on the
    request's user instance so the many dashboard checks cost at most one
    office-permission query instead of one existence query per permission.
    """
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    if getattr(user, 'is_superuser', False):
        return True
    cache = getattr(user, '_home_can_cache', None)
    if cache is None:
        cache = {}
        try:
            user._home_can_cache = cache
        except Exception:
            cache = None
    if cache is not None and permission in cache:
        return cache[permission]
    result = False
    try:
        if user.has_perm(permission):
            result = True
    except Exception:
        pass
    if not result:
        try:
            app_label, codename = permission.split('.', 1)
        except (ValueError, AttributeError):
            app_label = codename = None
        if app_label is not None:
            office_perms = getattr(user, '_home_office_perms_cache', None)
            if office_perms is None:
                office_perms = set()
                try:
                    rows = (OfficeAssignment.objects.filter(
                        user=user, is_active=True,
                        office__permissions__isnull=False,
                    ).values_list(
                        'office__permissions__content_type__app_label',
                        'office__permissions__codename',
                    ).distinct())
                    office_perms = {f'{app}.{code}' for app, code in rows}
                except Exception:
                    office_perms = set()
                try:
                    user._home_office_perms_cache = office_perms
                except Exception:
                    pass
            result = f'{app_label}.{codename}' in office_perms
    if cache is not None:
        cache[permission] = result
    return result


def _active_office_assignments(request):
    """Return (and memoise per request) the user's active office assignments."""
    cached = getattr(request, '_active_office_assignments_cache', None)
    if cached is not None:
        return cached
    try:
        cached = list(
            request.user.office_assignments.filter(is_active=True)
            .select_related('office'))
    except Exception:
        cached = []
    try:
        request._active_office_assignments_cache = cached
    except Exception:
        pass
    try:
        request.user.active_office_assignments = cached
    except Exception:
        pass
    return cached


def _home_url(name, *args, default='#'):
    try:
        return reverse(name, args=args) if args else reverse(name)
    except Exception:
        return default


def _home_display_name(user):
    if not user:
        return 'Member'
    return (user.get_full_name() or '').strip() or user.email or 'Member'


def _home_initials(user):
    name = _home_display_name(user)
    parts = [p for p in name.replace('@', ' ').split() if p]
    if not parts:
        return '?'
    return ''.join(p[0].upper() for p in parts[:2])


def _home_image_url(field, width=520):
    """Resolve a Cloudinary/ImageField URL, preferring committed local static
    copies when present (keeps proof/demo media working offline).

    Cloudinary uploads are resized to the compact visual-card width so the
    dashboard grid does not download full-resolution gallery photos.
    """
    name = getattr(field, 'name', '') or getattr(field, 'public_id', '') or ''
    if not name and field:
        try:
            candidate = str(field)
            if candidate and not candidate.startswith(('http://', 'https://')):
                name = candidate
        except Exception:
            name = ''
    if name:
        if name.startswith('/static/'):
            return name
        base = os.path.basename(name)
        base_names = [base]
        try:
            fmt = getattr(field, 'format', None)
            if fmt and '.' not in base:
                base_names.append(f'{base}.{fmt}')
        except Exception:
            pass
        for sub in ('hero/desktop', 'hero/mobile', 'gallery', 'events', 'announcements', 'profiles'):
            for candidate_base in base_names:
                candidate = os.path.join(settings.BASE_DIR, 'static', 'images', *sub.split('/'), candidate_base)
                if os.path.exists(candidate):
                    return f'/static/images/{sub}/{candidate_base}'
    try:
        from core.media import field_media_url
        return field_media_url(field, width=width)
    except Exception:
        return ''


def _home_ago(value):
    if not value:
        return ''
    try:
        return f"{timesince(value).split(',')[0]} ago"
    except Exception:
        return ''


def _build_home_overview(request, office=None, assignment=None):
    """Assemble the executive home context. Every queried model and link is
    gated by a Django/office permission (or superuser); notification, message,
    task and learning previews are always scoped to ``request.user`` unless an
    admin permission explicitly grants organisation-wide visibility."""
    from django.contrib.auth import get_user_model
    User = get_user_model()

    user = request.user
    now = timezone.now()
    overview = {}

    # ------------------------------------------------------------------ profile
    offices = [
        a.display_label or a.office.name
        for a in _active_office_assignments(request)
    ]
    primary_office = None
    if assignment is not None:
        primary_office = assignment.display_label or assignment.office.name
    elif office is not None:
        primary_office = office.name
    missing_profile = []
    for field, label in (
        ('department', 'Department'), ('level', 'Level'), ('gender', 'Gender'),
        ('matric_number', 'Matric number'), ('phone_number', 'Phone'),
    ):
        if not getattr(user, field, None):
            missing_profile.append(label)
    avatar_url = ''
    pic = getattr(user, 'profile_picture', None)
    if pic and getattr(pic, 'name', ''):
        try:
            from core.media import field_media_url
            avatar_url = field_media_url(pic, width=160)
        except Exception:
            avatar_url = ''
    overview['profile'] = {
        'name': _home_display_name(user),
        'initials': _home_initials(user),
        'email': user.email,
        'avatar_url': avatar_url,
        'kind_label': user.get_kind_display() if hasattr(user, 'get_kind_display') else 'Member',
        'primary_office': primary_office,
        'offices': offices,
        'department': user.department.name if getattr(user, 'department', None) else '',
        'level': getattr(user, 'level', '') or '',
        'matric_number': getattr(user, 'matric_number', '') or '',
        'phone_number': getattr(user, 'phone_number', '') or '',
        'completion': getattr(user, 'profile_completion_percentage', 0) or 0,
        'missing': missing_profile,
        'joined_label': user.date_joined.strftime('%b %Y') if getattr(user, 'date_joined', None) else '',
        'is_superuser': bool(getattr(user, 'is_superuser', False)),
        'profile_url': _home_url('accounts:profile_update', default='/accounts/profile/'),
        'settings_url': _home_url('dashboards:settings', default='/dashboard/settings/'),
    }

    # ---------------------------------------------------------- capability flags
    can_view_users = _home_can(user, 'accounts.view_user') or _home_can(user, 'ict.view_user')
    can_view_announcements = _home_can(user, 'communications.view_announcement')
    can_view_events = _home_can(user, 'events.view_event')
    can_view_gallery = _home_can(user, 'gallery.view_gallery')
    can_view_tutorial_enrollments = _home_can(user, 'academics.view_tutorialenrollment')
    can_view_islamiyya = _home_can(user, 'academics.view_islamiyyaregistration')
    can_view_islam_learners = any(_home_can(user, p) for p in (
        'islamcenter.view_enrollment', 'islamcenter.change_islammodule',
        'islamcenter.change_islamunit',
    ))
    can_view_lessons = any(_home_can(user, p) for p in (
        'islamcenter.view_islamunit', 'islamcenter.change_islamunit',
        'islamcenter.change_islammodule',
    ))
    can_use_memos = False
    memo_counts = {}
    try:
        from memos.services import can_use_memos as _memos_allowed, memo_counts as _memo_counts
        can_use_memos = bool(_memos_allowed(user))
        if can_use_memos:
            memo_counts = _memo_counts(user) or {}
    except Exception:
        can_use_memos = False

    # -------------------------------------------------- notifications (own only)
    notif_base = Notification.objects.filter(recipient=user)
    # Fetch the preview rows and annotate the unread total via a correlated
    # aggregate so the dashboard does not need a second COUNT round trip.
    unread_sq = (notif_base.filter(is_read=False)
                 .values('recipient_id').annotate(c=Count('pk')).values('c')[:1])
    notif_rows = list(
        notif_base.annotate(_unread_total=Subquery(unread_sq))
        .order_by('-created_at')[:5])
    unread_notifications = int(getattr(notif_rows[0], '_unread_total', 0) or 0) if notif_rows else 0
    try:
        from api.api import _notification_link
    except Exception:
        _notification_link = None
    notifications_preview = []
    for n in notif_rows:
        try:
            link = _notification_link(n) if _notification_link else (n.admin_link or _home_url('dashboards:notifications'))
        except Exception:
            link = _home_url('dashboards:notifications', default='/dashboard/notifications/')
        notifications_preview.append({
            'id': n.pk,
            'title': n.title,
            'message': n.message or '',
            'link': link or _home_url('dashboards:notifications', default='/dashboard/notifications/'),
            'is_read': n.is_read,
            'icon': HOME_NOTIFICATION_ICONS.get(n.notification_type, 'fa-bell'),
            'tone': n.color_class or 'gray',
            'time_label': _home_ago(n.created_at),
        })

    # ----------------------------------------------------- messages (own threads)
    messages_preview = []
    unread_messages = 0
    try:
        from messaging.models import Conversation, Message
        from messaging.api import (
            _serialize_thread, _unread_map, _threads_with_relations,
            _latest_messages,
        )
        last_msg_id = Subquery(
            Message.objects.filter(conversation_id=OuterRef('pk'))
            .order_by('-created_at', '-id').values('id')[:1])
        conversations = list(
            _threads_with_relations(
                Conversation.objects.filter(participants__user=user).distinct()
                .annotate(last_msg_id=last_msg_id)
                .order_by('-last_message_at', '-updated_at', '-pk'))[:6]
        )
        unread_map = _unread_map(user)
        unread_messages = sum(unread_map.values())
        last_map = _latest_messages(conversations)
        for conv in conversations:
            members = list(conv.participants.all())
            last = last_map.get(getattr(conv, 'last_msg_id', None))
            serialized = _serialize_thread(
                conv, user, members=members, last=last,
                unread=unread_map.get(conv.pk, 0))
            last_data = serialized.get('last_message') or {}
            title = serialized.get('title') or 'Conversation'
            parts = [p for p in title.replace('@', ' ').split() if p]
            initials = ''.join(p[0].upper() for p in parts[:2]) or '?'
            preview_body = last_data.get('body') or 'No messages yet.'
            preview_body = ' '.join(preview_body.split()).replace('📎', '').strip() or 'Attachment'
            messages_preview.append({
                'id': conv.pk,
                'title': title,
                'subtitle': serialized.get('subtitle') or '',
                'initials': initials,
                'preview': preview_body[:110] + ('…' if len(preview_body) > 110 else ''),
                'sender_name': last_data.get('sender_name') or '',
                'time_label': _home_ago(conv.last_message_at or conv.updated_at),
                'unread_count': serialized.get('unread_count') or 0,
                'has_attachments': bool(last_data.get('has_attachments')),
                'url': f"{_home_url('dashboards:messages', default='/dashboard/messages/')}?thread={conv.pk}",
            })
    except Exception:
        unread_messages = 0

    # ---------------------------------------------------------- tasks (own/office)
    task_counts = {'pending': 0, 'in_progress': 0, 'completed': 0, 'cancelled': 0}
    my_open_tasks = 0
    my_overdue_tasks = 0
    try:
        from governance.models import Task
        my_tasks_qs = Task.for_user(user, include_office=True)
        counts = my_tasks_qs.aggregate(
            pending=Count('id', filter=Q(status='pending')),
            in_progress=Count('id', filter=Q(status='in_progress')),
            completed=Count('id', filter=Q(status='completed')),
            cancelled=Count('id', filter=Q(status='cancelled')),
            overdue=Count('id', filter=Q(
                status__in=['pending', 'in_progress'],
                deadline__lt=now, deadline__isnull=False,
            )),
        )
        overdue = int(counts.pop('overdue', 0) or 0)
        task_counts.update({k: int(v or 0) for k, v in counts.items()})
        my_open_tasks = task_counts['pending'] + task_counts['in_progress']
        my_overdue_tasks = overdue
    except Exception:
        my_tasks_qs = None

    # ------------------------------------------------- batched stat aggregates
    stat_counts = {}
    if can_view_users:
        ua = User.objects.filter(is_active=True).aggregate(
            total=Count('id'),
            student=Count('id', filter=Q(kind='student')),
            exco=Count('id', filter=Q(kind='exco')),
            tutor=Count('id', filter=Q(kind='tutor')),
            alumni=Count('id', filter=Q(kind='alumni')),
        )
        stat_counts['users_total'] = int(ua['total'] or 0)
        stat_counts['users_by_kind'] = [
            int(ua[k] or 0) for k in ('student', 'exco', 'tutor', 'alumni')]
    if can_view_tutorial_enrollments:
        ta = TutorialEnrollment.objects.aggregate(
            total=Count('id'),
            enrolled=Count('id', filter=Q(status='enrolled')),
            completed=Count('id', filter=Q(status='completed')),
            cancelled=Count('id', filter=Q(status='cancelled')),
        )
        stat_counts['tutorial_total'] = int(ta['total'] or 0)
        stat_counts['tutorial_status'] = [
            int(ta[k] or 0) for k in ('enrolled', 'completed', 'cancelled')]
    if can_view_islamiyya:
        ia = IslamiyyaRegistration.objects.aggregate(
            total=Count('id'),
            pending=Count('id', filter=Q(payment_status='pending')),
            paid=Count('id', filter=Q(payment_status='paid')),
        )
        stat_counts['islamiyya_total'] = int(ia['total'] or 0)
        stat_counts['islamiyya_pending'] = int(ia['pending'] or 0)
        stat_counts['islamiyya_paid'] = int(ia['paid'] or 0)
    if can_view_islam_learners:
        try:
            from islamcenter.models import Enrollment
            ea = Enrollment.objects.aggregate(
                learners=Count('user_id', distinct=True),
                active=Count('id', filter=Q(status='active')),
                completed=Count('id', filter=Q(status='completed')),
            )
            stat_counts['islam_learners'] = int(ea['learners'] or 0)
            stat_counts['islam_status'] = [
                int(ea['active'] or 0), int(ea['completed'] or 0)]
        except Exception:
            stat_counts['islam_learners'] = 0
            stat_counts['islam_status'] = [0, 0]
    simple_specs = {}
    if _home_can(user, 'community.view_tutorapplication'):
        simple_specs['tutor_apps_pending'] = TutorApplication.objects.filter(
            is_processed=False)
    if _home_can(user, 'community.view_membershipapplication'):
        simple_specs['membership_apps_pending'] = MembershipApplication.objects.filter(
            is_processed=False)
    if can_view_announcements:
        simple_specs['announcements_total'] = Announcement.objects.filter(
            is_active=True)
    if can_view_gallery:
        simple_specs['galleries_total'] = Gallery.objects.all()
    if can_view_lessons:
        try:
            from islamcenter.models import LearningPath
            simple_specs['learning_paths_published'] = LearningPath.objects.filter(
                is_published=True)
        except Exception:
            pass
    stat_counts.update(_batch_queryset_counts(simple_specs))
    if can_view_events:
        eva = Event.objects.filter(is_active=True).aggregate(
            total=Count('id'),
            upcoming=Count('id', filter=Q(start_datetime__gte=now)),
        )
        stat_counts['events_total'] = int(eva['total'] or 0)
        stat_counts['events_upcoming'] = int(eva['upcoming'] or 0)

    # -------------------------------------------------------------- stats cards
    stats_cards = [
        {'key': 'unread_notifications', 'label': 'Unread alerts', 'value': unread_notifications, 'icon': 'fa-bell',
         'tone': 'gold', 'url': _home_url('dashboards:notifications', default='/dashboard/notifications/'),
         'hint': 'Notifications'},
        {'key': 'unread_messages', 'label': 'Unread messages', 'value': unread_messages, 'icon': 'fa-comment-dots',
         'tone': 'blue', 'url': _home_url('dashboards:messages', default='/dashboard/messages/'),
         'hint': 'Conversations'},
        {'key': 'open_tasks', 'label': 'My open tasks', 'value': my_open_tasks, 'icon': 'fa-list-check',
         'tone': 'green', 'url': _home_url('dashboards:tasks', default='/dashboard/tasks/'),
         'hint': 'Tasks desk'},
        {'key': 'overdue_tasks', 'label': 'Overdue tasks', 'value': my_overdue_tasks, 'icon': 'fa-clock',
         'tone': 'red' if my_overdue_tasks else 'gray',
         'url': _home_url('dashboards:tasks', default='/dashboard/tasks/'),
         'hint': 'Needs attention'},
    ]
    if can_use_memos:
        stats_cards.append({
            'key': 'memos_approve', 'label': 'Memos to approve', 'value': memo_counts.get('approvals_pending', 0),
            'icon': 'fa-file-signature', 'tone': 'purple',
            'url': _home_url('dashboards:memos', default='/dashboard/memos/'), 'hint': 'Memos',
        })
    if can_view_users:
        stats_cards.append({
            'key': 'users', 'label': 'Users', 'value': stat_counts.get('users_total', 0),
            'icon': 'fa-users', 'tone': 'purple',
            'url': _home_url('ict:user_list', default='/ict/users/'), 'hint': 'All accounts',
        })
    if can_view_tutorial_enrollments:
        stats_cards.append({
            'key': 'tutorial_enrollments', 'label': 'Tutorial enrollments', 'value': stat_counts.get('tutorial_total', 0),
            'icon': 'fa-graduation-cap', 'tone': 'green',
            'url': _home_url('academics:admin_course_list', default='/academics/admin/courses/'),
            'hint': 'All learners',
        })
    if can_view_islamiyya:
        stats_cards.append({
            'key': 'islamiyya_total', 'label': 'Islamiyya registrations', 'value': stat_counts.get('islamiyya_total', 0),
            'icon': 'fa-book-quran', 'tone': 'orange',
            'url': _home_url('academics:admin_islamiyya_registration_list', default='/academics/admin/islamiyya/'),
            'hint': 'Registrations',
        })
    if can_view_islam_learners:
        stats_cards.append({
            'key': 'islam_learners', 'label': 'Islam Center learners', 'value': stat_counts.get('islam_learners', 0),
            'icon': 'fa-mosque', 'tone': 'teal',
            'url': _home_url('dashboards:islam_studio', default='/dashboard/islam-studio/'),
            'hint': 'Enrolled paths',
        })
    if can_view_announcements:
        stats_cards.append({
            'key': 'announcements', 'label': 'Announcements', 'value': stat_counts.get('announcements_total', 0),
            'icon': 'fa-bullhorn', 'tone': 'blue',
            'url': _home_url('communications:announcement_admin_list', default='/communications/admin/announcements/'),
            'hint': 'Active notices',
        })
    if can_view_events:
        stats_cards.append({
            'key': 'upcoming_events', 'label': 'Upcoming events', 'value': stat_counts.get('events_upcoming', 0),
            'icon': 'fa-calendar-days', 'tone': 'orange',
            'url': _home_url('events:event_admin_list', default='/events/admin/'),
            'hint': 'On the calendar',
        })
    if can_view_gallery:
        stats_cards.append({
            'key': 'galleries', 'label': 'Galleries', 'value': stat_counts.get('galleries_total', 0),
            'icon': 'fa-images', 'tone': 'teal',
            'url': _home_url('gallery:admin_gallery_list', default='/gallery/admin/'),
            'hint': 'Photo albums',
        })
    # Fold in every permission-gated stat from the former lower KPI/Quick
    # Stats grids, skipping anything already represented above.
    seen_keys = {card.get('key') for card in stats_cards}
    for card in _get_legacy_stat_cards(
            user, skip_keys=seen_keys, counts=stat_counts):
        if card.get('key') in seen_keys:
            continue
        stats_cards.append(card)
        seen_keys.add(card.get('key'))
    overview['stats_cards'] = stats_cards

    # ------------------------------------------------------------------- charts
    charts = [{
        'key': 'my_tasks',
        'title': 'My tasks',
        'subtitle': 'Assigned to you or your office',
        'type': 'bar',
        'labels': ['Pending', 'In progress', 'Completed', 'Cancelled'],
        'data': [task_counts['pending'], task_counts['in_progress'],
                 task_counts['completed'], task_counts['cancelled']],
    }]
    if can_view_users:
        charts.append({
            'key': 'members',
            'title': 'Members by kind',
            'subtitle': 'Active accounts across NAMETS',
            'type': 'doughnut',
            'labels': ['Students', 'Executives', 'Tutors', 'Alumni'],
            'data': stat_counts.get('users_by_kind', [0, 0, 0, 0]),
        })
    app_labels, app_data = [], []
    if _home_can(user, 'community.view_tutorapplication'):
        app_labels.append('Tutor apps')
        app_data.append(stat_counts.get('tutor_apps_pending', 0))
    if _home_can(user, 'community.view_membershipapplication'):
        app_labels.append('Membership')
        app_data.append(stat_counts.get('membership_apps_pending', 0))
    if can_view_islamiyya:
        app_labels.append('Islamiyya')
        app_data.append(stat_counts.get('islamiyya_pending', 0))
    if app_labels:
        charts.append({
            'key': 'applications',
            'title': 'Applications awaiting review',
            'subtitle': 'Pending tutor, membership and Islamiyya registrations',
            'type': 'bar',
            'labels': app_labels,
            'data': app_data,
        })
    learn_labels, learn_data = [], []
    if can_view_tutorial_enrollments:
        learn_labels += ['Tutorial · Enrolled', 'Tutorial · Completed', 'Tutorial · Cancelled']
        learn_data += stat_counts.get('tutorial_status', [0, 0, 0])
    if can_view_islamiyya:
        learn_labels += ['Islamiyya · Pending', 'Islamiyya · Paid']
        learn_data += [
            stat_counts.get('islamiyya_pending', 0),
            stat_counts.get('islamiyya_paid', 0),
        ]
    if can_view_islam_learners:
        learn_labels += ['Islam Center · Active', 'Islam Center · Completed']
        learn_data += stat_counts.get('islam_status', [0, 0])
    if learn_labels:
        charts.append({
            'key': 'learning',
            'title': 'Learning registrations',
            'subtitle': 'Tutorial, Islamiyya and Islam Center progress',
            'type': 'bar',
            'horizontal': True,
            'labels': learn_labels,
            'data': learn_data,
        })
    if can_view_lessons:
        try:
            from islamcenter.models import IslamUnit
            ua = IslamUnit.objects.aggregate(
                published=Count('id', filter=Q(is_published=True)),
                draft=Count('id', filter=Q(is_published=False)),
            )
            charts.append({
                'key': 'lessons',
                'title': 'Islam Center library',
                'subtitle': 'Published lessons and learning paths',
                'type': 'bar',
                'labels': ['Published lessons', 'Draft lessons', 'Learning paths'],
                'data': [
                    int(ua['published'] or 0),
                    int(ua['draft'] or 0),
                    stat_counts.get('learning_paths_published', 0),
                ],
            })
        except Exception:
            pass
    overview['charts'] = charts

    # ------------------------------------------------------------------ visuals
    visuals = []
    seen_urls = set()
    visual_sources = set()

    def add_visual(title, subtitle, url, link, tag, tone):
        if not url or url in seen_urls or len(visuals) >= 6:
            return
        seen_urls.add(url)
        visuals.append({
            'title': title or 'NAMETS', 'subtitle': subtitle or '',
            'image': url, 'link': link or '#', 'tag': tag, 'tone': tone,
        })

    if can_view_gallery:
        try:
            from gallery.selectors import gallery_category, gallery_category_label
            # One photo per gallery category/series — albums in the same
            # category are skipped so the grid never repeats a group.
            seen_categories = set()
            seen_galleries = set()
            galleries = list(
                Gallery.objects.order_by('-date', '-created_at')
                .only('pk', 'title', 'description', 'category', 'date', 'cover_image')[:40])
            # Only albums without a cover need their first photo fetched; pull
            # those first images in one query instead of prefetching every
            # image of all 40 galleries.
            missing_cover = [g.pk for g in galleries if not _home_image_url(g.cover_image)]
            first_images = {}
            if missing_cover:
                from gallery.models import GalleryImage
                for img in (GalleryImage.objects.filter(gallery_id__in=missing_cover)
                            .order_by('gallery_id', 'order', 'id')
                            .only('gallery_id', 'image')):
                    first_images.setdefault(img.gallery_id, img)
            for gal in galleries:
                if len(visuals) >= 3:
                    break
                category = gallery_category(gal)
                if category in seen_categories or gal.pk in seen_galleries:
                    continue
                url = _home_image_url(gal.cover_image)
                if not url:
                    img = first_images.get(gal.pk)
                    if img is not None:
                        url = _home_image_url(img.image)
                if not url:
                    continue
                seen_categories.add(category)
                seen_galleries.add(gal.pk)
                visual_sources.add('gallery')
                add_visual(
                    gal.title, gallery_category_label(gal) + ' · Gallery',
                    url, _home_url('gallery:detail', gal.pk, default='/gallery/'),
                    'Gallery · ' + gallery_category_label(gal), 'teal')
        except Exception:
            pass
    event_visual_pool = []
    event_visual_loaded = False
    if can_view_events:
        try:
            event_visual_pool = list(
                Event.objects.filter(is_active=True, start_datetime__gte=now)
                .order_by('start_datetime')[:8])
            event_visual_loaded = True
            for ev in event_visual_pool:
                url = _home_image_url(ev.image)
                if url:
                    visual_sources.add('events')
                    add_visual(ev.title, ev.location or 'Upcoming event', url,
                               _home_url('events:detail', ev.slug, default='/events/'),
                               'Event', 'blue')
        except Exception:
            event_visual_pool = []
            pass
    announcement_pool = []
    if can_view_announcements:
        try:
            announcement_pool = list(
                Announcement.objects.filter(is_active=True)
                .filter(Q(expire_at__isnull=True) | Q(expire_at__gte=now))
                .order_by('-publish_at')[:8]
            )
            for ann in announcement_pool:
                url = _home_image_url(ann.image)
                if url:
                    visual_sources.add('announcements')
                    add_visual(ann.title, 'Announcement', url,
                               _home_url('communications:announcement_detail', ann.slug, default='/announcements/'),
                               'Announcement', 'gold')
        except Exception:
            announcement_pool = []
    if len(visuals) < 6:
        try:
            from core.models import HeroSlide
            for slide in HeroSlide.active()[:6]:
                url = slide.desktop_url
                link = ''
                if getattr(slide, 'primary_button_url', ''):
                    link = slide.primary_button_url
                elif getattr(slide, 'secondary_button_url', ''):
                    link = slide.secondary_button_url
                add_visual(
                    slide.title or 'NAMETS Community',
                    slide.subtitle or 'Knowledge, worship and service together.',
                    url, link if link else '/', 'Featured', 'green',
                )
        except Exception:
            pass
    for url, title, subtitle, tag in HOME_FALLBACK_VISUALS:
        if len(visuals) >= 6:
            break
        add_visual(title, subtitle, url, '/', tag, 'green')
    overview['visuals'] = visuals
    overview['visuals_personalised'] = bool(visual_sources)

    # ------------------------------------------------------- notifications/messages
    overview['notifications'] = notifications_preview
    overview['unread_notifications'] = unread_notifications
    overview['message_previews'] = messages_preview
    overview['unread_messages'] = unread_messages

    # ------------------------------------------------------------------ learning
    learning_rows = []
    try:
        if can_view_tutorial_enrollments:
            t_rows = (TutorialEnrollment.objects.select_related('user', 'course')
                      .only('status', 'created_at', 'user__first_name', 'user__last_name',
                            'user__email', 'course__name')
                      .order_by('-created_at')[:28])
        else:
            t_rows = (TutorialEnrollment.objects.select_related('user', 'course')
                      .only('status', 'created_at', 'user__first_name', 'user__last_name',
                            'user__email', 'course__name')
                      .filter(user=user).order_by('-created_at')[:10])
        for e in t_rows:
            learning_rows.append({
                'kind': 'Tutorial', 'icon': 'fa-graduation-cap', 'tone': 'green',
                'name': _home_display_name(e.user) if can_view_tutorial_enrollments else _home_display_name(user),
                'detail': e.course.name if getattr(e, 'course', None) else 'Tutorial course',
                'status': e.get_status_display(),
                'status_tone': HOME_TUTORIAL_TONES.get(e.status, 'gray'),
                'date_label': e.created_at.strftime('%b %d, %Y') if e.created_at else '',
                'sort': e.created_at.timestamp() if e.created_at else 0,
                'url': _home_url('academics:admin_course_list', default='/academics/admin/courses/')
                       if can_view_tutorial_enrollments else _home_url('academics:tutorial_list', default='/academics/tutorials/'),
            })
        islamiyya_fields = ('name', 'email', 'level', 'payment_status', 'submitted_at')
        if can_view_islamiyya:
            i_rows = (IslamiyyaRegistration.objects.only(*islamiyya_fields)
                      .order_by('-submitted_at')[:28])
        else:
            i_rows = (IslamiyyaRegistration.objects.only(*islamiyya_fields)
                      .filter(email__iexact=user.email).order_by('-submitted_at')[:10])
        for reg in i_rows:
            learning_rows.append({
                'kind': 'Islamiyya', 'icon': 'fa-book-quran', 'tone': 'orange',
                'name': reg.name,
                'detail': reg.get_level_display() if hasattr(reg, 'get_level_display') else (reg.level or 'Islamiyya'),
                'status': reg.get_payment_status_display(),
                'status_tone': HOME_PAYMENT_TONES.get(reg.payment_status, 'gray'),
                'date_label': reg.submitted_at.strftime('%b %d, %Y') if reg.submitted_at else '',
                'sort': reg.submitted_at.timestamp() if reg.submitted_at else 0,
                'url': _home_url('academics:admin_islamiyya_registration_list', default='/academics/admin/islamiyya/')
                       if can_view_islamiyya else _home_url('academics:islamia_list', default='/academics/islamiyya/'),
            })
        from islamcenter.models import Enrollment
        if can_view_islam_learners:
            enr_rows = (Enrollment.objects.select_related('user', 'path')
                        .only('status', 'started_at', 'user__first_name', 'user__last_name',
                              'user__email', 'path__title')
                        .order_by('-started_at')[:28])
        else:
            enr_rows = (Enrollment.objects.select_related('user', 'path')
                        .only('status', 'started_at', 'user__first_name', 'user__last_name',
                              'user__email', 'path__title')
                        .filter(user=user).order_by('-started_at')[:10])
        for enr in enr_rows:
            learning_rows.append({
                'kind': 'Islam Center', 'icon': 'fa-mosque', 'tone': 'teal',
                'name': _home_display_name(enr.user) if can_view_islam_learners else _home_display_name(user),
                'detail': enr.path.title if getattr(enr, 'path', None) else 'Learning path',
                'status': enr.get_status_display(),
                'status_tone': HOME_ISLAM_TONES.get(enr.status, 'gray'),
                'date_label': enr.started_at.strftime('%b %d, %Y') if enr.started_at else '',
                'sort': enr.started_at.timestamp() if enr.started_at else 0,
                'url': _home_url('dashboards:islam_studio', default='/dashboard/islam-studio/')
                       if can_view_islam_learners else '/app/islam/',
            })
    except Exception:
        pass
    learning_rows.sort(key=lambda r: r.get('sort') or 0, reverse=True)
    learning_admin = bool(can_view_tutorial_enrollments or can_view_islamiyya or can_view_islam_learners)
    learning_full = bool(can_view_tutorial_enrollments and can_view_islamiyya and can_view_islam_learners)
    learning_scope = ('Across all members' if learning_full
                      else 'Permitted records' if learning_admin
                      else 'Your registrations')
    learning_chips = []
    if can_view_tutorial_enrollments:
        learning_chips.append({'label': 'Tutorial enrollments', 'value': stat_counts.get('tutorial_total', 0)})
    if can_view_islamiyya:
        learning_chips.append({'label': 'Islamiyya registrations', 'value': stat_counts.get('islamiyya_total', 0)})
    if can_view_islam_learners:
        learning_chips.append({
            'label': 'Islam Center learners',
            'value': stat_counts.get('islam_learners', 0),
        })
    if not learning_admin:
        own_counts = {}
        for row in learning_rows:
            own_counts[row['kind']] = own_counts.get(row['kind'], 0) + 1
        for label, key in (('Tutorial', 'Tutorial'), ('Islamiyya', 'Islamiyya'), ('Islam Center', 'Islam Center')):
            if key in own_counts:
                learning_chips.append({'label': label, 'value': own_counts[key]})
    overview['learning'] = {
        'visible': learning_admin or bool(learning_rows),
        'admin': learning_admin,
        'scope_label': learning_scope,
        'rows': learning_rows[:7],
        'chips': learning_chips,
        'total_rows': len(learning_rows),
        'islam_studio_url': _home_url('dashboards:islam_studio', default='/dashboard/islam-studio/')
        if can_view_islam_learners else '/app/islam/',
    }

    # --------------------------------------------------- events & announcements
    upcoming_events = []
    if can_view_events:
        if event_visual_loaded:
            upcoming_events = event_visual_pool[:4]
        else:
            try:
                upcoming_events = list(
                    Event.objects.filter(is_active=True, start_datetime__gte=now)
                    .order_by('start_datetime')[:4]
                )
            except Exception:
                upcoming_events = []
    recent_announcements = list(announcement_pool[:4]) if can_view_announcements else []
    overview['upcoming_events'] = upcoming_events
    overview['recent_announcements'] = recent_announcements
    overview['can_view_announcements'] = can_view_announcements
    overview['can_view_events'] = can_view_events

    # --------------------------------------------------------- recent activity
    can_view_activity = bool(
        getattr(user, 'is_superuser', False)
        or _home_can(user, 'governance.view_auditlog')
        or _home_can(user, 'namets_notifications.view_activitylog')
    )
    recent_activity = []
    if can_view_activity:
        try:
            from namets_notifications.models import ActivityLog
            recent_activity = list(ActivityLog.objects.select_related('user').order_by('-timestamp')[:6])
        except Exception:
            recent_activity = []
    overview['can_view_activity'] = can_view_activity
    overview['recent_activity'] = recent_activity

    # ------------------------------------------------------------- exported urls
    overview['urls'] = {
        'notifications': _home_url('dashboards:notifications', default='/dashboard/notifications/'),
        'messages': _home_url('dashboards:messages', default='/dashboard/messages/'),
        'tasks': _home_url('dashboards:tasks', default='/dashboard/tasks/'),
        'memos': _home_url('dashboards:memos', default='/dashboard/memos/'),
    }
    return overview


def _render_office_dashboard(request, assignment):
    """Helper function to render the actual dashboard."""
    office = assignment.office
    user = request.user

    permission_codenames = {
        f"{p.content_type.app_label}.{p.codename}"
        for p in assignment.office.permissions.all()
    }

    greeting_title = assignment.display_label or assignment.office.name

    manageable_offices = [
        o for o in Office.objects.exclude(pk=assignment.office.pk)
        if assignment.office.can_manage(o)
    ]
    can_manage_permissions = len(manageable_offices) > 0

    widgets = widgets_for_permissions(permission_codenames)

    # --- Office-wide task aggregation ---
    member_ids = _office_member_ids(office)
    office_task_stats = _get_office_task_stats(office, member_ids=member_ids, user=user)
    office_tasks = _get_office_tasks(office, limit=15, member_ids=member_ids, user=user)

    overview = _build_home_overview(request, office=office, assignment=assignment)

    context = {
        'assignment': assignment,
        'all_assignments': _active_office_assignments(request),
        'greeting_title': greeting_title,
        'widgets': widgets,
        'can_manage_permissions': can_manage_permissions,
        'office': office,
        'office_task_stats': office_task_stats,
        'office_tasks': office_tasks,
    }
    context.update(overview)
    return render(request, 'dashboards/office_dashboard.html', context)


# ============================================================
#  MAIN DASHBOARD VIEW
# ============================================================

@login_required
def dashboard(request):
    if getattr(request.user, 'is_alumni', False):
        return redirect('dashboards:alumni_dashboard')

    assignments = _active_office_assignments(request)

    if not assignments:
        permission_codenames = {
            f"{p.content_type.app_label}.{p.codename}"
            for p in request.user.user_permissions.select_related('content_type')
        }
        widgets = widgets_for_permissions(permission_codenames)
        overview = _build_home_overview(request)
        context = {
            'assignment': None,
            'all_assignments': [],
            'greeting_title': None,
            'widgets': widgets,
            'can_manage_permissions': False,
            'office': None,
        }
        context.update(overview)
        return render(request, 'dashboards/office_dashboard.html', context)

    active_office_id = request.session.get('active_office_id')
    if len(assignments) == 1:
        assignment = assignments[0]
        if request.session.get('active_office_id') != assignment.office_id:
            request.session['active_office_id'] = assignment.office_id
        return _render_office_dashboard(request, assignment)

    if active_office_id:
        try:
            target_office_id = int(active_office_id)
        except (TypeError, ValueError):
            target_office_id = None
        assignment = next(
            (a for a in assignments if a.office_id == target_office_id), None)
        if assignment:
            return _render_office_dashboard(request, assignment)
        else:
            del request.session['active_office_id']

    kpi_stats = _get_kpi_stats(request.user)
    return render(request, 'dashboards/choose_office.html', {
        'assignments': assignments,
        'kpi_stats': kpi_stats,
    })


# ============================================================
#  SWITCH OFFICE
# ============================================================

@login_required
def switch_office(request, assignment_id):
    assignment = get_object_or_404(request.user.office_assignments, id=assignment_id, is_active=True)
    request.session['active_office_id'] = assignment.office_id
    return redirect('dashboards:dashboard')


# ============================================================
#  MANAGE PERMISSIONS
# ============================================================

@login_required
def manage_permissions(request):
    my_assignment = request.user.office_assignments.filter(is_active=True).first()
    if not my_assignment:
        messages.error(request, "You don't hold an office.")
        return redirect('dashboards:dashboard')

    my_office = my_assignment.office
    manageable_offices = [
        o for o in Office.objects.exclude(pk=my_office.pk)
        if my_office.can_manage(o)
    ]

    if request.method == 'POST':
        target_assignment = get_object_or_404(
            OfficeAssignment, id=request.POST['assignment_id'], is_active=True
        )
        if not my_office.can_manage(target_assignment.office):
            messages.error(request, "You don't have permission to manage that office.")
            return redirect('dashboards:manage_permissions')

        allowed_ids = set(my_office.permissions.values_list('id', flat=True))
        requested_ids = set(int(pid) for pid in request.POST.getlist('permissions'))
        to_grant = requested_ids & allowed_ids

        current_perms = set(target_assignment.user.user_permissions.values_list('id', flat=True))
        new_perms = (current_perms - allowed_ids) | to_grant
        target_assignment.user.user_permissions.set(Permission.objects.filter(id__in=new_perms))

        messages.success(request, f"Updated permissions for {target_assignment.user.get_full_name()}.")
        return redirect('dashboards:manage_permissions')

    target_assignments = OfficeAssignment.objects.filter(
        office__in=manageable_offices, is_active=True
    ).select_related('user', 'office')

    return render(request, 'dashboards/manage_permissions.html', {
        'my_office': my_office,
        'available_permissions': my_office.permissions.all(),
        'target_assignments': target_assignments,
    })


# ============================================================
#  REASSIGN OFFICE (Staff only)
# ============================================================

def can_reassign_offices(user):
    """S-05: staff status alone is not enough to move people between offices.

    Allowed when the user is a superuser, holds the permission directly
    (or via a group), or holds an active office whose permission set
    includes `accounts.change_officeassignment`.
    """
    if user.is_superuser:
        return True
    if user.has_perm('accounts.change_officeassignment'):
        return True
    return user.office_assignments.filter(
        is_active=True,
        office__permissions__codename='change_officeassignment',
        office__permissions__content_type__app_label='accounts',
    ).exists()


@staff_member_required
def reassign_office(request):
    if not can_reassign_offices(request.user):
        messages.error(request, "Permission denied.")
        return redirect('dashboards:dashboard')

    if request.method == 'POST':
        old_assignment = get_object_or_404(OfficeAssignment, id=request.POST['assignment_id'], is_active=True)
        new_office = get_object_or_404(Office, id=request.POST['new_office_id'])

        old_assignment.is_active = False
        old_assignment.save(update_fields=['is_active'])

        OfficeAssignment.objects.create(
            user=old_assignment.user,
            office=new_office,
            display_label=request.POST.get('display_label', ''),
        )
        messages.success(
            request,
            f"{old_assignment.user.get_full_name()} moved from {old_assignment.office.name} to {new_office.name}."
        )
        return redirect('dashboards:reassign_office')

    active_assignments = OfficeAssignment.objects.filter(is_active=True).select_related('user', 'office')
    offices = Office.objects.all()
    return render(request, 'dashboards/reassign_office.html', {
        'active_assignments': active_assignments,
        'offices': offices,
    })


# ============================================================
#  OFFICE DIRECTORY
# ============================================================

def office_directory(request):
    from django.db.models import Prefetch
    offices = (Office.objects.all().order_by('name').prefetch_related(Prefetch(
        'officeassignment_set',
        queryset=OfficeAssignment.objects.filter(is_active=True)
        .select_related('user', 'office'),
        to_attr='active_assignments_list',
    )))
    return render(request, 'dashboards/offices_directory.html', {'offices': offices})


# ============================================================
#  ACTIVITY LOG
# ============================================================

@login_required
def activity_log(request):
    from namets_notifications.models import ActivityLog

    logs = ActivityLog.objects.select_related('user').order_by('-timestamp')

    user_id = request.GET.get('user')
    if user_id:
        logs = logs.filter(user_id=user_id)

    action = request.GET.get('action')
    if action:
        logs = logs.filter(action=action)

    paginator = Paginator(logs, 50)
    page_number = request.GET.get('page')
    page_obj = paginator.get_page(page_number)

    users = User.objects.filter(is_active=True).order_by('username')

    return render(request, 'dashboards/activity_log.html', {
        'page_obj': page_obj,
        'users': users,
        'selected_user': user_id,
        'selected_action': action,
    })


# ============================================================
#  NOTIFICATIONS INBOX (system alerts — unchanged)
# ============================================================

@login_required
def inbox(request):
    """The notification inbox — shows system-generated notifications (bell)."""
    filter_type = request.GET.get("type", "all")
    qs = Notification.objects.filter(recipient=request.user)
    if filter_type != "all":
        qs = qs.filter(notification_type=filter_type)
    qs = qs.order_by('-created_at')
    return render(request, 'dashboards/inbox.html', {
        'notifications': qs[:100],
        'unread_count': Notification.objects.filter(recipient=request.user, is_read=False).count(),
        'notification_types': Notification.Type.choices,
        'current_filter': filter_type,
    })


@require_POST
@login_required
def inbox_mark_read(request, pk):
    notif = get_object_or_404(Notification, pk=pk, recipient=request.user)
    notif.mark_read()
    return redirect(request.POST.get("next", "dashboards:inbox"))


@require_POST
@login_required
def inbox_mark_all_read(request):
    Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
    return redirect('dashboards:inbox')


@login_required
def unread_count_api(request):
    """Bell icon count — notifications only."""
    count = Notification.objects.filter(recipient=request.user, is_read=False).count()
    return JsonResponse({'count': count})


# ============================================================
# ALUMNI DASHBOARD
# ============================================================

@login_required
def alumni_dashboard(request):
    """Dedicated alumni home page."""
    if not request.user.is_alumni:
        messages.info(request, "This area is for alumni only.")
        return redirect('dashboards:dashboard')

    profile = None
    try:
        profile = request.user.graduation_profile
    except Exception:
        profile = None

    from django.contrib.auth import get_user_model
    AuthUser = get_user_model()

    total_alumni = AuthUser.objects.filter(is_alumni=True, is_active=True).count()
    total_active_exco = AuthUser.objects.filter(
        is_alumni=False,
        is_active=True,
        office_assignments__is_active=True,
    ).distinct().count()

    current_year = timezone.now().year
    this_year_alumni = AuthUser.objects.filter(
        is_alumni=True,
        year_of_graduation=current_year,
    ).count()

    recent_alumni = AuthUser.objects.filter(
        is_alumni=True, is_active=True,
    ).exclude(pk=request.user.pk).order_by(
        '-year_of_graduation', 'first_name'
    )[:8]

    session_docs = []
    session_docs_count = 0
    try:
        from governance.models import SessionDocument
        session_docs = SessionDocument.objects.filter(
            is_published=True
        ).order_by('-session_year', 'order', '-uploaded_at')[:4]
        session_docs_count = SessionDocument.objects.filter(
            is_published=True
        ).count()
    except Exception:
        pass

    recent_proposals = []
    try:
        from governance.models import Proposal
        recent_proposals = Proposal.objects.filter(
            status__in=['passed', 'rejected', 'voting']
        ).order_by('-created_at')[:5]
    except Exception:
        pass

    return render(request, 'dashboards/alumni_dashboard.html', {
        'profile': profile,
        'total_alumni': total_alumni,
        'total_active_exco': total_active_exco,
        'this_year_alumni': this_year_alumni,
        'recent_alumni': recent_alumni,
        'session_docs': session_docs,
        'session_docs_count': session_docs_count,
        'recent_proposals': recent_proposals,
    })


@login_required
def alumni_directory(request):
    """Searchable contact directory."""
    is_alumni = getattr(request.user, 'is_alumni', False)
    has_active_office = request.user.office_assignments.filter(is_active=True).exists()

    if not (is_alumni or has_active_office or request.user.is_superuser):
        messages.error(request, "Directory access requires membership.")
        return redirect('dashboards:dashboard')

    from django.contrib.auth import get_user_model
    AuthUser = get_user_model()

    qs = (AuthUser.objects.filter(is_active=True)
          .select_related('department')
          .prefetch_related('office_assignments__office')
          .order_by('first_name', 'last_name'))

    q = request.GET.get('q', '').strip()
    filter_type = request.GET.get('type', '')
    dept_filter = request.GET.get('dept', '')

    if q:
        qs = qs.filter(
            Q(first_name__icontains=q)
            | Q(last_name__icontains=q)
            | Q(middle_name__icontains=q)
            | Q(email__icontains=q)
            | Q(phone_number__icontains=q)
        )

    if filter_type == 'alumni':
        qs = qs.filter(is_alumni=True)
    elif filter_type == 'exco':
        qs = qs.filter(
            is_alumni=False,
            office_assignments__is_active=True,
        ).distinct()

    if dept_filter:
        qs = qs.filter(department_id=dept_filter)

    page = Paginator(qs, 40).get_page(request.GET.get('page'))

    departments = Department.objects.all().order_by('name')

    people_stats = AuthUser.objects.filter(is_active=True).aggregate(
        total=Count('id'),
        alumni=Count('id', filter=Q(is_alumni=True)),
    )
    total_people = people_stats['total'] or 0
    alumni_count = people_stats['alumni'] or 0
    exco_count = AuthUser.objects.filter(
        is_alumni=False, is_active=True,
        office_assignments__is_active=True,
    ).distinct().count()

    return render(request, 'dashboards/alumni_directory.html', {
        'users': page,
        'page_obj': page,
        'is_paginated': page.has_other_pages(),
        'q': q,
        'filter_type': filter_type,
        'dept_filter': dept_filter,
        'departments': departments,
        'total_people': total_people,
        'alumni_count': alumni_count,
        'exco_count': exco_count,
    })


# ============================================================
# MESSAGING (user-to-user — new section)
# ============================================================
# Separate from Notifications. The bell shows notifications.
# The envelope icon shows messages. Clean separation.

def _user_can_pin_message(user):
    """Wakeel, ICT, staff, superuser can pin messages."""
    if not user.is_authenticated:
        return False
    if user.is_superuser or user.is_staff:
        return True
    return (
        user.office_assignments.filter(
            is_active=True, office__name__icontains='wakeel'
        ).exists()
        or user.office_assignments.filter(
            is_active=True, office__name__icontains='ict'
        ).exists()
    )


def _message_counts(user):
    return {
        'unread_count': MessageRecipient.objects.filter(
            user=user, is_read=False, is_deleted=False
        ).count(),
        'total_count': MessageRecipient.objects.filter(
            user=user, is_deleted=False
        ).count(),
        'sent_count': Message.objects.filter(sender=user).count(),
    }


@login_required
def messages_inbox(request):
    """Received messages (user-to-user)."""
    qs = MessageRecipient.objects.filter(
        user=request.user,
        is_deleted=False,
    ).select_related('message', 'message__sender').order_by(
        '-message__is_pinned', '-message__sent_at'
    )

    filter_type = request.GET.get('filter', 'all').strip()
    q = request.GET.get('q', '').strip()

    if filter_type == 'unread':
        qs = qs.filter(is_read=False)
    elif filter_type == 'pinned':
        qs = qs.filter(message__is_pinned=True)

    if q:
        qs = qs.filter(
            Q(message__subject__icontains=q)
            | Q(message__body__icontains=q)
            | Q(message__sender__first_name__icontains=q)
            | Q(message__sender__last_name__icontains=q)
            | Q(message__sender__email__icontains=q)
        )

    page = Paginator(qs, 25).get_page(request.GET.get('page'))

    return render(request, 'dashboards/messages.html', {
        'inbox_messages': page,
        'page_obj': page,
        'is_paginated': page.has_other_pages(),
        'filter_type': filter_type,
        'q': q,
        'tab': 'inbox',
        **_message_counts(request.user),
    })


@login_required
def messages_sent(request):
    """Messages the current user has sent."""
    qs = Message.objects.filter(sender=request.user).order_by('-sent_at')

    q = request.GET.get('q', '').strip()
    if q:
        qs = qs.filter(
            Q(subject__icontains=q)
            | Q(body__icontains=q)
            | Q(target_label__icontains=q)
        )

    page = Paginator(qs, 25).get_page(request.GET.get('page'))

    return render(request, 'dashboards/messages_sent.html', {
        'sent_messages': page,
        'page_obj': page,
        'is_paginated': page.has_other_pages(),
        'q': q,
        'tab': 'sent',
        **_message_counts(request.user),
    })


@login_required
def message_detail(request, pk):
    """View a single message."""
    msg = get_object_or_404(
        Message.objects.select_related('sender').prefetch_related('recipients'),
        pk=pk,
    )

    is_sender = (msg.sender_id == request.user.id)
    recipient = None

    if not is_sender:
        recipient = msg.recipients.filter(
            user=request.user, is_deleted=False
        ).first()
        if not recipient:
            messages.error(request, "You don't have access to this message.")
            return redirect('dashboards:messages')

        if not recipient.is_read:
            recipient.is_read = True
            recipient.read_at = timezone.now()
            recipient.save(update_fields=['is_read', 'read_at'])

    return render(request, 'dashboards/message_detail.html', {
        'message': msg,
        'recipient': recipient,
        'is_sender': is_sender,
        'can_pin': _user_can_pin_message(request.user),
        **_message_counts(request.user),
    })


@login_required
def message_compose(request):
    """Compose a new message."""
    if request.method == 'POST':
        subject = (request.POST.get('subject') or '').strip()
        body = (request.POST.get('body') or '').strip()
        target_type = (request.POST.get('target_type') or 'current').strip()

        errors = []
        if not subject:
            errors.append("Subject is required.")
        if not body:
            errors.append("Message body is required.")
        if target_type not in dict(Message.TARGET_CHOICES):
            errors.append("Invalid target.")

        recipients_qs = User.objects.none()
        target_label = ''

        if target_type == 'direct':
            user_ids = request.POST.getlist('user_ids')
            if not user_ids:
                errors.append("Please select at least one person.")
            else:
                recipients_qs = User.objects.filter(pk__in=user_ids, is_active=True)
                n = recipients_qs.count()
                target_label = f"{n} selected {'person' if n == 1 else 'people'}"
        elif target_type == 'offices':
            office_ids = request.POST.getlist('office_ids')
            if not office_ids:
                errors.append("Please select at least one office.")
            else:
                offices = list(Office.objects.filter(pk__in=office_ids).values_list('name', flat=True))
                target_label = ', '.join(offices)[:200]
                recipients_qs = User.objects.filter(
                    office_assignments__office_id__in=office_ids,
                    office_assignments__is_active=True,
                    is_active=True,
                ).distinct()
        elif target_type == 'current':
            recipients_qs = User.objects.filter(is_alumni=False, is_active=True)
            target_label = 'All current members'
        elif target_type == 'alumni':
            recipients_qs = User.objects.filter(is_alumni=True, is_active=True)
            target_label = 'All alumni'
        elif target_type == 'everyone':
            recipients_qs = User.objects.filter(is_active=True)
            target_label = 'Everyone'

        recipients_qs = recipients_qs.exclude(pk=request.user.pk)

        if not errors and not recipients_qs.exists():
            errors.append("No recipients matched your selection.")

        if errors:
            for e in errors:
                messages.error(request, e)
        else:
            with transaction.atomic():
                new_msg = Message.objects.create(
                    sender=request.user,
                    subject=subject,
                    body=body,
                    target_type=target_type,
                    target_label=target_label,
                )
                MessageRecipient.objects.bulk_create([
                    MessageRecipient(message=new_msg, user=u)
                    for u in recipients_qs
                ])
            n = new_msg.recipients.count()
            messages.success(
                request,
                f"✅ Message sent to {n} {'person' if n == 1 else 'people'}."
            )
            return redirect('dashboards:messages_sent')

    # --- GET ---
    prefill_to = (request.GET.get('to') or '').strip()
    prefill_subject = (request.GET.get('subject') or '').strip()
    prefill_body = (request.GET.get('body') or '').strip()

    preselected_user_ids = []
    if prefill_to.isdigit():
        preselected_user_ids.append(int(prefill_to))

    default_target = 'direct' if preselected_user_ids else 'current'

    all_users = User.objects.filter(is_active=True).order_by(
        'first_name', 'last_name', 'email'
    )
    all_offices = Office.objects.all().order_by('name')

    return render(request, 'dashboards/message_compose.html', {
        'all_users': all_users,
        'all_offices': all_offices,
        'preselected_user_ids': preselected_user_ids,
        'prefill_subject': prefill_subject,
        'prefill_body': prefill_body,
        'default_target': default_target,
        'target_choices': Message.TARGET_CHOICES,
        **_message_counts(request.user),
    })


@login_required
@require_POST
def message_delete(request, pk):
    """Delete a message (sender hard-deletes; recipient soft-deletes)."""
    msg = get_object_or_404(Message, pk=pk)

    if msg.sender_id == request.user.id:
        msg.delete()
        messages.success(request, "Message deleted.")
        return redirect('dashboards:messages_sent')

    rec = msg.recipients.filter(user=request.user, is_deleted=False).first()
    if not rec:
        messages.error(request, "You don't have access to this message.")
        return redirect('dashboards:messages')

    rec.is_deleted = True
    rec.save(update_fields=['is_deleted'])
    messages.success(request, "Message removed from your inbox.")
    return redirect('dashboards:messages')


@login_required
@require_POST
def message_toggle_pin(request, pk):
    """Pin/unpin a message (admins only)."""
    if not _user_can_pin_message(request.user):
        messages.error(request, "Only admins can pin messages.")
        return redirect('dashboards:messages')

    msg = get_object_or_404(Message, pk=pk)
    msg.is_pinned = not msg.is_pinned
    msg.save(update_fields=['is_pinned'])

    messages.success(request, "📌 Message pinned." if msg.is_pinned else "Message unpinned.")
    return redirect('dashboards:message_detail', pk=msg.pk)


@login_required
def messages_unread_api(request):
    """JSON endpoint for the topbar envelope icon."""
    count = MessageRecipient.objects.filter(
        user=request.user, is_read=False, is_deleted=False
    ).count()
    return JsonResponse({'count': count})
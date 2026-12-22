from datetime import timedelta
from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.urls import reverse
from django.test import TestCase
from django.utils import timezone

from academics.models import (
    Course,
    IslamiyyaRegistration,
    TutorialEnrollment,
)
from accounts.models import Office, OfficeAssignment
from communications.models import Announcement
from dashboards.views import (
    _build_home_overview,
    _home_can,
    _home_image_url,
)
from events.models import Event
from gallery.models import Gallery, GalleryImage
from islamcenter.models import (
    Enrollment,
    IslamModule,
    IslamUnit,
    LearningPath,
)
from messaging.models import (
    Conversation,
    ConversationParticipant,
    Message,
    MessageAttachment,
)
from namets_notifications.models import ActivityLog, Notification

User = get_user_model()


def get_perm(app_label, codename):
    return Permission.objects.get(
        content_type__app_label=app_label, codename=codename
    )


class HomeOverviewTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.now = timezone.now()

        cls.admin = User.objects.create_superuser(
            email='admin@namets.test', password='TestPass123!',
            first_name='Amina', last_name='Admin',
        )
        cls.bello = User.objects.create_user(
            email='bello@namets.test', password='TestPass123!',
            first_name='Bello', last_name='Musa',
            department=None, level='300', matric_number='IS/2023/018',
            phone_number='+2348032223344', gender='male',
        )
        cls.zainab = User.objects.create_user(
            email='zainab@namets.test', password='TestPass123!',
            first_name='Zainab', last_name='Sani',
            level='200', matric_number='MC/2024/007',
            phone_number='+2348033334455', gender='female',
        )
        cls.kabir = User.objects.create_user(
            email='kabir@namets.test', password='TestPass123!',
            first_name='Kabir', last_name='Ibrahim',
            level='100', matric_number='LAW/2025/002',
            phone_number='+2348036667788', gender='male',
        )

        # ---------------- office + permissions ----------------
        cls.office = Office.objects.create(name='Academics Office')
        cls.office.permissions.add(
            get_perm('academics', 'view_tutorialenrollment'),
            get_perm('communications', 'view_announcement'),
        )
        cls.kabir_assignment = OfficeAssignment.objects.create(
            user=cls.kabir, office=cls.office, is_active=True,
            display_label='Academics Secretary',
        )

        # ---------------- content ----------------
        cls.announcement = Announcement.objects.create(
            title='Ramadan Ta’aleem Programme',
            slug='ramadan-taaleem-programme',
            content='Join us nightly.',
            category='ramadan',
            publish_at=cls.now - timedelta(hours=3),
            created_by=cls.admin,
        )
        cls.announcement_2 = Announcement.objects.create(
            title='General Congress Notice',
            slug='general-congress-notice',
            content='All members invited.',
            category='general',
            publish_at=cls.now - timedelta(days=1),
            created_by=cls.admin,
        )
        cls.event = Event.objects.create(
            title='Annual Ta’aleem Convention',
            slug='annual-taaleem-convention',
            start_datetime=cls.now + timedelta(days=5),
            end_datetime=cls.now + timedelta(days=6),
            location='Main Auditorium',
        )
        cls.gallery = Gallery.objects.create(
            title='Islamiyya Graduation 2026',
            date=cls.now.date(),
        )
        GalleryImage.objects.create(
            gallery=cls.gallery, caption='Graduates receiving certificates',
        )

        # ---------------- learning ----------------
        cls.tutorial_course = Course.objects.create(
            name='Web Development Fundamentals',
            slug='web-development-fundamentals',
            description='HTML, CSS and JS.',
            course_type='tutorial',
        )
        TutorialEnrollment.objects.create(
            user=cls.bello, course=cls.tutorial_course, status='enrolled',
        )
        TutorialEnrollment.objects.create(
            user=cls.zainab, course=cls.tutorial_course, status='completed',
        )

        cls.reg_bello = IslamiyyaRegistration.objects.create(
            name='Bello Musa', registration_number='REG-BELLO',
            email='bello@namets.test', phone='+2348032223344',
            level='beginner', payment_status='pending', gender='M',
        )
        cls.reg_zainab = IslamiyyaRegistration.objects.create(
            name='Zainab Sani', registration_number='REG-ZAINAB',
            email='zainab@namets.test', phone='+2348033334455',
            level='advanced', payment_status='paid', gender='F',
        )

        cls.module = IslamModule.objects.create(
            slug='quran-foundations', title='Quran Foundations',
            kind='quran', published_at=cls.now - timedelta(days=10),
        )
        cls.unit = IslamUnit.objects.create(
            module=cls.module, slug='revelation', title='The Revelation',
            is_published=True, published_at=cls.now - timedelta(days=5),
        )
        cls.draft_unit = IslamUnit.objects.create(
            module=cls.module, slug='draft', title='Draft Unit',
            is_published=False,
        )
        cls.path = LearningPath.objects.create(
            slug='foundations-of-deen', title='Foundations of Deen',
            is_published=True,
        )
        Enrollment.objects.create(user=cls.bello, path=cls.path, status='active')
        Enrollment.objects.create(user=cls.zainab, path=cls.path, status='completed')

        # ---------------- inbox ----------------
        cls.bello_notification = Notification.objects.create(
            recipient=cls.bello, notification_type='islamiyya',
            title='Islamiyya registration received',
            message='Your registration is pending payment verification.',
            is_read=False,
            created_at=cls.now - timedelta(hours=2),
        )
        cls.zainab_notification = Notification.objects.create(
            recipient=cls.zainab, notification_type='event',
            title='Private Zainab Alert',
            message='Only for Zainab.',
            created_at=cls.now - timedelta(hours=1),
        )

        cls.conversation = Conversation.objects.create(
            kind=Conversation.KIND_DIRECT, subject='',
            last_message_at=cls.now - timedelta(minutes=30),
        )
        ConversationParticipant.objects.create(
            conversation=cls.conversation, user=cls.bello,
        )
        ConversationParticipant.objects.create(
            conversation=cls.conversation, user=cls.zainab,
        )
        cls.message = Message.objects.create(
            conversation=cls.conversation, sender=cls.zainab,
            body='Assalamu Alaikum Bello 📎',
            created_at=cls.now - timedelta(minutes=30),
        )
        cls.other_conversation = Conversation.objects.create(
            kind=Conversation.KIND_DIRECT, subject='',
            last_message_at=cls.now - timedelta(minutes=45),
        )
        ConversationParticipant.objects.create(
            conversation=cls.other_conversation, user=cls.admin,
        )
        ConversationParticipant.objects.create(
            conversation=cls.other_conversation, user=cls.zainab,
        )
        Message.objects.create(
            conversation=cls.other_conversation, sender=cls.admin,
            body='Private admin thread',
            created_at=cls.now - timedelta(minutes=45),
        )

        # ---------------- audit ----------------
        cls.activity = ActivityLog.objects.create(
            user=cls.admin, action='created', model_name='Announcement',
            object_repr='Ramadan Ta’aleem Programme',
            timestamp=cls.now - timedelta(minutes=10),
        )

    def overview_for(self, user):
        request = SimpleNamespace(user=user)
        return _build_home_overview(request)

    def stat_labels(self, overview):
        return [c['label'] for c in overview['stats_cards']]

    def test_superuser_sees_full_overview_but_still_scoped_charts(self):
        overview = self.overview_for(self.admin)
        labels = self.stat_labels(overview)
        for label in (
            'Unread alerts', 'Unread messages', 'My open tasks',
            'Overdue tasks', 'Users', 'Tutorial enrollments',
            'Islamiyya registrations', 'Islam Center learners',
            'Announcements', 'Upcoming events', 'Galleries',
        ):
            self.assertIn(label, labels)
        chart_keys = [c['key'] for c in overview['charts']]
        self.assertEqual(
            chart_keys,
            ['my_tasks', 'members', 'applications', 'learning', 'lessons'],
        )
        self.assertEqual(overview['learning']['scope_label'], 'Across all members')
        names = {row['name'] for row in overview['learning']['rows']}
        self.assertIn('Bello Musa', names)
        self.assertIn('Zainab Sani', names)
        self.assertTrue(overview['can_view_announcements'])
        self.assertTrue(overview['can_view_events'])
        self.assertEqual(len(overview['recent_announcements']), 2)
        self.assertEqual(len(overview['upcoming_events']), 1)
        self.assertTrue(overview['can_view_activity'])
        self.assertTrue(overview['recent_activity'])

    def test_superuser_dashboard_renders_overview_and_chart_payload(self):
        self.client.force_login(self.admin)
        response = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(response.status_code, 200)
        html = response.content.decode('utf-8')
        self.assertIn('id="homeChartsData"', html)
        self.assertIn('homeChart-my_tasks', html)
        self.assertIn('homeChart-members', html)
        self.assertIn('Ramadan Ta’aleem Programme', html)
        self.assertIn('Zainab Sani', html)
        self.assertIn('Everything at NAMETS', html)

    def test_ordinary_member_only_sees_own_scoped_overview(self):
        overview = self.overview_for(self.bello)
        labels = self.stat_labels(overview)
        for restricted in (
            'Users', 'Tutorial enrollments', 'Islamiyya registrations',
            'Islam Center learners', 'Announcements', 'Upcoming events',
            'Galleries',
        ):
            self.assertNotIn(restricted, labels)
        self.assertEqual([c['key'] for c in overview['charts']], ['my_tasks'])

        learning = overview['learning']
        self.assertTrue(learning['visible'])
        self.assertFalse(learning['admin'])
        self.assertEqual(learning['scope_label'], 'Your registrations')
        self.assertTrue(learning['rows'])
        self.assertEqual({row['name'] for row in learning['rows']}, {'Bello Musa'})

        self.assertEqual(
            [n['title'] for n in overview['notifications']],
            ['Islamiyya registration received'],
        )
        self.assertEqual(overview['unread_notifications'], 1)
        self.assertEqual([m['id'] for m in overview['message_previews']], [self.conversation.pk])
        self.assertFalse(overview['can_view_announcements'])
        self.assertFalse(overview['can_view_events'])
        self.assertEqual(overview['recent_announcements'], [])
        self.assertEqual(overview['upcoming_events'], [])
        self.assertFalse(overview['can_view_activity'])
        self.assertEqual(overview['recent_activity'], [])

    def test_ordinary_member_dashboard_does_not_leak_other_members_or_admin_data(self):
        self.client.force_login(self.bello)
        response = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(response.status_code, 200)
        html = response.content.decode('utf-8')
        for forbidden in (
            'Kabir Ibrahim', 'kabir@namets.test',
            'Zainab Sani <', 'zainab@namets.test',
            'Private Zainab Alert', 'Private admin thread',
            'General Congress Notice', 'Annual Ta’aleem Convention',
            'Ramadan Ta’aleem Programme', 'general-congress-notice',
            'Members by kind', 'Applications awaiting review',
            'Islam Center library', 'Islam Center learners',
        ):
            self.assertNotIn(forbidden, html, f'leaked: {forbidden}')
        self.assertEqual(html.count('id="homeChart-'), 1)

    def test_office_permissions_grant_only_their_own_sections(self):
        overview = self.overview_for(self.kabir)
        labels = self.stat_labels(overview)
        self.assertIn('Tutorial enrollments', labels)
        self.assertIn('Announcements', labels)
        for restricted in (
            'Users', 'Islamiyya registrations', 'Islam Center learners',
            'Upcoming events', 'Galleries',
        ):
            self.assertNotIn(restricted, labels)

        chart_keys = [c['key'] for c in overview['charts']]
        self.assertEqual(chart_keys, ['my_tasks', 'learning'])
        self.assertEqual(
            overview['learning']['scope_label'], 'Permitted records'
        )
        names = {row['name'] for row in overview['learning']['rows']}
        self.assertIn('Bello Musa', names)
        self.assertIn('Zainab Sani', names)

        self.assertTrue(overview['can_view_announcements'])
        self.assertEqual(len(overview['recent_announcements']), 2)
        self.assertFalse(overview['can_view_events'])
        self.assertEqual(overview['upcoming_events'], [])
        self.assertFalse(overview['can_view_activity'])
        self.assertEqual(overview['recent_activity'], [])

    def test_inactive_office_assignment_does_not_grant_permissions(self):
        self.kabir_assignment.is_active = False
        self.kabir_assignment.save(update_fields=['is_active'])
        self.assertFalse(_home_can(self.kabir, 'academics.view_tutorialenrollment'))
        overview = self.overview_for(self.kabir)
        self.assertNotIn('Tutorial enrollments', self.stat_labels(overview))
        self.assertEqual(overview['learning']['rows'], [])
        self.assertEqual(overview['learning']['scope_label'], 'Your registrations')

    def test_direct_user_permission_grants_section_without_office(self):
        self.bello.user_permissions.add(get_perm('events', 'view_event'))
        self.bello.refresh_from_db()
        self.assertTrue(_home_can(self.bello, 'events.view_event'))
        overview = self.overview_for(self.bello)
        self.assertIn('Upcoming events', self.stat_labels(overview))
        self.assertTrue(overview['can_view_events'])
        self.assertEqual(len(overview['upcoming_events']), 1)
        self.assertNotIn('Users', self.stat_labels(overview))

    def test_activity_log_gated_by_audit_permission(self):
        self.assertFalse(self.overview_for(self.bello)['can_view_activity'])
        self.bello.user_permissions.add(
            get_perm('namets_notifications', 'view_activitylog')
        )
        self.bello = User.objects.get(pk=self.bello.pk)
        overview = self.overview_for(self.bello)
        self.assertTrue(overview['can_view_activity'])
        self.assertTrue(overview['recent_activity'])
        self.assertTrue(all(isinstance(a, ActivityLog) for a in overview['recent_activity']))

    def test_attachment_only_message_preview_has_no_emoji(self):
        attachment_conv = Conversation.objects.create(
            kind=Conversation.KIND_DIRECT, subject='',
            last_message_at=self.now,
        )
        ConversationParticipant.objects.create(
            conversation=attachment_conv, user=self.bello,
        )
        ConversationParticipant.objects.create(
            conversation=attachment_conv, user=self.kabir,
        )
        msg = Message.objects.create(
            conversation=attachment_conv, sender=self.kabir, body='',
        )
        MessageAttachment.objects.create(
            message=msg, uploaded_by=self.kabir, filename='file.pdf',
            content_type='application/pdf', size=3, data=b'pdf',
        )
        overview = self.overview_for(self.bello)
        row = next(m for m in overview['message_previews'] if m['id'] == attachment_conv.pk)
        self.assertEqual(row['preview'], 'Attachment')
        self.assertNotIn('📎', row['preview'])

    def test_home_image_url_prefers_local_static_copy(self):
        field = SimpleNamespace(
            name='gallery/607cc7b849df49528a4bb8622f8ca2e4',
            format='webp',
            url='https://res.cloudinary.com/demo/image/upload/gallery/x.webp',
        )
        self.assertEqual(
            _home_image_url(field),
            '/static/images/hero/desktop/607cc7b849df49528a4bb8622f8ca2e4.webp',
        )
        self.assertEqual(_home_image_url(None), '')
        self.assertEqual(_home_image_url('/static/images/hero/desktop/x.webp'),
                         '/static/images/hero/desktop/x.webp')

    def test_superuser_flag_always_passes_home_can(self):
        self.assertTrue(_home_can(self.admin, 'events.view_event'))
        self.assertTrue(_home_can(self.admin, 'anything.at_all'))
        self.assertFalse(_home_can(self.bello, 'events.view_event'))

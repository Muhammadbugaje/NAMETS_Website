"""Seed persistent public showcase content.

Idempotent: every row is looked up by a stable key and updated in place, so
re-running the command never duplicates content.  By default it only fills in
showcase content and never deletes or deactivates anything.  Pass
``--cleanup-junk`` to deactivate the obvious test rows that were left on the
production site (announcements, events, lost & found, QA and the test
gallery).

Usage::

    python manage.py seed_showcase --dry-run
    python manage.py seed_showcase
    python manage.py seed_showcase --cleanup-junk
"""
from __future__ import annotations

import io
import os
from datetime import datetime, time, timedelta
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone


GALLERY_FALLBACK_IDS = [
    'image/upload/v1774767826/gallery/yft5rvf109hcazrfcwwk.jpg',
    'image/upload/v1774767830/gallery/ho7kf60ampzuy8gmcf1k.jpg',
    'image/upload/v1774767833/gallery/zjioeqkzflqs9ul9cs6o.jpg',
    'image/upload/v1774767836/gallery/zhrjxvknp1lnxpnpd1i0.jpg',
    'image/upload/v1774767840/gallery/bw4st346qrw0s3cmuc8l.jpg',
    'image/upload/v1774767843/gallery/lwehh49z3f5ddmrbegul.jpg',
    'image/upload/v1774767847/gallery/guqiqg5fpmk42czduv0u.jpg',
    'image/upload/v1774767851/gallery/vkoupbkgm0drpeckryqb.jpg',
    'image/upload/v1774767855/gallery/ftvjdwitunwouwgcaycg.jpg',
    'image/upload/v1774767858/gallery/d1ojhvvbzweobx20kweb.jpg',
    'image/upload/v1774767861/gallery/fqhdzfnrlbj33loodrpv.jpg',
    'image/upload/v1774767864/gallery/onokortwubqeitmtugbs.jpg',
]

JUNK_ANNOUNCEMENT_TITLES = ('test', 'Gathering', 'Tesla', 'test34')
JUNK_EVENT_TITLES = ('Test Event', 'Test Even 2', 'Friendly tutor by Robot')
JUNK_LOSTFOUND_TITLES = ('CS50 Duck', 'Toy Phone', 'Tesla', 'Cake')
JUNK_QUESTION_TEXTS = (
    'question',
    'is Jega seriously dating IDK',
    'Is Halima around?',
    'ask',
    'Phase 5 test',
)
JUNK_GALLERY_TITLE = 'Test group'


def _local(year, month, day, hour=0, minute=0):
    return timezone.make_aware(
        datetime(year, month, day, hour, minute),
        timezone.get_current_timezone(),
    )


class Command(BaseCommand):
    help = 'Seed persistent showcase content (idempotent; use --dry-run first).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run', action='store_true',
            help='Run every step inside a rolled-back transaction and report changes.',
        )
        parser.add_argument(
            '--cleanup-junk', action='store_true',
            help='Deactivate obvious test rows (announcements, events, lost & found, QA, test gallery).',
        )

    # ------------------------------------------------------------------
    # Entry point
    # ------------------------------------------------------------------
    def handle(self, *args, **options):
        self.dry_run = bool(options['dry_run'])
        self.cleanup = bool(options['cleanup_junk'])
        self.stats = {}
        self.notes = []

        from django.contrib.auth import get_user_model
        User = get_user_model()
        self.admin = (
            User.objects.filter(is_superuser=True, is_active=True).order_by('pk').first()
            or User.objects.filter(is_staff=True, is_active=True).order_by('pk').first()
        )
        if self.admin is None:
            self.stderr.write(self.style.ERROR(
                'No active superuser/staff account found; cannot attribute seeded rows.'))
            return

        with transaction.atomic():
            self._load_gallery_resources()
            if self.cleanup:
                self._cleanup_junk()
            self._seed_mosque()
            self._seed_announcements()
            self._seed_events()
            self._seed_lostfound()
            self._seed_questions()
            self._seed_support()
            self._seed_courses()
            self._seed_certificates()
            if self.dry_run:
                transaction.set_rollback(True)

        self._report()

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------
    def _bump(self, key, amount=1):
        if amount:
            self.stats[key] = self.stats.get(key, 0) + int(amount)

    def _report(self):
        prefix = '[dry-run] would ' if self.dry_run else ''
        self.stdout.write('')
        self.stdout.write(self.style.SUCCESS('Showcase seed summary'))
        for key in sorted(self.stats):
            self.stdout.write(f'  {prefix}{key}: {self.stats[key]}')
        for note in self.notes:
            self.stdout.write(self.style.WARNING(f'  ! {note}'))
        if self.dry_run:
            self.stdout.write(self.style.WARNING(
                '\nDry run only — all database changes were rolled back.'))
        else:
            self.stdout.write(self.style.SUCCESS('\nShowcase content applied.'))

    def _load_gallery_resources(self):
        """Real Cloudinary gallery images (never the junk test gallery)."""
        from gallery.models import GalleryImage
        qs = (
            GalleryImage.objects.exclude(gallery__title__iexact=JUNK_GALLERY_TITLE)
            .order_by('gallery_id', 'order', 'pk')
        )
        resources = []
        for img in qs[:24]:
            if img.image:
                resources.append(img.image)
        if not resources:
            from cloudinary import CloudinaryResource
            resources = [CloudinaryResource(raw) for raw in GALLERY_FALLBACK_IDS]
        self.gallery_images = resources

    def _img(self, index):
        return self.gallery_images[index % len(self.gallery_images)]

    # ------------------------------------------------------------------
    # Optional cleanup of legacy test rows
    # ------------------------------------------------------------------
    def _cleanup_junk(self):
        from django.db.models import Q
        from communications.models import Announcement
        from events.models import Event
        from lostfound.models import Item
        from community.models import Question
        from gallery.models import Gallery

        # Only touch rows that are still publicly visible, so re-running the
        # command is a no-op and the summary never over-reports stale work.
        n = Announcement.objects.filter(title__in=JUNK_ANNOUNCEMENT_TITLES).filter(
            Q(is_active=True) | Q(is_pinned=True)).update(
            is_active=False, is_pinned=False)
        self._bump('junk announcements deactivated', n)

        n = Event.objects.filter(title__in=JUNK_EVENT_TITLES).filter(
            Q(is_active=True) | Q(is_featured=True)).update(
            is_active=False, is_featured=False)
        self._bump('junk events deactivated', n)

        n = Item.objects.filter(title__in=JUNK_LOSTFOUND_TITLES, is_active=True).update(
            is_active=False)
        self._bump('junk lost & found deactivated', n)

        n = Question.objects.filter(question_text__in=JUNK_QUESTION_TEXTS,
                                    is_public=True).update(is_public=False)
        self._bump('junk questions unpublished', n)

        for gallery in Gallery.objects.filter(title__iexact=JUNK_GALLERY_TITLE):
            image_count = gallery.images.count()
            self._bump('junk gallery images removed', image_count)
            gallery.delete()
            self._bump('junk galleries removed', 1)

    # ------------------------------------------------------------------
    # Mosque info + cover/slideshow photos
    # ------------------------------------------------------------------
    def _seed_mosque(self):
        from communications.models import MosqueInfo, MosquePhoto
        from core.models import SiteSettings

        site = SiteSettings.objects.first()
        support_email = (getattr(site, 'support_email', '') or 'nametsabu@gmail.com').strip()

        info = MosqueInfo.objects.first()
        if info is None:
            info = MosqueInfo.objects.create(
                location='NO. 80, Faculty of Engineering Complex, Ahmadu Bello University Zaria, Kaduna State, Nigeria',
                description='',
            )
            self._bump('mosque info created', 1)
        changed = []
        if not (info.contact_email or '').strip():
            info.contact_email = support_email
            changed.append('contact_email')
        if changed:
            info.save(update_fields=changed)
            self._bump('mosque info updated', 1)

        media_dir = Path(settings.BASE_DIR) / 'media' / 'hero' / 'desktop'
        static_dir = Path(settings.BASE_DIR) / 'static' / 'images' / 'hero' / 'desktop'
        candidates = {}
        for base in (media_dir, static_dir):
            if base.is_dir():
                for path in sorted(base.glob('*.webp')):
                    candidates.setdefault(path.name, path)
        if not candidates:
            self.notes.append('No hero WebP images found for mosque cover/slideshow.')
            return

        preferred = 'Welcome_to_NAMETS_1789562990.webp'
        cover_name = preferred if preferred in candidates else sorted(candidates)[0]
        captions = {
            preferred: 'Faculty of Engineering Mosque',
            '246f21d4a5144172870fb3587b57dc11.webp': 'Mosque exterior',
            '607cc7b849df49528a4bb8622f8ca2e4.webp': 'Prayer hall',
            '9634dd6fd99943cf9dd179c8e5661131.webp': 'Mosque at sunset',
        }

        def upsert(kind, name, path, order, caption):
            data = path.read_bytes()
            row = MosquePhoto.objects.filter(kind=kind, filename=name).order_by('pk').first()
            values = {
                'image': data,
                'content_type': 'image/webp',
                'size': len(data),
                'caption': caption[:200],
                'order': order,
                'is_active': True,
                'uploaded_by': self.admin,
            }
            if row is None:
                MosquePhoto.objects.create(kind=kind, filename=name[:255], **values)
                self._bump(f'mosque {kind} photos created', 1)
            else:
                changed = [k for k, v in values.items() if getattr(row, k) != v]
                if changed:
                    for k, v in values.items():
                        setattr(row, k, v)
                    row.save()
                    self._bump(f'mosque {kind} photos updated', 1)

        upsert(MosquePhoto.KIND_COVER, cover_name, candidates[cover_name], 0,
               captions.get(cover_name, 'Mosque cover photo'))

        slide_names = [cover_name] + [n for n in sorted(candidates) if n != cover_name]
        for i, name in enumerate(slide_names):
            upsert(MosquePhoto.KIND_SLIDE, name, candidates[name], i,
                   captions.get(name, 'Mosque view'))

    # ------------------------------------------------------------------
    # Announcements across all four categories
    # ------------------------------------------------------------------
    def _seed_announcements(self):
        from communications.models import Announcement

        publish = _local(2026, 12, 20, 8, 0)
        expire = _local(2027, 12, 31, 23, 59)
        items = [
            {
                'slug': 'namets-2026-2027-welcome-week',
                'title': '2026/2027 Academic Session: NAMETS Orientation and Welcome Week',
                'category': 'general',
                'is_pinned': True,
                'image': 0,
                'content': (
                    '<p>Assalamu alaikum warahmatullahi wabarakatuh.</p>'
                    '<p>NAMETS welcomes new and returning students to the 2026/2027 academic session. '
                    'Join us for the Orientation and Welcome Week as we introduce the association, '
                    'our tutorial and Islamiyya programmes, and the offices that serve members.</p>'
                    '<p><strong>Date:</strong> Monday, 18 January 2027<br>'
                    '<strong>Time:</strong> 10:00 AM<br>'
                    '<strong>Venue:</strong> Faculty of Engineering Complex, Ahmadu Bello University, Zaria</p>'
                    '<p>Meet the executives, register for tutorial classes, and learn how to make the most '
                    'of the NAMETS community throughout the session.</p>'
                ),
            },
            {
                'slug': 'tutorial-registration-2026-2027',
                'title': 'Tutorial Registration for 2026/2027 Is Now Open',
                'category': 'general',
                'is_pinned': False,
                'image': 1,
                'content': (
                    '<p>Registration for the NAMETS Engineering Tutorials for the 2026/2027 academic '
                    'session is now open.</p>'
                    '<p>Tutorials are available for Chemistry, Mathematics and Physics courses, with '
                    'experienced student tutors and regular assessments. Visit the Tutorials section of '
                    'the website to view the course list, session timetable and materials.</p>'
                    '<ul><li>CHEM-101, CHEM-121</li><li>MATH-103, MATH-105, MATH-443</li>'
                    '<li>PHYS-111, PHYS-131</li></ul>'
                    '<p>Early registration is encouraged so that you can be added to the class groups '
                    'before sessions begin.</p>'
                ),
            },
            {
                'slug': 'weekly-taaleem-circle-2026-2027',
                'title': 'Weekly Ta’aleem Circle Returns for 2026/2027',
                'category': 'taaleem',
                'is_pinned': True,
                'image': 2,
                'content': (
                    '<p>The weekly Ta’aleem programme resumes for the 2026/2027 academic session. '
                    'Join us every Saturday for Qur’an recitation, Tajweed, Tauhid and Islamic '
                    'admonition with our tutors.</p>'
                    '<p><strong>Day:</strong> Every Saturday<br>'
                    '<strong>Time:</strong> 5:00 PM – 7:00 PM<br>'
                    '<strong>Venue:</strong> Faculty of Engineering Mosque, ABU Zaria</p>'
                    '<p>All students, staff and members of the community are welcome.</p>'
                ),
            },
            {
                'slug': 'students-evaluation-2026-2027',
                'title': 'Students’ Evaluation of Tutorials Is Open',
                'category': 'taaleem',
                'is_pinned': False,
                'image': 3,
                'content': (
                    '<p>Students who attended the NAMETS tutorials can now submit their feedback on '
                    'tutors and course delivery through their profile dashboard.</p>'
                    '<p>Your honest evaluation helps us improve the tutorial programme and recognise '
                    'dedicated tutors. Sign in, open the course you enrolled in, and share your rating '
                    'and comments.</p>'
                ),
            },
            {
                'slug': 'ramadan-1448-iftar-outreach',
                'title': 'Ramadan 1448: Community Iftar and Outreach Programme',
                'category': 'ramadan',
                'is_pinned': False,
                'image': 4,
                'content': (
                    '<p>As we prepare for the blessed month of Ramadan 1448 AH, NAMETS is organising '
                    'a community iftar and welfare outreach for students and neighbouring families.</p>'
                    '<p>Details of the programme, including dates for the daily iftar and volunteer '
                    'registration, will be announced closer to the start of the month. Those willing '
                    'to support or volunteer can reach out through the Contact page.</p>'
                    '<p>May Allah accept our worship and charity.</p>'
                ),
            },
            {
                'slug': 'ramadan-1448-tafsir-series',
                'title': 'Ramadan 1448 Lecture and Tafsir Series',
                'category': 'ramadan',
                'is_pinned': False,
                'image': 5,
                'content': (
                    '<p>Join our Ramadan lecture and Tafsir series after the evening prayer at the '
                    'Faculty of Engineering Mosque. The series will cover the meanings of selected '
                    'Qur’anic passages, lessons on patience and gratitude, and practical guidance for '
                    'students.</p>'
                    '<p>Recordings and reading notes will be shared where available.</p>'
                ),
            },
            {
                'slug': 'namets-lapcoat-2026-2027',
                'title': 'NAMETS Lapcoat: New Session Collection Available',
                'category': 'sale',
                'is_pinned': True,
                'image': 6,
                'content': (
                    '<p>The official NAMETS lapcoat is available for the 2026/2027 academic session. '
                    'The embroidered design is made from durable, comfortable fabric suitable for '
                    'lectures, mosque visits and NAMETS events.</p>'
                    '<p>Sizes are available from small to extra-large. For orders and current price '
                    'information, please contact the NAMETS office or the sales desk at the Faculty '
                    'of Engineering Complex.</p>'
                ),
            },
            {
                'slug': 'namets-lapcoat-graduation-edition',
                'title': 'Limited Graduation Edition NAMETS Lapcoat',
                'category': 'sale',
                'is_pinned': False,
                'image': 7,
                'content': (
                    '<p>Graduating students can now order the limited NAMETS graduation edition '
                    'lapcoat with custom embroidery of their graduation year.</p>'
                    '<p>Orders take a short turnaround time, so early booking is recommended. '
                    'Contact the NAMETS office for measurements and delivery arrangements.</p>'
                ),
            },
        ]

        for i, item in enumerate(items):
            defaults = {
                'title': item['title'],
                'category': item['category'],
                'content': item['content'],
                'image': self._img(item['image']),
                'is_pinned': item['is_pinned'],
                'publish_at': publish + timedelta(hours=i),
                'expire_at': expire,
                'is_active': True,
                'send_email': False,
                'email_sent': False,
                'created_by': self.admin,
            }
            obj, created = Announcement.objects.update_or_create(
                slug=item['slug'], defaults=defaults)
            self._bump('announcements created' if created else 'announcements updated')

    # ------------------------------------------------------------------
    # Event categories + 2027 upcoming events
    # ------------------------------------------------------------------
    def _seed_events(self):
        from events.models import EventCategory, Event

        categories = [
            ('ai', 'AI', 'Artificial intelligence and emerging technology sessions.'),
            ('taaleem', 'Ta’aleem', 'Qur’an, Tajweed and Islamic studies programmes.'),
            ('academics', 'Academics', 'Tutorials, workshops and academic support activities.'),
            ('career', 'Career & Tech', 'Career guidance, innovation and technology events.'),
            ('welfare', 'Welfare', 'Ramadan, charity and community welfare programmes.'),
            ('outreach', 'Outreach', 'Da’wah, visitation and community service.'),
            ('sports', 'Sports', 'Sports and recreation activities for members.'),
        ]
        cats = {}
        for slug, name, desc in categories:
            cat, created = EventCategory.objects.get_or_create(
                slug=slug, defaults={'name': name, 'description': desc})
            cats[slug] = cat
            if created:
                self._bump('event categories created')

        def ev(slug, title, cat, start, end, location, image, description,
               featured=False):
            return {
                'slug': slug, 'title': title, 'category': cats[cat],
                'start': start, 'end': end, 'location': location,
                'image': image, 'description': description, 'featured': featured,
            }

        events = [
            ev(
                'namets-orientation-welcome-week-2027',
                'NAMETS Orientation and Welcome Week 2027',
                'academics',
                _local(2027, 1, 18, 10, 0), _local(2027, 1, 18, 13, 0),
                'Faculty of Engineering Complex, ABU Zaria', 0,
                'Meet the NAMETS executives, register for tutorials and discover the programmes '
                'available for new and returning students in the 2026/2027 academic session.',
                featured=True,
            ),
            ev(
                'weekly-taaleem-circle-2027',
                'Weekly Ta’aleem Circle (2026/2027)',
                'taaleem',
                _local(2027, 1, 23, 17, 0), _local(2027, 1, 23, 19, 0),
                'Faculty of Engineering Mosque, ABU Zaria', 2,
                'Qur’an recitation, Tajweed and Islamic admonition every Saturday evening.',
            ),
            ev(
                'ai-study-jam-2027',
                'AI Study Jam: Practical Machine Learning',
                'ai',
                _local(2027, 2, 6, 10, 0), _local(2027, 2, 6, 16, 0),
                'ICT Laboratory, Faculty of Engineering, ABU Zaria', 3,
                'A hands-on study jam introducing data preparation, model training and '
                'responsible use of artificial intelligence.',
            ),
            ev(
                'community-iftar-welfare-outreach-2027',
                'Community Iftar and Welfare Outreach 1448',
                'welfare',
                _local(2027, 2, 27, 17, 30), _local(2027, 2, 27, 20, 0),
                'Faculty of Engineering Complex, ABU Zaria', 4,
                'An evening of iftar and welfare support for students and neighbouring '
                'families during the blessed month of Ramadan.',
            ),
            ev(
                'quran-recitation-tajweed-competition-2027',
                'Annual Qur’an Recitation and Tajweed Competition',
                'taaleem',
                _local(2027, 3, 13, 9, 0), _local(2027, 3, 13, 14, 0),
                'Main Auditorium, ABU Zaria', 5,
                'Students compete in Qur’an recitation and Tajweed, with prizes and '
                'certificates for outstanding participants.',
            ),
            ev(
                'engineering-design-workshop-2027',
                'CAD and Engineering Design Workshop',
                'academics',
                _local(2027, 4, 10, 10, 0), _local(2027, 4, 10, 15, 0),
                'Engineering Drawing Studio, ABU Zaria', 6,
                'A practical workshop on engineering drawing, CAD tools and design '
                'documentation for students.',
            ),
            ev(
                'namets-career-tech-fair-2027',
                'NAMETS Career and Tech Fair 2027',
                'career',
                _local(2027, 5, 8, 9, 0), _local(2027, 5, 8, 16, 0),
                'Faculty of Engineering Complex, ABU Zaria', 7,
                'Career talks, CV clinics, project showcases and networking with industry '
                'professionals and NAMETS alumni.',
                featured=True,
            ),
            ev(
                'inter-department-sports-fiesta-2027',
                'NAMETS Inter-Department Sports Fiesta',
                'sports',
                _local(2027, 6, 5, 8, 0), _local(2027, 6, 5, 17, 0),
                'ABU Sports Complex, Zaria', 8,
                'A day of football, athletics and recreational games bringing together '
                'students across departments.',
            ),
            ev(
                'community-dawah-outreach-2027',
                'Community Da’wah and Outreach Visit',
                'outreach',
                _local(2027, 7, 17, 9, 0), _local(2027, 7, 17, 14, 0),
                'Zaria Community Outreach', 9,
                'Visitation, distribution of relief items and da’wah outreach to the '
                'wider community.',
            ),
            ev(
                'islamiyya-graduation-certificate-ceremony-2027',
                'Islamiyya Graduation and Certificate Ceremony',
                'taaleem',
                _local(2027, 7, 31, 10, 0), _local(2027, 7, 31, 13, 0),
                'Faculty of Engineering Mosque, ABU Zaria', 10,
                'Celebrating students who completed the NAMETS Islamiyya programme with '
                'certificates and duas.',
            ),
        ]

        for item in events:
            defaults = {
                'title': item['title'],
                'description': item['description'],
                'category': item['category'],
                'start_datetime': item['start'],
                'end_datetime': item['end'],
                'location': item['location'],
                'image': self._img(item['image']),
                'is_featured': item['featured'],
                'is_active': True,
                'send_email': False,
                'hero_layout': 'overlay',
            }
            obj, created = Event.objects.update_or_create(
                slug=item['slug'], defaults=defaults)
            self._bump('events created' if created else 'events updated')

    # ------------------------------------------------------------------
    # Lost & found
    # ------------------------------------------------------------------
    def _seed_lostfound(self):
        from lostfound.models import Item

        items = [
            {
                'title': 'Black HP Laptop Charger',
                'status': 'lost', 'category': 'electronics',
                'description': 'Black HP laptop charger with a grey cable tie. Last seen around the '
                               'Faculty of Engineering reading area on 23 December 2026. Please '
                               'contact the lost and found desk if found.',
                'reported_at': _local(2026, 12, 23, 15, 0),
            },
            {
                'title': 'Blue NAMETS Lapcoat',
                'status': 'found', 'category': 'clothing',
                'description': 'A blue NAMETS lapcoat (size L) was found at the Faculty of Engineering '
                               'Complex after the tutorial session on 21 December 2026. Claim at the '
                               'NAMETS office with proof of ownership.',
                'reported_at': _local(2026, 12, 21, 18, 30),
            },
            {
                'title': 'Silver Wristwatch',
                'status': 'found', 'category': 'watches',
                'description': 'Silver-coloured wristwatch with a black dial, found near the mosque '
                               'ablution area on 19 December 2026.',
                'reported_at': _local(2026, 12, 19, 14, 0),
            },
            {
                'title': 'Green ABU Cap',
                'status': 'lost', 'category': 'caps',
                'description': 'Green ABU embroidered cap with a small white logo, lost around the '
                               'Faculty of Science on 18 December 2026.',
                'reported_at': _local(2026, 12, 18, 13, 15),
            },
            {
                'title': 'Student ID Card Holder',
                'status': 'found', 'category': 'accessories',
                'description': 'Transparent student ID card holder with a blue lanyard, found in '
                               'the Faculty of Engineering lecture hall. The owner can identify the '
                               'card inside.',
                'reported_at': _local(2026, 12, 16, 11, 0),
            },
            {
                'title': 'Engineering Mathematics Textbook',
                'status': 'lost', 'category': 'books',
                'description': 'Advanced Engineering Mathematics textbook with handwritten notes '
                               'in the first chapters, lost around the Department of Mathematics in '
                               'December 2026.',
                'reported_at': _local(2026, 12, 14, 16, 45),
            },
            {
                'title': 'Wireless Earbuds Case',
                'status': 'claimed', 'category': 'electronics',
                'description': 'Black wireless earbuds case found near the tutorial hall. It has '
                               'been returned to its verified owner.',
                'reported_at': _local(2026, 12, 11, 12, 0),
                'claimed_by_name': 'Verified owner (ICT desk)',
                'claimed_by_contact': 'nametsabu@gmail.com',
                'claimed_at': _local(2026, 12, 12, 10, 0),
            },
            {
                'title': 'Transparent Water Bottle',
                'status': 'found', 'category': 'accessories',
                'description': 'Transparent reusable water bottle with a light blue lid, left in '
                               'the Faculty of Engineering Complex during the week of 7 December 2026.',
                'reported_at': _local(2026, 12, 9, 15, 30),
            },
            {
                'title': 'Scientific Calculator (Casio fx-991)',
                'status': 'claimed', 'category': 'electronics',
                'description': 'Casio fx-991 scientific calculator found after a tutorial session. '
                               'Returned to the owner after verification.',
                'reported_at': _local(2026, 12, 5, 17, 0),
                'claimed_by_name': 'Verified owner (ICT desk)',
                'claimed_by_contact': 'nametsabu@gmail.com',
                'claimed_at': _local(2026, 12, 6, 9, 30),
            },
        ]

        for item in items:
            defaults = {
                'description': item['description'],
                'status': item['status'],
                'category': item['category'],
                'is_active': True,
                'claimed_by_name': item.get('claimed_by_name', ''),
                'claimed_by_contact': item.get('claimed_by_contact', ''),
                'claimed_at': item.get('claimed_at'),
            }
            obj, created = Item.objects.update_or_create(
                title=item['title'], defaults=defaults)
            Item.objects.filter(pk=obj.pk).update(reported_at=item['reported_at'])
            self._bump('lost & found created' if created else 'lost & found updated')

    # ------------------------------------------------------------------
    # Public Q&A
    # ------------------------------------------------------------------
    def _seed_questions(self):
        from community.models import Question, Answer

        qa = [
            {
                'name': 'Aisha',
                'category': 'Tutorials',
                'question_text': 'How do I register for the NAMETS tutorial classes for the new academic session?',
                'answer_text': 'Open the Tutorials section of the website, choose the course you want '
                               'to join and follow the registration instructions on the course page. '
                               'You can also visit the NAMETS office at the Faculty of Engineering '
                               'Complex for assistance.',
                'date': _local(2026, 12, 22, 10, 0),
            },
            {
                'name': 'Yusuf',
                'category': 'Islamiyya',
                'question_text': 'Are the Islamiyya classes open to students from all departments?',
                'answer_text': 'Yes. The Islamiyya programme is open to all students and members of the '
                               'university community regardless of department or level. Visit the '
                               'Islamiyya page for the current registration details.',
                'date': _local(2026, 12, 20, 14, 0),
            },
            {
                'name': 'Hauwa',
                'category': 'Membership',
                'question_text': 'How can I become a member of NAMETS?',
                'answer_text': 'You can register through the Membership page on the website. Keep your '
                               'student details and a valid email address handy so that your membership '
                               'record can be verified.',
                'date': _local(2026, 12, 18, 9, 30),
            },
            {
                'name': 'Zainab',
                'category': 'Ta’aleem',
                'question_text': 'When does the weekly Ta’aleem programme hold?',
                'answer_text': 'The weekly Ta’aleem circle holds every Saturday from 5:00 PM to 7:00 PM '
                               'at the Faculty of Engineering Mosque, ABU Zaria, during the academic '
                               'session.',
                'date': _local(2026, 12, 16, 17, 0),
            },
            {
                'name': 'Musa',
                'category': 'Lost & Found',
                'question_text': 'Who should I contact if I lose an item within the Faculty of Engineering?',
                'answer_text': 'Report the item on the Lost & Found page and check the listings regularly. '
                               'You can also visit the NAMETS office or contact the ICT/Support desk so '
                               'that found items can be matched to your report.',
                'date': _local(2026, 12, 14, 12, 0),
            },
            {
                'name': 'Ibrahim',
                'category': 'Account Support',
                'question_text': 'How do I get help if I cannot log in to my NAMETS account?',
                'answer_text': 'Use the Forgot Password link on the login page to request a reset email. '
                               'If you still cannot access your account, send a message through the ICT '
                               'Support page and the team will assist you.',
                'date': _local(2026, 12, 12, 15, 30),
            },
            {
                'name': 'Fatima',
                'category': 'Certificates',
                'question_text': 'Can I request a certificate for my participation in NAMETS activities?',
                'answer_text': 'Certificates are issued for recognised programmes and approved awards. '
                               'Speak to the NAMETS executive or ICT office about the activity you took '
                               'part in; approved certificates appear in your profile once published.',
                'date': _local(2026, 12, 10, 11, 0),
            },
        ]

        for row in qa:
            q, created = Question.objects.update_or_create(
                name=row['name'], question_text=row['question_text'],
                defaults={'category': row['category'], 'is_public': True,
                          'email': ''},
            )
            ans, a_created = Answer.objects.update_or_create(
                question=q,
                defaults={'answer_text': row['answer_text'], 'responded_by': self.admin},
            )
            Question.objects.filter(pk=q.pk).update(submitted_at=row['date'])
            Answer.objects.filter(pk=ans.pk).update(responded_at=row['date'] + timedelta(hours=3))
            self._bump('Q&A questions created' if created else 'Q&A questions updated')

    # ------------------------------------------------------------------
    # Support requests for early testers
    # ------------------------------------------------------------------
    def _seed_support(self):
        from ict.models import SupportRequest

        tickets = [
            {
                'email': 'ahmad.tijjani@students.abu.edu.ng',
                'full_name': 'Ahmad Tijjani',
                'identifier': 'U25CY1018',
                'category': 'email_verification',
                'subject': 'Verification link not arriving',
                'details': 'I registered on the new website but the verification email did not '
                           'arrive in my inbox. Please resend the verification link to my account.',
                'status': 'resolved',
                'admin_notes': 'Verification email re-sent from the website sender; the student '
                               'confirmed the link worked.',
                'created_at': _local(2026, 12, 19, 9, 15),
            },
            {
                'email': 'sadiq.ibrahim@students.abu.edu.ng',
                'full_name': 'Sadiq Ibrahim',
                'identifier': 'U25CS1024',
                'category': 'password_reset',
                'subject': 'Unable to reset my portal password',
                'details': 'I requested a password reset link twice but the link opens a page that '
                           'says it has expired. Please help me reset my password.',
                'status': 'in_review',
                'admin_notes': 'Reset link re-sent; waiting for the student to confirm.',
                'created_at': _local(2026, 12, 22, 13, 40),
            },
            {
                'email': 'hauwa.musa@students.abu.edu.ng',
                'full_name': 'Hauwa Musa',
                'identifier': 'U24EE1087',
                'category': 'profile_update',
                'subject': 'Matric number not showing on my profile',
                'details': 'My profile is missing my matric number and department details after I '
                           'updated my account. Kindly help me correct this.',
                'status': 'open',
                'admin_notes': '',
                'created_at': _local(2026, 12, 24, 8, 50),
            },
            {
                'email': 'ibrahim.bello@students.abu.edu.ng',
                'full_name': 'Ibrahim Bello',
                'identifier': 'U25ME1062',
                'category': 'technical',
                'subject': 'Course materials page fails to load on mobile',
                'details': 'When I open the course materials on my phone the download button does '
                           'not respond. It works on my laptop. Please check the mobile view.',
                'status': 'resolved',
                'admin_notes': 'Cleared stale cached assets on the site and confirmed the download '
                               'works on mobile.',
                'created_at': _local(2026, 12, 26, 10, 20),
            },
            {
                'email': 'zainab.aliyu@students.abu.edu.ng',
                'full_name': 'Zainab Aliyu',
                'identifier': 'U23CH1045',
                'category': 'complaint',
                'subject': 'Feedback on tutorial timetable',
                'details': 'The PHYS-111 tutorial session clashes with one of my laboratory classes. '
                           'Please consider adding an alternative session time.',
                'status': 'closed',
                'admin_notes': 'Shared the timetable feedback with the tutorial coordinator and '
                               'replied to the student.',
                'created_at': _local(2026, 12, 15, 16, 5),
            },
            {
                'email': 'musa.garba@students.abu.edu.ng',
                'full_name': 'Musa Garba',
                'identifier': 'U25CV1015',
                'category': 'account_access',
                'subject': 'Account locked after failed login attempts',
                'details': 'I entered the wrong password a few times and now my account is locked. '
                           'Please help me regain access.',
                'status': 'resolved',
                'admin_notes': 'Verified the student and guided them through a password reset.',
                'created_at': _local(2026, 12, 17, 11, 30),
            },
        ]

        now = timezone.now()
        for t in tickets:
            status = t['status']
            resolved_at = None
            handled_by = None
            if status in ('resolved', 'closed'):
                resolved_at = min(t['created_at'] + timedelta(hours=5), now)
                handled_by = self.admin
            elif status == 'in_review':
                handled_by = self.admin
            defaults = {
                'full_name': t['full_name'],
                'identifier': t['identifier'],
                'category': t['category'],
                'details': t['details'],
                'status': status,
                'admin_notes': t['admin_notes'],
                'handled_by': handled_by,
                'notified_at': t['created_at'] + timedelta(minutes=10),
                'resolved_at': resolved_at,
            }
            obj, created = SupportRequest.objects.update_or_create(
                email=t['email'], subject=t['subject'], defaults=defaults)
            SupportRequest.objects.filter(pk=obj.pk).update(created_at=t['created_at'])
            self._bump('support requests created' if created else 'support requests updated')

    # ------------------------------------------------------------------
    # Tutorials/Islamiyya sessions + tutorial study guides
    # ------------------------------------------------------------------
    def _study_guide_pdf(self, course_name, title, intro, sections):
        from reportlab.lib.colors import HexColor
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
        from reportlab.lib.units import mm
        from reportlab.platypus import (ListFlowable, ListItem, Paragraph,
                                        SimpleDocTemplate, Spacer)

        buf = io.BytesIO()
        doc = SimpleDocTemplate(
            buf, pagesize=A4,
            leftMargin=22 * mm, rightMargin=22 * mm,
            topMargin=20 * mm, bottomMargin=20 * mm,
            title=f'{course_name} — {title}', author='NAMETS',
        )
        styles = getSampleStyleSheet()
        green = HexColor('#0F3D2E')
        body = ParagraphStyle(
            'Body', parent=styles['BodyText'], fontName='Helvetica',
            fontSize=10.5, leading=15, textColor=HexColor('#24352e'), spaceAfter=6)
        heading = ParagraphStyle(
            'Heading', parent=styles['Heading2'], fontName='Helvetica-Bold',
            fontSize=13, leading=17, textColor=green, spaceBefore=10, spaceAfter=4)
        title_style = ParagraphStyle(
            'TitleX', parent=styles['Title'], fontName='Helvetica-Bold',
            fontSize=20, leading=24, textColor=green, alignment=0, spaceAfter=2)
        sub_style = ParagraphStyle(
            'SubX', parent=styles['Normal'], fontName='Helvetica',
            fontSize=10, leading=14, textColor=HexColor('#5a7a6a'), spaceAfter=12)
        bullet_style = ParagraphStyle(
            'BulletX', parent=body, fontSize=10, leading=14, spaceAfter=2)

        story = [
            Paragraph(title, title_style),
            Paragraph(f'{course_name} · NAMETS Engineering Tutorials · 2026/2027 Session', sub_style),
            Paragraph(intro, body),
            Spacer(1, 4),
        ]
        for sec_title, points in sections:
            story.append(Paragraph(sec_title, heading))
            items = [ListItem(Paragraph(p, bullet_style), leftIndent=12) for p in points]
            story.append(ListFlowable(
                items, bulletType='bullet', start='•', leftIndent=14,
                bulletFontSize=8, bulletColor=green))
            story.append(Spacer(1, 2))
        story.append(Spacer(1, 8))
        story.append(Paragraph(
            'Prepared for NAMETS members. For corrections or questions, contact the NAMETS '
            'tutorial coordinator through the website.', sub_style))
        doc.build(story)
        return buf.getvalue()

    def _seed_courses(self):
        from academics.models import Course, Session, Material

        sessions = [
            # (course slug, date, start, end, title, location)
            ('quran-science', _local(2027, 1, 10, 17, 0).date(), time(17, 0), time(19, 0),
             '2026/2027 Session', 'Faculty of Engineering Mosque, ABU Zaria'),
            ('quran-science', _local(2027, 1, 24, 17, 0).date(), time(17, 0), time(19, 0),
             '2026/2027 Session', 'Faculty of Engineering Mosque, ABU Zaria'),
            ('tajweed', _local(2027, 1, 11, 17, 0).date(), time(17, 0), time(19, 0),
             '2026/2027 Session', 'Faculty of Engineering Mosque, ABU Zaria'),
            ('tajweed', _local(2027, 1, 25, 17, 0).date(), time(17, 0), time(19, 0),
             '2026/2027 Session', 'Faculty of Engineering Mosque, ABU Zaria'),
            ('tauhid', _local(2027, 1, 12, 17, 0).date(), time(17, 0), time(19, 0),
             '2026/2027 Session', 'Faculty of Engineering Mosque, ABU Zaria'),
            ('tauhid', _local(2027, 1, 26, 17, 0).date(), time(17, 0), time(19, 0),
             '2026/2027 Session', 'Faculty of Engineering Mosque, ABU Zaria'),
            ('chem-101', _local(2027, 1, 12, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('chem-101', _local(2027, 1, 26, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('chem-121', _local(2027, 1, 13, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('chem-121', _local(2027, 1, 27, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('math-103', _local(2027, 1, 14, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('math-103', _local(2027, 1, 28, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('math-105', _local(2027, 1, 15, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('math-105', _local(2027, 1, 29, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('phys-111', _local(2027, 1, 16, 10, 0).date(), time(10, 0), time(12, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('phys-111', _local(2027, 1, 30, 10, 0).date(), time(10, 0), time(12, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('phys-131', _local(2027, 1, 16, 12, 0).date(), time(12, 0), time(14, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('phys-131', _local(2027, 1, 30, 12, 0).date(), time(12, 0), time(14, 0),
             '2026/2027 Tutorial Session', 'Faculty of Engineering Complex, ABU Zaria'),
            ('math-443', _local(2027, 1, 18, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'WT'),
            ('math-443', _local(2027, 2, 1, 16, 0).date(), time(16, 0), time(18, 0),
             '2026/2027 Tutorial Session', 'WT'),
        ]

        for slug, date, start, end, title, location in sessions:
            course = Course.objects.filter(slug=slug).first()
            if course is None:
                self.notes.append(f'Session skipped: course "{slug}" not found.')
                continue
            obj, created = Session.objects.update_or_create(
                course=course, date=date, start_time=start,
                defaults={'end_time': end, 'title': title, 'location': location,
                          'is_active': True})
            self._bump('sessions created' if created else 'sessions updated')

        guides = [
            {
                'slug': 'chem-101',
                'title': 'CHEM-101 Study Guide — Atoms, Bonding and Stoichiometry',
                'description': 'A concise revision guide covering atomic structure, bonding, '
                               'mole calculations and laboratory safety for CHEM-101.',
                'intro': 'This study guide summarises the core topics treated in the CHEM-101 '
                         'tutorial sessions. Use it alongside your lecture notes and past questions.',
                'sections': [
                    ('Atomic structure and the periodic table', [
                        'Atomic number, mass number and isotopes.',
                        'Electron configuration and trends across periods and groups.',
                        'Periodic trends in atomic radius, ionisation energy and electronegativity.',
                    ]),
                    ('Chemical bonding and molecular shape', [
                        'Ionic, covalent and metallic bonding.',
                        'Lewis structures, VSEPR theory and common molecular geometries.',
                        'Polarity and intermolecular forces.',
                    ]),
                    ('Stoichiometry and solutions', [
                        'The mole concept, molar mass and Avogadro’s number.',
                        'Balancing equations and limiting-reactant calculations.',
                        'Molarity, dilution and simple titration calculations.',
                    ]),
                    ('Revision checklist', [
                        'Define key terms in your own words.',
                        'Work through at least five stoichiometry problems.',
                        'Review laboratory safety rules before practical sessions.',
                    ]),
                ],
            },
            {
                'slug': 'chem-121',
                'title': 'CHEM-121 Study Guide — Inorganic Chemistry Essentials',
                'description': 'Revision notes on periodic trends, coordination compounds and '
                               'isomerism for CHEM-121.',
                'intro': 'These notes outline the main inorganic chemistry topics for CHEM-121 '
                         'and include a short revision checklist.',
                'sections': [
                    ('Periodic trends and periodicity', [
                        'Trends across the first-row transition elements.',
                        'Variable oxidation states and redox behaviour.',
                        'Common oxides and chlorides of period 3 elements.',
                    ]),
                    ('Coordination chemistry', [
                        'Ligands, coordination number and geometry.',
                        'Nomenclature of coordination compounds.',
                        'Crystal field theory basics and colour of complexes.',
                    ]),
                    ('Isomerism', [
                        'Structural isomerism in inorganic compounds.',
                        'Geometric and optical isomerism in octahedral complexes.',
                        'Writing balanced equations for complex formation.',
                    ]),
                    ('Revision checklist', [
                        'Practise naming at least ten coordination compounds.',
                        'Draw the shapes of common complexes.',
                        'Summarise trends in a one-page table.',
                    ]),
                ],
            },
            {
                'slug': 'math-103',
                'title': 'MATH-103 Study Guide — Trigonometry and Coordinate Geometry',
                'description': 'Key identities, line and circle equations, and worked revision '
                               'points for MATH-103.',
                'intro': 'This guide brings together the formulas and techniques most needed for '
                         'MATH-103 tutorials and assessments.',
                'sections': [
                    ('Trigonometric identities and equations', [
                        'Compound-angle, double-angle and half-angle identities.',
                        'Solving trigonometric equations over a given interval.',
                        'Sine and cosine rules with applications to triangles.',
                    ]),
                    ('Coordinate geometry', [
                        'Distance, midpoint and gradient of a line segment.',
                        'Equations of straight lines and angle between two lines.',
                        'Locus problems involving straight lines.',
                    ]),
                    ('Circles and conic sections', [
                        'Standard and general equations of a circle.',
                        'Tangents and normals to circles.',
                        'Introduction to parabolas, ellipses and hyperbolas.',
                    ]),
                    ('Revision checklist', [
                        'Memorise the core identities and verify them with examples.',
                        'Sketch each curve before solving intersections.',
                        'Attempt past tutorial questions under timed conditions.',
                    ]),
                ],
            },
            {
                'slug': 'math-105',
                'title': 'MATH-105 Study Guide — Calculus: Limits, Derivatives and Integrals',
                'description': 'A structured revision guide for limits, differentiation and '
                               'integration in MATH-105.',
                'intro': 'Use this guide to revise the key techniques of differential and integral '
                         'calculus covered during the MATH-105 tutorials.',
                'sections': [
                    ('Limits and continuity', [
                        'Evaluating limits by substitution, factorisation and rationalisation.',
                        'One-sided limits and continuity at a point.',
                        'Standard limits involving trigonometric and exponential functions.',
                    ]),
                    ('Differentiation and its applications', [
                        'Product, quotient and chain rules.',
                        'Implicit and logarithmic differentiation.',
                        'Rates of change, tangents and maxima/minima problems.',
                    ]),
                    ('Integration techniques', [
                        'Standard integrals and the fundamental theorem of calculus.',
                        'Integration by substitution and by parts.',
                        'Area under a curve and simple volumes of revolution.',
                    ]),
                    ('Revision checklist', [
                        'Keep a formula sheet of standard derivatives and integrals.',
                        'Check every integration answer by differentiating.',
                        'Practise word problems on rates of change.',
                    ]),
                ],
            },
            {
                'slug': 'phys-111',
                'title': 'PHYS-111 Study Guide — Mechanics and Motion',
                'description': 'Revision notes on vectors, kinematics, Newton’s laws and energy '
                               'for PHYS-111.',
                'intro': 'This guide summarises the mechanics topics covered in the PHYS-111 '
                         'tutorial programme with problem-solving reminders.',
                'sections': [
                    ('Vectors and kinematics', [
                        'Scalars, vectors and resolution into components.',
                        'Equations of uniformly accelerated motion.',
                        'Projectile motion and relative velocity.',
                    ]),
                    ('Forces and equilibrium', [
                        'Newton’s three laws of motion.',
                        'Free-body diagrams and resolving forces on inclines.',
                        'Equilibrium of concurrent and non-concurrent forces.',
                    ]),
                    ('Work, energy and momentum', [
                        'Work done by constant and variable forces.',
                        'Conservation of mechanical energy.',
                        'Linear momentum and elastic/inelastic collisions.',
                    ]),
                    ('Revision checklist', [
                        'Always draw a free-body diagram before writing equations.',
                        'Track units throughout each calculation.',
                        'Solve at least two projectile problems per revision session.',
                    ]),
                ],
            },
            {
                'slug': 'phys-131',
                'title': 'PHYS-131 Study Guide — Heat and Properties of Matter',
                'description': 'A revision guide covering temperature, calorimetry, gas laws and '
                               'kinetic theory for PHYS-131.',
                'intro': 'These notes cover the core heat and matter topics for PHYS-131, with '
                         'key formulas and a revision checklist.',
                'sections': [
                    ('Heat and temperature', [
                        'Temperature scales and thermometric properties.',
                        'Heat capacity and specific heat capacity.',
                        'Calorimetry and simple mixture problems.',
                    ]),
                    ('Thermal expansion and change of state', [
                        'Linear, area and volume expansivity.',
                        'Latent heat of fusion and vaporisation.',
                        'Heating and cooling curves.',
                    ]),
                    ('Gas laws and kinetic theory', [
                        'Boyle’s, Charles’ and the ideal gas laws.',
                        'The ideal gas equation and molar quantities.',
                        'Pressure from kinetic theory and molecular speed.',
                    ]),
                    ('Revision checklist', [
                        'Write down the formula list before starting problems.',
                        'Check temperature units in every gas-law calculation.',
                        'Draw and label heating curves from memory.',
                    ]),
                ],
            },
        ]

        for guide in guides:
            course = Course.objects.filter(slug=guide['slug']).first()
            if course is None:
                self.notes.append(f'Material skipped: course "{guide["slug"]}" not found.')
                continue
            if Material.objects.filter(course=course, title=guide['title']).exists():
                continue
            if self.dry_run:
                self._bump('materials would be created')
                continue
            try:
                pdf_bytes = self._study_guide_pdf(
                    course.name, guide['title'], guide['intro'], guide['sections'])
                import cloudinary.uploader
                result = cloudinary.uploader.upload(
                    io.BytesIO(pdf_bytes),
                    folder='materials',
                    public_id=f'namets-{guide["slug"]}-study-guide',
                    resource_type='image',
                    overwrite=True,
                    invalidate=True,
                )
                fmt = result.get('format') or 'pdf'
                raw_path = f"image/upload/v{result['version']}/{result['public_id']}.{fmt}"
                Material.objects.create(
                    course=course,
                    title=guide['title'],
                    description=guide['description'],
                    file=raw_path,
                    is_active=True,
                    is_featured=True,
                )
                self._bump('materials created')
            except Exception as exc:  # keep seeding if Cloudinary is unavailable
                self.notes.append(
                    f'Material upload failed for {guide["slug"]}: {exc.__class__.__name__}: {exc}')

    # ------------------------------------------------------------------
    # Certificates via the official awards workflow
    # ------------------------------------------------------------------
    def _seed_certificates(self):
        from django.contrib.auth import get_user_model
        from islamcenter.awards import (
            create_batch_awards, verify_certificates, publish_certificates)
        from islamcenter.certificates import CertificateError
        from islamcenter.models import Certificate

        User = get_user_model()

        def user_by_email(email):
            return User.objects.filter(email__iexact=email, is_active=True).first()

        batches = [
            {
                'email': 'mukhtarbugaje10@gmail.com',
                'category': 'service',
                'title': 'Certificate of Service',
                'design_id': 19,
                'reason': 'For dedicated service to the NAMETS tutorial and Islamiyya '
                          'programmes during the 2025/2026 academic session.',
            },
            {
                'email': 'muhammadiliyasubugaje@gmail.com',
                'category': 'excellence',
                'title': 'Certificate of Excellence',
                'design_id': 17,
                'reason': 'For outstanding contribution as a tutor and mentor in the NAMETS '
                          'Engineering Tutorials during the 2025/2026 academic session.',
            },
            {
                'email': 'muhammadiliyasubugaje@yahoo.com',
                'category': 'volunteer',
                'title': 'Certificate of Volunteer Service',
                'design_id': 13,
                'reason': 'In recognition of voluntary service to NAMETS outreach and '
                          'community programmes during the 2025/2026 academic session.',
            },
            {
                'email': 'mukhtarbugaje10@gmail.com',
                'category': 'appreciation',
                'title': 'Certificate of Appreciation',
                'design_id': 9,
                'reason': 'With appreciation for supporting the NAMETS tutorial programme.',
            },
        ]

        for batch in batches:
            user = user_by_email(batch['email'])
            if user is None:
                self.notes.append(f'Certificate skipped: user {batch["email"]} not found.')
                continue
            payload = {
                'group': 'custom',
                'user_ids': [user.pk],
                'design_id': batch['design_id'],
                'category': batch['category'],
                'title': batch['title'],
                'reason': batch['reason'],
                'skip_existing': True,
            }
            created_now = []
            try:
                result = create_batch_awards(self.admin, payload)
                created_now = result.get('certificates') or []
                if result.get('created'):
                    self._bump('certificates created', result['created'])
            except CertificateError as exc:
                self.notes.append(
                    f'Certificate batch "{batch["title"]}" failed: {exc.detail or exc}')

            matches = []
            for cert in Certificate.objects.filter(user_id=user.pk, kind=Certificate.KIND_AWARD):
                meta = cert.metadata or {}
                title = (meta.get('award_title') or '').strip().lower()
                if (title == batch['title'].lower()
                        and meta.get('award_category') == batch['category']
                        and cert.status not in (Certificate.STATUS_REJECTED,
                                                Certificate.STATUS_REVOKED)):
                    matches.append(cert)

            for cert in matches:
                if cert.status == Certificate.STATUS_PENDING:
                    try:
                        verify_certificates(
                            self.admin, [cert.pk], 'approve',
                            note='Verified for the NAMETS public showcase.')
                        self._bump('certificates approved')
                    except CertificateError as exc:
                        self.notes.append(
                            f'Certificate approval failed for {cert.number}: {exc.detail or exc}')
                        continue
                    cert.refresh_from_db()
                if (cert.status == Certificate.STATUS_APPROVED
                        and not cert.is_published):
                    try:
                        publish_certificates(self.admin, [cert.pk], True)
                        self._bump('certificates published')
                    except CertificateError as exc:
                        self.notes.append(
                            f'Certificate publish failed for {cert.number}: {exc.detail or exc}')

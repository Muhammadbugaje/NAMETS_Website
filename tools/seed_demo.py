"""Seed the LOCAL dev database with demo content (never runs against remote).

Run:  DATABASE_URL=sqlite:///db.sqlite3 python3 tools/seed_demo.py
Idempotent: skips if a course/event/announcement with the same slug exists.
"""
import os
import sys
from datetime import timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'namets.settings')

if not os.environ.get('DATABASE_URL', '').startswith('sqlite'):
    sys.stderr.write('REFUSED: DATABASE_URL must be sqlite://... for seeding\n')
    sys.exit(2)

import django
django.setup()

from django.utils import timezone

from academics.models import Course
from communications.models import Announcement
from events.models import Event, EventCategory

now = timezone.now()

COURSES = [
    ('Tajweed Fundamentals', 'tajweed-fundamentals',
     'Rules of Quranic recitation with practical drills, makharij and sifaat.'),
    ('Islamic Studies 101', 'islamic-studies-101',
     'Aqeedah, fiqh and seerah foundations for new students.'),
    ('Arabic Reading', 'arabic-reading',
     'From alphabet to fluent reading of classical texts.'),
    ('Mathematics for JAMB', 'mathematics-jamb',
     'Complete JAMB mathematics syllabus with past-question drills.'),
    ('CBT Exam Practice', 'cbt-exam-practice',
     'Timed computer-based test simulation with instant scoring.'),
    ('Hadith Sciences', 'hadith-sciences',
     'Terminology of hadith narration, grading and classical collections.'),
]

EVENTS = [
    ('Weekly Tafsir Session', 'weekly-tafsir',
     'Main Auditorium', 3, 5),
    ('Inter-School Quiz Championship', 'quiz-championship',
     'Digital Hall', 10, 13),
    ('Ramadan Prep Workshop', 'ramadan-prep-workshop',
     'Lecture Theatre B', 21, 24),
]

ANNOUNCEMENTS = [
    ('Second Semester Registration Opens', 'second-semester-registration',
     'general',
     'Registration for the second semester is now open. Complete your course '
     'forms before the deadline to avoid late fees.'),
    ('New CBT Platform Live', 'cbt-platform-live',
     'taaleem',
     'The computer-based test platform is live. Practice sets are available '
     'under Courses → CBT Exam Practice.'),
    ('Scholarship Applications', 'scholarship-applications',
     'general',
     'Applications for the annual scholarship are open. Submit your documents '
     'through the membership portal.'),
]

created = {'courses': 0, 'events': 0, 'announcements': 0, 'categories': 0}

for name, slug, desc in COURSES:
    _, was_created = Course.objects.get_or_create(
        slug=slug,
        defaults={'name': name, 'description': desc, 'is_active': True},
    )
    created['courses'] += int(was_created)

cat, was_created = EventCategory.objects.get_or_create(
    slug='programs', defaults={'name': 'Programs'},
)
created['categories'] += int(was_created)

for title, slug, location, days_ahead, hours_long in EVENTS:
    _, was_created = Event.objects.get_or_create(
        slug=slug,
        defaults={
            'title': title, 'location': location, 'category': cat,
            'start_datetime': now + timedelta(days=days_ahead),
            'end_datetime': now + timedelta(days=days_ahead, hours=hours_long),
            'is_active': True,
            'description': 'Join us for ' + title.lower() + '. Open to all NAMETS members.',
        },
    )
    created['events'] += int(was_created)

for title, slug, category, content in ANNOUNCEMENTS:
    _, was_created = Announcement.objects.get_or_create(
        slug=slug,
        defaults={
            'title': title, 'category': category, 'content': content,
            'publish_at': now - timedelta(days=1), 'is_active': True,
        },
    )
    created['announcements'] += int(was_created)

print('SEED DONE:', created)
print('Totals -> courses:', Course.objects.count(),
      '| events:', Event.objects.count(),
      '| announcements:', Announcement.objects.count())

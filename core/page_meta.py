"""The name, summary and share card of each page of the app.

The pages are drawn in the browser, so without this every address would reach
search engines and chat previews as the same nameless page.
"""
from django.core.cache import cache
from django.utils.html import strip_tags
from django.utils.text import Truncator

NAME = 'NAMETS'
ABOUT = ('The National Association of Muslim Engineering and Technology Students at Ahmadu Bello '
         'University, Zaria: Quran and Islamic study, tutorials, practice tests, events and prayer times.')

# Public pages only. These are also the pages listed in sitemap.xml.
PAGES = {
    '': ('NAMETS, Ahmadu Bello University', ABOUT),
    'about': ('About NAMETS', 'Who we are, what we do and how the association serves Muslim engineering and technology students.'),
    'academics': ('Academics', 'Tutorials, course materials, practice tests, past exams and the library for NAMETS students.'),
    'academics/cbt': ('Practice tests', 'Timed computer-based practice tests for first-year and engineering courses.'),
    'academics/exams': ('Exams and results', 'Exam schedules and published results.'),
    'academics/islamiyya': ('Islamiyya', 'Islamic classes run by NAMETS, with registration and application status.'),
    'academics/library': ('Library', 'Books and course files to read or download.'),
    'academics/tutorials': ('Tutorials', 'Free tutorial classes, their courses and schedules.'),
    'announcements': ('Announcements', 'News and notices from NAMETS.'),
    'articles': ('Articles', 'Articles written by and for NAMETS members.'),
    'ask': ('Ask a question', 'Ask an Islamic question and read the answers given to others.'),
    'awards': ('Awards', 'Certificates of honour and awards given by NAMETS.'),
    'business': ('Business', 'Products, bookings and services offered by NAMETS.'),
    'contact': ('Contact', 'How to reach the NAMETS executives.'),
    'developers': ('Developers', 'The people who build and look after this site.'),
    'donations': ('Donations', 'Support current NAMETS causes.'),
    'events': ('Events', 'Upcoming and past NAMETS lectures, programmes and gatherings.'),
    'executives': ('Executives', 'The students serving NAMETS this session and in past sessions.'),
    'gallery': ('Gallery', 'Photos from NAMETS events.'),
    'guide': ('Student guide', 'Step-by-step help with everything on this site.'),
    'islam': ('Islam Center', 'Read the Quran, hadith and duas, learn tajweed and explore the stories of the prophets.'),
    'islam/duas': ('Duas', 'Everyday supplications with their sources.'),
    'islam/hadith': ('Hadith', 'Read and search the hadith collections.'),
    'islam/learn': ('Learn Islam', 'Short lessons on the basics of Islam.'),
    'islam/letters': ('The Arabic letters', 'See, hear and practise every Arabic letter.'),
    'islam/miracles': ('Miracles', 'Signs mentioned in the Quran and the sunnah.'),
    'islam/prophets': ('Stories of the prophets', 'The stories of the prophets, told in moving scenes with verses from the Quran.'),
    'islam/quran': ('The Quran', 'Read and listen to the Quran with translations.'),
    'islam/studyhub': ('Study Hub', 'Illustrated courses on prayer, fiqh, the sirah and more.'),
    'islam/tajweed': ('Tajweed course', 'Learn to recite the Quran correctly, one rule at a time.'),
    'lostfound': ('Lost and found', 'Report a lost item or find something that was handed in.'),
    'magazines': ('Magazines', 'NAMETS magazines to read online.'),
    'mosque': ('The mosque', 'The NAMETS mosque: a place of worship, learning and community.'),
    'patrons': ('Patrons', 'The patrons who support and advise NAMETS.'),
    'prayer-times': ('Prayer times', 'Adhan and iqamah times for the mosque today.'),
    'privacy': ('Privacy policy', 'What personal information NAMETS keeps and why.'),
    'terms': ('Terms of service', 'The terms for using the NAMETS website and app.'),
}


def _record(kind, slug):
    """Title, summary and picture of one public announcement or event."""
    from django.utils import timezone
    from core.media import optimize_cloudinary_url
    if kind == 'announcements':
        from communications.models import Announcement
        row = Announcement.objects.filter(slug=slug, is_active=True).first()
        if row and row.publish_at and row.publish_at > timezone.now():
            row = None
        text = row.content if row else ''
    else:
        from events.models import Event
        row = Event.objects.filter(slug=slug, is_active=True).first()
        text = row.description if row else ''
    if not row:
        return {}
    picture = ''
    if row.image:
        try:
            picture = optimize_cloudinary_url(row.image.url, width=1200)
        except Exception:  # a broken picture must never stop the page
            picture = ''
    words = ' '.join(strip_tags(text or '').split())
    return {'title': row.title, 'description': Truncator(words).chars(180), 'image': picture}


def page_meta(path):
    """What to put in <head> for an address under /app/."""
    path = (path or '').strip('/')
    parts = path.split('/')
    found = {}
    if len(parts) == 2 and parts[0] in ('announcements', 'events') and len(parts[1]) <= 120:
        key = 'page-meta:' + path
        found = cache.get(key)
        if found is None:
            found = _record(*parts)
            cache.set(key, found, 600)
    title, description = PAGES.get(path) or PAGES.get(parts[0]) or PAGES['']
    title = found.get('title') or title
    return {
        'title': title if NAME in title else f'{title} | {NAME}',
        'description': found.get('description') or description,
        'image': found.get('image', ''),
        'path': '/app/' + path,
        'listed': path in PAGES or bool(found),
    }

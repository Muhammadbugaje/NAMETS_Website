from .models import Gallery, GalleryImage

_CATEGORY_LABELS = dict(Gallery.CATEGORY_CHOICES)

_CATEGORY_KEYWORDS = (
    ('graduation', ('graduat', 'convocation', 'valedict', 'alumni', 'waleemah', 'walimat')),
    ('islamiyya', ('islamiyya', 'islamiyyah', "qur'an", 'quran', 'hifz', 'tahfeez', 'tajweed', 'madrasa', "ta'aleem", 'taleem', 'taaleem')),
    ('events', ('convention', 'conference', 'symposium', 'lecture', 'summit', 'seminar', 'event', 'festival', 'competition', 'quiz', 'award', 'honours', 'honors')),
    ('outreach', ('outreach', "da'wah", 'dawah', 'mission', 'community service', 'visit', 'hospital', 'prison', 'street')),
    ('welfare', ('welfare', 'charity', 'ramadan', 'iftar', 'zakat', 'sadaqah', 'donation', 'relief', 'orphan', 'food', 'medical')),
    ('education', ('school', 'class', 'lesson', 'study', 'tutorial', 'workshop', 'training', 'orientation', 'matric', 'students')),
    ('culture', ('culture', 'art', 'poetry', 'nasheed', 'drama', 'exhibition', 'heritage', 'calligraphy', 'literary')),
    ('sports', ('sport', 'football', 'soccer', 'athletic', 'game', 'tournament', 'race', 'match')),
    ('community', ('community', 'members', 'meeting', 'general', 'executive', 'shura', 'patron', 'visit')),
)


def gallery_category(gallery):
    """Stored category when set, otherwise inferred from the album wording.

    Older galleries predate the category field; inferring keeps the homepage
    showcase varied immediately without waiting for editors to re-tag them.
    """
    if not gallery:
        return 'community'
    explicit = (getattr(gallery, 'category', '') or '').strip().lower()
    if explicit in _CATEGORY_LABELS:
        return explicit
    text = ' '.join(filter(None, [gallery.title or '', gallery.description or ''])).lower()
    text = text.replace('\u2019', "'").replace('\u2018', "'")
    for key, words in _CATEGORY_KEYWORDS:
        if any(word in text for word in words):
            return key
    return 'community'


def gallery_category_label(gallery):
    return _CATEGORY_LABELS.get(gallery_category(gallery), 'Community')


def get_recent_gallery_images(limit=8):
    """Recent showcase photos: at most one album per category.

    Each category appears once so the homepage strip never fills up with
    several albums from the same theme; one photo per album is chosen so the
    strip also spans different albums rather than repeating a single gallery.
    """
    picked = []
    seen_categories = set()
    seen_galleries = set()
    qs = (GalleryImage.objects.select_related('gallery')
          .exclude(image__isnull=True).exclude(image='')
          .order_by('-gallery__date', '-gallery__created_at', 'order', 'pk'))
    for img in qs:
        gallery = img.gallery
        if not gallery or gallery.pk in seen_galleries:
            continue
        category = gallery_category(gallery)
        if category in seen_categories:
            continue
        seen_galleries.add(gallery.pk)
        seen_categories.add(category)
        picked.append(img)
        if len(picked) >= limit:
            break
    return picked

def get_gallery_category_groups(images_per_category=7, max_categories=8):
    """Return recent showcase photos grouped by gallery category.

    The homepage rotates one category at a time. Each group carries enough
    varied photos for the mosaic (preferring different albums first, then
    filling remaining slots from the same category).
    """
    qs = (GalleryImage.objects.select_related('gallery')
          .exclude(image__isnull=True).exclude(image='')
          .order_by('-gallery__date', '-gallery__created_at', 'order', 'pk'))
    buckets = {}
    order = []
    for img in qs:
        gallery = img.gallery
        if not gallery:
            continue
        category = gallery_category(gallery)
        bucket = buckets.get(category)
        if bucket is None:
            bucket = {'category': category, 'label': gallery_category_label(gallery),
                      'images': [], 'seen_albums': set(), 'seen_ids': set()}
            if len(order) >= max_categories:
                continue
            buckets[category] = bucket
            order.append(category)
        if len(bucket['images']) >= images_per_category:
            continue
        if gallery.pk in bucket['seen_albums'] or img.pk in bucket['seen_ids']:
            continue
        bucket['seen_albums'].add(gallery.pk)
        bucket['seen_ids'].add(img.pk)
        bucket['images'].append(img)
    # Fill under-populated groups with additional photos from the same category.
    for img in qs:
        if not img.gallery:
            continue
        category = gallery_category(img.gallery)
        bucket = buckets.get(category)
        if bucket is None or len(bucket['images']) >= images_per_category:
            continue
        if img.pk in bucket['seen_ids']:
            continue
        bucket['seen_ids'].add(img.pk)
        bucket['images'].append(img)
    return [
        {'category': c, 'label': buckets[c]['label'], 'images': buckets[c]['images']}
        for c in order if buckets[c]['images']
    ]

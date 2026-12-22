from datetime import date, timedelta

from django.test import TestCase
from django.utils import timezone

from .models import Gallery, GalleryImage
from .selectors import get_recent_gallery_images, gallery_category, gallery_category_label


class GalleryShowcaseTests(TestCase):
    def make_gallery(self, title, description='', category='', days_ago=0):
        g = Gallery.objects.create(
            title=title,
            description=description,
            category=category,
            date=date.today() - timedelta(days=days_ago),
        )
        GalleryImage.objects.create(gallery=g, image='gallery/test.jpg', caption=f'{title} photo', order=1)
        return g

    def test_selector_returns_one_photo_per_category(self):
        self.make_gallery("Ta'aleem Convention Highlights", 'Annual convention moments', 'events', days_ago=1)
        self.make_gallery("Annual Convention Awards", 'More convention moments', 'events', days_ago=2)
        self.make_gallery('Islamiyya Graduation 2026', 'Graduation day', 'graduation', days_ago=3)
        self.make_gallery('Community Outreach Visit', 'Visiting members', 'outreach', days_ago=4)

        picked = get_recent_gallery_images(8)
        categories = [gallery_category(img.gallery) for img in picked]
        self.assertEqual(len(categories), len(set(categories)))
        self.assertEqual(set(categories), {'events', 'graduation', 'outreach'})
        albums = [img.gallery.title for img in picked]
        self.assertEqual(len(albums), len(set(albums)))

    def test_selector_infers_category_for_untagged_galleries(self):
        g1 = self.make_gallery('Ramadan Iftar Programme', 'Charity iftar for orphans')
        g2 = self.make_gallery('Qur’an Competition Finals', 'Tajweed and hifz awards')
        g3 = self.make_gallery('Ta’aleem Convention Highlights', 'Annual convention moments')
        self.assertEqual(gallery_category(g1), 'welfare')
        self.assertEqual(gallery_category(g2), 'islamiyya')
        self.assertEqual(gallery_category_label(g1), 'Welfare & Charity')

        self.assertEqual(gallery_category(g2), 'islamiyya')
        self.assertEqual(gallery_category(g3), 'islamiyya')
        picked = get_recent_gallery_images(8)
        self.assertEqual(len(picked), 2)
        self.assertEqual({gallery_category(img.gallery) for img in picked}, {'welfare', 'islamiyya'})

    def test_selector_skips_duplicate_categories_and_respects_limit(self):
        for i, cat in enumerate(['events', 'graduation', 'outreach', 'welfare', 'sports']):
            self.make_gallery(f'Album {i}', category=cat, days_ago=i)
        picked = get_recent_gallery_images(3)
        self.assertEqual(len(picked), 3)
        self.assertEqual(len({gallery_category(img.gallery) for img in picked}), 3)

    def test_selector_ignores_empty_images(self):
        g = Gallery.objects.create(title='Empty album', category='events')
        GalleryImage.objects.create(gallery=g, image='', caption='No image')
        self.assertEqual(get_recent_gallery_images(8), [])

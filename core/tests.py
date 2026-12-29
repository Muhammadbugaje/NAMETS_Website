from unittest import mock

from django.contrib.auth import get_user_model
from django.test import TestCase

from communications.models import Announcement
from core.media_signals import (
    delete_cloudinary_asset, delete_media_value, media_fields_for,
)

User = get_user_model()


class MediaSignalTests(TestCase):
    """Cloud/local media is cleaned up when rows are deleted or replaced."""

    def test_announcement_delete_destroys_cloudinary_image(self):
        ann = Announcement.objects.create(
            title='Notice', slug='notice', image='announcements/notice-1')
        with mock.patch('cloudinary.uploader.destroy',
                        return_value={'result': 'ok'}) as destroy:
            ann.delete()
        self.assertTrue(destroy.called)
        args, kwargs = destroy.call_args_list[0]
        self.assertEqual(args[0], 'announcements/notice-1')
        self.assertEqual(kwargs['resource_type'], 'image')
        self.assertEqual(kwargs['type'], 'upload')
        self.assertTrue(kwargs['invalidate'])

    def test_announcement_image_replacement_deletes_old_asset(self):
        ann = Announcement.objects.create(
            title='Notice', slug='notice-2', image='announcements/old')
        with mock.patch('cloudinary.uploader.destroy',
                        return_value={'result': 'ok'}) as destroy:
            ann.image = 'announcements/new'
            ann.save()
        self.assertTrue(destroy.called)
        self.assertEqual(destroy.call_args_list[0][0][0], 'announcements/old')

    def test_profile_picture_replacement_cleans_old_file(self):
        user = User.objects.create_user(
            email='media-user@namets.test', password='StrongPass123!',
            profile_picture='profiles/old.jpg')
        field = User._meta.get_field('profile_picture')
        with mock.patch('core.media_signals.delete_media_value') as delete:
            user.profile_picture = 'profiles/new.jpg'
            user.save()
        delete.assert_called_once()
        value, used_field = delete.call_args[0]
        self.assertEqual(value, 'profiles/old.jpg')
        self.assertIs(used_field, field)

    def test_protected_logo_is_never_destroyed(self):
        with mock.patch('cloudinary.uploader.destroy') as destroy:
            self.assertFalse(delete_cloudinary_asset('Namets_oaapzr'))
        destroy.assert_not_called()

    def test_cloudinary_delete_retries_with_alternate_type(self):
        with mock.patch(
                'cloudinary.uploader.destroy',
                side_effect=[{'result': 'not found'}, {'result': 'ok'}]) as destroy:
            ok = delete_cloudinary_asset(
                'docs/handbook', resource_type='raw', upload_type='upload')
        self.assertTrue(ok)
        self.assertEqual(destroy.call_count, 2)
        self.assertEqual(destroy.call_args_list[1].kwargs['resource_type'], 'image')

    def test_plain_file_value_uses_storage_delete(self):
        field = User._meta.get_field('profile_picture')
        storage = field.storage
        with mock.patch.object(storage, 'delete') as storage_delete:
            ok = delete_media_value('profiles/pic.jpg', field)
        self.assertTrue(ok)
        storage_delete.assert_called_once_with('profiles/pic.jpg')

    def test_media_fields_include_cloudinary_and_profile_image(self):
        ann_names = {f.name for f in media_fields_for(Announcement)}
        self.assertIn('image', ann_names)
        user_names = {f.name for f in media_fields_for(User)}
        self.assertIn('profile_picture', user_names)


# ---------------------------------------------------------------------------
# Shared Hijri calendar helper
# ---------------------------------------------------------------------------
class HijriCalendarTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()

    def test_uses_aladhan_and_caches_result(self):
        from datetime import date
        from core.hijri import hijri_for

        with mock.patch('core.hijri._fetch_aladhan',
                        return_value=(1448, 7, 20)) as fetch:
            first = hijri_for(date(2026, 12, 29))
            second = hijri_for(date(2026, 12, 29))
        fetch.assert_called_once()
        self.assertEqual(first['formatted'], '20 Rajab 1448 AH')
        self.assertEqual(first['weekday'], 'Tuesday')
        self.assertEqual(first['source'], 'aladhan')
        self.assertEqual(second, first)

    def test_falls_back_to_calculation_when_lookup_fails(self):
        from datetime import date
        from core.hijri import hijri_for

        with mock.patch('core.hijri._fetch_aladhan', return_value=None):
            out = hijri_for(date(2026, 12, 29))
        self.assertEqual(out['source'], 'calculated')
        self.assertEqual(out['formatted'], '20 Rajab 1448 AH')
        self.assertEqual(out['month_name'], 'Rajab')
        self.assertEqual(out['month_ar'], 'رَجَب')

    def test_lookup_can_be_disabled(self):
        from datetime import date
        from django.test import override_settings
        from core.hijri import hijri_for

        with override_settings(HIJRI_LOOKUP_ENABLED=False), \
                mock.patch('core.hijri.requests.get') as get:
            out = hijri_for(date(2026, 12, 25))
        get.assert_not_called()
        self.assertEqual(out['source'], 'calculated')
        self.assertEqual(out['weekday'], 'Friday')


# ---------------------------------------------------------------------------
# Hero slide motion videos (optional, paired desktop + mobile)
# ---------------------------------------------------------------------------
class HeroSlideVideoValidationTests(TestCase):
    @staticmethod
    def _upload(name, size=64):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return SimpleUploadedFile(name, b'0' * size, content_type='video/mp4')

    @staticmethod
    def _png():
        import io
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        buf = io.BytesIO()
        Image.new('RGB', (8, 8), (15, 61, 46)).save(buf, format='PNG')
        return SimpleUploadedFile('hero.png', buf.getvalue(), content_type='image/png')

    def test_videos_must_be_uploaded_as_a_pair(self):
        from django.core.exceptions import ValidationError
        from core.models import HeroSlide

        slide = HeroSlide(video_desktop=self._upload('desk.mp4'))
        with self.assertRaises(ValidationError) as ctx:
            slide.clean()
        self.assertIn('both a desktop and a mobile', str(ctx.exception))

    def test_unsupported_extension_is_rejected(self):
        from django.core.exceptions import ValidationError
        from core.models import HeroSlide

        slide = HeroSlide(video_desktop=self._upload('desk.avi'),
                          video_mobile=self._upload('mob.avi'))
        with self.assertRaises(ValidationError) as ctx:
            slide.clean()
        self.assertIn('MP4', str(ctx.exception))
        self.assertIn('WebM', str(ctx.exception))

    def test_oversize_video_is_rejected(self):
        from django.core.exceptions import ValidationError
        from core.models import HeroSlide

        slide = HeroSlide(video_desktop=self._upload('desk.mp4', 256),
                          video_mobile=self._upload('mob.mp4', 64))
        with mock.patch.dict('core.models.HERO_VIDEO_MAX_BYTES',
                             {'video_desktop': 128, 'video_mobile': 128}):
            with self.assertRaises(ValidationError) as ctx:
                slide.clean()
        self.assertIn('keep the clip under', str(ctx.exception))

    def test_valid_pair_passes_and_exposes_urls(self):
        from core.models import HeroSlide

        slide = HeroSlide(video_desktop=self._upload('desk.mp4'),
                          video_mobile=self._upload('mob.webm'))
        slide.clean()
        self.assertTrue(slide.has_video)
        self.assertTrue(slide.video_desktop_url.endswith('.mp4'))
        self.assertTrue(slide.video_mobile_url.endswith('.webm'))
        self.assertFalse(HeroSlide().has_video)

    def test_form_requires_both_videos(self):
        from core.forms import HeroSlideForm

        form = HeroSlideForm(
            data={'title': 'Motion slide', 'order': 0},
            files={
                'desktop_image': self._png(),
                'mobile_image': self._png(),
                'video_desktop': self._upload('desk.mp4'),
            },
        )
        self.assertFalse(form.is_valid())
        self.assertIn('both a desktop and a mobile', str(form.errors))

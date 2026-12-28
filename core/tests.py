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

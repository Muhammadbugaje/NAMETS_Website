import json
import tempfile
from datetime import timedelta
from pathlib import Path
from unittest.mock import MagicMock, patch

from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from . import ui_i18n
from .models import UiTranslation


class UiTranslationTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        sample = {
            'version': 1,
            'count': 3,
            'hash': 'sample-hash-1',
            'strings': ['Home', 'Sign in', 'Welcome back, {name}!'],
        }
        cls._tmp = tempfile.TemporaryDirectory()
        cls.catalog_path = str(Path(cls._tmp.name) / 'ui_catalog.json')
        Path(cls.catalog_path).write_text(json.dumps(sample), encoding='utf-8')

    @classmethod
    def tearDownClass(cls):
        cls._tmp.cleanup()
        super().tearDownClass()

    def setUp(self):
        self._settings = override_settings(
            UI_TRANSLATION_CATALOG=self.catalog_path,
            GEMINI_API_KEY='test-key',
            UI_TRANSLATIONS_TTL_HOURS=24,
        )
        self._settings.enable()
        self.addCleanup(self._settings.disable)

    def _ready_row(self, lang='ha', *, generated_at=None, strings=None):
        return UiTranslation.objects.create(
            lang=lang,
            source_hash='sample-hash-1',
            status=UiTranslation.STATUS_READY,
            strings=strings if strings is not None else {
                'Home': 'Gida', 'Sign in': 'Shiga',
                'Welcome back, {name}!': 'Barka da dawowa, {name}!',
            },
            source_count=3,
            translated_count=3,
            generated_at=generated_at or timezone.now(),
        )

    def test_catalog_extraction_output_is_complete(self):
        with override_settings(UI_TRANSLATION_CATALOG=ui_i18n.CATALOG_PATH):
            catalog = ui_i18n.load_catalog()
        self.assertGreater(catalog['count'], 4000)
        self.assertEqual(catalog['count'], len(catalog['strings']))
        self.assertEqual(len(catalog['strings']), len(set(catalog['strings'])))
        self.assertEqual(len(catalog['hash']), 64)
        joined = '\n'.join(catalog['strings'])
        self.assertIn('Sign in', joined)
        self.assertIn('Welcome back', joined)

    def test_parsing_and_malformed_repair(self):
        good = MagicMock(text='["Gida", "Shiga"]')
        with override_settings(GEMINI_TRANSLATION_FALLBACK_MODELS=''):
            with patch.object(ui_i18n, '_gemini_generate', return_value=good) as gen:
                out = ui_i18n.translate_strings(['Home', 'Sign in'], 'ha')
        self.assertEqual(out, ['Gida', 'Shiga'])
        self.assertEqual(gen.call_count, 1)

        # A response with the wrong length triggers batch splitting and repair.
        responses = [
            MagicMock(text='["only one"]'),
            MagicMock(text='["Gida"]'),
            MagicMock(text='["Shiga"]'),
        ]
        with override_settings(GEMINI_TRANSLATION_FALLBACK_MODELS=''):
            with patch.object(ui_i18n, '_gemini_generate', side_effect=responses) as gen:
                out = ui_i18n.translate_strings(['Home', 'Sign in'], 'ha')
        self.assertEqual(out, ['Gida', 'Shiga'])
        self.assertEqual(gen.call_count, 3)

    def test_model_fallback_on_network_error(self):
        ok = MagicMock(text='["Gida"]')
        with patch.object(ui_i18n, '_gemini_generate',
                          side_effect=[RuntimeError('503 unavailable'), ok]) as gen:
            out = ui_i18n.translate_strings(['Home'], 'ha')
        self.assertEqual(out, ['Gida'])
        self.assertEqual(gen.call_count, 2)

    def test_unconfigured_is_safe_and_never_calls_gemini(self):
        with override_settings(GEMINI_API_KEY=''):
            with patch.object(ui_i18n, '_gemini_generate') as gen:
                payload = ui_i18n.get_bundle('ha')
                row = ui_i18n.build_bundle('ha')
        self.assertEqual(payload['status'], 'missing')
        self.assertFalse(payload['configured'])
        self.assertEqual(payload['strings'], {})
        self.assertIsNone(row)
        self.assertFalse(gen.called)

    def test_ready_bundle_served_from_cache_without_refresh(self):
        self._ready_row('ha')
        with patch.object(ui_i18n, 'schedule_refresh') as sched:
            payload = ui_i18n.get_bundle('ha')
        self.assertEqual(payload['status'], 'ready')
        self.assertFalse(payload['stale'])
        self.assertFalse(payload['refreshing'])
        self.assertEqual(payload['strings']['Home'], 'Gida')
        self.assertFalse(sched.called)

    def test_stale_bundle_triggers_single_background_refresh(self):
        old = timezone.now() - timedelta(hours=25)
        row = self._ready_row('ha', generated_at=old)
        row.save(update_fields=['generated_at'])
        with patch.object(ui_i18n, 'schedule_refresh', return_value=True) as sched:
            payload = ui_i18n.get_bundle('ha')
        self.assertTrue(payload['stale'])
        self.assertTrue(payload['refreshing'])
        # Stale cached strings are still served immediately.
        self.assertEqual(payload['strings']['Home'], 'Gida')
        sched.assert_called_once_with('ha')

    def test_hash_change_invalidates_cache(self):
        row = self._ready_row('ha')
        row.source_hash = 'old-hash'
        row.save(update_fields=['source_hash'])
        self.assertTrue(ui_i18n.is_stale(row, ui_i18n.load_catalog()))

    def test_build_bundle_persists_complete_bundle(self):
        translations = {
            'Home': 'Gida',
            'Sign in': 'Shiga',
            'Welcome back, {name}!': 'Barka da dawowa, {name}!',
        }
        with patch.object(ui_i18n, 'translate_strings',
                          side_effect=lambda batch, code: [translations[s] for s in batch]):
            row = ui_i18n.build_bundle('ha', force=True)
        self.assertEqual(row.status, UiTranslation.STATUS_READY)
        self.assertEqual(row.strings, translations)
        self.assertEqual(row.source_hash, 'sample-hash-1')
        self.assertEqual(row.source_count, 3)
        self.assertEqual(row.translated_count, 3)
        self.assertIsNotNone(row.generated_at)
        self.assertFalse(ui_i18n.is_stale(row))

    def test_copy_repair_heuristics_skip_code_and_citations(self):
        self.assertTrue(ui_i18n._looks_like_untranslated_copy(
            'Memo submitted for approval. Required signatories have been notified.'))
        self.assertTrue(ui_i18n._looks_like_untranslated_copy(
            'Miracles of the Messenger ﷺ'))
        self.assertFalse(ui_i18n._looks_like_untranslated_copy(
            '(prefers-reduced-motion: reduce)'))
        self.assertFalse(ui_i18n._looks_like_untranslated_copy(
            'quran-layout quran-layout-modern'))
        self.assertFalse(ui_i18n._looks_like_untranslated_copy(
            'Sahih al-Bukhari 3576; Sahih Muslim 1783; Ibn Kathir, al-Bidaya.'))
        self.assertFalse(ui_i18n._looks_like_untranslated_copy('CC BY 4.0'))

    def test_build_bundle_re_requests_copied_english_copy(self):
        sample = {
            'version': 1,
            'count': 3,
            'hash': 'copy-repair-hash',
            'strings': [
                'Home',
                'Memos are private to their recipients and signatories.',
                'Sahih al-Bukhari 3576; Sahih Muslim 1783.',
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            path = str(Path(tmp) / 'ui_catalog.json')
            Path(path).write_text(json.dumps(sample), encoding='utf-8')
            calls = []

            def fake_translate(strings, code, **kwargs):
                calls.append((list(strings), kwargs.get('repair', False)))
                out = []
                for s in strings:
                    if s == 'Home':
                        out.append('Gida')
                    elif kwargs.get('repair'):
                        out.append('Bayanan sirri ne ga masu karɓa da masu sa hannu.')
                    else:
                        out.append(s)
                return out

            with override_settings(UI_TRANSLATION_CATALOG=path):
                with patch.object(ui_i18n, 'translate_strings',
                                  side_effect=fake_translate):
                    row = ui_i18n.build_bundle('ha', force=True)
        self.assertEqual(row.status, UiTranslation.STATUS_READY)
        self.assertEqual(
            row.strings['Memos are private to their recipients and signatories.'],
            'Bayanan sirri ne ga masu karɓa da masu sa hannu.')
        # Citation-only strings are left untouched and never sent to repair.
        self.assertEqual(
            row.strings['Sahih al-Bukhari 3576; Sahih Muslim 1783.'],
            'Sahih al-Bukhari 3576; Sahih Muslim 1783.')
        self.assertTrue(any(repair for _, repair in calls))
        repaired_inputs = [batch for batch, repair in calls if repair]
        self.assertEqual(len(repaired_inputs), 1)
        self.assertEqual(
            repaired_inputs[0],
            ['Memos are private to their recipients and signatories.'])

    def test_build_bundle_failure_marks_error_and_keeps_fallback(self):
        with patch.object(ui_i18n, 'translate_strings',
                          side_effect=ui_i18n.TranslationError('Gemini down')):
            row = ui_i18n.build_bundle('fr', force=True)
        self.assertEqual(row.status, UiTranslation.STATUS_ERROR)
        self.assertIn('Gemini down', row.last_error)
        self.assertEqual(row.strings, {})
        # API still responds with safe English fallback, never a 500.
        response = self.client.get('/api/v1/i18n/fr')
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data['lang'], 'fr')
        self.assertEqual(data['strings'], {})

    def test_partial_failure_keeps_previous_translation_bundle(self):
        old = timezone.now() - timedelta(hours=25)
        row = self._ready_row('ha', generated_at=old)
        row.save(update_fields=['generated_at'])
        with patch.object(ui_i18n, 'translate_strings',
                          side_effect=ui_i18n.TranslationError('Gemini down')):
            updated = ui_i18n.build_bundle('ha', force=True)
        self.assertEqual(updated.status, UiTranslation.STATUS_ERROR)
        self.assertEqual(updated.strings['Home'], 'Gida')

    def test_public_api_and_invalid_language(self):
        self._ready_row('ha')
        response = self.client.get('/api/v1/i18n/ha')
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data['strings']['Sign in'], 'Shiga')
        self.assertEqual(data['lang'], 'ha')
        self.assertIn('Cache-Control', response)
        bad = self.client.get('/api/v1/i18n/zz')
        self.assertEqual(bad.status_code, 404)
        status = self.client.get('/api/v1/i18n/status')
        self.assertEqual(status.status_code, 200)
        words = status.json()
        self.assertTrue(words['configured'])
        self.assertEqual(len(words['languages']), len(ui_i18n.SUPPORTED_LANGS))

    def test_admin_refresh_endpoint_requires_staff(self):
        with patch.object(ui_i18n, 'schedule_refresh', return_value=True) as sched:
            r = self.client.post('/api/v1/i18n/refresh/ha')
        self.assertIn(r.status_code, (401, 403))
        self.assertFalse(sched.called)
        from django.contrib.auth import get_user_model
        User = get_user_model()
        admin = User.objects.create_user(
            email='i18n-admin@example.com', password='pw123456',
            is_staff=True)
        self.client.force_login(admin)
        with patch.object(ui_i18n, 'schedule_refresh', return_value=True) as sched:
            r = self.client.post('/api/v1/i18n/refresh/ha')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()['scheduled'])
        sched.assert_called_once_with('ha', force=True)

    def test_management_command_if_stale_and_no_key(self):
        import io
        out = io.StringIO()
        with override_settings(GEMINI_API_KEY=''):
            call_command('sync_ui_translations', '--all', '--if-stale', stdout=out)
        self.assertIn('GEMINI_API_KEY is not set', out.getvalue())
        with patch.object(ui_i18n, 'build_bundle') as build:
            call_command('sync_ui_translations', '--lang', 'ha', '--force',
                         stdout=io.StringIO())
        build.assert_called_once_with('ha', force=True)

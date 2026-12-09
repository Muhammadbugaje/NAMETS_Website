from django.test import Client, TestCase

from .hadith_text import hadith_parts
from .models import Hadith, HadithChapter, HadithCollection


class HadithTextSplitTests(TestCase):
    def test_quoted_matn_and_narrator(self):
        parts = hadith_parts(
            'حَدَّثَنَا الْحُمَيْدِيُّ، قَالَ حَدَّثَنَا سُفْيَانُ، قَالَ سَمِعْتُ عُمَرَ بْنَ الْخَطَّابِ يَقُولُ: '
            'سَمِعْتُ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ يَقُولُ: " إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ "',
            'Narrated \'Umar bin Al-Khattab: I heard Allah\'s Messenger (ﷺ) saying, '
            '"The reward of deeds depends upon the intentions."')
        self.assertEqual(parts['matn_ar'], 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ')
        self.assertIn('حَدَّثَنَا الْحُمَيْدِيُّ', parts['isnad_ar'])
        self.assertEqual(parts['matn_en'], 'The reward of deeds depends upon the intentions.')
        self.assertEqual(parts['narrator'], 'Umar bin Al-Khattab')

    def test_no_quote_falls_back_to_whole_text(self):
        parts = hadith_parts('قال عبد الله بن عمر سمعت رسول الله يقول كذا', '')
        self.assertEqual(parts['matn_ar'], 'قال عبد الله بن عمر سمعت رسول الله يقول كذا')
        self.assertEqual(parts['isnad_ar'], '')


class HadithDetailNeighboursTests(TestCase):
    def setUp(self):
        self.c = Client()
        col = HadithCollection.objects.create(slug='test-col', name_en='Test Collection')
        ch = HadithChapter.objects.create(collection=col, number=1, title_en='Chap One', title_ar='باب')
        for n in (1, 3, 4):
            Hadith.objects.create(
                collection=col, chapter=ch, number_in_book=n,
                arabic=f'حَدَّثَنَا فُلَانٌ، عَنْ فُلَانٍ قَالَ: "حديث رقم {n} طويل بما يكفي للاقتباس هنا"',
                translation=f'Narrated Abu Test: "Translation number {n} with enough length."',
                is_publishable=True)

    def test_prev_next_skip_gaps(self):
        first = self.c.get('/api/v1/islam/hadith/collections/test-col/1').json()
        self.assertIsNone(first['prev_number'])
        self.assertEqual(first['next_number'], 3)
        self.assertIn('حديث رقم 1', first['matn_ar'])
        self.assertEqual(first['narrator'], 'Abu Test')
        self.assertEqual(first['chapter_number'], 1)

        third = self.c.get('/api/v1/islam/hadith/collections/test-col/3').json()
        self.assertEqual(third['prev_number'], 1)
        self.assertEqual(third['next_number'], 4)

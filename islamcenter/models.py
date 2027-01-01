"""Islam Center data model.

Design rules
------------
1. Content is data, not code: every module, unit and media row is editable in
   the admin and can be switched off without a deploy.
2. Every publishable row points at a source. ``audit_provenance`` refuses to
   publish content that cannot be traced.
3. Progress and XP are append-only ledgers. A cached total is never the truth.
"""

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


# ---------------------------------------------------------------------------
# Content spine
# ---------------------------------------------------------------------------
class ProphetWorldSetting(models.Model):
    """Singleton admin switches for the Tree of the Prophets 3D world."""
    islam_3d = models.BooleanField(default=True, verbose_name='islam.3d — whole 3D world')
    islam_audio = models.BooleanField(default=True, verbose_name='islam.audio — all sound in 3D world')
    islam_weather = models.BooleanField(default=True, verbose_name='islam.weather — rain, dust, lightning')
    islam_3d_intro = models.BooleanField(default=True, verbose_name='islam.3d_intro — seed-to-tree intro')
    islam_3d_quality_override = models.CharField(max_length=12,blank=True,default='',choices=[('','Automatic'),('low','Low'),('medium','Medium'),('high','High')], verbose_name='islam.3d_quality_override')
    islam_3d_garden_hunt = models.BooleanField(default=False, verbose_name='islam.3d_garden_hunt — optional hidden object')

    class Meta: verbose_name = 'Prophet world setting'; verbose_name_plural='Prophet world setting'
    def __str__(self): return 'Prophet world feature switches'
    def save(self,*args,**kwargs):
        self.pk=1;return super().save(*args,**kwargs)


class IslamMedia(models.Model):
    KIND_IMAGE = 'image'
    KIND_AUDIO = 'audio'
    KIND_VIDEO = 'video'
    KIND_MODEL = 'model3d'
    KIND_FONT = 'font'
    KIND_PDF = 'pdf'
    KIND_CHOICES = [
        (KIND_IMAGE, 'Image'),
        (KIND_AUDIO, 'Audio'),
        (KIND_VIDEO, 'Video'),
        (KIND_MODEL, '3D model'),
        (KIND_FONT, 'Font'),
        (KIND_PDF, 'PDF'),
    ]

    kind = models.CharField(max_length=12, choices=KIND_CHOICES, default=KIND_IMAGE)
    file = models.FileField(upload_to='islam/media/', blank=True, null=True)
    external_url = models.URLField(max_length=600, blank=True)
    alt = models.CharField(max_length=240, blank=True)
    credit = models.CharField(max_length=240, blank=True)
    license = models.CharField(max_length=160, blank=True)
    source_url = models.URLField(max_length=600, blank=True)
    sha256 = models.CharField(max_length=64, blank=True)
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Islam media'
        verbose_name_plural = 'Islam media'

    def __str__(self):
        return self.alt or self.external_url or f'media #{self.pk}'

    @property
    def url(self):
        if self.external_url:
            return self.external_url
        try:
            return self.file.url
        except Exception:
            return ''

    def clean(self):
        if not self.url:
            raise ValidationError('Media needs a file or an external URL.')


class IslamVideo(models.Model):
    """Admin-curated tutorial recording or a lesson/section companion video.

    Bytes for the required thumbnail live in the database (like MosquePhoto)
    and are served through the public API, so uploads work in every
    environment without external media storage. External hosts are limited to
    YouTube, Google Drive, Cloudinary, Telegram/WhatsApp or direct files.
    """
    KIND_TUTORIAL = 'tutorial'
    KIND_LESSON = 'lesson'
    KIND_CHOICES = [
        (KIND_TUTORIAL, 'Tutorial video'),
        (KIND_LESSON, 'Lesson / section video'),
    ]

    PROVIDER_YOUTUBE = 'youtube'
    PROVIDER_DRIVE = 'drive'
    PROVIDER_CLOUDINARY = 'cloudinary'
    PROVIDER_TELEGRAM = 'telegram'
    PROVIDER_WHATSAPP = 'whatsapp'
    PROVIDER_DIRECT = 'direct'
    PROVIDER_CHOICES = [
        (PROVIDER_YOUTUBE, 'YouTube'),
        (PROVIDER_DRIVE, 'Google Drive'),
        (PROVIDER_CLOUDINARY, 'Cloudinary'),
        (PROVIDER_TELEGRAM, 'Telegram'),
        (PROVIDER_WHATSAPP, 'WhatsApp'),
        (PROVIDER_DIRECT, 'Direct video link'),
    ]

    kind = models.CharField(max_length=12, choices=KIND_CHOICES, default=KIND_TUTORIAL)
    slug = models.SlugField(max_length=180, unique=True, blank=True)
    title = models.CharField(max_length=220)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=80, blank=True, default='Getting started')
    labels = models.JSONField(default=list, blank=True)
    provider = models.CharField(max_length=16, choices=PROVIDER_CHOICES, default=PROVIDER_DIRECT)
    url = models.URLField(max_length=800)
    thumbnail = models.BinaryField(blank=True, default=b'')
    thumbnail_content_type = models.CharField(max_length=80, blank=True, default='image/jpeg')
    thumbnail_filename = models.CharField(max_length=255, blank=True, default='')
    duration_label = models.CharField(max_length=32, blank=True, default='')
    order = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    unit = models.ForeignKey(
        'IslamUnit', null=True, blank=True, on_delete=models.CASCADE,
        related_name='videos')
    section_index = models.PositiveIntegerField(null=True, blank=True)
    section_title = models.CharField(max_length=220, blank=True, default='')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='islam_videos')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'id']
        indexes = [
            models.Index(fields=['kind', 'is_published', 'order']),
            models.Index(fields=['unit', 'section_index', 'order']),
        ]
        verbose_name = 'Islam video'
        verbose_name_plural = 'Islam videos'

    def __str__(self):
        return self.title

    @property
    def thumbnail_url(self):
        return f'/api/v1/islam/videos/{self.pk}/thumbnail'


class IslamSource(models.Model):
    KIND_QURAN = 'quran'
    KIND_HADITH = 'hadith'
    KIND_TAFSIR = 'tafsir'
    KIND_BOOK = 'book'
    KIND_FATWA = 'fatwa'
    KIND_DATASET = 'dataset'
    KIND_OTHER = 'other'
    KIND_CHOICES = [
        (KIND_QURAN, 'Quran'),
        (KIND_HADITH, 'Hadith'),
        (KIND_TAFSIR, 'Tafsir'),
        (KIND_BOOK, 'Book'),
        (KIND_FATWA, 'Fatwa'),
        (KIND_DATASET, 'Dataset'),
        (KIND_OTHER, 'Other'),
    ]

    GRADE_QURAN = 'quran'
    GRADE_MUTAWATIR = 'mutawatir'
    GRADE_SAHIH = 'sahih'
    GRADE_HASAN = 'hasan'
    GRADE_DAIF = 'daif'
    GRADE_SCHOLARLY = 'scholarly'
    GRADE_DISPUTED = 'disputed'
    GRADE_NONE = 'none'
    GRADE_CHOICES = [
        (GRADE_QURAN, 'Quran'),
        (GRADE_MUTAWATIR, 'Mutawatir'),
        (GRADE_SAHIH, 'Sahih'),
        (GRADE_HASAN, 'Hasan'),
        (GRADE_DAIF, 'Daif'),
        (GRADE_SCHOLARLY, 'Scholarly opinion'),
        (GRADE_DISPUTED, 'Disputed'),
        (GRADE_NONE, 'Not graded'),
    ]

    kind = models.CharField(max_length=12, choices=KIND_CHOICES, default=KIND_OTHER)
    citation = models.CharField(max_length=300)
    detail = models.TextField(blank=True)
    url = models.URLField(max_length=600, blank=True)
    author = models.CharField(max_length=200, blank=True)
    publisher = models.CharField(max_length=200, blank=True)
    year = models.CharField(max_length=20, blank=True)
    grade = models.CharField(max_length=12, choices=GRADE_CHOICES, default=GRADE_NONE)
    license = models.CharField(max_length=160, blank=True)
    retrieved_at = models.DateTimeField(null=True, blank=True)
    import_batch = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['kind', 'citation']
        verbose_name = 'Islam source'
        verbose_name_plural = 'Islam sources'

    def __str__(self):
        return self.citation


class IslamModule(models.Model):
    KIND_QURAN = 'quran'
    KIND_HADITH = 'hadith'
    KIND_SIRAH = 'sirah'
    KIND_PROPHETS = 'prophets'
    KIND_TAUHEED = 'tauheed'
    KIND_FIQH = 'fiqh'
    KIND_TAJWEED = 'tajweed'
    KIND_DUAS = 'duas'
    KIND_HISTORY = 'history'
    KIND_LEARNING = 'learning'
    KIND_KIDS = 'kids'
    KIND_CHOICES = [
        (KIND_QURAN, 'Quran'),
        (KIND_HADITH, 'Hadith'),
        (KIND_SIRAH, 'Sirah'),
        (KIND_PROPHETS, 'Prophets'),
        (KIND_TAUHEED, 'Tauheed'),
        (KIND_FIQH, 'Fiqh'),
        (KIND_TAJWEED, 'Tajweed'),
        (KIND_DUAS, 'Duas'),
        (KIND_HISTORY, 'History'),
        (KIND_LEARNING, 'Learning'),
        (KIND_KIDS, 'Kids'),
    ]

    AUDIENCE_PUBLIC = 'public'
    AUDIENCE_STUDENT = 'student'
    AUDIENCE_KIDS = 'kids'
    AUDIENCE_ALL = 'all'
    AUDIENCE_CHOICES = [
        (AUDIENCE_PUBLIC, 'Public'),
        (AUDIENCE_STUDENT, 'Signed-in students'),
        (AUDIENCE_KIDS, 'Kids'),
        (AUDIENCE_ALL, 'Everyone'),
    ]

    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=160)
    subtitle = models.CharField(max_length=240, blank=True)
    kind = models.CharField(max_length=16, choices=KIND_CHOICES, default=KIND_LEARNING)
    description_md = models.TextField(blank=True)
    icon = models.CharField(max_length=60, blank=True, default='book')
    accent = models.CharField(max_length=30, blank=True, default='emerald')
    hero_media = models.ForeignKey(
        IslamMedia, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='module_heroes')
    audience = models.CharField(max_length=12, choices=AUDIENCE_CHOICES, default=AUDIENCE_ALL)
    requires_auth = models.BooleanField(default=False)
    enabled = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)
    est_minutes = models.PositiveIntegerField(default=0)
    prerequisite = models.ForeignKey(
        'self', null=True, blank=True, on_delete=models.SET_NULL,
        related_name='unlocks')
    version = models.CharField(max_length=20, default='1.0')
    changelog = models.TextField(blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'title']
        indexes = [
            models.Index(fields=['enabled', 'audience', 'order']),
            models.Index(fields=['kind']),
        ]

    def __str__(self):
        return self.title

    @property
    def is_live(self):
        return self.enabled and (self.published_at is None or self.published_at <= timezone.now())


class IslamUnit(models.Model):
    TYPE_LESSON = 'lesson'
    TYPE_CHAPTER = 'chapter'
    TYPE_TIMELINE = 'timeline'
    TYPE_ARTICLE = 'article'
    TYPE_QUIZ = 'quiz'
    TYPE_PRACTICE = 'practice'
    TYPE_CHOICES = [
        (TYPE_LESSON, 'Lesson'),
        (TYPE_CHAPTER, 'Chapter'),
        (TYPE_TIMELINE, 'Timeline'),
        (TYPE_ARTICLE, 'Article'),
        (TYPE_QUIZ, 'Quiz'),
        (TYPE_PRACTICE, 'Practice'),
    ]

    module = models.ForeignKey(IslamModule, on_delete=models.CASCADE, related_name='units')
    parent = models.ForeignKey(
        'self', null=True, blank=True, on_delete=models.CASCADE,
        related_name='children')
    slug = models.SlugField(max_length=160)
    title = models.CharField(max_length=200)
    summary = models.TextField(blank=True)
    body_md = models.TextField(blank=True)
    objectives = models.JSONField(
        default=list, blank=True,
        help_text='What the learner should be able to do by the end.')
    word_count = models.PositiveIntegerField(default=0)
    language = models.CharField(max_length=8, default='en')
    order = models.PositiveIntegerField(default=0)
    est_minutes = models.PositiveIntegerField(default=5)
    content_type = models.CharField(max_length=12, choices=TYPE_CHOICES, default=TYPE_LESSON)
    is_published = models.BooleanField(default=False)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'title']
        unique_together = [('module', 'slug', 'language')]
        indexes = [models.Index(fields=['module', 'is_published', 'order'])]

    def __str__(self):
        return f'{self.module.slug} / {self.title}'

    @property
    def is_live(self):
        return self.is_published and (self.published_at is None or self.published_at <= timezone.now())


class IslamGlossaryTerm(models.Model):
    """A key term for one lesson, with a short definition the reader can tap."""
    unit = models.ForeignKey(
        IslamUnit, on_delete=models.CASCADE, related_name='glossary_terms')
    term = models.CharField(max_length=120)
    definition = models.TextField()
    aliases = models.JSONField(default=list, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'term']
        unique_together = [('unit', 'term')]

    def __str__(self):
        return f'{self.unit_id}: {self.term}'


class IslamBlock(models.Model):
    KIND_MARKDOWN = 'markdown'
    KIND_IMAGE = 'image'
    KIND_AUDIO = 'audio'
    KIND_VIDEO = 'video'
    KIND_MODEL = 'model3d'
    KIND_AYAH = 'ayah'
    KIND_HADITH = 'hadith'
    KIND_DUA = 'dua'
    KIND_CALLOUT = 'callout'
    KIND_QUIZ = 'quiz'
    KIND_TIMELINE = 'timeline'
    KIND_CHOICES = [
        (KIND_MARKDOWN, 'Markdown'),
        (KIND_IMAGE, 'Image'),
        (KIND_AUDIO, 'Audio'),
        (KIND_VIDEO, 'Video'),
        (KIND_MODEL, '3D model'),
        (KIND_AYAH, 'Quran ayah'),
        (KIND_HADITH, 'Hadith'),
        (KIND_DUA, 'Dua'),
        (KIND_CALLOUT, 'Callout'),
        (KIND_QUIZ, 'Quiz'),
        (KIND_TIMELINE, 'Timeline'),
    ]

    unit = models.ForeignKey(IslamUnit, on_delete=models.CASCADE, related_name='blocks')
    order = models.PositiveIntegerField(default=0)
    kind = models.CharField(max_length=12, choices=KIND_CHOICES, default=KIND_MARKDOWN)
    payload = models.JSONField(default=dict, blank=True)
    media = models.ForeignKey(
        IslamMedia, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='blocks')
    source = models.ForeignKey(
        IslamSource, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='blocks')

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f'{self.unit_id}:{self.kind}:{self.order}'


# ---------------------------------------------------------------------------
# Quran
# ---------------------------------------------------------------------------
class QuranSurah(models.Model):
    number = models.PositiveSmallIntegerField(unique=True)
    name_ar = models.CharField(max_length=80)
    name_en = models.CharField(max_length=120)
    name_translit = models.CharField(max_length=120, blank=True)
    revelation_place = models.CharField(max_length=20, blank=True)
    verses_count = models.PositiveSmallIntegerField(default=0)
    words_count = models.PositiveIntegerField(default=0)
    letters_count = models.PositiveIntegerField(default=0)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['number']

    def __str__(self):
        return f'{self.number}. {self.name_en}'


class QuranAyah(models.Model):
    surah = models.ForeignKey(QuranSurah, on_delete=models.CASCADE, related_name='ayahs')
    number = models.PositiveSmallIntegerField()
    text_uthmani = models.TextField()
    text_simple = models.TextField(blank=True)
    juz = models.PositiveSmallIntegerField(default=1)
    page = models.PositiveSmallIntegerField(default=1)
    hizb = models.PositiveSmallIntegerField(default=1)
    sajda = models.BooleanField(default=False)

    class Meta:
        ordering = ['surah__number', 'number']
        unique_together = [('surah', 'number')]
        indexes = [
            models.Index(fields=['surah', 'number']),
            models.Index(fields=['juz']),
        ]

    def __str__(self):
        return f'{self.surah.number}:{self.number}'


class QuranEdition(models.Model):
    KIND_TRANSLATION = 'translation'
    KIND_TRANSLITERATION = 'transliteration'
    KIND_TAFSIR = 'tafsir'
    KIND_CHOICES = [
        (KIND_TRANSLATION, 'Translation'),
        (KIND_TRANSLITERATION, 'Transliteration'),
        (KIND_TAFSIR, 'Tafsir'),
    ]

    slug = models.SlugField(max_length=80, unique=True)
    kind = models.CharField(max_length=20, choices=KIND_CHOICES, default=KIND_TRANSLATION)
    language = models.CharField(max_length=8, default='en')
    name = models.CharField(max_length=160)
    translator = models.CharField(max_length=200, blank=True)
    publisher = models.CharField(max_length=200, blank=True)
    license = models.CharField(max_length=160, blank=True)
    source_url = models.URLField(max_length=600, blank=True)
    is_default = models.BooleanField(default=False)
    enabled = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'language', 'name']

    def __str__(self):
        return self.name


class QuranTranslation(models.Model):
    edition = models.ForeignKey(QuranEdition, on_delete=models.CASCADE, related_name='translations')
    ayah = models.ForeignKey(QuranAyah, on_delete=models.CASCADE, related_name='translations')
    text = models.TextField()
    footnotes = models.TextField(blank=True)

    class Meta:
        unique_together = [('edition', 'ayah')]
        indexes = [models.Index(fields=['edition', 'ayah'])]

    def __str__(self):
        return f'{self.edition.slug} {self.ayah}'


class QuranTafsir(models.Model):
    edition = models.ForeignKey(
        QuranEdition, on_delete=models.CASCADE, related_name='tafsirs',
        limit_choices_to={'kind': QuranEdition.KIND_TAFSIR})
    ayah = models.ForeignKey(QuranAyah, on_delete=models.CASCADE, related_name='tafsirs')
    text = models.TextField()

    class Meta:
        unique_together = [('edition', 'ayah')]
        indexes = [models.Index(fields=['edition', 'ayah'])]

    def __str__(self):
        return f'{self.edition.slug} {self.ayah}'


# ---------------------------------------------------------------------------
# Hadith
# ---------------------------------------------------------------------------
class HadithCollection(models.Model):
    slug = models.SlugField(max_length=60, unique=True)
    name_en = models.CharField(max_length=160)
    name_ar = models.CharField(max_length=160, blank=True)
    author = models.CharField(max_length=200, blank=True)
    authenticity = models.CharField(max_length=60, blank=True)
    source_url = models.URLField(max_length=600, blank=True)
    license = models.CharField(max_length=160, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'name_en']

    def __str__(self):
        return self.name_en


class HadithChapter(models.Model):
    collection = models.ForeignKey(HadithCollection, on_delete=models.CASCADE, related_name='chapters')
    number = models.PositiveIntegerField()
    title_en = models.CharField(max_length=300, blank=True)
    title_ar = models.CharField(max_length=300, blank=True)
    parent = models.ForeignKey(
        'self', null=True, blank=True, on_delete=models.CASCADE,
        related_name='children')

    class Meta:
        ordering = ['number']
        unique_together = [('collection', 'number')]

    def __str__(self):
        return f'{self.collection.slug} ch.{self.number}'


class Hadith(models.Model):
    collection = models.ForeignKey(HadithCollection, on_delete=models.CASCADE, related_name='hadiths')
    chapter = models.ForeignKey(
        HadithChapter, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='hadiths')
    number_in_book = models.PositiveIntegerField()
    arabic = models.TextField()
    translation = models.TextField(blank=True)
    translator = models.CharField(max_length=200, blank=True)
    grade = models.CharField(max_length=40, blank=True)
    graded_by = models.CharField(max_length=200, blank=True)
    is_publishable = models.BooleanField(default=False)
    source_url = models.URLField(max_length=600, blank=True)
    import_batch = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['collection__order', 'number_in_book']
        unique_together = [('collection', 'number_in_book')]
        indexes = [
            models.Index(fields=['collection', 'number_in_book']),
            models.Index(fields=['collection', 'is_publishable']),
        ]

    def __str__(self):
        return f'{self.collection.slug} {self.number_in_book}'


# ---------------------------------------------------------------------------
# Duas
# ---------------------------------------------------------------------------
class DuaCategory(models.Model):
    slug = models.SlugField(max_length=80, unique=True)
    title = models.CharField(max_length=160)
    title_ar = models.CharField(max_length=160, blank=True)
    icon = models.CharField(max_length=60, blank=True, default='hands')
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'title']
        verbose_name_plural = 'Dua categories'

    def __str__(self):
        return self.title


class Dua(models.Model):
    category = models.ForeignKey(DuaCategory, on_delete=models.CASCADE, related_name='duas')
    title = models.CharField(max_length=200)
    arabic = models.TextField()
    transliteration = models.TextField(blank=True)
    translation = models.TextField(blank=True)
    reference = models.CharField(max_length=300, blank=True)
    source = models.ForeignKey(
        IslamSource, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='duas')
    audio = models.ForeignKey(
        IslamMedia, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='duas')
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'title']

    def __str__(self):
        return self.title


# ---------------------------------------------------------------------------
# Learning
# ---------------------------------------------------------------------------
class LearningPath(models.Model):
    LEVEL_BEGINNER = 'beginner'
    LEVEL_INTERMEDIATE = 'intermediate'
    LEVEL_ADVANCED = 'advanced'
    LEVEL_CHOICES = [
        (LEVEL_BEGINNER, 'Beginner'),
        (LEVEL_INTERMEDIATE, 'Intermediate'),
        (LEVEL_ADVANCED, 'Advanced'),
    ]

    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=200)
    description_md = models.TextField(blank=True)
    level = models.CharField(max_length=16, choices=LEVEL_CHOICES, default=LEVEL_BEGINNER)
    audience = models.CharField(
        max_length=12, choices=IslamModule.AUDIENCE_CHOICES,
        default=IslamModule.AUDIENCE_ALL)
    est_weeks = models.PositiveSmallIntegerField(default=4)
    is_published = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'title']

    def __str__(self):
        return self.title


class PathModule(models.Model):
    path = models.ForeignKey(LearningPath, on_delete=models.CASCADE, related_name='modules')
    module = models.ForeignKey(IslamModule, on_delete=models.CASCADE, related_name='paths')
    order = models.PositiveIntegerField(default=0)
    is_required = models.BooleanField(default=True)

    class Meta:
        ordering = ['order']
        unique_together = [('path', 'module')]

    def __str__(self):
        return f'{self.path.slug} → {self.module.slug}'


class Enrollment(models.Model):
    STATUS_ACTIVE = 'active'
    STATUS_COMPLETED = 'completed'
    STATUS_PAUSED = 'paused'
    STATUS_CHOICES = [
        (STATUS_ACTIVE, 'Active'),
        (STATUS_COMPLETED, 'Completed'),
        (STATUS_PAUSED, 'Paused'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_enrollments')
    path = models.ForeignKey(LearningPath, on_delete=models.CASCADE, related_name='enrollments')
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default=STATUS_ACTIVE)
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = [('user', 'path')]
        ordering = ['-started_at']

    def __str__(self):
        return f'{self.user} → {self.path.slug}'


class UnitProgress(models.Model):
    STATUS_NOT_STARTED = 'not_started'
    STATUS_IN_PROGRESS = 'in_progress'
    STATUS_COMPLETED = 'completed'
    STATUS_CHOICES = [
        (STATUS_NOT_STARTED, 'Not started'),
        (STATUS_IN_PROGRESS, 'In progress'),
        (STATUS_COMPLETED, 'Completed'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_unit_progress')
    unit = models.ForeignKey(IslamUnit, on_delete=models.CASCADE, related_name='progress')
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_IN_PROGRESS)
    seconds_spent = models.PositiveIntegerField(default=0)
    last_position = models.JSONField(default=dict, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = [('user', 'unit')]
        ordering = ['-started_at']

    def __str__(self):
        return f'{self.user} {self.unit_id} {self.status}'


class XPTransaction(models.Model):
    REASON_UNIT = 'unit_complete'
    REASON_QUIZ = 'quiz_pass'
    REASON_QUIZ_BONUS = 'quiz_bonus'
    REASON_MODULE = 'module_complete'
    REASON_HIFZ_REVIEW = 'hifz_review'
    REASON_HIFZ_NEW = 'hifz_new'
    REASON_STREAK = 'streak'
    REASON_DAILY = 'daily'
    REASON_TAJWEED = 'tajweed'
    REASON_CHOICES = [
        (REASON_UNIT, 'Unit completed'),
        (REASON_QUIZ, 'Quiz passed'),
        (REASON_QUIZ_BONUS, 'Quiz score bonus'),
        (REASON_MODULE, 'Module completed'),
        (REASON_HIFZ_REVIEW, 'Hifz review'),
        (REASON_HIFZ_NEW, 'New portion memorised'),
        (REASON_STREAK, 'Streak milestone'),
        (REASON_DAILY, 'Daily learning'),
        (REASON_TAJWEED, 'Tajweed course'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_xp')
    amount = models.IntegerField()
    reason = models.CharField(max_length=24, choices=REASON_CHOICES)
    ref_type = models.CharField(max_length=40, blank=True)
    ref_id = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['user', '-created_at']), models.Index(fields=['created_at'])]

    def __str__(self):
        return f'{self.user} {self.amount:+d} {self.reason}'


class UserLevel(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_level')
    xp_total = models.PositiveIntegerField(default=0)
    level = models.PositiveSmallIntegerField(default=1)
    placement_level = models.PositiveSmallIntegerField(null=True, blank=True)
    on_leaderboard = models.BooleanField(default=True, help_text='The learner agrees to be listed on the weekly leaderboard.')
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.user} L{self.level} ({self.xp_total} XP)'


class Streak(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_streak')
    current = models.PositiveIntegerField(default=0)
    longest = models.PositiveIntegerField(default=0)
    last_active_date = models.DateField(null=True, blank=True)
    freezes_left = models.PositiveSmallIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.user} {self.current}d'


class Badge(models.Model):
    slug = models.SlugField(max_length=80, unique=True)
    title = models.CharField(max_length=160)
    description = models.CharField(max_length=300, blank=True)
    icon = models.CharField(max_length=60, blank=True)
    rule = models.JSONField(default=dict, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'title']

    def __str__(self):
        return self.title


class UserBadge(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_badges')
    badge = models.ForeignKey(Badge, on_delete=models.CASCADE, related_name='awards')
    awarded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [('user', 'badge')]
        ordering = ['-awarded_at']

    def __str__(self):
        return f'{self.user} → {self.badge.slug}'


class IslamQuiz(models.Model):
    module = models.ForeignKey(
        IslamModule, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='quizzes')
    unit = models.ForeignKey(
        IslamUnit, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='quizzes')
    title = models.CharField(max_length=200)
    pass_mark = models.PositiveSmallIntegerField(default=80)
    time_limit_minutes = models.PositiveSmallIntegerField(default=0)
    is_assessed = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    difficulty = models.CharField(
        choices=[('easy', 'Easy'), ('medium', 'Medium'), ('hard', 'Hard')],
        default='medium', max_length=8,
    )

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title


class IslamQuestion(models.Model):
    DIFFICULTY_EASY = 'easy'
    DIFFICULTY_MEDIUM = 'medium'
    DIFFICULTY_HARD = 'hard'
    DIFFICULTY_CHOICES = [
        (DIFFICULTY_EASY, 'Easy'),
        (DIFFICULTY_MEDIUM, 'Medium'),
        (DIFFICULTY_HARD, 'Hard'),
    ]

    quiz = models.ForeignKey(IslamQuiz, on_delete=models.CASCADE, related_name='questions')
    text = models.TextField()
    options = models.JSONField(default=list)
    correct_index = models.PositiveSmallIntegerField(default=0)
    explanation = models.TextField(blank=True)
    section = models.CharField(max_length=200, blank=True)
    source = models.ForeignKey(
        IslamSource, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='questions')
    difficulty = models.CharField(max_length=8, choices=DIFFICULTY_CHOICES, default=DIFFICULTY_MEDIUM)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return self.text[:60]


class IslamQuizAttempt(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_quiz_attempts')
    quiz = models.ForeignKey(IslamQuiz, on_delete=models.CASCADE, related_name='attempts')
    score = models.PositiveIntegerField(default=0)
    total = models.PositiveIntegerField(default=0)
    percentage = models.FloatField(default=0)
    answers = models.JSONField(default=list, blank=True)
    question_ids = models.JSONField(default=list, blank=True)
    passed = models.BooleanField(default=False)
    taken_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-taken_at']

    def __str__(self):
        return f'{self.user} {self.quiz_id} {self.score}/{self.total}'


class QuranListeningPosition(models.Model):
    """Where a user last stopped in the Qur'an reader, synced to the database
    so it survives browser data loss and is available on every device."""
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='quran_positions')
    surah = models.PositiveSmallIntegerField()
    ayah = models.PositiveSmallIntegerField()
    reciter = models.CharField(max_length=64, blank=True, default='')
    playback = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        constraints = [
            models.UniqueConstraint(fields=['user'], name='one_quran_position_per_user'),
        ]

    def __str__(self):
        return f'{self.user} · {self.surah}:{self.ayah}'


class PlaybackPosition(models.Model):
    """Last stop for any narrated medium (hadith, prophet story, study lesson).

    The Qur'an keeps its richer ``QuranListeningPosition`` (surah/ayah/reciter
    plus playback prefs). Everything else stores a small, medium-specific JSON
    blob here so listening resumes on the exact passage, paragraph or chunk
    the reader stopped at — on any device.
    """
    MEDIUM_HADITH = 'hadith'
    MEDIUM_PROPHET = 'prophet'
    MEDIUM_STUDY = 'study'
    MEDIUM_SIRAH = 'sirah'
    MEDIUM_CHOICES = [
        (MEDIUM_HADITH, 'Hadith'),
        (MEDIUM_PROPHET, 'Prophet story'),
        (MEDIUM_STUDY, 'Study lesson'),
        (MEDIUM_SIRAH, 'Sirah'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='playback_positions')
    medium = models.CharField(max_length=16, choices=MEDIUM_CHOICES)
    key = models.CharField(max_length=200)
    position = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'medium', 'key'],
                name='one_playback_position_per_medium_key'),
        ]
        indexes = [
            models.Index(
                fields=['user', 'medium', '-updated_at'],
                name='islamcenter_user_id_2b6c7a_idx'),
        ]

    def __str__(self):
        return f'{self.user} · {self.medium}:{self.key}'


# ---------------------------------------------------------------------------
# Hifz and plans
# ---------------------------------------------------------------------------
class HifzPortion(models.Model):
    STATUS_LEARNING = 'learning'
    STATUS_MEMORISED = 'memorised'
    STATUS_NEEDS_REVIEW = 'needs_review'
    STATUS_CHOICES = [
        (STATUS_LEARNING, 'Learning'),
        (STATUS_MEMORISED, 'Memorised'),
        (STATUS_NEEDS_REVIEW, 'Needs review'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_hifz')
    surah = models.ForeignKey(QuranSurah, on_delete=models.CASCADE, related_name='hifz_portions')
    ayah_start = models.PositiveSmallIntegerField(default=1)
    ayah_end = models.PositiveSmallIntegerField()
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_LEARNING)
    strength = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['surah__number', 'ayah_start']
        unique_together = [('user', 'surah', 'ayah_start', 'ayah_end')]

    def __str__(self):
        return f'{self.user} {self.surah.number}:{self.ayah_start}-{self.ayah_end}'


class HifzReview(models.Model):
    RESULT_NEEDED_HELP = 'needed_help'
    RESULT_FINE = 'fine'
    RESULT_FLUENT = 'fluent'
    RESULT_CHOICES = [
        (RESULT_NEEDED_HELP, 'Needed help'),
        (RESULT_FINE, 'Fine'),
        (RESULT_FLUENT, 'Fluent'),
    ]

    portion = models.ForeignKey(HifzPortion, on_delete=models.CASCADE, related_name='reviews')
    due_date = models.DateField()
    interval_days = models.PositiveSmallIntegerField(default=1)
    result = models.CharField(max_length=16, choices=RESULT_CHOICES, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['due_date']

    def __str__(self):
        return f'{self.portion_id} due {self.due_date}'


class LearningPlan(models.Model):
    KIND_HIFZ = 'hifz'
    KIND_KHATMAH = 'khatmah'
    KIND_CUSTOM = 'custom'
    KIND_CHOICES = [
        (KIND_HIFZ, 'Hifz'),
        (KIND_KHATMAH, 'Khatmah'),
        (KIND_CUSTOM, 'Custom'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_plans')
    kind = models.CharField(max_length=12, choices=KIND_CHOICES, default=KIND_CUSTOM)
    title = models.CharField(max_length=200, blank=True)
    target_date = models.DateField(null=True, blank=True)
    daily_target = models.PositiveIntegerField(default=0)
    config = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user} {self.kind}'


class DailyActivity(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_daily')
    date = models.DateField()
    xp = models.PositiveIntegerField(default=0)
    minutes = models.PositiveIntegerField(default=0)
    units_completed = models.PositiveIntegerField(default=0)
    prayers_logged = models.PositiveSmallIntegerField(default=0)

    class Meta:
        unique_together = [('user', 'date')]
        ordering = ['-date']
        indexes = [models.Index(fields=['user', '-date'])]

    def __str__(self):
        return f'{self.user} {self.date} {self.xp}xp'


# ---------------------------------------------------------------------------
# Certificates
# ---------------------------------------------------------------------------
class Certificate(models.Model):
    KIND_MODULE = 'module'
    KIND_PATH = 'path'
    KIND_FINAL = 'final'
    KIND_AWARD = 'award'
    KIND_CHOICES = [
        (KIND_MODULE, 'Module'),
        (KIND_PATH, 'Path'),
        (KIND_FINAL, 'Final assessment'),
        (KIND_AWARD, 'Award / appreciation'),
    ]

    STATUS_PENDING = 'pending'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'
    STATUS_REVOKED = 'revoked'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending review'),
        (STATUS_APPROVED, 'Approved'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_REVOKED, 'Revoked'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_certificates')
    kind = models.CharField(max_length=8, choices=KIND_CHOICES)
    module = models.ForeignKey(
        IslamModule, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='certificates')
    path = models.ForeignKey(
        LearningPath, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='certificates')
    number = models.CharField(max_length=40, unique=True)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default=STATUS_PENDING)
    score = models.FloatField(null=True, blank=True)
    issued_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='islam_certificates_approved')
    approved_at = models.DateTimeField(null=True, blank=True)
    pdf_url = models.URLField(max_length=600, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    requested_at = models.DateTimeField(null=True, blank=True)
    design_snapshot = models.JSONField(
        default=dict, blank=True,
        help_text='Immutable copy of the certificate design and signatory '
                  'signatures captured when the certificate was issued.')
    is_published = models.BooleanField(
        default=False, db_index=True,
        help_text='Approved certificate published to the profile and public '
                  'certificates section (ICT Officer / publisher only).')
    published_at = models.DateTimeField(null=True, blank=True)
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name='islam_certificates_published')
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['number']), models.Index(fields=['status'])]

    def __str__(self):
        return f'{self.number} ({self.status})'


class CertificateReview(models.Model):
    certificate = models.ForeignKey(Certificate, on_delete=models.CASCADE, related_name='reviews')
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='islam_certificate_reviews')
    decision = models.CharField(max_length=12, choices=Certificate.STATUS_CHOICES)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.certificate_id} {self.decision}'


# ---------------------------------------------------------------------------
# Permissions and audit
# ---------------------------------------------------------------------------
class CertificateDesign(models.Model):
    """Admin-editable certificate template.

    A single row (key='active') holds the template JSON used for new
    certificates. Every issued certificate receives a snapshot in
    ``Certificate.design_snapshot`` so editing the active design never alters
    a certificate that already left the office.
    """

    KEY_ACTIVE = 'active'
    key = models.CharField(max_length=40, unique=True, default=KEY_ACTIVE)
    config = models.JSONField(default=dict, blank=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='islam_certificate_designs')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['key']
        permissions = [
            ('manage_certificate_design',
             'Can customise the certificate design canvas'),
            ('publish_certificate',
             'Can verify, publish and unpublish certificates'),
        ]

    def __str__(self):
        return f'Certificate design ({self.key})'


class CertificateCanvasDesign(models.Model):
    """A named, reusable editable canvas design.

    Editing and saving updates only the chosen row; "Save as new" creates a
    separate row so an existing design is never overwritten by accident.
    Certificates store their own frozen copy of the canvas in metadata /
    design_snapshot, so later design edits never rewrite issued awards.
    """

    name = models.CharField(max_length=120, unique=True)
    description = models.CharField(max_length=240, blank=True)
    config = models.JSONField(default=dict, blank=True)
    # ``is_default`` marks built-in, read-only presets.  ``is_site_default``
    # is chosen by a super admin and is what "Reset to default" restores.
    is_default = models.BooleanField(default=False, db_index=True)
    is_site_default = models.BooleanField(default=False, db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name='certificate_canvas_designs_created')
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name='certificate_canvas_designs_updated')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_default', 'name', 'id']

    def __str__(self):
        return self.name


class CertificateApproval(models.Model):
    """One signatory's decision on a certificate request.

    Two roles must approve before an issued certificate is downloadable:
    the Wakeel and the Secretary General. The PNG snapshot of the signer's
    active Exco signature is captured here at approval time, so a later
    signature change never alters what was signed.
    """

    ROLE_WAKEEL = 'wakeel'
    ROLE_SECRETARY_GENERAL = 'secretary_general'
    ROLE_CHOICES = [
        (ROLE_WAKEEL, 'Wakeel'),
        (ROLE_SECRETARY_GENERAL, 'Secretary General'),
    ]

    DECISION_APPROVED = 'approved'
    DECISION_REJECTED = 'rejected'
    DECISION_REVOKED = 'revoked'
    DECISION_CHOICES = [
        (DECISION_APPROVED, 'Approved'),
        (DECISION_REJECTED, 'Rejected'),
        (DECISION_REVOKED, 'Revoked'),
    ]

    certificate = models.ForeignKey(
        Certificate, on_delete=models.CASCADE, related_name='approvals')
    role = models.CharField(max_length=24, choices=ROLE_CHOICES)
    decision = models.CharField(max_length=12, choices=DECISION_CHOICES)
    approver = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='islam_certificate_approvals')
    approver_name = models.CharField(max_length=200, blank=True)
    note = models.TextField(blank=True)
    signature_data = models.TextField(
        blank=True,
        help_text='Base64-encoded transparent PNG captured from the signer '
                  'at the moment of approval (never served as a media URL).')
    signature_sha256 = models.CharField(max_length=64, blank=True)
    decided_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['decided_at', 'id']
        indexes = [
            models.Index(fields=['certificate', 'role']),
            models.Index(fields=['certificate', '-decided_at']),
        ]

    def __str__(self):
        return f'{self.certificate_id} {self.role} {self.decision}'


class IslamEditor(models.Model):
    ROLE_EDITOR = 'editor'
    ROLE_REVIEWER = 'reviewer'
    ROLE_ADMIN = 'admin'
    ROLE_CHOICES = [
        (ROLE_EDITOR, 'Editor'),
        (ROLE_REVIEWER, 'Reviewer'),
        (ROLE_ADMIN, 'Administrator'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='islam_editor_roles')
    module = models.ForeignKey(
        IslamModule, null=True, blank=True, on_delete=models.CASCADE,
        related_name='editors',
        help_text='Leave blank for a global role.')
    role = models.CharField(max_length=12, choices=ROLE_CHOICES, default=ROLE_EDITOR)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [('user', 'module', 'role')]

    def __str__(self):
        return f'{self.user} {self.role} {self.module or "global"}'


class IslamAuditLog(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='islam_audit')
    action = models.CharField(max_length=40)
    model = models.CharField(max_length=60)
    object_id = models.CharField(max_length=64, blank=True)
    before = models.JSONField(default=dict, blank=True)
    after = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['model', 'object_id'])]

    def __str__(self):
        return f'{self.action} {self.model}#{self.object_id}'


class MemorizationPlan(models.Model):
    """A student's guided ḥifẓ plan for one surah (pace → daily chunks)."""

    PACE_BEGINNER = 'beginner'
    PACE_INTERMEDIATE = 'intermediate'
    PACE_EXPERIENCED = 'experienced'
    PACE_CHOICES = [
        (PACE_BEGINNER, 'Beginner — slow'),
        (PACE_INTERMEDIATE, 'Intermediate — average'),
        (PACE_EXPERIENCED, 'Experienced — fast'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='memorization_plans')
    surah_number = models.PositiveSmallIntegerField()
    surah_name = models.CharField(max_length=120, blank=True)
    pace = models.CharField(max_length=16, choices=PACE_CHOICES, default=PACE_INTERMEDIATE)
    start_ayah = models.PositiveSmallIntegerField(default=1)
    total_verses = models.PositiveIntegerField()
    chunk_size = models.PositiveIntegerField(default=5)
    total_days = models.PositiveIntegerField(default=7)
    completed_ranges = models.JSONField(default=list)  # [[from_ayah, to_ayah], ...]
    remind_time = models.CharField(max_length=5, blank=True)  # "HH:MM" local, '' = off
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        indexes = [models.Index(fields=['user', 'is_active'])]

    def __str__(self):
        return f'{self.user} · Surah {self.surah_number} ({self.pace})'

    @property
    def end_ayah(self):
        return max(self.start_ayah or 1, (self.start_ayah or 1) + (self.total_verses or 1) - 1)

    def completed_set(self):
        start = max(1, self.start_ayah or 1)
        end = self.end_ayah
        done = set()
        for lo, hi in self.completed_ranges or []:
            done.update(range(max(start, lo), min(hi, end) + 1))
        return done


class MemorizationAttempt(models.Model):
    """One scored recitation check. Only the score is kept — never the
    audio itself (recognition runs in the browser; nothing is uploaded)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='memorization_attempts')
    surah_number = models.PositiveSmallIntegerField()
    ayah_number = models.PositiveSmallIntegerField()
    score = models.PositiveSmallIntegerField(null=True, blank=True)
    passed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['user', 'surah_number', 'ayah_number'])]

    def __str__(self):
        return f'{self.user} · {self.surah_number}:{self.ayah_number} · {self.score}'


# ---------------------------------------------------------------------------
# Tajweed course. The lessons themselves are in islamcenter/tajweed/.
# ---------------------------------------------------------------------------
class TajweedProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='tajweed_progress')
    lesson = models.CharField(max_length=60, help_text='For example "raa/3", "raa/test" or "noon/jump".')
    stars = models.PositiveSmallIntegerField(default=1)
    times = models.PositiveIntegerField(default=1)
    first_done = models.DateTimeField(auto_now_add=True)
    last_done = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'lesson'], name='tajweed_one_row_per_lesson')]
        verbose_name_plural = 'Tajweed progress'

    def __str__(self):
        return f'{self.user} {self.lesson} ({self.stars})'


class TajweedMistake(models.Model):
    """An exercise the learner got wrong and has not yet put right."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='tajweed_mistakes')
    lesson = models.CharField(max_length=60)
    seed = models.PositiveSmallIntegerField(default=0)
    index = models.PositiveSmallIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [models.UniqueConstraint(fields=['user', 'lesson', 'seed', 'index'], name='tajweed_mistake_once')]


class TajweedExam(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='tajweed_exams')
    seed = models.PositiveIntegerField()
    score = models.PositiveSmallIntegerField(null=True, blank=True)
    total = models.PositiveSmallIntegerField(default=40)
    passed = models.BooleanField(default=False)
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-started_at']

    def __str__(self):
        return f'{self.user} {self.score if self.score is not None else "-"}/{self.total}'

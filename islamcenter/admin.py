from django.contrib import admin, messages
from django.utils import timezone

from .models import (
    Badge, Certificate, CertificateReview, DailyActivity, Dua, DuaCategory,
    Enrollment, Hadith, HadithChapter, HadithCollection, HifzPortion, HifzReview,
    IslamAuditLog, IslamBlock, IslamEditor, IslamMedia, IslamModule, IslamQuestion,
    IslamQuiz, IslamQuizAttempt, IslamSource, IslamUnit, IslamVideo, LearningPath, PathModule,
    ProphetWorldSetting, QuranAyah, QuranEdition, QuranSurah, QuranTafsir, QuranTranslation, Streak,
    UnitProgress, UserBadge, UserLevel, XPTransaction,
)


class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(ProphetWorldSetting)
class ProphetWorldSettingAdmin(admin.ModelAdmin):
    list_display=('islam_3d','islam_audio','islam_weather','islam_3d_intro','islam_3d_quality_override','islam_3d_garden_hunt')
    def has_add_permission(self,request): return not ProphetWorldSetting.objects.exists()
    def has_delete_permission(self,request,obj=None): return False


@admin.register(IslamModule)
class IslamModuleAdmin(admin.ModelAdmin):
    list_display = ('title', 'kind', 'audience', 'enabled', 'order', 'version', 'updated_at')
    list_editable = ('enabled', 'order')
    list_filter = ('kind', 'audience', 'enabled', 'requires_auth')
    search_fields = ('title', 'slug', 'subtitle')
    prepopulated_fields = {'slug': ('title',)}
    readonly_fields = ('created_at', 'updated_at')

    def save_model(self, request, obj, form, change):
        if obj.enabled and obj.published_at is None:
            obj.published_at = timezone.now()
        super().save_model(request, obj, form, change)
        IslamAuditLog.objects.create(
            user=request.user if request.user.is_authenticated else None,
            action='update' if change else 'create',
            model='IslamModule', object_id=str(obj.pk),
            after={'title': obj.title, 'enabled': obj.enabled},
        )


class IslamBlockInline(admin.TabularInline):
    model = IslamBlock
    extra = 0
    fields = ('order', 'kind', 'payload', 'media', 'source')


@admin.register(IslamUnit)
class IslamUnitAdmin(admin.ModelAdmin):
    list_display = ('title', 'module', 'content_type', 'language', 'is_published', 'order', 'est_minutes')
    list_editable = ('is_published', 'order')
    list_select_related = ('module',)
    list_per_page = 50
    list_filter = ('module', 'content_type', 'language', 'is_published')
    search_fields = ('title', 'slug', 'summary', 'body_md')
    prepopulated_fields = {'slug': ('title',)}
    inlines = [IslamBlockInline]
    readonly_fields = ('created_at', 'updated_at')


@admin.register(IslamSource)
class IslamSourceAdmin(admin.ModelAdmin):
    list_display = ('citation', 'kind', 'grade', 'publisher', 'license')
    list_filter = ('kind', 'grade')
    search_fields = ('citation', 'detail', 'author', 'publisher')


@admin.register(IslamVideo)
class IslamVideoAdmin(admin.ModelAdmin):
    list_display = ('title', 'kind', 'provider', 'category', 'unit', 'section_index',
                    'is_published', 'is_featured', 'order', 'updated_at')
    list_filter = ('kind', 'provider', 'is_published', 'is_featured', 'category')
    search_fields = ('title', 'description', 'slug', 'url', 'category')
    prepopulated_fields = {'slug': ('title',)}
    readonly_fields = ('created_at', 'updated_at')


@admin.register(IslamMedia)
class IslamMediaAdmin(admin.ModelAdmin):
    list_display = ('__str__', 'kind', 'credit', 'license', 'created_at')
    list_filter = ('kind',)
    search_fields = ('alt', 'credit', 'source_url')


@admin.register(QuranSurah)
class QuranSurahAdmin(admin.ModelAdmin):
    list_display = ('number', 'name_en', 'name_ar', 'revelation_place', 'verses_count')
    search_fields = ('name_en', 'name_ar', 'name_translit')
    ordering = ('number',)


@admin.register(QuranAyah)
class QuranAyahAdmin(admin.ModelAdmin):
    list_display = ('surah', 'number', 'juz', 'page', 'sajda')
    list_filter = ('surah', 'juz', 'sajda')
    search_fields = ('text_simple',)
    raw_id_fields = ('surah',)


@admin.register(QuranEdition)
class QuranEditionAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'kind', 'language', 'translator', 'is_default', 'enabled')
    list_editable = ('is_default', 'enabled')
    list_filter = ('kind', 'language', 'enabled')


@admin.register(QuranTranslation)
class QuranTranslationAdmin(admin.ModelAdmin):
    list_display = ('edition', 'ayah')
    list_filter = ('edition',)
    raw_id_fields = ('ayah',)


@admin.register(QuranTafsir)
class QuranTafsirAdmin(admin.ModelAdmin):
    list_display = ('edition', 'ayah')
    list_filter = ('edition',)
    raw_id_fields = ('ayah',)


@admin.register(HadithCollection)
class HadithCollectionAdmin(admin.ModelAdmin):
    list_display = ('name_en', 'slug', 'author', 'authenticity', 'order')
    prepopulated_fields = {'slug': ('name_en',)}


@admin.register(HadithChapter)
class HadithChapterAdmin(admin.ModelAdmin):
    list_display = ('collection', 'number', 'title_en')
    list_filter = ('collection',)
    search_fields = ('title_en', 'title_ar')


@admin.register(Hadith)
class HadithAdmin(admin.ModelAdmin):
    list_display = ('collection', 'number_in_book', 'grade', 'is_publishable')
    list_filter = ('collection', 'is_publishable', 'grade')
    search_fields = ('translation', 'arabic')
    raw_id_fields = ('chapter',)
    list_select_related = ('collection',)
    list_per_page = 50
    show_full_result_count = False


@admin.register(DuaCategory)
class DuaCategoryAdmin(admin.ModelAdmin):
    list_display = ('title', 'slug', 'order')
    prepopulated_fields = {'slug': ('title',)}


@admin.register(Dua)
class DuaAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'reference', 'order')
    list_filter = ('category',)
    search_fields = ('title', 'arabic', 'translation', 'reference')


@admin.register(LearningPath)
class LearningPathAdmin(admin.ModelAdmin):
    list_display = ('title', 'level', 'audience', 'est_weeks', 'is_published', 'order')
    list_editable = ('is_published', 'order')
    prepopulated_fields = {'slug': ('title',)}


@admin.register(PathModule)
class PathModuleAdmin(admin.ModelAdmin):
    list_display = ('path', 'module', 'order', 'is_required')
    list_filter = ('path',)


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ('user', 'path', 'status', 'started_at', 'completed_at')
    list_filter = ('status', 'path')
    search_fields = ('user__email', 'user__first_name', 'user__last_name')
    raw_id_fields = ('user',)


@admin.register(UnitProgress)
class UnitProgressAdmin(admin.ModelAdmin):
    list_display = ('user', 'unit', 'status', 'seconds_spent', 'completed_at')
    list_filter = ('status', 'unit__module')
    search_fields = ('user__email',)
    raw_id_fields = ('user', 'unit')


@admin.register(XPTransaction)
class XPTransactionAdmin(ReadOnlyAdmin):
    list_display = ('user', 'amount', 'reason', 'created_at')
    list_filter = ('reason',)
    search_fields = ('user__email',)


@admin.register(UserLevel)
class UserLevelAdmin(ReadOnlyAdmin):
    list_display = ('user', 'level', 'xp_total', 'updated_at')
    search_fields = ('user__email',)


@admin.register(Streak)
class StreakAdmin(ReadOnlyAdmin):
    list_display = ('user', 'current', 'longest', 'last_active_date', 'freezes_left')
    search_fields = ('user__email',)


@admin.register(Badge)
class BadgeAdmin(admin.ModelAdmin):
    list_display = ('title', 'slug', 'icon', 'order')
    prepopulated_fields = {'slug': ('title',)}


@admin.register(UserBadge)
class UserBadgeAdmin(ReadOnlyAdmin):
    list_display = ('user', 'badge', 'awarded_at')
    search_fields = ('user__email', 'badge__slug')


class IslamQuestionInline(admin.TabularInline):
    model = IslamQuestion
    extra = 0


@admin.register(IslamQuiz)
class IslamQuizAdmin(admin.ModelAdmin):
    list_display = ('title', 'module', 'pass_mark', 'is_assessed', 'is_published')
    list_filter = ('is_published', 'is_assessed', 'module')
    inlines = [IslamQuestionInline]


@admin.register(IslamQuizAttempt)
class IslamQuizAttemptAdmin(ReadOnlyAdmin):
    list_display = ('user', 'quiz', 'score', 'total', 'percentage', 'passed', 'taken_at')
    list_filter = ('passed',)
    search_fields = ('user__email',)


@admin.register(HifzPortion)
class HifzPortionAdmin(admin.ModelAdmin):
    list_display = ('user', 'surah', 'ayah_start', 'ayah_end', 'status', 'strength')
    list_filter = ('status', 'surah')
    search_fields = ('user__email',)
    raw_id_fields = ('user',)


@admin.register(HifzReview)
class HifzReviewAdmin(admin.ModelAdmin):
    list_display = ('portion', 'due_date', 'interval_days', 'result', 'reviewed_at')
    list_filter = ('result',)
    raw_id_fields = ('portion',)


@admin.register(Certificate)
class CertificateAdmin(admin.ModelAdmin):
    list_display = ('number', 'user', 'kind', 'status', 'score', 'issued_at')
    list_filter = ('kind', 'status')
    search_fields = ('number', 'user__email')
    readonly_fields = ('number', 'created_at')
    raw_id_fields = ('user', 'module', 'path')


@admin.register(CertificateReview)
class CertificateReviewAdmin(ReadOnlyAdmin):
    list_display = ('certificate', 'reviewer', 'decision', 'created_at')
    list_select_related = ('certificate', 'certificate__user', 'reviewer')
    list_filter = ('decision',)


@admin.register(IslamEditor)
class IslamEditorAdmin(admin.ModelAdmin):
    list_display = ('user', 'role', 'module', 'created_at')
    list_filter = ('role', 'module')
    search_fields = ('user__email',)


@admin.register(IslamAuditLog)
class IslamAuditLogAdmin(ReadOnlyAdmin):
    list_display = ('action', 'model', 'object_id', 'user', 'created_at')
    list_filter = ('action', 'model')
    search_fields = ('object_id', 'user__email')


@admin.register(DailyActivity)
class DailyActivityAdmin(ReadOnlyAdmin):
    list_display = ('user', 'date', 'xp', 'minutes', 'units_completed')
    search_fields = ('user__email',)

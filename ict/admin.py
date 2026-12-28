from django.contrib import admin

from .models import SupportRequest


@admin.register(SupportRequest)
class SupportRequestAdmin(admin.ModelAdmin):
    list_display = ('ticket', 'email', 'category', 'status', 'created_at', 'handled_by')
    list_filter = ('status', 'category')
    search_fields = ('email', 'full_name', 'identifier', 'subject', 'details')
    readonly_fields = ('created_at', 'updated_at', 'notified_at', 'resolved_at')

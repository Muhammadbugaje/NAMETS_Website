from django.urls import path
from . import views
from . import datahub_views
from . import exco_views

app_name = 'dashboards'

urlpatterns = [
    path('', views.dashboard, name='dashboard'),
    path('switch/<int:assignment_id>/', views.switch_office, name='switch_office'),
    path('manage-permissions/', views.manage_permissions, name='manage_permissions'),
    path('reassign/', views.reassign_office, name='reassign_office'),
    path('offices/', views.office_directory, name='office_directory'),
    path('activity/', views.activity_log, name='activity_log'),

    # DataHub (superadmin archive export/import + dataset tools)
    path('datahub/', exco_views.datahub_page, name='datahub'),
    path('datahub/export/', datahub_views.datahub_export, name='datahub_export'),
    path('datahub/import/preview/', datahub_views.datahub_import_preview, name='datahub_import_preview'),
    path('datahub/import/apply/', datahub_views.datahub_import_apply, name='datahub_import_apply'),

    path('alumni/', views.alumni_dashboard, name='alumni_dashboard'),
    path('directory/', views.alumni_directory, name='alumni_directory'),

    # Notifications inbox
    path('notifications/', exco_views.notifications_page, name='notifications'),
    path('inbox/', views.inbox, name='inbox'),
    path('inbox/mark-read/<int:pk>/', views.inbox_mark_read, name='inbox_mark_read'),
    path('inbox/mark-all-read/', views.inbox_mark_all_read, name='inbox_mark_all_read'),
    path('inbox/unread-count/', views.unread_count_api, name='unread_count_api'),

    # ============================================================
    # MESSAGING (instant messaging workspace)
    # ============================================================
    path('messages/', exco_views.messages_page, name='messages'),
    path('messages/sent/', views.messages_sent, name='messages_sent'),
    path('messages/compose/', views.message_compose, name='message_compose'),
    path('messages/unread-count/', views.messages_unread_api, name='messages_unread_api'),
    path('messages/<int:pk>/', views.message_detail, name='message_detail'),
    path('messages/<int:pk>/delete/', views.message_delete, name='message_delete'),
    path('messages/<int:pk>/pin/', views.message_toggle_pin, name='message_toggle_pin'),

    # Work Desk / tasks
    path('tasks/', exco_views.tasks_page, name='tasks'),

    # Memos
    path('memos/', exco_views.memos_page, name='memos'),
    path('memos/new/', exco_views.memo_form_page, name='memo_new'),
    path('memos/<int:pk>/', exco_views.memo_detail_page, name='memo_detail'),
    path('memos/<int:pk>/edit/', exco_views.memo_form_page, name='memo_edit'),

    # Administration hub
    path('settings/', exco_views.settings_page, name='settings'),
    path('roles/', exco_views.roles_page, name='roles'),
    path('executives/', exco_views.executives_page, name='executives'),

    # Studio pages (replaces the former React studio shell)
    path('islam-studio/', exco_views.islam_studio_page, name='islam_studio'),
    path('cbt-studio/', exco_views.cbt_studio_page, name='cbt_studio'),
    path('certificate-studio/', exco_views.certificate_studio_page, name='certificate_studio'),

    # Legacy React studio deep links -> Django pages
    path('settings-studio/', exco_views.legacy_settings_redirect, name='legacy_settings'),
    path('roles-studio/', exco_views.legacy_roles_redirect, name='legacy_roles'),
    path('executives-studio/', exco_views.legacy_executives_redirect, name='legacy_executives'),

    path('<path:rest>', exco_views.dashboard_catchall, name='dashboard_catchall'),
]

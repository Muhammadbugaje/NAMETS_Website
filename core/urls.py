from django.urls import path
from django.views.generic import RedirectView
from . import views
from . import views_hero
from . import impersonation_views

app_name = 'core'

urlpatterns = [
    path("health/", views.health_check, name="health_check"),
    path('sw.js', views.service_worker, name='service_worker'),
    path('robots.txt', views.robots, name='robots'),
    path('sitemap.xml', views.sitemap, name='sitemap'),
    path('favicon.ico', RedirectView.as_view(url='/static/images/logo/app-icon-180.png', permanent=False), name='favicon'),
    path('', RedirectView.as_view(url='/app/', permanent=False), name='root_redirect'),
    path('django-home/', views.homepage, name='homepage'),
    path('settings/', views.site_settings_view, name='site_settings'),
    # Phase 7 SPA shell (client-side routing under /app/)
    path('app/', views.spa, name='spa'),
    path('app/<path:rest>', views.spa, name='spa_route'),
    # ============================================================
    # HERO SLIDES (EXCO admin)
    # ============================================================
    path('admin/hero-slides/', views_hero.hero_slide_list, name='hero_slide_list'),
    path('admin/hero-slides/new/', views_hero.hero_slide_form, name='hero_slide_create'),
    path('admin/hero-slides/<int:pk>/edit/', views_hero.hero_slide_form, name='hero_slide_edit'),
    path('admin/hero-slides/<int:pk>/delete/', views_hero.hero_slide_delete, name='hero_slide_delete'),
    path('admin/hero-slides/<int:pk>/toggle/', views_hero.hero_slide_toggle, name='hero_slide_toggle'),
    path('terms/', views.terms, name='terms'),
    path('privacy/', views.privacy, name='privacy'),
    # ============================================================
    # SUPERUSER IMPERSONATION
    # ============================================================
    path('impersonate/', impersonation_views.pick_user, name='impersonate_pick'),
    path('impersonate/<int:pk>/start/', impersonation_views.start, name='impersonate_start'),
    path('impersonate/stop/', impersonation_views.stop, name='impersonate_stop'),
]

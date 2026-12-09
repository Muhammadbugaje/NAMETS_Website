"""
URL configuration for namets project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include

from api.api import api as api_v1
from django.conf import settings
from django.conf.urls.static import static
from communications.views_admin import send_custom_message
from django.shortcuts import redirect
from core.views import edge_cache_stub

urlpatterns = [
    path('', include('core.urls')),
    path('communications/', include('communications.urls')),
    path('events/', include('events.urls')),
    path('academics/', include('academics.urls')),
    path('lostfound/', include('lostfound.urls')),
    path('community/', include('community.urls')),
    path('gallery/', include('gallery.urls')),
    path('admin/communications/send-custom-message/', send_custom_message, name='admin_send_custom_message'),
    path('admin/', admin.site.urls),
    path("my_dashboard/", include("namets_notifications.urls")),
    path('importers/', include('core.importers.urls')),
    path('accounts/', include('accounts.urls')),
    path('dashboard/', include('dashboards.urls')),
    path('business/', include('business.urls')),
    path('ict/', include('ict.urls')),
    path('governance/', include('governance.urls')),
    # Phase 3 — versioned API (OpenAPI at /api/v1/openapi.json, docs at /api/v1/docs)
    path('api/cache/<path:key>', edge_cache_stub),
    path('api/v1/', api_v1.urls),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
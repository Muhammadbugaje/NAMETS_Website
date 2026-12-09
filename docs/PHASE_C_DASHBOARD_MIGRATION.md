# Phase C — Exco Dashboard unification (migration plan)

The executive portal is the **Django `dashboards` app** (`/dashboard/...`),
entered via `/accounts/namets-exco/` (portal_entry → Django session login →
office chooser). It is a federated shell: `templates/dashboards/base_dashboard.html`
renders a permission-gated sidebar whose links land in many apps
(communications, community, academics, business, governance, ict).

The public member portal (`/app/dashboard`, TypeScript) is a **separate**
product for students. Executives reach the portal from the member sidebar
("Exco Portal" → `/dashboard/`) using the same Django credentials.

## Rules for the recreation

1. Recreate the existing dashboard pages in TypeScript **inside the portal**
   (same URLs/features/data), page by page — do not invent parallel sections.
2. Keep one login: Django session (`django_auth` is first in the API AUTH
   stack). TS pages in the portal must work with the session cookie.
3. Role-based visibility mirrors the Django sidebar `perms.*` gates and the
   API permission helpers (`_can_manage_*`); the API stays the enforcer.
4. Sidebar keeps its place: scroll position + expanded groups persist
   across pages (done in `base_dashboard.html` + member `DashboardShell`).

## Page inventory (Django today → TS target)

| Portal section | Lives in | TS status |
|---|---|---|
| Home (office dashboard + widgets) | dashboards.views.dashboard | Django (shell) |
| Notifications / Inbox | dashboards.inbox | Django |
| Messages (inbox/sent/compose) | dashboards.messages_* | Django |
| Announcements, Broadcast | communications admin | Django |
| Events | events admin | Django |
| Gallery, Magazines, Articles | gallery/gallery + communications | Django |
| Patrons, Executives, Developers | community admin | Executives form needs manifesto fields check |
| Questions (Q&A moderation) | community/communications | Django |
| Tutor / Membership applications | community | Django (queue also in TS overview) |
| Groups, Delegation, Handover | governance | Django |
| Session Archives | governance | Django |
| Business & Finance (bank, shop, bookings, equipment, expenses, revenue) | business admin + dashboard | Django |
| Academics (courses, tutors, sessions, materials, exams, results, library, timetable, evaluations) | academics admin | Django |
| Islamiyya (sessions, registrations, verification, analytics) | academics islamiyya | Django |
| CBT (dashboard, courses, question bank, low performers, import) | academics CBT | Django — polish in place |
| Competitions | academics | Django |
| DataHub (ZIP export/import) | dashboards.datahub_views | Django — superuser only |
| Alumni + directory | dashboards.alumni_* | Django |
| Offices directory, reassign, manage permissions, activity log | dashboards | Django (TS roles page mirrors data) |
| Site Settings, Hero Slides, About, mosque/prayer/donations/subscribers | core + communications | Django (TS settings page mirrors site fields) |
| Islam Center studio | *(TS only today)* | **Transitional:** portal sidebar links to `/app/exco/islam` until recreated at `/dashboard/islam/` |

## Order of migration

1. Portal shell parity (sidebar memory, gating) — done.
2. Recreate high-traffic pages in TS under `/dashboard/...` served by the
   SPA catch-all, falling back to Django templates until each page lands:
   Home → Inbox → Messages → Announcements → Events → Executives →
   Academics/CBT → Business & Finance → DataHub → Settings.
3. Islam Center studio moves to `/dashboard/islam/`; then the transitional
   `/app/exco/*` routes are removed.
4. Member portal keeps only the "Exco Portal" door; no executive features
   are duplicated into `/app/dashboard`.

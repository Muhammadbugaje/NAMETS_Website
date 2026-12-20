# NAMETS — Continue Work Handoff

Last updated: 2026-12-20. Repo: `/Users/macbookair/Desktop/Web/NAMETS_Web/namets website`
Branch: `main` (HEAD `ed4840d`, already pushed). Everything below is **uncommitted in the working tree** unless noted.

## Goal (current milestone)

Expand the NAMETS Exco workspace into a full NBTE-style executive system while keeping only two real dashboards for users: the **public/member portal** and the **Exco studio** (plus Django admin). Every Exco tool (Islam Center, CBT, memos, settings, messaging, tasks, notifications, Study Hub studio) must stay inside the Exco shell — never jump to another dashboard.

Deliverables for this milestone:
1. Redesigned Exco shell / overview hero / topbar using existing app art, properly spaced, instant after first load (cached data), good loading states.
2. Much bigger tabbed NBTE-style Settings hub (appearance, site & rules, roles/ranks, memo routing policy, mosque showcase, notifications, import/export) with filters.
3. Memo routing: rank/role-based controls for who can send internal/external memos to whom (admin UI + memo form respects it).
4. Messaging (direct/group threads, attachments) + restyled Notifications, both inside the Exco shell.
5. Work Desk: tasks/assignments with filters, stats, status/progress, proof upload/download, CSV export & import preview/confirm.
6. Certificate design studio: interactive canvas/template picker with 10 preset templates (keep existing PDF preview + manual award flow).
7. Study Hub admin studio at `/islam-studio/studyhub` inside the Exco shell (learner Study Hub stays at `/islam/studyhub`).
8. Front-page mosque picture section linking to `/mosque`, with cover/slideshow; admin upload/preview; Mosque page slideshow.
9. Proof screenshots in `/Users/macbookair/Downloads/NAMETS-proofs` (507 files exist — never delete).
10. Rebuild frontend (`static/spa/`), verify tests, commit, push, verify live deploy.

## Hard rules / constraints

- **Tests must only use temporary SQLite**, never the production Aiven Postgres from `.env`:
  ```bash
  DATABASE_URL="sqlite:////private/var/folders/kg/cn4vvs1x60z6ms7w6bcmmlr40000gn/T/opencode/test_run.sqlite3" \
  SECRET_KEY="test-secret-key-for-tests-only-0123456789abcdef" \
  python3 manage.py test messaging governance.tests_workdesk api.tests_workspace_tools memos islamcenter accounts communications api
  ```
  (91 tests passed before frontend work began.)
- Keep runtime PDF packages in `requirements.txt`; don't touch existing certificate/workflow/manual-award backend logic beyond extending.
- Memo workflow stays `draft -> awaiting -> published`, `returned -> resubmit (revision++)`, `rejected`, `cancelled`; internal needs SG (or Wakeel if sender is SG); external needs both + signatures; published memos freeze `issue_snapshot`.
- `MemoPolicy` defaults stay permissive (`allow_exco_external=True` etc.) — existing tests rely on plain Exco members sending memos.
- `Task.completion_proof` remains a FileField; `Task.mark_completed` / `Task.for_user` exist.
- Preserve `/Users/macbookair/Downloads/NAMETS-proofs`.
- `frontend/app` builds with `npm run build` and outputs hashed chunks + `precache.json` to `static/spa/`; commit rebuilt assets.
- Django Ninja duplicate-operation-ID warnings (dual `@router.get('')` + `@router.get('/')` etc.) are non-fatal.

## Backend — DONE (uncommitted, tested)

### Models & migrations
- `core/models.py` — `SiteSettings` + `default_density`, `default_motion`, `default_layout`, `site_name`, `site_tagline`, `support_email`; expanded theme/accent/density/motion/layout choices. Migration `core/migrations/0021_sitesettings_default_density_and_more.py`.
- `accounts/models.py` — `Office.rank` (PositiveSmallIntegerField, default 0; higher = more senior). Migration `accounts/migrations/0009_office_rank.py`.
- `communications/models.py` — `MosquePhoto` (`kind` cover/slide, image binary in DB, `filename`, `content_type`, `size`, `caption`, `order`, `is_active`, `uploaded_by`, `url` property). Migration `communications/migrations/0013_mosquephoto.py`.
- `memos/models.py` — `MemoPolicy` singleton (`allow_exco_internal`, `allow_exco_external`, `allow_office_internal`, `allow_office_external`, `current()`, `as_dict()`) and `MemoRouteRule` (`label`, `kind` internal/external/both, `sender_office`, `sender_min_rank`, `recipient_office`, `recipient_min_rank`, `allow`, `is_active`, `priority`, `as_dict()`). Migration `memos/migrations/0002_memopolicy_memorouterule.py`.
- `governance/models.py` — `Task` + `CATEGORY_CHOICES`, `category`, `progress`. Migration `governance/migrations/0005_task_category_task_progress.py`.
- `messaging/` — new app registered in `namets/settings.py`: `Conversation` (direct/group, `direct_key`, `subject`, `last_message_at`), `ConversationParticipant` (`last_read_at`, `is_muted`), `Message`, `MessageAttachment`; initial migration + tests.
- `namets_notifications/models.py` — `Notification` type `MESSAGE = "message"` + icon/color mappings. Migration `namets_notifications/migrations/0003_alter_notification_notification_type.py`.

### APIs
- `memos/services.py` — routing policy helpers: `assess_send_permission`, `can_send_kind`, `assert_can_send`, `memo_sender_permissions`, `assert_targets_allowed`, `filter_allowed_internal_recipients`, `_recipient_users_for`; `invalidate_memo_caches`.
  `memos/api.py` — `/memos/meta` now includes `permissions` (`can_send_internal/external`, `*_reason`, `internal_restricted`, `is_admin`, `policy`), `/memos/recipients` takes `kind` and filters allowed recipients.
- `messaging/api.py` — mounted at `/api/v1/messages` (`messaging_router` in `api/api.py`):
  - `GET /contacts?q=`, `GET /unread-count`, `GET /threads?q=` → `{results, unread, count}`, `POST /threads` (direct `{user_id}` or group `{participant_ids, subject}`), `GET /threads/{id}` (marks read; returns `{thread, messages}`), `POST /threads/{id}/messages` (`{body, attachments:[{filename,data_url}]}` or multipart `attachments`), `POST /threads/{id}/read`, `GET /attachments/{id}` (auth-gated download). Sends `message` notification to other participants. Limits: 8000 chars body, 5 attachments, 10 MB each, 20 MB total.
- `governance/api.py` — Work Desk mounted at `/api/v1/tasks` (`tasks_router`):
  - `GET /meta` (`stats`, `can_manage`, `is_manager`, `can_manage_all`, `offices`, `statuses`, `priorities`, `categories`), `GET /people?q=`, `GET /` & `GET ''` (filters `status`, `priority`, `category`, `scope` mine/created/overdue, `assignee`, `office`, `q`, `sort`, `limit`), `POST /` (create/update; `id` to edit), `POST /{id}/status` (`status`, `progress`, `note`), `POST /{id}/delete`, `POST /{id}/proof` (multipart `proof`/`file`), `GET /{id}/proof`, `GET /export` (CSV with current filters), `GET /import/template`, `POST /import/preview` (CSV upload → cache token + preview valid/invalid rows), `POST /import/confirm` (`{token, mode:'merge'|'skip'}`). Notifications + `AuditLog`.
  - Permissions: `_can_manage_all` (staff/superuser/exco) sees/administers all; active office holders are managers; students only see/act on tasks assigned to them/their office/created by them.
- `api/api.py`:
  - Mounted `/messages` + `/tasks` routers; `/home` includes `mosque` brief (`_mosque_public_brief`); `/mosque` returns info + `rules` + cover/photos/slideshow; `GET /mosque/photos/{id}` public binary.
  - `SITE_SETTING_FIELDS` expanded to include new defaults + site identity; save endpoint accepts partial payloads; clears workspace/dashboard caches.
  - Workspace profile flags now include `can_manage_memo_policy`, `can_manage_mosque`, `can_manage_tasks`.
  - Permission helpers `_can_manage_memo_policy`, `_can_manage_mosque`, `_can_manage_tasks`, `_can_manage_site_settings`.
  - Admin endpoints appended: `GET/POST /admin/memo-policy`, `POST /admin/memo-rules`, `POST /admin/memo-rules/{id}/delete`, `POST /admin/roles/rank`, `/admin/roles` includes office `rank`, `GET /admin/mosque`, `POST /admin/mosque/info`, `POST /admin/mosque/photos` (multipart field `image`, JPG/PNG/GIF/WebP ≤12 MB, magic-byte sniff), `POST /admin/mosque/photos/{id}`, `POST /admin/mosque/photos/{id}/delete`. Cache refresh via `queue_refresh(['home','about','contact','mosque'])` / `['home','mosque']`, audited via `_audit_admin`.
- `islamcenter/certificates.py` — `DEFAULT_DESIGN['template']='classic'`, `DESIGN_ENUMS` includes `template`, `CERTIFICATE_TEMPLATES` catalog of 10 presets (`classic`, `royal_navy`, `desert_gold`, `midnight_gold`, `sage_minimal`, `maroon_gold`, `sapphire_modern`, `rose_ivory`, `amber_geometric`, `portrait_honours`), `template_catalog()`. `/admin/islam/certificate-design` payload includes `templates` (each preset has `id, name, description, swatch{paper,accent,gold,ink}, design`).

### Backend tests (passing, temp SQLite)
`messaging/tests.py` (3), `governance/tests_workdesk.py` (4), `api/tests_workspace_tools.py` (`MemoPolicyAdminTests`, `MosqueAdminTests`, `CertificateTemplateTests`). Full command above → 91 tests OK. `manage.py check` clean; `makemigrations --check --dry-run` clean at last run.

## Frontend — PARTIAL (uncommitted, NOT yet built/typechecked)

### Done in `frontend/app/src`
- `lib/islam.ts` — `CertificateDesign` + `template?: string`.
- `lib/api.ts` — `MosquePhotoItem`, `MosqueBrief`; `HomePayload.mosque?: MosqueBrief`; `MosqueInfo extends MosqueBrief`; `WorkspaceProfile` + `can_manage_memo_policy?`, `can_manage_mosque?`, `can_manage_tasks?`; `SettingsPayload` + `notifications?: Record<string, boolean>`.
- `lib/exco.ts` — appended clients/types:
  - `apiSaveOfficeRank`, `apiAdminMemoPolicy`, `apiSaveMemoPolicy`, `apiSaveMemoRule`, `apiDeleteMemoRule`, `MemoPolicyPayload`, `MemoPolicyConfig`, `MemoRouteRule`; `RoleOffice.rank?`, `SiteSettingsPayload` new fields; `CertificateDesignPayload.templates?`.
  - Mosque admin: `apiAdminMosque`, `apiSaveMosqueInfo`, `apiUploadMosquePhoto`, `apiUpdateMosquePhoto`, `apiDeleteMosquePhoto`, `MosqueAdminPayload`, `MosquePhotoAdmin`.
  - Tasks: `apiTasks`, `apiTaskMeta`, `apiTaskPeople`, `apiSaveTask`, `apiTaskStatus`, `apiDeleteTask`, `apiUploadTaskProof`, `apiTaskProofDownload`, `apiTaskImportPreview`, `apiTaskImportConfirm`, types `TaskItem`, `TaskMeta`, `TaskListPayload`, `TaskFilter`, `TaskImportPreview`, etc.
  - Messaging: `apiMessageContacts`, `apiMessagesUnread`, `apiThreads`, `apiCreateThread`, `apiThreadDetail`, `apiSendMessage`, `apiMarkThreadRead`, `apiMessageAttachmentUrl`, `apiMessageAttachmentDownload`, types `MessageContact`, `MessageThread`, `ThreadListPayload`, `ThreadDetailPayload`, `MessageItem`, `MessageAttachmentMeta`.
- `lib/memos.ts` — `MemoPermissionInfo`, `MemoMetaPayload.permissions?`.
- `pages/memos/MemoFormPage.tsx` — loads `/memos/meta` permissions; locks/auto-switches memo kind when blocked; shows policy banner.
- `components/ExcoShell.tsx` — fully rewritten: permission-aware grouped nav (Overview `/exco`, Notifications, Messages, Work Desk, Memo desk, Community, Islam Center + Study Hub studio + learners/certificates deep links, Operations, public surfaces), quick actions, search command palette (⌘K/⌃K), live clock, unread badges (notifications + messages polled every 45 s and on focus), dark-mode toggle, profile dropdown; provides `ExcoProfileContext` / `useExcoProfile`; `peekWorkspaceProfile` for instant paint; `apiMessagesUnread` imported from `../lib/exco`.
- `components/DashboardShell.tsx` — `STUDIO_PREFIXES` now includes `/exco`, `/islam-studio`, `/settings-studio`, `/executives-studio`, `/roles-studio`, `/cbt-studio`, `/memos`, `/notifications`, `/messages`, `/tasks` → all render inside `ExcoShell`.
- `components/Layout.tsx` — `inStudio` list updated to include `/memos`, `/notifications`, `/messages`, `/tasks`.
- `App.tsx` — lazy imports + routes added for `/exco` (`ExcoHome`), `/islam-studio/studyhub` (`StudyHubStudio`), `/messages` (`MessagesPage`), `/tasks` (`TasksPage`).
- `pages/ExcoHome.tsx` — rewritten as `/exco` overview: photo-backed hero using existing `/art/study-hub/*` images, greeting, role/office chips, quick actions, stats; cached `useCachedData` for dashboard (`userCacheKey(email,'dashboard')`), `apiTaskMeta` (`'tasks-meta'`), `apiThreads` (`'messages-threads'`), `apiMemoMeta` (`'memo-meta'`), `apiAdminIslamOverview` (`'islam-overview'`), `apiMessagesUnread` (`'messages-unread'`); overdue alert strip; permission-aware tool grid with new routes; action queue; Work Desk snapshot; recent notifications; public/console links.
- `pages/ExcoSettings.tsx` — rewritten as tabbed settings hub (searchParams `?tab=`): tabs Appearance, Site & rules, Roles & access, Memo routing, Mosque showcase, Notifications, Import & export (tab visibility from profile flags). Includes:
  - local cache hook `usePanelData` (60 s fresh, `readCache`/`writeCache` under user keys `admin-site-settings`, `admin-roles`, `admin-memo-policy`, `admin-mosque`).
  - SiteTab: identity/defaults/application window switches with search filter, JSON export/import, glass hero & print fields.
  - RolesTab: office list search, rank inputs 0–99 + save via `apiSaveOfficeRank`; permission map links.
  - MemoTab: policy switches save, routing rules table with filters (search/kind/state/verdict), inline rule editor (label/kind/sender office+min rank/recipient office+min rank/priority/allow/active), delete with confirm, export rules JSON.
  - MosqueTab: homepage card preview + slideshow preview with dots, upload (kind/caption/order/active, client type/size check, object URL preview), photo library editor (kind/order/caption/active/save/delete), mosque info form.
  - NotificationsTab: browser notify prefs via `lib/notify`, site-wide master switch via `/admin/settings/site` (cached key shared with SiteTab).
  - DataTab: tasks CSV export + import template download via `apiDownloadFile('/tasks/export' | '/tasks/import/template', ...)`, links to `/tasks?import=1`, Data Hub, audit.
  - NOTE: `usePanelData` caches under user keys; verify no stale cross-tab issues after saves (SiteTab updates cache; NotificationsTab shares `admin-site-settings`).

### Missing / broken right now (must fix before build)
- **Files imported by `App.tsx` do not exist yet:**
  - `frontend/app/src/pages/MessagesPage.tsx`
  - `frontend/app/src/pages/TasksPage.tsx`
  - `frontend/app/src/pages/StudyHubStudio.tsx`
- **`frontend/app/src/styles.css` has NOT been updated for the new UI.** Existing Exco CSS starts ~line 7907 (`.exco-shell`, `.exco-side`, `.exco-top`, `.exco-hero`, `.exco-tool`, `.exco-table`, `.exco-tab`, etc.). Needed new CSS (append at end, prefix `exco-`, `msg-`, `task-`, `home-mosque-`, `mosque-admin-`, `cert-`, `sh-studio-`):
  - New ExcoShell classes: `.exco-avatar`, `.exco-me-skeleton`/`.sk`, `.exco-quick-actions`/`.exco-quick-btn`, `.exco-nav-skeleton`, `.exco-nav-badge`, `.exco-search-trigger`, `.exco-clock`, `.exco-top-actions`, `.exco-badge`, `.exco-profile-wrap`, `.exco-profile-pop`, `.exco-cmd-scrim`/`.exco-cmd`/`.exco-cmd-input`/`.exco-cmd-list`/`.exco-cmd-row`/`.exco-cmd-foot`/`.exco-cmd-empty`, `.exco-side-close` mobile show, `.exco-menu-btn` mobile show, mobile sidebar drawer (`menu-open`, `.exco-scrim`), dark mode variants. Check existing CSS definitions for `.exco-top-user`, `.exco-icon-btn`, `.exco-brand`, `.exco-me`, `.exco-nav-*`, `.exco-side-*` already exist; only add missing ones and any overrides.
  - ExcoHome: `.exco-hero-photo`, `.exco-hero-bg`, `.exco-hero-shade`, `.exco-hero-actions`/`.exco-hero-action`, `.exco-home-alert`, `.exco-tool-tag`, `.exco-home-tasks`, `.exco-mini-metrics`.
  - ExcoSettings: `.exco-settings-shell` (sidebar + body grid, responsive), `.exco-settings-nav`, `.exco-settings-tab*`, `.exco-settings-nav-foot`, `.exco-settings-body`, `.exco-settings-active-head`, `.exco-settings-toolbar`, `.exco-settings-two`, `.exco-policy-grid`/`.exco-policy-card`, `.exco-rule-editor`, `.exco-rule-scope`, `.exco-form-grid.two` (check existing `.exco-form-grid` variants), `.exco-check-cell`, `.exco-rank-cell`, `.exco-switch-group`, `.exco-download-grid`/`.exco-download-card`, `.exco-file-btn`, `.exco-inline-link`.
  - Mosque admin preview: `.mosque-admin-preview`, `.mosque-admin-slides`, `.mosque-admin-slide-frame`, `.mosque-admin-slide-cap`, `.mosque-admin-dots`, `.mosque-upload-grid`, `.mosque-upload-drop`, `.mosque-photo-grid`, `.mosque-photo-card`, `.mosque-photo-thumb`, `.mosque-photo-meta`, `.mosque-photo-foot`, `.home-mosque-*` (front page card).
  - Check `styles.css` end (~13650 lines) before appending to avoid duplicate selectors.
- `ExcoSettings.tsx` may need small TS fixes on build (e.g. `NonNullable<ReturnType<typeof useExcoProfile>>`, `SiteSettingsPayload` etc.). `ExcoHome.tsx` stat member `stats.overdue` etc. check against `TaskMeta`.
- `ExcoShell.tsx` imports `apiMessagesUnread as fetchMessageUnread` from `../lib/exco` (exists) and `apiWorkspaceProfile`, `peekWorkspaceProfile`, `apiNotifications` from `../lib/api`.
- Other pages still link to legacy `/exco/...` paths that no longer exist: `ExcoRoles.tsx` ("Assign offices" → `/exco/members`), `ExcoSettings` old replaced, `CbtStudio`/`ExcoIslam` may link somewhere — grep for `/exco/` and fix to new routes (`/executives-studio`, `/islam-studio`, `/roles-studio`, `/settings-studio`, `/dashboard/offices/`, and old Django `/exco/...` only if needed).

## Remaining work — ordered checklist

### 1. `pages/MessagesPage.tsx` (inside ExcoShell; route `/messages`)
- Layout NBTE/mail-style: left thread list panel (search input, unread count chip, "New message" button), right conversation panel.
- Cache initial thread list with `useCachedData` key `userCacheKey(email, 'messages-threads')` calling `apiThreads('')` (same key ExcoHome uses) so revisits are instant.
- Thread selection: support `?thread=ID` and `?compose=1` query params; open thread loads `apiThreadDetail(id)` (server marks read → refresh thread list/unread badge), render bubbles (`is_mine`), sender name/time, body, attachment chips (click downloads via `apiMessageAttachmentDownload(id, filename)` or open `apiMessageAttachmentUrl`), reply textarea + attachment picker (read file with `readFileAsDataUrl` from `lib/files`, limit 5 files/10 MB each; map to `[{filename, data_url}]`), send via `apiSendMessage`; optimistic or append returned message.
- Compose flow: direct conversation via contact search (`apiMessageContacts(q)` with debounce, store `MessageContact[]`), pick one contact → `apiCreateThread({kind:'direct', user_id})` → open thread. Group mode: subject + multi-select participants → `apiCreateThread({kind:'group', participant_ids, subject})`. Handle empty states & errors (401/403/validation `apiErrorMessage`).
- Poll active thread every ~12 s and thread list every ~30 s (skip when `document.hidden`), cleanup on unmount. Mark read when opened (GET detail already does). Refresh `messages-unread` behavior via ExcoShell's own poll.
- Add mobile responsive layout.

### 2. `pages/TasksPage.tsx` (inside ExcoShell; route `/tasks`)
- Cached meta (`useCachedData` key `userCacheKey(email,'tasks-meta')`, `apiTaskMeta`), tasks list fetched with filters (`apiTasks(filters)`); default key include query for cache (e.g. `userCacheKey(email, 'tasks:' + qs)`), or simple state fetch with skeleton. Support URL params `?new=1`, `?import=1`, `?task=ID`, `?status=`, `?priority=`, `?scope=overdue` from ExcoHome/notifications links.
- Stats header cards from `meta.stats` (total/pending/in_progress/completed/overdue/urgent), clickable to set filters.
- Filter bar: search (debounced), status, priority, category, scope (all/mine/created/overdue), office, assignee (only if `can_manage_all`; use `apiTaskPeople` search or meta?), sort; "Clear filters"; active filter summary.
- Task list: NBTE-ish rows/cards with title, description preview, priority badge/color, category, status badge, progress bar/percentage, assignee label, deadline + overdue indicator, created_by/completed info, proof chip. Row actions: quick status buttons (Start/Complete/Cancel) via `apiTaskStatus`; Edit via modal (task fields: title, description, priority, category, status, deadline (datetime-local/date), progress, assignment mode person vs office; person search via `apiTaskPeople` with debounce; office select from meta.offices) → `apiSaveTask`; Delete via `apiDeleteTask` (confirm); Upload proof (file input hidden per task/form → FormData `proof` → `apiUploadTaskProof`); Download proof (`apiTaskProofDownload`).
- Create task modal/panel (`?new=1`): same form; only if `meta.can_manage` (server enforces). Show validation errors from server (string message enough).
- Import flow: button "Import CSV" + "Template" download (`apiDownloadFile('/tasks/import/template', ...)`), export current filtered CSV (`apiDownloadFile('/tasks/export?...', ...)` — note apiDownloadFile path prefix `/api/v1`; pass query string with filters). On file select → `apiTaskImportPreview(file)` → show preview table (rows valid/invalid, errors per row, counts) → mode select merge/skip + confirm → `apiTaskImportConfirm(token, mode)` → result summary + refresh list/meta.
- Loading skeletons (use `PageLoading` only if no cached content; use `EmptyState` for no tasks); error alert with retry.

### 3. `pages/StudyHubStudio.tsx` (inside ExcoShell; route `/islam-studio/studyhub`)
- Permission gated (`canManageIslam`) with friendly 403 panel/redirect.
- Data: cached `apiAdminIslamOverview` (key `userCacheKey(email,'islam-overview')`, same as ExcoHome) and `apiAdminIslamLearners(q)` searchable list; static editorial content from `pages/islam/studyHubContent.ts` (`LEVEL_META`, `LEVEL_IMAGE`, `LEVEL_MODULES`? inspect exports) for 6 levels (Foundations → History & Civilization), cover images `/art/study-hub/level-N-*.jpg`, level descriptions/themes.
- Show 6 level cards with cover image, level number, name, blurb/themes, lesson/module coverage counts from overview (units/published units; likely total modules e.g. 34 per level — derive from `LEVEL_META`/content or overview), link to learner view `/islam/studyhub` (opens learner Study Hub; user asked Study Hub stays inside Exco dashboard — route is inside ExcoShell; learner view link can be `target="_blank"`), quick links to `/islam-studio` content editor.
- Learner progress section: search/filter learners (debounced `apiAdminIslamLearners`), table/cards showing name, email, level, XP, lessons completed/started, streak, certificates; filter by level select and search; summary stats counts.
- Exam/level notes: 20-question exam per level, pass mark 80% (16/20), certificate awarded on pass (`/islam/studyhub` handles learner flow; backend `POST /islam/studyhub/level-exam/{level}/submit`). Show informational panel; no new backend needed. Optionally link "Manage level exams" to `/islam-studio?tab=content`.

### 4. Restyle `pages/Notifications.tsx` (route `/notifications`, now inside ExcoShell)
- NBTE-like inbox: filters (All / Unread; type chips/search), grouped or date list, colored type icons incl. new `message` type icon (`fa-comments`/`fa-envelope`), mark-all-read, individual click navigates internal link or external. Already has cache key `userCacheKey(email,'notifications-page')`; add type filter/search, refresh button, better loading skeleton, ensure links `/tasks?task=ID`, `/messages?thread=ID` work. Keep inside Exco shell (already via DashboardShell).

### 5. Certificate design studio (`pages/exco/CertificateDesignStudio.tsx`)
- Add template gallery using `data.templates` (10 presets): cards with swatch colors, name, description, selected state (`form.template === t.id`); clicking applies preset design (`{...form, ...t.design}` or set whole design from preset; keep dirty flag; maybe confirm overwrite? just apply + notice "Template applied — review and Save"). Fallback if `templates` missing (older cached payload): show empty/hide.
- Make preview an interactive live canvas: currently simple preview sheet at lines ~555-620; enhance to reflect orientation (aspect ratio), border style classes (ornate/double/geometric/minimal), paper/ink/muted/accent/gold colors, logo position (top-center/top-left/watermark placeholder), Arabic lines, certifies label + sample learner name (editable input exists), level text, seal/QR/score/number marks toggled per BOOL_FIELDS, signature labels/footer text. Live updates on every field change. Click-to-edit sample name; maybe interactive hover/select template. Keep existing `Preview PDF` (`apiPreviewCertificateDesign`) & Save/Reset/Discard flows intact.
- Also add `template` field in design payload handling; backend already returns/persists it (check `apiSaveCertificateDesign` accepts arbitrary design fields / enums includes template — verify `islamcenter/certificates.py` validation includes `template`; tests `CertificateTemplateTests` pass).

### 6. Front-page mosque picture + Mosque page slideshow
- `pages/Home.tsx`: add a mosque showcase section (after hero or near top) using `data?.mosque` brief: cover image (`cover_url` or `photos[0].url`) or fallback existing `mosque` brief photo; clicking navigates to `/mosque` (`<Link to={data.mosque.url || '/mosque'}>`), show short location/description, cover photo with slideshow thumbnails/dots if multiple `photos`; use `<img loading="lazy" onError hide>`; also map legacy `/communications/mosque-info` already mapped to `/mosque`. If `data.mosque` missing, maybe still show card using `/mosque` info? Data is included in `/home` via backend; only render if `cover_url || photos?.length` maybe. Add CSS `.home-mosque-*`.
- `pages/PublicPages.tsx` `Mosque()`: use `m.photos` / `m.slideshow` for a cover/banner slideshow with auto-advance (respect reduced motion), prev/next + dots, captions; cover fallback `m.cover_url || m.photo`; keep info cards & rules. (`MosqueInfo` type already extended in lib/api.ts.)
- Admin preview/upload done in ExcoSettings MosqueTab (verify CSS and functionality; cover/slide upload endpoint field name `image`).

### 7. Fix leftover `ExcoRoles.tsx`
- Update links; add `useExcoProfile`/profile search? It already renders from `apiAdminRoles` (uncached). Optional: cache with `useCachedData` key `userCacheKey(email,'admin-roles')` to match RolesTab and show rank badge. Update "Assign offices" link from `/exco/members` → `/dashboard/offices/` (external anchor) or `/settings-studio?tab=roles`; add link to memo routing settings. Add rank display per office (`Rank {office.rank}` chip).

### 8. CSS + build + fixes
- Append all new CSS to `frontend/app/src/styles.css` (check dark theme via `html[data-theme=dark]` overrides, responsive breakpoints ≤1024px/≤760px). Make sure ExcoShell mobile drawer works with existing `.exco-scrim` / `.menu-open` rules (existing CSS may already have them — inspect lines 8180+).
- Run `cd frontend/app && npm run build` (or `npm install` if node_modules missing; check package.json scripts). Fix TypeScript errors. Build writes hashed chunks + `precache.json` into `static/spa/` (verify by `ls static/spa`). 
- Quick grep for remaining broken routes: `grep -rn "/exco/" frontend/app/src` should have none (except maybe `/exco` overview).
- Run `python3 manage.py check`, fresh temp-SQLite test command, `makemigrations --check --dry-run` (must say no changes).
- Smoke-run dev server against temp SQLite populated with `seed_study_hub` + sample data if desired; capture proof screenshots (Playwright MCP available in tools or existing flow) into `/Users/macbookair/Downloads/NAMETS-proofs` — e.g. Exco overview, Settings tabs (appearance/site/roles/memo/mosque/notifications/data), Messages, Tasks, Notifications, Study Hub studio, certificate design templates/canvas, homepage mosque card, Mosque page slideshow. Keep old proofs intact.
- Commit all (backend + frontend + static/spa rebuild + migration files) and push `main`; verify Render deploy (`curl -I https://namets-website.onrender.com/` etc.; check `/static/spa/` chunk names from precache).

## Useful references / API shapes

- `ExcoProfileContext` / `useExcoProfile()` from `components/ExcoShell.tsx`; profile flags: `is_exco`, `is_superuser`, `is_staff`, `can_assign_offices`, `can_manage_community`, `can_manage_islam`, `can_manage_certificates`, `can_manage_settings`, `can_manage_memo_policy`, `can_manage_mosque`, `can_manage_tasks`, `can_use_datahub`, `can_use_memos`, `offices[{id,name,label}]`.
- `lib/cache.ts`: `useCachedData(key, load, {freshMs?})` → `{data,error,fresh,loading,refetch}`; `readCache`, `writeCache`, `invalidateCache(keys)`, `cacheAge`, `userCacheKey(email, base)`, `CACHE_INVALIDATED_EVENT`.
- `lib/api.ts`: `get`, `post`, `postForm`, `apiDownloadFile(path, filename)`, `apiObjectUrl`, `apiErrorMessage`, `apiNotifications(limit)`, `apiSaveSettings(dashboard?, ui?, notifications?)`, `apiSettings()`. `apiDownloadFile`/`apiObjectUrl` prepend `/api/v1` and auth headers.
- `lib/files.ts`: `readFileAsDataUrl`, `dataUrlBase64`, `formatBytes`, `formatDateTime`, `formatDate`.
- `lib/notify.ts`: `loadNotifyPrefs`, `saveNotifyPrefs`, `notifyPermission`, `requestNotifyPermission`, `NOTIFY_EVENT`.
- `useCachedData` key conventions already used: `home`, `mosque`, `about`, `contact`, `prayer-times`, and user keys `user:<email>:dashboard`, `:admin-site-settings`, `:admin-roles`, `:admin-memo-policy`, `:admin-mosque`, `:islam-overview`, `:tasks-meta`, `:messages-threads`, `:memo-meta`, `:notifications-page`, `:messages-unread`.
- Backend response nuances:
  - `/admin/memo-rules` save returns `{saved, created, rule, ...policyPayload}`; delete returns `{deleted, ...policyPayload}`; policy save returns `{saved, ...policyPayload}`. `policyPayload = {policy, rules, offices, kinds, can_manage}`. `rule.as_dict()` keys: `id,label,kind,kind_label,sender_office,sender_office_name,sender_min_rank,recipient_office,recipient_office_name,recipient_min_rank,allow,is_active,priority,is_blanket,updated_at`.
  - `/admin/mosque` returns `{can_manage, info{location,description,imam_name,contact_email,contact_phone}, photos[], cover|null, slides[], public{...brief}, rules[]}`; upload returns `{saved, photo, ...payload}`; update/delete similarly (`deleted: true`). `public` brief = `_mosque_public_brief()` (`cover_url`, `photos`, `slideshow`, `photo`, `has_custom_cover`, `url:'/mosque'`, info fields).
  - `/home` `mosque` = same brief without rules (`url:'/mosque'`).
  - `/tasks` save returns `{saved, created, task}`; status `{saved, task}`; delete `{deleted, id}`; proof upload `{saved, task}`; export/template are CSV file downloads; import preview `{saved, token, preview{rows_total,valid,invalid,rows[],errors[],headers}}`; confirm `{saved, result{total,inserted,skipped,failed,errors[]}}`.
  - `/messages` create thread `{saved, created, thread}`; send `{saved, message}`; detail `{thread, messages}`; list `{results, unread, count}`. Direct thread requires `user_id`; group requires `participant_ids` + optional `subject`.
  - `TaskItem` fields: `id,title,description,assigned_to,assigned_office,assigned_by,assignee_label,deadline,is_overdue,priority,priority_label,priority_color,category,category_label,status,status_label,status_color,progress,has_proof,proof_url,completed_at,completed_by,created_at,updated_at,can_edit,can_complete,can_delete`. Assignment is either person OR office, not both. Deadline accepts ISO date/datetime. Status values from `meta.statuses` (pending/in_progress/completed/cancelled — inspect `governance/models.py`).
  - `CertificateTemplatePreset`: `{id,name,description,swatch{paper,accent,gold,ink},design}` where `design` is full `CertificateDesign` (includes `template`).
- Existing test/run notes: temp SQLite path `/private/var/folders/kg/cn4vvs1x60z6ms7w6bcmmlr40000gn/T/opencode/test_run.sqlite3`; never run tests without overriding `DATABASE_URL`. Debug/proof server can use same temp SQLite env with `python3 manage.py migrate && python3 manage.py seed_study_hub` etc.
- Old snapshot info: previous commit `ed4840d` includes manual certificate award; `7831ec8` includes certificate workflow + design studio + signatures + memo desk; `e822487`/`db917bf` Study Hub proofs.

## Quick start for next session

```bash
cd "/Users/macbookair/Desktop/Web/NAMETS_Web/namets website"
git status --short                 # see uncommitted backend + frontend work
sed -n '1,120p' continue_work.md   # this file

# 1) Create MessagesPage.tsx, TasksPage.tsx, StudyHubStudio.tsx (see specs above)
# 2) Update ExcoRoles/Notifications/CertificateDesignStudio/Home/PublicPages + CSS
# 3) Build:
cd frontend/app && npm run build
# 4) Backend verify (temp SQLite):
cd ../..
DATABASE_URL="sqlite:////private/var/folders/kg/cn4vvs1x60z6ms7w6bcmmlr40000gn/T/opencode/test_run.sqlite3" \
SECRET_KEY="test-secret-key-for-tests-only-0123456789abcdef" \
python3 manage.py test messaging governance.tests_workdesk api.tests_workspace_tools memos islamcenter accounts communications api
# 5) proofs, commit, push, verify live
```

# NAMETS — Gap Analysis & Phased Upgrade Plan

_Compared against the NBTE ICT System (`~/Desktop/Web/NBTE ICT System/web`) and EE Hub 2 (`~/Downloads/eehub-2`), both built by the same owner. NAMETS already has most of the machinery (Supabase auth, dashboard, data centre, notifications model, settings persistence); the gaps are mostly **experience, polish and visibility**, not missing backends._

## What the reference projects do better (worth copying)

| Pattern | Source | Notes |
|---|---|---|
| Split-screen sign-in page (art panel + form card), aurora/photo backdrop, staggered field entrance, password reveal, Caps-Lock hint | NBTE `signin-magic.css`, `auth.css`; EE Hub `base_auth.html` | NAMETS login is currently a bare unstyled form |
| **Quick sign-in modal** (`data-signin-modal`): same login view returns JSON for `fetch`, form pops over any page — no reload | EE Hub `base_auth.html` + `accounts/views.py` | Exactly the "pop up automatically" flow requested |
| Topbar: search, notification **bell with badge**, theme toggle, **avatar dropdown** with profile-completeness badge, POST logout | NBTE `partials/topbar.html`, EE Hub `partials/topbar.html` | NAMETS header is plain text links; no bell, no avatar menu |
| Profile page: completeness ring + "what's missing" checklist with jump anchors, sticky save bar, appearance card | NBTE `accounts/profile.html`, EE Hub profile | NAMETS Profile has % + missing list but no checklist/ring |
| Notifications: `notify()` service helper, bell JSON (`unread` + latest 8), mark-read/mark-all endpoints, short-poll (no endless SSE), categories/levels | Both (`notifications/`) | NAMETS has model + list API + dashboard section; no bell, no mark-read API |
| Excel import wizard: template → upload → **dry-run preview** → commit → rejected-rows download; duplicate-safe upsert by natural key | EE Hub `core/importexport.py` | NAMETS Data Centre already does preview + dedupe — keep, don't rebuild |
| Offices as **data** (not code), appointments, permission matrix, exec dashboards with widgets | EE Hub `access/` + `association/` | NAMETS has Admin Members (grant/detach) — good base; add roster views |
| Dashboard: identity hero, quick-action widget grid with counts, "action needed" lists | NBTE `dashboards/self_service.html` | NAMETS dashboard is rich; missing the register/apply quick-action hub |

Neither reference has self-service sign-up or Google OAuth (admin-provisioned accounts, passkeys instead) — NAMETS' Supabase email + Google flow is ahead here and stays.

## Gap table (NAMETS today → target)

| # | Area | NAMETS today | Target | Priority |
|---|---|---|---|---|
| G1 | Sign-in UX | Bare form at `/app/login`, plain "Sign in" text link in header | Styled split-screen login page **and** instant modal over any page; header button → Dashboard when signed in | **P0** |
| G2 | Sign-up | Bare form, email+password only | Dedicated styled page: full name, password reveal + strength hint, Google button, confirm flow → dashboard profile prompt | **P0** |
| G3 | Desktop header | Plain links, no identity area | Engaging glass header: pill nav, notification bell w/ badge, avatar dropdown (completeness %, settings, exco panel, sign out), prominent Sign in / Dashboard button | **P0** |
| G4 | Notifications visibility | Dashboard section only | Header bell dropdown (latest 8, mark-all-read), 30s poll, mark-read API | P1 |
| G5 | Dashboard quick actions | Sections exist; register/apply links scattered | "Quick actions" hub: Islamiyya registration, tutorials, tutor application (when open), membership (when open), CBT, exams, guide; Exco panel button for executives | P1 |
| G6 | Tutorial admin roster | Enrollments exist; admins can export via Data Centre only | Admin page: per-course enrolled-student lists + counts (academic committee view) | P1 |
| G7 | Profile completion | % + missing text | Ring + clickable missing-items checklist; header badge shows % | P2 |
| G8 | Forms polish/security | Mixed: some styled, some plain; CSRF present on Django posts | One shared form system (labels, focus rings, reveal, autocomplete, hints) across login/signup/ask/apply/islamiyya/profile; verify CSRF everywhere | P1 |
| G9 | Guide section | None | `/guide` page with how-to cards (link from owner to be added) | P2 |
| G10 | Settings | Appearance + section toggles + sticky save (done) | Keep; add completeness shortcut + password-change entry (Supabase) | P2 |

## Phases (implemented in order, screenshots as proof in `~/Downloads/downlaods/`)

### Phase 1 — Auth experience + header (G1, G2, G3)
- [x] `AuthForm` component (sign-in & sign-up modes): password reveal, Caps-Lock hint, loading state, error line, Google button, forgot-password link, name field on sign-up (→ Supabase user metadata)
- [x] `SignInModal`: instant overlay over any page (EE Hub pattern) — Sign in button in header opens it, no page load
- [x] Redesigned `/login` and `/signup` pages: split-screen with NAMETS art panel + verse, form card on the right
- [x] Header redesign: glass bar, pill nav with hover, bell (Phase 2 hook), avatar dropdown with completeness %, prominent Sign in → Dashboard button swap
- [x] Post-login redirect to `/dashboard` (profile gate prompts completion there)
- Acceptance: guest clicks Sign in on Home → modal pops instantly → Google or email → lands on dashboard; header now shows Dashboard button + avatar. Screenshots: modal, login page, signup page, header signed-in/out (desktop + mobile).

### Phase 2 — Notifications bell + dashboard hub (G4, G5)
- [x] Backend: `POST /notifications/{id}/read`, `POST /notifications/read-all` (own rows only)
- [x] Header bell dropdown: latest 8, unread badge, mark-all, "View all" → dashboard notifications; poll 30s, pause when tab hidden
- [x] Dashboard "Quick actions" card grid driven by `apiApply` open-flags (tutor/membership), Islamiyya + tutorial registration, CBT, exam centre, guide
- [x] Administration card gains **NAMETS Exco Panel** button (`/accounts/namets-exco/`) for executives/can-assign users
- Acceptance: bell badge clears on mark-all; quick actions reflect open/closed application states. Screenshots: bell open, dashboard hub.

### Phase 3 — Admin tutorial roster + profile checklist (G6, G7)
- [x] Backend: `GET /admin/tutorial-enrollments` (staff/superuser/can-assign only) grouped by course with student name/email/matric/status/date + totals
- [x] Page `/app/admin/tutorials`: per-course rosters with counts + search; linked from dashboard admin card + Data Centre
- [x] Profile page: completeness ring + clickable missing-items checklist (NBTE pattern)
- Acceptance: admin sees exact enrolled students per course. Screenshots: roster page, profile checklist.

### Phase 4 — Forms system + security pass (G8, G10)
- [x] Shared form styles (`.field`, labels, focus rings, hints, disabled/loading states) applied to Ask, Apply, Islamiyya register/status, Profile, Forgot password, Unsubscribe, Library search
- [x] `autocomplete` attributes (name/email/new-password/current-password), password-change entry in Settings (Supabase `updateUser`)
- [x] Verify every Django POST carries CSRF; rate-limit messages already handled
- Acceptance: every public form looks consistent on phone + desktop. Screenshots: each form page.

### Phase 5 — Guide + final sweep (G9)
- [x] `/guide` page: how-to cards (register, tutorials, CBT, results, payments, notifications) with a placeholder for the owner's link
- [x] Full visual sweep (1440 + 390, light + dark), fix breakage, re-screenshot
- [x] Test suite green; commit + push `main` + `stage/b-safety-net`; Worker origin re-synced

## Explicitly not rebuilding
- Data Centre (already matches EE Hub's Excel wizard pattern: preview, dedupe, history)
- Office admin (already matches EE Hub access model: grant to existing members only, tick on match)
- CBT exam engine (Django, by design — SPA owns setup/results surfaces)
- Settings appearance system (already on par with both references)

## Addendum — Phase 6: NBTE design system, logo set & connected flows (done)

- [x] **Logo set** (`static/images/logo/`): primary mark (crescent + star over open book, gear halo), light version for dark surfaces, app icon (favicon/apple-touch), circular seal (gear-toothed ring, full association name), monochrome watermark. NBTE light/dark swap pattern in header, drawer, auth screens; seal watermark behind the dashboard hero and on auth art panel; print watermark on all printed pages (results/receipts).
- [x] **NBTE CSS ported**: tokens (NAMETS emerald/gold palette on NBTE structure) + NBTE `components.css` buttons/cards/badges/fields verbatim, then NAMETS overrides (gradient primary, 20px card radii, compact heroes, sans display headings with tight tracking).
- [x] **Theme toggle** in header + drawer (NBTE pattern): instant light/dark, persists locally and to the account.
- [x] **Connected flows**: course pages have a prominent Register card (new-session friendly); tutor evaluations require sign-in + course registration (API-enforced, name taken from profile, never client-supplied; Django view gated for signed-in users); Islamiyya registration prefills from profile; Business "Your Orders" tile links signed-in users to their dashboard purchases; dashboard bell notifications mark-read APIs.
- [x] **Dashboard life**: visit streak chip, activity bar graphs (section counts + CBT scores), crest watermark, quick-actions hub with live open/closed application states, Exco Panel button for executives.
- [x] **3D hero** (three.js lazy-loaded, EE Hub fx pattern): rotating gold/star geometry behind the home hero; respects reduced motion.
- [x] **Admin tutorial rosters**: per-course enrolled-student lists with counts and search.
- [x] **Auth**: instant sign-in modal over any page + redesigned split-screen login/signup pages (Google, password reveal, Caps-Lock hint, strength meter), Supabase forgot/reset flow with recovery page, password change in Settings.

## Addendum — Phase 7: official logo restoration, hero redo, DataHub, guide dock (done)

- [x] **Official logo restored & recreated**: the official NAMETS crest (triangular frame, gear arc, red NAMETS ABU disc, mosque silhouette, motto ribbon) redrawn as clean SVG variants — primary, light (dark surfaces), seal (gear ring + full name), monochrome watermark, app icon. Used in header/drawer/auth/footer/favicon, Exco sidebar, and as print watermark.
- [x] **Heroes redone**: three.js wireframe removed (heroes are for imagery); all page heroes compact and editorial (left-aligned, seal watermark, ~1/3 previous height); home hero is image-led with subtle seal crest.
- [x] **NBTE component layer** under the legacy sheets: NBTE tokens (NAMETS palette) + verbatim button/card/badge/input CSS, softer surfaces (20-26px radii, solid surfaces, layered shadows), sans display type.
- [x] **DataHub in the Exco panel** (`/dashboard/datahub/`, superuser only): pick categories → ZIP archive export (manifest + JSON tables, no passwords/media); import with preview classifying every row new/update/unchanged/conflict by natural key, then transactional merge.
- [x] **Floating Guide dock**: NBTE-style corner guide that ducks down when idle, expands on hover, opens a walkthrough panel with per-feature steps and deep links; dismissible for the session.
- [x] **Profile rebuilt NBTE-style**: two-column layout, avatar header, sectioned form (Personal / Study / Contact), sticky sidebar with completeness ring/checklist, account card and quick links, sticky save bar.

## Addendum — Phase 8: hero images, CBT upgrade, guide dock v2, footer (done)

- [x] **Hero showcase images restored**: found the stored slides misplaced at repo-root `hero/` while the API pointed at broken Cloudinary URLs. Optimized copies (desktop ≤1600w, mobile ≤828w, WebP q68 — mobile files 380KB→137KB worst case) now live in `static/images/hero/` (edge-cached, ships with the repo) and `HeroSlide.desktop_url/mobile_url` prefers them, then MEDIA_ROOT, then storage. First slide gets `fetchpriority=high`.
- [x] **CBT exam upgraded to EE Hub level** (EE Hub's engine was itself ported from NAMETS; we re-imported its best UX and went past it): question palette (desktop side panel + mobile bottom sheet) with answered/flagged/current states, legend, live counts and time-used bar; device autosave to localStorage with save-status pill + offline state (server session still authoritative); answered counter; candidate watermark; flagged questions now persist to the results page ("You flagged…" panel). Existing timer warnings, guard modal, fullscreen/strike anti-cheat, keyboard shortcuts, score ring, breakdowns and AI report retained.
- [x] **Guide dock v2**: shine-sweep + pulse dot on the button, ducking when idle, searchable walkthrough panel with viewed ✓ ticks, press `?` anywhere to toggle.
- [x] **Homepage gallery**: click any moment to open a full lightbox viewer (arrows, keyboard, counter, captions).
- [x] **Footer slimmed**: 4-column layout (brand + socials, Explore, Students, Contact), seal watermark, thin bottom bar with motto.
- [x] **Logo polish**: mosque windows cut into the silhouette across the whole set.

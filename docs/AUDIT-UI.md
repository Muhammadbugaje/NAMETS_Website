# NAMETS App — UI/UX, Animation and Caching Audit

**Scope:** the whole SPA (`frontend/app/src`), its built bundle (`static/spa`), the service
worker (`frontend/app/public/sw.js`), the member dashboard, profile, business pages and CBT.
**Date:** 15 December 2026.
**Method:** source reading of the layout, dashboard, profile, business, CBT, modal and cache
code; byte-level measurement of the built assets; selector and rule counting on `styles.css`;
review of cache headers in `core/security.py` and the service worker.

This audit is the companion to `docs/STUDY_HUB_AUDIT.md`.

---

## 0. Verdict in one page

The app has a strong visual base (green/gold identity, glass cards, readable typography) and a
real data layer (cached catalogues, offline audio, Study Hub packs, service worker). What it
does not have yet is a **shared UI system with one motion language, one accessible modal
pattern, one clear dashboard, and one caching model that covers signed-in pages**.

Where the problems are:

1. **CSS is one 597 KB monolith.** 12,175 lines, 1,391 unique top-level class selectors,
   63 `@keyframes`, 472 `!important`, only 5 `:focus-visible` rules, and the same
   `@keyframes routeFade` defined twice (lines 11897 and 12137). Every screen pays for every
   other screen's styles.
2. **Signed-in pages hit the database on every mount.** The dashboard (`Dashboard.tsx`) calls
   `apiDashboard()`, `apiSettings()` and `apiApply()` with no cache, and `DashboardShell.tsx`
   calls `apiDashboard()` again on **every route change** — so opening Dashboard then Profile
   makes three separate Dashboard requests. The profile page (`Profile.tsx`), the business
   order prefill (`usePrefill`) and the dashboard sidebar all do this.
3. **The dashboard is a long stack of 15+ sections** with duplicated information: CBT scores
   appear in a chart, again in an "Activity" bar list, and again in the "CBT Results" cards.
   Visits are shown as a chart but an "Activity" bar list repeats the same counts. The page
   has no single "what should I do next" focus and uses inline hex colours and inline styles
   (`style={{ borderLeft: '4px solid #C8A951' }}`, `style={{ background: '#e6f4ea' }}`).
4. **Business and CBT are not connected to the profile.** Business detail pages always fetch
   the profile to prefill an order form (uncached), never tell the signed-in user their saved
   orders live on the dashboard, and the list/detail caches (`free-claims`, `sellable-forms`,
   `bookings`, `booking-*`, `shop-*`) are missing from the public cache list and from the
   edge-cache key map. CBT Home never shows the signed-in user's saved attempts, even though
   they are in the dashboard payload.
5. **The service worker shell is broken in practice.** `sw.js` only precaches chunks if
   `/static/spa/precache.json` exists — it does not exist, and the Vite build never creates
   it. The shell only handles navigations on `/app/`, but the app also mounts under the
   `/dashboard` base path, so an offline launch on that path misses the shell. Public
   catalogue JSON is not cached by the worker at all.
6. **The sign-in modal is missing the accessibility basics.** No focus trap, no initial
   focus, no focus restored to the trigger on close, and no `aria-labelledby`. Its animation is
   inconsistent with the rest of the app.
7. **Motion is inconsistent and not always respectful.** Durations range from 0.1 s to 0.8 s
   with no shared easing/duration tokens; only 13 `prefers-reduced-motion` blocks cover a small
   share of the 63 keyframe animations; several animations loop forever.

---

## 1. Findings, ranked

| # | Severity | Area | Finding | Where |
|---|---|---|---|---|
| U1 | **High** | Dashboard | 15+ stacked sections, duplicated CBT and activity data, no clear next action | `pages/Dashboard.tsx` |
| U2 | **High** | Caching | Dashboard, profile, settings, notifications refetch from DB on every mount; sidebar fetches dashboard on every route change | `Dashboard.tsx`, `DashboardShell.tsx`, `Profile.tsx`, `BusinessPages.tsx` |
| U3 | **High** | App shell | `precache.json` is never built; SW shell only matches `/app/*`, not `/dashboard/*` | `public/sw.js`, `vite.config.ts` |
| U4 | **High** | Caching | Public catalogue JSON (home, events, courses, cbt, business, …) has no service-worker cache; only Study JSON is cached | `public/sw.js` |
| U5 | **High** | Modal | Sign-in modal has no focus trap, no initial focus, no focus restore, no `aria-labelledby` | `components/SignInModal.tsx` |
| U6 | **Medium** | Business | Profile prefill uncached; `shop-*`, `booking-*`, `free-claims`, `sellable-forms` missing from public + edge cache maps; plain "Loading…" text | `pages/BusinessPages.tsx`, `lib/api.ts`, `lib/cache.ts` |
| U7 | **Medium** | CBT | No sign-in state in CBT Home; saved attempts live only in the dashboard; retry reloads the whole page | `pages/CBTHome.tsx` |
| U8 | **Medium** | Profile | Profile page fetches fresh every visit and is not primed from cache; sign-out does not clear user-scoped cache | `pages/Profile.tsx`, `lib/auth.tsx`, `lib/cache.ts` |
| U9 | **Medium** | Design system | Raw hex colours and inline styles in components; inconsistent button heights and radii; emoji used as icons next to Font Awesome icons | multiple |
| U10 | **Medium** | Accessibility | Only 5 `:focus-visible` rules for 1,391 class selectors; card links rely on browser defaults | `styles.css` |
| U11 | **Low** | Animation | No motion tokens; duplicate `routeFade` keyframes; reduced-motion misses most looping animations | `styles.css` |
| U12 | **Low** | Backend cache | `core/security.py` marks every request from an authenticated session `no-store`, even public GET catalogues | `core/security.py` |
| U13 | **Low** | Bundle | `app.css` 684 KB, `app.js` 383 KB, vendor chunk 732 KB; no preload hints for the entry on the SPA template | `static/spa`, `templates/spa.html` |

---

## 2. Dashboard

### 2.1 What is wrong

- **Density without hierarchy.** The page is a vertical column of: KPI tiles → welcome banner
  → next-step banner → visits chart → CBT chart → IslamQuick → notification settings → Islam
  Center settings → profile card → admin strip → quick actions → activity bars → subscription
  → notifications → pinned events → CBT results → tutorials → class reminders → exam results
  → competition results → purchases → applications → questions → side rail. Nothing is
  collapsed and nothing is prioritised.
- **Duplicated facts.** CBT percentages are rendered three times (chart, activity bars, CBT
  cards). Tutorials and notifications counts appear in both KPI tiles and activity bars.
- **Not connected to the profile.** The completion ring is in a KPI tile, the missing fields
  are in a banner, and the full profile is another card further down. The business purchases
  card is plain text lines with no link per order. The CBT cards cannot open the attempt
  details. There is no greeting that uses the member's name outside the topbar.
- **Hard-coded colours.** `#e8f0fe`, `#2f6fed`, `#e6f4ea`, `#2f9e63`, `#fdeef2`, `#e5487f`,
  `#fdf3e0`, `#b07d1e`, `#C8A951` are inline in JSX. These break the dark theme and make
  restyling impossible from one place.
- **No cache.** `load()` calls three network endpoints every time. `DashboardShell` adds a
  fourth call (same dashboard endpoint) and repeats it on each pathname change.

### 2.2 Target

- One hero panel: greeting, name, member facts (department, level, matric), completion ring,
  and **one primary next action** (verify email or complete profile, otherwise "Continue
  learning").
- One row of four stat tiles, each linking to its section or page.
- A focused main column: quick actions, study/activity summary (CBT, tutorials, exams,
  purchases, applications), then collapsible/lower-frequency sections in a sensible order.
- A right rail with upcoming classes, notifications and the Islam quick card.
- Remove the duplicated activity bars and the duplicate CBT chart.
- All icons from one set; all colours from tokens; dark theme respected.

---

## 3. Business pages

| Page | State in code | Problem |
|---|---|---|
| `/business` (hub) | `MorePages.tsx` | Cached via `business` key; fine. Needs signed-in cue. |
| `/business/free-claims` | `BusinessPages.tsx` `FreeClaims` | Key `free-claims` is not public and not edge-mapped. Plain `Loading…`. |
| `/business/bookings` | `Bookings` | Key `bookings` is not public/edge-mapped. Plain `Loading…`. |
| `/business/bookings/:id` | `BookingDetail` | Key `booking-${id}` not public/edge-mapped. `usePrefill` calls `apiProfile()` on every open. |
| `/business/forms` | `SellableForms` | Key `sellable-forms` not public/edge-mapped. |
| `/business/forms/:id` | `SellableFormDetail` | Same; detail is looked up from the list cache, so it is already offline-safe. |
| `/business/shop/:id` | `ShopItemPage` | Key `shop-${id}` not public/edge-mapped. |

Also: every order form has the same "Full name / Email / Phone / Quantity" block with no
indication that those fields were filled from the member's profile, and no link to the saved
orders on the dashboard.

**Fix:** make the prefill read from the same cached profile payload as the dashboard, show a
"Using your profile details" chip with an edit link, add a "Your orders" link for signed-in
members, use the shared skeleton loader instead of plain text, and register every list/detail
key in `PUBLIC_PREFIXES` and `supabaseCacheKey`.

---

## 4. CBT

- `CBTHome` loads `/cbt` through `useCachedData('cbt', …)` — good.
- **Not profile-aware.** A signed-in member sees "Start a Practice Test" but not their last
  score, best score, or number of attempts, all of which already exist in
  `dashboard.cbt_attempts`.
- The join-a-live-test inputs sit in one row with no label style, so on a phone they wrap
  unevenly.
- Error state's "Try again" does `window.location.reload()` (loses the cached state).
- Visual language mixes emoji (🎓 ✨ 🧠 🚀 📖) with Font Awesome in the same view; the step
  cards, course tiles and hero are each styled by different rules with different radii.
- `CBTTest.tsx` (1,131 lines) has the heaviest animation set in the app: timer danger and
  critical keyframes run indefinitely without a reduced-motion guard, and option/enter
  animations are not limited to `prefers-reduced-motion: no-preference`.

**Fix:** add a signed-in "Your recent attempts" strip on CBT Home, a "Sign in to save your
scores" note for guests, unify the hero/tiles, add reduced-motion overrides for CBT timer and
entrance animations, and make the retry re-fetch through the cache instead of reloading.

---

## 5. Modal, slider and interaction patterns

- **Sign-in modal:** backdrop click and Escape work; body scroll is locked. Missing:
  `aria-labelledby`, focus trap (Tab can escape to the page behind), initial focus, focus
  returned to the trigger on close, and an enter/exit animation. No dialog entrance timing
  matches any other sheet.
- **Sheets / drawers** (`GuideDock`, mobile nav drawer, CBT overview) each have their own
  timing and easing with no shared token.
- **Home hero slider:** slides toggle with `.active`, auto-advance interval is not paused on
  hover/focus and there is no visible pause control. Under reduced motion it still advances.
- **Buttons:** `.dash-shell .btn` is 42 px high and pill-shaped; outside the shell the same
  `.btn` uses a different radius and height. `.qa-tile`, `.kpi-card`, `.glass-card` use
  16/18/28 px radii in the same view.
- **Focus:** only five `:focus-visible` rules exist. `qa-tile`, `booking-card`, `form-card`,
  `featured-card`, `course-tile` and the avatar button rely on the browser default or none.

---

## 6. Caching and app shell

### 6.1 Current state

| Layer | What is cached today | Gaps |
|---|---|---|
| Memory + storage (`lib/cache.ts`) | Public catalogues (SWR 60 s, 24 h max) | User-scoped data not cached at all; no user-scoped clear on sign-out |
| Edge cache (`api.ts` → Supabase/Worker) | Home, events, courses, Islam Center, etc. | Business detail/list keys, library detail, lostfound detail missing |
| Service worker shell | Shell HTML on `/app/*`, `/static/spa/*` on demand, chunks **if** `precache.json` exists | `precache.json` never built; `/dashboard/*` not matched |
| Service worker API | `/islam/learn/*`, `/units/*`, `/modules*` SWR | All other public catalogue JSON not cached |
| Backend headers | Study JSON `public, max-age=300, swr=86400`; other public GET `max-age=60` | Auth-session requests get `no-store` even for public GETs |
| Auth transitions | Cache sync manifest every 5 min | Sign-out does not clear the browser copies |

### 6.2 Target design (implemented in this pass)

1. **Build a precache manifest.** The Vite build writes `static/spa/precache.json` listing
   every emitted JS/CSS file, so the service worker precaches the actual content-hashed
   chunks.
2. **App shell v5.** The worker precaches the shell HTML, `app.css`, `app.js` and the route
   chunks. Navigations for `/app/*` **and** `/dashboard/*` are network-first with the cached
   shell fallback; hashed static assets are cache-first with background repair.
3. **Public API in the worker.** Catalogue GETs are stale-while-revalidate at the worker level
   too. The worker refuses to store any response with `Cache-Control: private` or `no-store`
   or a `Set-Cookie` header, and never caches the explicit private list (`/auth`, `/me`,
   `/dashboard`, `/notifications`, `/settings`, `/profile`, `/results`, `/admin`,
   `/enrollment`, `/progress`, `/quiz`, `/placement`, `/cbt/start|submit`, etc.).
4. **User-scoped client cache.** A new `user:<identity>:<name>` namespace in `sessionStorage`
   with memory mirror and 60 s SWR for dashboard, settings, profile and notifications. Sign-out
   clears it (`clearUserCache`). The dashboard sidebar shares the same key as the dashboard, so
   one fetch feeds both and route changes stop triggering refetches.
5. **Business detail/list keys** are added to the public list and the edge-cache map.
6. **Sign-out** now clears user-scoped browser data.

---

## 7. Design system and animation plan

- **Tokens:** add spacing, radius, shadow and motion tokens at the end of `styles.css`
  (`--dur-fast: 140ms`, `--dur-base: 220ms`, `--dur-slow: 360ms`, `--ease-out:
  cubic-bezier(.22,1,.36,1)`, `--ease-spring`, `--focus-ring`). Tokens are additive; existing
  rules keep working because old values were literals.
- **Motion:** one entrance (`rise`), one pop (`pop`), one slide, one shimmer. All animated
  elements opt in with `@media (prefers-reduced-motion: no-preference)`; a global
  reduced-motion block at the end of the stylesheet neutralises remaining animations and
  transitions for users who ask for less motion.
- **Focus:** a global `:focus-visible` ring using `--focus-ring`, plus specific rings on the
  card links and tiles so keyboard navigation is visible on every interactive card.
- **Buttons:** `.btn` and all tile CTAs share one height scale, one radius and one press
  transform.
- **Colours:** replace inline dashboard hex values with CSS custom properties
  (`--tone-blue`, `--tone-green`, `--tone-rose`, `--tone-amber`) so light/dark both work.
- **Text:** consistent sentence case, no emoji inside formal headings, loading states use
  skeletons rather than the word "Loading…".

---

## 8. What this pass changed

| File | Change |
|---|---|
| `docs/AUDIT-UI.md` | This audit. |
| `frontend/app/public/sw.js` | v5: correct `/dashboard` shell matching, preload all shell chunks, SWR for public catalogue JSON with header-based safety checks, better offline fallback, precache manifest fallback. |
| `frontend/app/vite.config.ts` | Emits `precache.json` on every build. |
| `frontend/app/src/lib/cache.ts` | `userCacheKey`, `clearUserCache`, `refetch`, business keys in the public list. |
| `frontend/app/src/lib/api.ts` | Edge-cache keys for business shop/bookings/forms/free-claims, library detail and lostfound detail. |
| `frontend/app/src/lib/auth.tsx` | Clears user-scoped cache on sign-out. |
| `frontend/app/src/components/DashboardShell.tsx` | Reads the dashboard snapshot through the shared user cache instead of fetching on every route change. |
| `frontend/app/src/pages/Dashboard.tsx` | Rebuilt layout: greeting hero + one next step, four linked stat tiles, focused main column, side rail, duplicated activity/CBT blocks removed, all data cached. |
| `frontend/app/src/pages/BusinessPages.tsx` | Cached profile prefill, "Using your profile details" chip, signed-in orders link, skeleton loaders, shared back-link style. |
| `frontend/app/src/pages/CBTHome.tsx` | Profile-aware "Recent attempts" strip, signed-out prompt, cached data, no full-page reload retry. |
| `frontend/app/src/pages/Profile.tsx` | Paints from cached profile, updates the cache on save. |
| `frontend/app/src/components/SignInModal.tsx` | Focus trap, initial focus, focus restore, `aria-labelledby`, animation class. |
| `frontend/app/src/pages/Home.tsx` | Hero slider pauses on hover/focus and respects reduced motion. |
| `frontend/app/src/styles.css` | Appended motion/radius/focus tokens, global reduced-motion rules, modal dialog animation, dashboard v2 layout, business/CBT refinements. |
| `core/security.py` | Public catalogue GETs stay `public, max-age=60, stale-while-revalidate=300` even when a session cookie is present; the private path list now also covers Islam progress/quiz/placement/playback, workspace, subscription and hosted CBT lookups. |

---

## 9. Verification status

Verified on 17 Dec 2026 against a local build (Django on a copy of `db.sqlite3` at
`http://127.0.0.1:8000/app/`), Chromium via Playwright, Google Fonts blocked. Proof
screenshots are in `/Users/macbookair/Downloads/NAMETS-proofs/` (not in the repo).

- **Visual checks at 1440 px and 390 px — pass.**
  - Study Hub, level, lesson, quiz and exam: `audit-01` … `audit-20`, `audit-hub-*`,
    `audit-lesson-*`, `audit-level-*`.
  - Dashboard, CBT Home, Business hub, Bookings (incl. detail), Forms, Free Claims:
    `ui-audit-desktop-*` and `ui-audit-mobile-*` (8 shots each width). No JS errors and
    no 4xx/5xx responses in either pass.
- **Offline launch check — pass.** Online login, Study Hub level downloaded via
  “Download this level” (service worker active), then offline: lesson reload rendered the
  title and prose blocks, the Study Hub still rendered its level cards.
  Proofs: `audit-offline-ready.png`, `audit-offline-lesson.png`, `audit-offline-hub.png`.
- **Dashboard request budget — pass.** Login renders the dashboard with one
  `GET /api/v1/dashboard`. Navigating away to CBT and back to the dashboard inside the
  60 s fresh window issued zero further `/api/v1/dashboard` requests; the cache TTL is
  `FRESH_MS = 60_000` in `frontend/app/src/lib/cache.ts`.
- **Route-split CSS — still deferred.** Splitting `styles.css` per route needs unique
  hashed CSS names and route-by-route visual QA; cold payload stays above the 180 KB
  gzipped budget in `docs/STUDY_HUB_AUDIT.md` until then.

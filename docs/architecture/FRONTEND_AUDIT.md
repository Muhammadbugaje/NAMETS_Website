# NAMETS Web — Frontend & Design-System Audit

**Date:** 2026-12-08
**Scope:** `frontend/app` (React SPA), `templates/` (Django SSR), `static/css` (legacy design system), `frontend/worker.js` (edge facade)
**Status:** Read-only audit. No code changed.

---

## 0. Method

I read two reference repositories and applied their frameworks to this codebase:

| Source | What I used |
|---|---|
| `awesome-architecture` — `templates/standard-web-app` | Decision 0 (reject premature complexity), Decision 1 (SSR vs CSR by product shape), Decision 3 (cache only under pressure), §9 (bottleneck order), §11 (anti-patterns) |
| `awesome-architecture` — tutorial 06 | Quality attributes conflict; pick two and trade explicitly |
| `awesome-architecture` — tutorial 08 | ADRs, evolutionary architecture, **seams** |
| `awesome-architecture` — tutorial 14 | Strangler fig, branch by abstraction, **fitness functions** |
| `awesome-architecture` — tutorial 23/24 | Spec pyramid (ADR → AGENTS.md → CI) and the production review checklist |
| `system-design-primer` | Performance vs scalability, latency vs throughput, CDN push/pull + TTL, cache-aside and its invalidation problem |

**Honest caveat:** neither repo contains design-system material. They supply the *architectural* reasoning (rendering, caching, seams, migration, enforcement). The design-system specifics below are my own synthesis, using their vocabulary.

---

## 1. Snapshot (measured, not estimated)

| Fact | Value |
|---|---|
| SPA source | 52 TS/TSX files, **9,897 lines** |
| SPA bundle | **690 KB** raw / **186 KB gzip** JS; 224 KB CSS |
| SPA stylesheet | `styles.css` — **7,253 lines**, 93 `!important`, **178 unique hex colors** |
| All CSS in repo | **12,716 lines** across 7 files + 2 CDN sheets |
| Django templates | **87** extend `base.html` |
| Token vocabularies | 4 sets of `--vars` (`global` 11, `noor` 32, `islamic_widgets` 18, SPA 27); `style.css` and `academics.css` define **zero** |
| Class collisions | **36** class names exist in both SPA CSS and `global.css`, which are loaded on the same page |
| Repeated class strings in JSX | `btn` 157, `card-reveal` 109, `btn-sm` 93, `glass-card` 88, `card-body` 76 |
| Icon usage | ~20 distinct FontAwesome icons; full FA 6.0-beta CSS shipped |
| Swiper | loaded globally, used in **2** places |
| Type safety | `strict: true`, `tsc -b` exits 0, only 6 `any`/`@ts-ignore` |
| Quality gates | **none** — no ESLint, Prettier, Vitest, Playwright |
| Data fetching | `fetch()` has **no timeout** in `lib/api.ts`; 4 `dangerouslySetInnerHTML` sinks |

---

## 2. The five principles that actually apply

**P1 — Most systems die of over-design, not under-design** (`standard-web-app`, Decision 0).
NAMETS runs **three frontends** (Django templates, a Worker SSR landing, a React SPA), **two auth systems** (Supabase + Django JWT), and **four cache layers** (sessionStorage SWR, Supabase content cache, Django LocMem, Worker edge cache) for a student society site. Each layer is a real, permanent cost: something to understand, operate, invalidate and debug. The correct move is consolidation, not another abstraction.

**P2 — Rendering follows product shape** (Decision 1).
Content that must be found and load fast → SSR. Long-lived authenticated interaction → CSR. NAMETS has this **inverted**: public content is CSR, while 87 server-rendered templates sit beside it. The template lists "heavy client rendering for a content site" as an explicit anti-pattern.

**P3 — Cache is a consistency trade, paid only under measured read pressure** (Decision 3 + SDP cache-aside).
Cache-aside requires invalidation on write. NAMETS has TTL-only invalidation with a 1-hour window and no write hook, so publishing can be invisible for an hour. And four layers means four consistency models.

**P4 — Leave seams where change is likely; migrate by strangling, never by rewriting** (tutorials 08, 14).
The design system *is* the seam. The Worker *is* the facade. Both already exist in embryonic form — the plan formalises them instead of replacing them.

**P5 — Constraints that matter must be machine-enforced** (tutorials 23, 24).
Documentation does not survive contact with deadlines; CI does. Every rule in the plan should end up as a lint rule, a test, or a build budget.

**P6 — Quality attributes conflict; pick two** (tutorial 06).
For NAMETS the two to optimise are **maintainability** (small team, three surfaces) and **perceived performance** (cold Render, low-end phones). Explicitly *not* optimising: P99 latency, five-nines availability, horizontal scale. That rule settles most future arguments.

---

## 3. Findings

### P0 — correctness / strategy

**F1. Public content is client-rendered, and the SSR landing is dead code.**
`frontend/worker.js:353` redirects `/` → `/app/`; `landingPage()` is defined at line 132 and **never called**. The SPA has no `document.title`, no `<meta name="description">`, no OG tags, no canonical, no sitemap — verified by grep. Every route serves `<title>NAMETS App</title>`.
*Consequence:* zero SEO for the pages that should be found on Google; 186 KB gzip before first paint; ~15 KB of dead CSS/HTML in the Worker.
*Lens:* P2, anti-pattern §11.

**F2. There is no design-token source of truth.**
178 unique hex values in the SPA alone. Eight colors are duplicated across 3–4 files (`#0f3d2e`, `#c8a951`, `#1a1a1a`, `#f9f9f6`, `#9b2c2c`, `#5a5a5a`, `#1e5a8a`, `#166534`). Four different `--var` vocabularies, two stylesheets with none.
*Consequence:* theming is find-and-replace; dark mode drifts per page; "brand green" has no single definition.
*Lens:* P4 (no seam).

**F3. Two stylesheets fight on the same page.**
`templates/spa.html` loads `style.css`, `global.css`, `islamic_widgets.css`, `prayer_topbar.css`, `academics.css`, plus the SPA bundle. 36 class names collide. The SPA resolves this with **93 `!important`**.
*Consequence:* every visual change is a specificity gamble; regressions are invisible until a user sees them.
*Lens:* P1, P5.

**F4. Client identity is trusted without expiry.**
`lib/auth.tsx:20` decodes the Django JWT payload and treats any token with an `email` claim as a signed-in user. It never checks `exp`. A week-old token renders the avatar and dashboard chrome until the first 401.
*Consequence:* "I'm signed in but everything fails" loops; confusing support load.
*Lens:* tutorial 24 checklist (authz/identity).

**F5. API calls have no timeout.**
`lib/api.ts:81` calls `fetch` with no `AbortController` and no deadline. The Supabase read has a 2.5 s race; the *actual* API call has none. On a cold Render instance the request can hang indefinitely.
*Consequence:* spinner forever; the exact failure the cache layer was built to hide.
*Lens:* tutorial 24 checklist #1 ("every external call has a timeout").

### P1 — maintainability / performance

**F6. Four caches, no invalidation contract.**
`sessionStorage` SWR is never cleared on sign-out and keys are not user-scoped; Supabase content cache is 1 h TTL refreshed on read only; Django `LocMemCache` is per-process, so two Gunicorn workers hold two different caches; the Worker edge cache (statics only) is the one that is correct.
*Consequence:* up to one hour of stale publishes; possible cross-user paint on a shared device; "why is it different after refresh?"
*Lens:* P3, SDP cache-aside.

**F7. One 690 KB bundle, no code splitting.**
`App.tsx` eagerly imports ~50 pages. `grep lazy(` returns nothing. `supabase-js` ships to anonymous visitors.
*Consequence:* first load on the target audience's phones is dominated by code they will never run.
*Lens:* P2, P6.

**F8. No primitives — class strings are the API.**
88 hand-typed `glass-card`, 157 `btn`, 93 `btn-sm`. Nothing validates variants, nothing supplies a11y defaults, nothing stops the 89th spelling.
*Consequence:* drift is guaranteed; accessibility depends on each author remembering.
*Lens:* P4.

**F9. No quality gates.**
No linter, formatter, unit test, or e2e test. `tsc` is the only thing between a typo and production.
*Consequence:* hook-dependency bugs, dead code, and regressions ship silently.
*Lens:* P5.

**F10. Asset bloat.**
Full FontAwesome CSS for ~20 icons; Swiper JS+CSS for 2 usages; render-blocking Google Fonts; 12.7 k lines of CSS.
*Consequence:* bytes and main-thread time spent on features that are barely used.
*Lens:* SDP (CDN/TTL, payload), P6.

### P2 — polish

**F11.** Four `dangerouslySetInnerHTML` sinks render API HTML unsanitised (`EventDetail`, `AnnouncementDetail`, `PublicPages`). Safe only if every write path sanitises server-side.
**F12.** 77 `<input>` vs 30 `htmlFor`; modal has `aria-modal` and Escape but no focus trap, initial focus, or focus restore.
**F13.** Monolith files: `PublicPages.tsx` 1,100 lines, `Dashboard.tsx` 681, `MorePages.tsx` 554, `Home.tsx` 536.
**F14.** Fixed bundle filenames (`app.js`) + `?v=mtime` instead of content hashes, so every deploy invalidates all JS.
**F15.** `key={i}` on dynamic table rows in `AdminData.tsx`.

---

## 4. Scorecard against the quality attributes (tutorial 06)

| Attribute | Now | Target | Note |
|---|---|---|---|
| Maintainability / evolvability | **2/5** | 4/5 | Three surfaces, no tokens, no gates |
| Perceived performance | **4/5** | 4/5 | SWR cache, prefetch, skeletons — genuinely good |
| Real performance (bytes) | **2/5** | 4/5 | 690 KB single bundle, 224 KB CSS |
| SEO / discoverability | **1/5** | 4/5 | CSR public content, no meta |
| Accessibility | **3/5** | 4/5 | Good intent, gaps in forms/modals |
| Visual consistency | **2/5** | 5/5 | 178 hexes, 93 `!important`, 36 collisions |
| Security (client) | **3/5** | 4/5 | Typed API good; 4 HTML sinks, no sanitisation |
| Operability / debuggability | **2/5** | 4/5 | Four caches, no observability in the SPA |

---

## 5. What to protect (do not "clean up" these)

- `lib/cache.ts` — stale-while-revalidate with instant paint is the right instinct; keep the idea, fix the invalidation.
- `prefetch()` on hover/touch and `prefetchWhenIdle()` — cheap, high perceived-latency wins.
- `lib/api.ts` — typed domain layer with 401 → refresh → retry. This is the correct seam for the backend.
- Theme via `data-theme` / `data-accent` attributes + `prefers-reduced-motion`.
- `ErrorBoundary`, skeletons, empty states, route scroll-to-top.
- Strict TypeScript with only 6 escapes in ~10 k lines. That is above average.

---

## 6. One-paragraph verdict

This is not a codebase that needs more architecture; it is one that needs **fewer architectures**. The team has already solved the hard, user-visible problems (cold starts, perceived latency, theming, mobile nav) with real craft. What is missing is the layer underneath: a single source of truth for visual decisions, a single owner per route, a single cache contract, and machine enforcement so the good patterns survive. The references' central lesson applies almost verbatim: **the cheapest, highest-leverage work here is deletion and consolidation, not a rewrite.**

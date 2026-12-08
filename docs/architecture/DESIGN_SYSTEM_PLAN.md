# NAMETS Web — Design-System & Frontend Architecture Plan

**Companion to:** `FRONTEND_AUDIT.md`
**Status:** **Accepted — decisions locked 2026-12-08.** Implementation starts at Phase 0. Each decision is recorded in `adr/` and is not reopened without a superseding ADR.
**Governing idea:** one design system, two surfaces, one API client, one cache policy — enforced in CI. Consolidate, do not add.

---

## 0. Goal, non-goals, constraints

**Goal.** Make every visual decision in NAMETS come from one place, consumable by both the server-rendered pages and the React app, with drift prevented by automation rather than discipline.

**Non-goals (deliberately rejected as over-design):**

| Rejected | Why |
|---|---|
| Micro-frontends | One team, one deploy target. The template's Decision 2 applies: monolith first. |
| Publishing the design system as an npm package | Nothing else consumes it. A folder in the repo is enough. |
| A full Next.js/Remix rewrite now | Third rewrite of the same pages. Revisit only if §9/D1 chooses it. |
| Tailwind adoption as the primary fix | It would replace the CSS debt with a second vocabulary. Optional later (§9/D3). |
| Storybook hosting | Useful, but a local Storybook or a `/ui` route is enough at this size. |
| Microservice extraction | The bottleneck is maintainability, not scale (SDP: this is a performance problem, not a scalability problem). |

**Hard constraints.** Free Render plan with cold starts, 2 Gunicorn workers, LocMem cache, Cloudinary/R2 for media, a small volunteer team, an audience largely on mid/low-end Android.

**Primary quality attributes (tutorial 06).** Maintainability and perceived performance. Explicitly *not* optimising P99, five-nines, or horizontal scale. Every trade-off below is judged against those two.

---

## 1. Target architecture

```
                        ┌──────────────────────────────────────────┐
   browser ────────────▶│  Cloudflare Worker  (the facade/seam)    │
                        │  /static /media → edge cache, immutable  │
                        │  /app/*         → React SPA              │
                        │  everything else→ Django SSR             │
                        └───────────────┬──────────────┬───────────┘
                                        │              │
                              ┌─────────▼──────┐  ┌────▼─────────────┐
                              │ Django SSR     │  │ React SPA        │
                              │ public content │  │ authenticated app│
                              │ (SEO, no JS)   │  │ (dashboard, CBT) │
                              └─────────┬──────┘  └────┬─────────────┘
                                        │              │
                                        └──────┬───────┘
                                               ▼
                              ┌────────────────────────────────────┐
                              │  ONE design system                 │
                              │  tokens → primitives → patterns    │
                              │  (CSS contract + React + Django)   │
                              └────────────────────────────────────┘
                                               │
                              ┌────────────────▼───────────────────┐
                              │  ONE API client (lib/api.ts)       │
                              │  ONE cache policy (§4)             │
                              └────────────────────────────────────┘
```

Two changes of substance versus today:

1. **The Worker stops being a pass-through and becomes the routing facade.** It already is one — this just makes the routing rule explicit and testable.
2. **The design system becomes a shared contract**, not a stylesheet that happens to be loaded in two places.

The third frontend (the Worker's embedded landing) is deleted, not maintained. Its tokens move into the shared token source; the SSR landing code is either removed or reborn as a Django template (§9/D1).

---

## 2. The design system contract

### 2.1 Tier 0 — Tokens (single source of truth)

```
design/
  tokens.json          ← the only file a designer/developer edits
  build.mjs            ← emits tokens.css + tokens.d.ts + docs table
  tokens.css           ← GENERATED, do not edit
  tokens.d.ts          ← GENERATED, typed token names
```

Schema (illustrative):

```jsonc
{
  "color": {
    "palette": {
      "green-950": "#06150f", "green-900": "#0f3d2e", "green-700": "#1a6b45",
      "gold-500": "#c8a951", "cream-50": "#faf4e8",
      "neutral-0": "#ffffff", "neutral-900": "#1a1a1a",
      "red-600": "#9b2c2c", "blue-700": "#1e5a8a"
    },
    "semantic": {
      "surface":      "{color.palette.neutral-0}",
      "surface-sunk": "{color.palette.cream-50}",
      "ink":          "{color.palette.green-950}",
      "ink-muted":    "{color.palette.neutral-600}",
      "accent":       "{color.palette.green-700}",
      "accent-ink":   "{color.palette.neutral-0}",
      "border":       "{color.palette.neutral-200}",
      "danger":       "{color.palette.red-600}",
      "success":      "{color.palette.green-700}",
      "warning":      "{color.palette.gold-500}",
      "info":         "{color.palette.blue-700}"
    }
  },
  "space":  { "1": "4px", "2": "8px", "3": "12px", "4": "16px", "5": "24px", "6": "32px", "7": "48px", "8": "64px" },
  "radius": { "sm": "8px", "md": "12px", "lg": "20px", "full": "999px" },
  "type":   { "body": { "size": "14px", "line": "1.55" }, "h1": { "size": "clamp(28px,5vw,48px)", "line": "1.15" } },
  "shadow": { "card": "0 8px 30px rgba(10,43,32,.12)", "pop": "0 18px 50px rgba(10,43,32,.18)" },
  "motion": { "fast": "120ms", "base": "200ms", "ease": "cubic-bezier(.2,.8,.2,1)" },
  "z":      { "dropdown": 100, "sticky": 200, "modal": 1000, "toast": 1100 }
}
```

**Rules**

- Components may use **semantic** tokens only. Raw palette names never appear in component CSS.
- Dark mode overrides **semantic** tokens under `[data-theme="dark"]`; palette never changes. This is already the pattern in `styles.css` — formalise it, don't reinvent it.
- Accent theming overrides `--accent` / `--accent-ink` under `[data-accent]`. Already exists; keep.
- No raw hex, no raw `px` for spacing, no new `:root` blocks anywhere else.
- The build emits a plain `tokens.css` with `:root { --surface: … }`, so Django templates need no tooling — they just link one file.

### 2.2 Tier 1 — Primitives

React (`frontend/app/src/ui/primitives/`) and Django partials (`templates/ui/`) share **the same class contract**, so a button looks identical in both surfaces.

| Primitive | Props (typed) | Replaces |
|---|---|---|
| `Button` | `variant: primary\|secondary\|ghost\|danger`, `size: sm\|md\|lg`, `loading`, `iconLeft/Right` | 157 `btn` strings |
| `IconButton` | `label` (required), `size`, `tone` | ad-hoc icon buttons |
| `Card` | `variant: glass\|solid\|flat`, `as`, `padded` | 88 `glass-card` |
| `Badge` | `tone: neutral\|success\|warning\|danger\|info`, `label` | `badge badge-*` |
| `Input` / `Textarea` / `Select` | `label` (**required**), `hint`, `error`, `id` auto-wired | 77 raw inputs |
| `Field` | wraps label + hint + error + `aria-describedby` | repeated form markup |
| `Alert` | `tone`, `title`, `onDismiss` | `.text-danger` paragraphs |
| `Skeleton` | `lines`, `variant: text\|card\|avatar` | `PageSkeleton` internals |
| `EmptyState` | `icon`, `title`, `body`, `action` | `EmptyState.tsx` |
| `Modal` | focus trap, initial focus, restore, `labelledBy`, scroll lock | `SignInModal` |
| `Tabs` | roving tabindex, `aria-selected` | manual tab state |
| `Table` | `columns`, `rows`, `caption`, responsive overflow | `AdminData` tables |
| `Avatar` | `name`, `src`, `size` | `initials()` in `Layout` |
| `Icon` | `name` from a local sprite (~20 icons) | FontAwesome |

**Primitive rules**

- v1 renders the **existing** classes (`btn btn-primary`) for pixel parity. v2 swaps to token-based classes. This is branch-by-abstraction: no visual change in the migration commit.
- `className` is allowed **only** for layout (`mt-md`, `grid-span-2`), never for colour or type.
- `style={{}}` is allowed only for genuinely dynamic values (progress width, computed positions).
- Every primitive ships with: a typed props interface, a story/fixture, a snapshot test, and an axe check.

### 2.3 Tier 2 — Patterns

`PageHero`, `SectionHeading`, `MediaCard`, `DataTable`, `FormSection`, `FilterBar`, `PageShell` (title + description + actions + breadcrumbs). These compose primitives; pages compose patterns.

### 2.4 Tier 3 — Pages

Rules for a page file:

- No hex, no `px` spacing, no `!important`, no stylesheet imports.
- No `fetch(` — only `lib/api.ts`.
- No raw `dangerouslySetInnerHTML` unless the content is sanitised in the same function.
- Route-level `lazy()` + `Suspense`.

---

## 3. Rendering strategy (the one strategic fork)

The audit's F1 is really a question about ownership, not a bug. Three viable targets:

| Option | Public pages | App | SEO | Effort | Risk |
|---|---|---|---|---|---|
| **A. Django SSR owns public; SPA owns app** | Django templates | React | ✅ | Medium (port the SPA's better public pages to Django) | Duplicated effort if React versions are the design source |
| **B. SPA owns everything (status quo)** | React CSR | React | ❌ | Zero | SEO debt compounds; 690 KB for a landing page |
| **C. Prerender the SPA's public routes at build time** | React, prerendered HTML | React | ✅ | Low–medium | Content freshness needs a scheduled rebuild |
| **D. React SSR framework (Next/Remix)** | React SSR | React | ✅ | High (third rewrite) | Over-design for this team and budget |

**Recommendation: C now, then A or C permanently — decided after the design system lands.**

Rationale, in the references' terms:

- C reuses the React public pages that already exist and are the better design. It gives crawlers real HTML and users a fast first paint without a framework migration. It is the smallest change that fixes the anti-pattern.
- Content freshness is already a solved problem here: the project already runs an hourly Supabase sync. A scheduled rebuild (or edge cache revalidation) is the same pattern, not a new one.
- A is the textbook answer from `standard-web-app` Decision 1 and is the cheapest long-term *if* the Django templates are the design source. They are not today.
- D is the over-design trap the template warns about. Only justified if the team standardises on React for everything, including admin.

**Immediate, framework-agnostic fixes (do regardless of the fork):**

1. Per-route `<title>`, `<meta name="description">`, canonical, OG/Twitter tags via a tiny `usePageMeta()` hook or `react-helmet-async`.
2. `robots.txt` + `sitemap.xml` generated from the route table.
3. One real HTML document for `/` (prerendered or Django) instead of a 302 to a JS shell.
4. Delete the dead `landingPage()` and its embedded CSS, or promote it deliberately.

---

## 4. One cache policy

Today: four layers, four consistency models. Target: **three tiers with named owners and explicit invalidation.**

| Tier | Holds | Owner | TTL | Invalidation |
|---|---|---|---|---|
| **Edge** | `/static`, `/media` | Worker `caches.default` | immutable, 1 y | Content-hashed filenames (drop `?v=`) |
| **Public content** | catalogues, details | **one** of Supabase or Django cache — not both | 5 min | **write hook**: `post_save`/`post_delete` on the content models invalidates the key |
| **Session / user** | dashboard, profile, notifications | in-memory client cache (React Query or the current hook) | 30 s | cleared on sign-out; **keys namespaced by user id** |

**Decisions this forces:**

- Choose Supabase **or** Django LocMem as the public content cache. Running both means two staleness windows and two failure modes. If Supabase is kept (it solves cold starts), add the write hook and drop the TTL to 5 minutes.
- `sessionStorage` SWR is kept **only** for anonymous public catalogues. Authenticated payloads never touch `sessionStorage`.
- `signOut()` clears the client cache. Non-negotiable.
- Replace `LocMemCache` with the database cache or Redis **only if** cross-worker consistency starts to hurt. Until then, document that it is per-worker (tutorial 24: know your failure modes).

---

## 5. Migration plan (strangler + branch by abstraction)

No big-bang rewrite. Every phase is independently shippable and reversible.

### Phase 0 — Guardrails and truth (≈1 week)

- ESLint + Prettier + Vitest + Testing Library + stylelint.
- CI job: `tsc -b`, `eslint --max-warnings 0`, `vitest run`, `stylelint`, bundle-size budget.
- `docs/architecture/adr/` with ADR-0001 (design system source of truth), ADR-0002 (rendering fork), ADR-0003 (cache policy).
- `AGENTS.md` / `CONTRIBUTING.md` rules (§6).
- `scripts/check-ui.mjs` — the first fitness functions.

**Exit:** CI fails on a raw hex, an `!important`, a `fetch(` outside `lib/api.ts`, or a new global CSS file.

### Phase 1 — Tokens (≈1–2 weeks)

- Inventory every colour, space, radius, shadow, font size across the 7 stylesheets.
- Collapse 178 hex → ~24 palette entries + semantic aliases.
- Write `design/tokens.json`, `build.mjs`, generate `tokens.css` and `tokens.d.ts`.
- Link `tokens.css` from `spa.html` **and** `base.html`; delete duplicate `:root` blocks one file at a time.
- Visual regression baseline (Playwright screenshots of 10 key routes, both themes).

**Exit:** both surfaces render from `tokens.css`; zero new raw hex; screenshot diff under threshold; dark mode identical on 10 routes.

### Phase 2 — Primitives (≈2–3 weeks)

- Build the §2.2 primitives, v1 rendering legacy classes.
- Replace the top repeated strings first: `btn*` (157), `glass-card` (88), `card-body` (76), `card-title` (54).
- Add `Icon` with a local sprite; stop shipping FontAwesome CSS.
- Django partials for the same primitives (`templates/ui/button.html`, …).

**Exit:** ≥80% of SPA pages import primitives; `grep -r 'className="btn' src` returns only `ui/`; axe passes on the primitive gallery.

### Phase 3 — Consolidation (incremental, per route)

- Apply the §9/D1 decision: one owner per route.
- Delete legacy CSS **per route** when its last consumer is gone; measure with Chrome CSS coverage.
- Remove Swiper (or lazy-load it on the two pages that use it).
- Self-host Inter/Merriweather, subset to Latin.

**Exit:** ≤3 CSS files loaded per surface; CSS ≤60 KB gzip; zero `!important`; FontAwesome and Swiper gone.

### Phase 4 — Correctness and resilience (parallel, ≈1 week)

- `fetch` timeout + `AbortController` in `lib/api.ts`; retry with backoff on idempotent GETs.
- JWT `exp` check in `auth.tsx`; expired → signed out, no flash.
- Clear client cache on sign-out; user-scoped keys.
- DOMPurify (or server-side guarantee + a test) on the four HTML sinks.
- Focus trap / initial focus / restore in `Modal`; label audit on all 77 inputs.
- Offline / both-caches-down empty state.

**Exit:** tutorial 24 checklist passes for the frontend; `npm run test` covers each item.

### Phase 5 — Performance budgets (≈1 week)

- Route-level `React.lazy` + `Suspense`; vendor chunk for React/router; `supabase-js` only on auth routes.
- Content-hashed filenames; remove `?v=mtime`.
- Image `width`/`height` + `loading="lazy"` + `decoding="async"`.
- Budgets: **public route ≤100 KB gzip JS**, **app route ≤200 KB**, **CSS ≤60 KB**.

**Exit:** budgets enforced by `size-limit` in CI; Lighthouse ≥90 performance/SEO on the public entry.

---

## 6. Fitness functions (the machine-enforced layer)

| Rule | Tool | Fails when |
|---|---|---|
| No raw colours | stylelint `color-no-hex` | any `#rrggbb` outside `tokens.css` |
| No `!important` | stylelint `declaration-no-important` | any occurrence |
| Bounded specificity | stylelint `selector-max-specificity: 0,3,0` | deeper selectors |
| No new global sheets | `check-ui.mjs` | a new `*.css` linked in `spa.html`/`base.html` |
| Pages don't import CSS | eslint `no-restricted-imports` | `import './x.css'` outside `ui/` |
| One HTTP client | eslint `no-restricted-syntax` | `fetch(` outside `lib/api.ts` |
| Typed tokens | `tsc` + generated `tokens.d.ts` | a token name that does not exist |
| A11y | axe via Playwright | violations on critical flows |
| Bundle budget | `size-limit` | route chunk over budget |
| HTML sinks allowlisted | `check-ui.mjs` | `dangerouslySetInnerHTML` outside the allowlist |

This is the "fitness function" idea from tutorial 14: the architecture stays honest because the build says no, not because a wiki says please.

---

## 7. Governance

**ADR template** (one page, in `docs/architecture/adr/`):

```
# ADR-000N: <decision>
Status: proposed | accepted | superseded by ADR-XXXX
Context:   what forced a decision (facts, constraints, numbers)
Decision:  what we will do
Alternatives considered: and why rejected
Consequences: what gets easier, what gets harder, what we accept
Revisit when: the measurable trigger that reopens this
```

**PR checklist for UI changes:**

- [ ] Uses tokens, no raw hex/px
- [ ] Uses a primitive/pattern; no new class soup
- [ ] Keyboard + screen-reader path checked
- [ ] Loading, empty, and error states present
- [ ] Works in light and dark
- [ ] No new network call outside `lib/api.ts`
- [ ] Bundle impact noted if a dependency was added

**Definition of done for a page:** it can be rendered from primitives only, has a screenshot baseline, and passes axe.

---

## 8. Sequencing, effort, risk

| Phase | Effort | Depends on | Risk | Reversible? |
|---|---|---|---|---|
| 0 Guardrails | 1 wk | — | Low | Yes |
| 1 Tokens | 1–2 wk | 0 | Medium (visual drift) | Yes (git) |
| 2 Primitives | 2–3 wk | 1 | Low | Yes |
| 3 Consolidation | 2–4 wk, incremental | 2 + D1 | Medium (route churn) | Per route |
| 4 Correctness | 1 wk | — (parallel) | Low | Yes |
| 5 Performance | 1 wk | 2 | Low | Yes |

Total ≈ 8–12 working weeks, but Phases 0, 1 and 4 deliver value in the first two weeks. Nothing here requires a deployment freeze.

---

## 9. Decisions — accepted 2026-12-08

All recommendations were accepted. Each is recorded as an ADR; changing one requires a superseding ADR.

| # | Decision | Accepted position | ADR |
|---|---|---|---|
| **D1** | Public-page ownership | Prerender the SPA's public routes at build time; revisit Django SSR vs prerender after Phase 2 | [0001](adr/0001-rendering-ownership.md) |
| **D2** | Public content cache | Supabase only, write invalidation, 5 min TTL | [0002](adr/0002-public-content-cache.md) |
| **D3** | Styling | Plain CSS + generated tokens; no Tailwind | [0003](adr/0003-styling-approach.md) |
| **D4** | Auth | Converge on Django JWT in httpOnly cookies; Supabase for storage only | [0004](adr/0004-auth-convergence.md) |
| **D5** | Legacy templates | Freeze, then delete per route | [0005](adr/0005-legacy-template-lifecycle.md) |
| **D6** | Design-system home | `design/` for tokens, `ui/` for primitives | [0006](adr/0006-design-system-location.md) |
| **D7** | Secured & fast | Security and performance invariants, CI-enforced | [0007](adr/0007-security-performance-invariants.md) |

---

## 10. What "done" looks like

- One `tokens.css`, generated, consumed by both surfaces.
- One primitive library, used by ≥80% of pages.
- One CSS pipeline, ≤3 files, ≤60 KB, zero `!important`.
- One cache policy with a named invalidation event per tier.
- One HTTP client, every call timed out and typed.
- CI that fails on drift, not a document that asks nicely.
- Public pages crawlable; app pages fast; both visually identical.

At that point the answer to "should we add X?" becomes cheap: if X does not fit one of the four boxes (design system, surface, client, cache), it is probably over-design.

# ADR-0001: Public pages are prerendered SPA routes

- **Status:** Accepted — 2026-12-08
- **Deciders:** Product owner
- **Related:** ADR-0002, ADR-0005, ADR-0006

## Context

The public site is client-rendered. `frontend/worker.js:353` redirects `/` → `/app/`, and the SSR landing function at `worker.js:132` is never called. The SPA sets no `document.title`, description, canonical, OG or Twitter tags, and ships 186 KB gzip before first paint. Meanwhile 87 Django templates still extend `base.html`, so public pages exist twice.

The content is read-heavy, changes on the order of hours, and must be discoverable. The app (dashboard, CBT, admin) is the opposite: session-bound, interaction-heavy, SEO-irrelevant.

## Decision

**Two surfaces, one design system.**

1. **Public routes are prerendered at build time** from the existing React pages. A Node script reads the public catalogue from the Supabase content cache (already public-read via RLS), emits a static HTML file per route with real content and per-route meta, and the SPA hydrates over it.
2. **Authenticated routes stay CSR** under `/app/*`.
3. The Worker routes by URL prefix: prerendered public HTML → edge cache; `/app/*` → SPA shell; `/api/*` → Django.
4. Per-route meta is required regardless of the fork: `usePageMeta()` (title, description, canonical, OG/Twitter), plus generated `robots.txt` and `sitemap.xml`.
5. Rebuild is scheduled hourly (the same cadence as the existing Supabase sync). If Supabase is unreachable at build time, emit the shell — never fail the deploy.

The Django-SSR-vs-prerender choice is revisited after Phase 2 (primitives). Until then, prerendering is the owner.

## Alternatives rejected

- **Django SSR owns all public pages.** Textbook-correct, but would require porting the richer React public pages (patrons, gallery, lost & found, prayer times) into Django templates. That is a second rewrite for a team of this size.
- **SPA CSR everywhere (status quo).** Cheapest today, but permanently sacrifices the only acquisition channel (search) and the first paint on low-end phones.
- **Next.js / Remix SSR now.** A third rewrite. The `standard-web-app` template's Decision 1 is satisfied by prerendering; the framework is not the requirement.

## Consequences

**Positive:** crawlable HTML with real content; first paint without waiting for JS; no new framework; the React public pages remain the design source of truth.

**Negative:** content is at most one rebuild-interval stale; the prerender script is new infrastructure to maintain.

**Mitigations:** hourly rebuild; edge cache with short TTL for HTML; the shell fallback means a failed build is never worse than today.

## Security & performance notes

- Prerender only **public** data. Anything behind auth must never enter the static output.
- HTML is generated from JSON through an escaping template, never string concatenation.
- Budget: public route ≤100 KB gzip JS (see ADR-0007).
- The dead `landingPage()` and its embedded CSS are deleted, not maintained.

## Revisit when

- Prerender build time exceeds 5 minutes, or
- More than 30% of public content changes faster than the rebuild interval, or
- The team standardises on a React SSR framework for other reasons.

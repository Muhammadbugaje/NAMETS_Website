# ADR-0002: One public content cache — Supabase, with write invalidation

- **Status:** Accepted — 2026-12-08
- **Related:** ADR-0001, ADR-0004

## Context

The SPA reads public catalogues from Supabase first (`lib/api.ts`), falls back to the Render API, and Render refreshes Supabase hourly. In parallel, Django keeps a `LocMemCache` (`namets/settings.py:379`) that is **per Gunicorn worker** — with 2 workers there are 2 caches. `sessionStorage` SWR adds a fourth layer.

There is no write-side invalidation: `core/supabase_cache.py` refreshes on read (`maybe_schedule_refresh`) with a 1-hour TTL. Publishing an announcement can therefore be invisible for an hour. `sessionStorage` is not cleared on sign-out and its keys are not user-scoped.

Four layers, four consistency models, no named owner.

## Decision

**Three tiers, one owner each.**

| Tier | Holds | Owner | TTL | Invalidation |
|---|---|---|---|---|
| Edge | `/static`, `/media` | Worker `caches.default` | immutable, 1 y | content-hashed filenames |
| Public content | catalogues, details | **Supabase only** | 5 min | `post_save` / `post_delete` hook calls `upsert(key)` or deletes the key |
| Session | dashboard, profile, notifications | in-memory client cache | 30 s | cleared on sign-out; keys namespaced by user id |

Rules:

1. Django `LocMemCache` is not used as a public content cache. It may remain for per-request/homepage fragments, but it is documented as per-worker and never treated as shared state.
2. `sessionStorage` SWR is kept **only** for anonymous public catalogues. Authenticated payloads never touch it.
3. `signOut()` clears the client cache. Non-negotiable.
4. The Supabase service-role key stays server-side; the client uses the publishable key under RLS.

## Alternatives rejected

- **Django LocMem only.** Doesn't survive cold starts (the original problem) and is inconsistent across workers.
- **Both caches.** Two staleness windows, two failure modes, double debugging. This is the over-design the audit flags.
- **No cache.** Every navigation waits on a cold Render instance. Already proven unacceptable.

## Consequences

**Positive:** one place to look when data is stale; publish latency drops from ≤1 h to ≤5 min; no cross-user cache leakage.

**Negative:** Supabase becomes a hard dependency for public reads (already true); a failed write hook means stale content until TTL.

**Mitigations:** the hook is best-effort and logged; TTL is the backstop; the API fallback still works if Supabase is down.

## Security & performance notes

- RLS: public tables are `SELECT`-only for `anon`; writes only via service role.
- Never cache authenticated responses in a shared tier.
- 5-minute TTL is a deliberate consistency/latency trade; do not raise it without an ADR.

## Revisit when

- Publish-to-visible latency becomes a user complaint, or
- Supabase read latency exceeds the Render API on the median, or
- Traffic justifies a real shared cache (Redis/DB) — at which point Django can own it again.

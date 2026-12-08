# ADR-0004: Converge on Django-issued auth; Supabase for storage only

- **Status:** Accepted — 2026-12-08
- **Related:** ADR-0002, ADR-0007

## Context

Two auth systems run in parallel:

- **Django JWT** — issued by `apiRegister`/login, stored in `localStorage` under `namets.djangoToken`, decoded in `lib/auth.tsx:20` to render the user.
- **Supabase Auth** — `supabase.auth.signInWithPassword`, session in Supabase's own storage, plus email verification flows.

Consequences observed in the audit:

- The client **trusts the token payload without checking `exp`**; an expired token renders a signed-in UI until the first 401.
- A JWT in `localStorage` is readable by any injected script — the highest-value XSS target in the app.
- Two identity sources mean two session lifetimes, two sign-out paths, two failure modes, and conditional branches throughout `AuthForm`.
- Server-side authorization is the only real gate, so the client copy is purely cosmetic — and currently wrong.

## Decision

**One identity: Django.**

1. Django issues a short-lived access token (15 min) and a rotating refresh token.
2. Tokens are stored in **`HttpOnly; Secure; SameSite=Lax` cookies**, never `localStorage`. `localStorage` token handling is deleted.
3. State-changing requests use CSRF double-submit (the SPA view already calls `ensure_csrf_cookie`).
4. The client never decodes a token for identity. It calls `GET /api/v1/me` (already exists) and treats the response as the single source of truth.
5. Supabase remains the **database and storage** layer (content cache, files) but is no longer an identity provider.
6. Migration is dual-run: existing Supabase sessions keep working behind a compatibility branch; new sign-ins go Django-only. The Supabase branch is deleted after a 60-day deprecation window.

## Alternatives rejected

- **Supabase Auth only.** Would require moving Django's user model, permissions and admin integration to Supabase identities — a large, risky migration for no user-visible gain.
- **Keep both indefinitely.** The current state: double complexity, and the `exp` bug is a symptom, not the disease.
- **JWT in memory only.** Better than `localStorage`, but lost on refresh and still XSS-reachable in principle; httpOnly cookies are strictly better here.

## Consequences

**Positive:** one session model; XSS can no longer exfiltrate the token; expired sessions fail closed; sign-out is one call; `AuthForm` loses its dual-path branching.

**Negative:** cookie auth requires CSRF discipline on every mutating endpoint; the migration touches login, registration, verification, reset and sign-out.

**Mitigations:** dual-run window; a `me`-based `AuthProvider`; integration tests for login → refresh → 401 → sign-out.

## Security & performance notes

- Cookies: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, scoped host. Refresh rotation with reuse detection.
- CSRF: double-submit token, `SameSite=Lax` as defence in depth.
- Server must enforce per-object authorization on every endpoint (tutorial 24 checklist); the client gate is UX only.
- One `/me` call replaces per-render JWT decoding; cache it for 30 s (ADR-0002).

## Revisit when

- A second client (mobile app) needs token-based auth — then add a documented bearer flow for that client only, not for the browser.
- Supabase adds a capability that genuinely requires its identity layer.

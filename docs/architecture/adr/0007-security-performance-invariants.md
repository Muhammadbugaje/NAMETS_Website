# ADR-0007: Security and performance are invariants, enforced in CI

- **Status:** Accepted — 2026-12-08
- **Related:** ADR-0001 … ADR-0006

## Context

"Secured and fast" are not features to be added later; they are properties that either hold on every route or do not hold at all. The audit found both currently depending on author discipline:

- `fetch()` in `lib/api.ts` has **no timeout**; a cold backend hangs the UI indefinitely.
- The auth token lives in `localStorage` and is trusted without an `exp` check.
- Four `dangerouslySetInnerHTML` sinks render API HTML unsanitised.
- 690 KB JS / 224 KB CSS ship to every visitor; FontAwesome, Swiper and Google Fonts load from third-party CDNs.
- No CSP, no dependency audit, no bundle budget.

This ADR defines the invariants and the mechanism that keeps them true.

## Decision

### Security invariants

| # | Invariant | Enforcement |
|---|---|---|
| S1 | Every outbound request has a deadline and can be cancelled | `AbortController` in `lib/api.ts`; eslint bans bare `fetch` outside it |
| S2 | No credential is readable by JavaScript | httpOnly cookies (ADR-0004); eslint bans `localStorage.getItem('…Token')` |
| S3 | No unsanitised HTML reaches the DOM | DOMPurify (or a server guarantee + test) at every `dangerouslySetInnerHTML`; allowlist check in CI |
| S4 | Strict CSP on every HTML response | `default-src 'self'`; `script-src 'self'`; `style-src 'self'`; `img-src 'self' data: https://res.cloudinary.com https://<r2-domain>`; `font-src 'self'`; `connect-src 'self' https://<supabase-host>`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'` |
| S5 | No secrets in the client bundle | build-time grep for `service_role`, `SECRET_KEY`, `API_KEY`; only publishable keys allowed |
| S6 | Authorization is server-side and per object | API tests; the client gate is UX only (tutorial 24) |
| S7 | Dependencies are audited | `npm audit --omit=dev --audit-level=high` in CI |

CSP requires self-hosting fonts and removing FontAwesome/Swiper (ADR-0003, Phase 3). Until then, CSP is shipped in **report-only** mode so violations are visible without breaking the site.

### Performance invariants (budgets)

| Metric | Budget | Route class |
|---|---|---|
| Initial JS | ≤100 KB gzip | public/prerendered |
| Initial JS | ≤200 KB gzip | authenticated app |
| CSS | ≤60 KB gzip | both |
| LCP | ≤2.5 s on Moto G4 / 4G | public |
| CLS | <0.1 | both |
| INP | ≤200 ms | both |
| Third-party blocking scripts | 0 | both |

Enforcement: `size-limit` per route chunk in CI; Lighthouse CI on three representative routes; budgets fail the build, not the review.

### Data and caching invariants

- Public content: ≤5 min stale (ADR-0002).
- Authenticated data: never in `sessionStorage`; cleared on sign-out.
- Edge assets: content-hashed filenames, `immutable`, one year.
- HTML: short TTL (≤5 min) so a publish is visible promptly.

## Alternatives rejected

- **"We'll keep an eye on it."** That is the current state and it produced the audit findings.
- **Runtime-only guards (try/catch).** Do not prevent the class of bug.
- **CSP `unsafe-inline` for convenience.** Defeats the purpose; self-hosting is cheaper than the risk.
- **Performance as a quarterly audit.** Budgets are continuous; audits are snapshots.

## Consequences

**Positive:** a hung request cannot freeze a page; a stolen token is not readable by script; an XSS payload cannot exfiltrate or execute; payload regressions fail the build.

**Negative:** stricter CSP breaks any remaining CDN dependency (intentional); budgets require discipline on new dependencies.

**Mitigations:** CSP report-only first; a documented allowlist process; budgets reviewed once per phase, not per PR.

## Revisit when

- A budget blocks a genuinely required feature — raise it with an ADR, do not bypass the check.
- CSP report-only shows no violations for 30 days — switch to enforce.

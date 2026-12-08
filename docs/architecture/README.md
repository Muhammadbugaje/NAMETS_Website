# NAMETS Web — Architecture Docs

Decisions locked **2026-12-08**. Changing one requires a superseding ADR.

| Document | What it answers |
|---|---|
| [FRONTEND_AUDIT.md](FRONTEND_AUDIT.md) | What is wrong today, with measurements |
| [DESIGN_SYSTEM_PLAN.md](DESIGN_SYSTEM_PLAN.md) | Target architecture, phases, exit criteria |
| [adr/0001](adr/0001-rendering-ownership.md) | Prerendered public pages; CSR app |
| [adr/0002](adr/0002-public-content-cache.md) | Supabase-only public cache, write invalidation |
| [adr/0003](adr/0003-styling-approach.md) | Plain CSS + generated tokens |
| [adr/0004](adr/0004-auth-convergence.md) | Django auth in httpOnly cookies |
| [adr/0005](adr/0005-legacy-template-lifecycle.md) | Freeze legacy templates, delete per route |
| [adr/0006](adr/0006-design-system-location.md) | `design/` + `ui/` layout |
| [adr/0007](adr/0007-security-performance-invariants.md) | Security & performance budgets, CI-enforced |
| [ISLAM_CENTER_RESEARCH.md](ISLAM_CENTER_RESEARCH.md) | What the 31 source repos contain, what is licensed, what to salvage |
| [ISLAM_CENTER_PLAN.md](ISLAM_CENTER_PLAN.md) | Islam Center architecture, data model, APIs, gamification, phases |

## Non-negotiables

- One design system: `design/tokens.json` → `tokens.css` → `ui/` primitives → pages.
- One owner per route. No page maintained in two places.
- One public cache. One auth. One HTTP client.
- Every request has a timeout; every credential is httpOnly; every HTML sink is sanitised.
- Public route ≤100 KB gzip JS, app ≤200 KB, CSS ≤60 KB, LCP ≤2.5 s on 4G.
- Drift fails the build, not the review.

## Order of work

Phase 0 guardrails → Phase 1 tokens → Phase 2 primitives → Phase 3 consolidation → Phase 4 correctness → Phase 5 budgets.

Phase 0 and the five P0 fixes are independent of the design-system build and can start immediately.

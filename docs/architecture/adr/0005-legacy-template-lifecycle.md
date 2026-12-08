# ADR-0005: Freeze legacy templates; delete per route

- **Status:** Accepted — 2026-12-08
- **Related:** ADR-0001, ADR-0006

## Context

Eighty-seven templates extend `base.html`, and several public pages exist in both Django and React (`homepage.html`, `about.html`, `patron_list.html`, `developer_list.html`, `gallery_list.html`, `contact`, `ask_question`). Business, governance, ICT, dashboards and accounts have **zero** templates — those surfaces already live only in the SPA.

Maintaining a page in two places guarantees divergence. The audit found the two design systems already fighting (36 class collisions, 93 `!important`).

## Decision

1. **Freeze** legacy templates: no new public page may be added as a Django template while ADR-0001's prerender path is in force.
2. **Delete per route**, not in bulk. When a route's React/prerendered implementation is live and its last legacy consumer is gone, delete the Django template and its route in the same PR.
3. Django keeps: admin, authentication/verification pages if they are server-only, email templates, and any page that is genuinely server-only (e.g. PDF/print views).
4. `base.html` stops loading the legacy design sheets once no remaining template needs them (Phase 3 exit).
5. No page is ever "temporarily" maintained in both places without an issue and a deletion date.

## Alternatives rejected

- **Delete all 87 now.** Breaks live routes and the admin's editing flows; the blast radius is unacceptable.
- **Keep both permanently.** The status quo, and the source of the divergence.
- **Big-bang port of everything to React.** The rewrite the references warn against; unnecessary for admin CRUD screens.

## Consequences

**Positive:** each page has exactly one owner; the legacy CSS surface shrinks monotonically; `base.html` weight drops with it.

**Negative:** during the transition both systems exist (unavoidable); the team must resist adding "just one" template.

**Mitigations:** a route-ownership table in `docs/architecture/ROUTE_OWNERS.md`; CI warns when a template is modified after its route is marked migrated.

## Security & performance notes

- Fewer surfaces means fewer places to audit for injection, CSRF and authz.
- Each deletion should reduce `base.html` CSS and JS; measure with CSS coverage before/after.
- Do not delete a template until its URL is redirected (301) or the React route serves it.

## Revisit when

- ADR-0001 is superseded (e.g. a React SSR framework is adopted), at which point the remaining server-only pages are re-evaluated as a group.

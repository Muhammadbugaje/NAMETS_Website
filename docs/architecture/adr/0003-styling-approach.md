# ADR-0003: Plain CSS driven by generated design tokens

- **Status:** Accepted — 2026-12-08
- **Related:** ADR-0006, ADR-0007

## Context

The visual layer has no source of truth: 178 unique hex values in the SPA stylesheet, 8 colours repeated across 3–4 files, four `--var` vocabularies, and two stylesheets that define none. `styles.css` is 7,253 lines with 93 `!important`, partly because 36 class names collide with `global.css` on the same page.

The team already uses CSS custom properties and `data-theme` / `data-accent` attributes. The mechanism is right; the governance is missing.

## Decision

**Keep plain CSS. Introduce one generated token layer. Do not add a CSS framework.**

1. `design/tokens.json` is the only editable source.
2. `design/build.mjs` emits `design/tokens.css` (`:root { --surface: … }`) and `tokens.d.ts`.
3. Both `spa.html` and `base.html` link `tokens.css`.
4. Components use **semantic** tokens only (`--surface`, `--ink`, `--accent`, `--border`, `--space-4`). Raw palette names and raw hex are forbidden outside `tokens.css`.
5. Dark mode overrides semantic tokens under `[data-theme="dark"]`; palette is immutable. Accent overrides `--accent` / `--accent-ink` under `[data-accent]`.
6. Specificity is bounded: no `!important`, selectors no deeper than `0,3,0`, one class per component root.

## Alternatives rejected

- **Tailwind.** Would add a second vocabulary on top of 12.7 k lines of existing CSS, and the migration cost buys little that tokens don't. Revisit only if velocity measurably demands utility classes.
- **CSS-in-JS.** Runtime cost on low-end phones, and it cannot serve the Django templates.
- **CSS Modules / scoping now.** Solves collisions but not the missing tokens; a later option, not the first move.
- **A component framework (MUI/Chakra).** Would discard the existing visual identity and add ~100 KB.

## Consequences

**Positive:** one place to change brand colour; dark mode consistent by construction; CSS shrinkable to ≤60 KB gzip; no build-time framework lock-in; works identically in Django and React.

**Negative:** tokens require discipline until CI enforces them (Phase 0); a generated file must not be hand-edited.

**Mitigations:** stylelint bans raw hex and `!important`; the generated header says "do not edit"; the build runs in CI.

## Security & performance notes

- Static CSS only — no runtime style computation, no nonce needed.
- Removing FontAwesome and Swiper (Phase 3) makes a strict `style-src 'self'` CSP feasible.
- Token file is cacheable and content-hashed; no `?v=` query strings.

## Revisit when

- The token build becomes a bottleneck, or
- A second product needs a different brand layer (then add a `[data-brand]` token override, not a framework).

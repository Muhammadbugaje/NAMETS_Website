# ADR-0006: Design system lives in `design/` + `ui/`

- **Status:** Accepted — 2026-12-08
- **Related:** ADR-0001, ADR-0003

## Context

The design system is currently implicit: `static/css/*` for Django, `frontend/app/src/styles.css` for the SPA, and a third copy embedded in `frontend/worker.js`. Nothing is shared by contract, only by copy-paste. Tokens and primitives need a home that both surfaces can consume without one build depending on the other.

## Decision

**Two top-level folders, with a one-way dependency.**

```
design/                     ← source of truth, tooling-agnostic
  tokens.json               ← editable
  build.mjs                 ← emits the two generated files below
  tokens.css                ← GENERATED — consumed by Django and React
  tokens.d.ts               ← GENERATED — typed token names for TS

frontend/app/src/ui/        ← React primitives and patterns
  primitives/Button.tsx
  primitives/Card.tsx
  …
  patterns/PageHero.tsx
  index.ts                  ← the only public entry point

templates/ui/               ← Django partials sharing the same class contract
  button.html
  card.html
  …
```

Rules:

1. `design/` has **no** dependency on React or Django. It emits plain CSS.
2. `ui/` depends on `design/tokens.css` and on nothing else in the app.
3. Pages import from `ui` (`import { Button } from '@/ui'`), never from `primitives/*` directly.
4. Django partials use the same class names as the React primitives, so a button is identical in both surfaces.
5. `static/css/*` is legacy. It shrinks per ADR-0005 and is deleted when empty.
6. The Worker's embedded CSS is deleted; it imports nothing.

## Alternatives rejected

- **Keep everything inside `frontend/app/src`.** Django would have to reach into a Vite build to get tokens; the coupling is backwards.
- **Publish an npm package.** Nothing external consumes it; a folder is enough (non-goal in the plan).
- **Storybook as the home.** Storybook is a viewer, not a source; it can read `ui/` later if useful.

## Consequences

**Positive:** one import path; Django and React cannot drift on class names; the token build is independent of the app build; easy to add a third consumer later.

**Negative:** two folders instead of one; path aliases need configuring in Vite and TS.

**Mitigations:** `tsconfig` paths + `vite.resolve.alias`; a CI check that pages do not import `primitives/*` or `static/css/*`.

## Security & performance notes

- No runtime dependency added by this layout.
- Token CSS is a single small file, cacheable with a content hash.
- Keeping Django and React on the same classes avoids shipping two visual systems.

## Revisit when

- A second app (e.g. a native client) needs tokens — then add a platform-specific emitter, not a new source.

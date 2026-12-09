# NAMETS Glass Design Standard (saved — follow for all future UI)

The reference surface is the **phone drawer sidebar** as finalised on the
member/public SPA. Every menu, sidebar, sheet, modal, popover and card must
adapt these tokens instead of inventing new translucent styles.

## Tokens (defined once in `frontend/app/src/styles.css`)

| Token | Light | Dark |
|---|---|---|
| `--glass-bg` | `rgba(250,252,250,.34)` | `rgba(13,17,15,.40)` |
| `--glass-bg-strong` | `rgba(250,252,250,.58)` | `rgba(15,19,17,.62)` |
| `--glass-bg-card` | `rgba(255,255,255,.62)` | `rgba(28,28,30,.66)` |
| `--glass-blur` | `blur(16px) saturate(160%)` | same |
| `--glass-blur-card` | `blur(10px) saturate(150%)` | same |
| `--glass-border` | `rgba(255,255,255,.55)` | `rgba(255,255,255,.16)` |
| `--glass-shadow` | soft drop + inset top highlight | dark drop + subtle highlight |

**Fixed for everyone — not user-configurable.** The level is exactly the
phone sidebar's. If `backdrop-filter` is unsupported, opaque fallbacks apply.

## Shared classes

- `.namets-glass` — menus, modals, sheets, popovers (strong bg + 16px blur).
- `.namets-glass-soft` — cards and inset panels (card bg + 10px blur).
- Adapted component classes (same tokens): `.site-header`,
  `.dropdown-content`, `.menu-pop`, `.prayer-bar`, `.glass-card`,
  `.dash-sidebar` (member portal **and** Django exco portal),
  `.guide-panel`, `.auth-modal-card`, `.quran-rail` (+ slim dock),
  `.quran-sheet`, `.quran-mobile-sheet`, `.quran-phone-dock`,
  `.islam-tabs-track`, `.hadith-audio`, `.mem-tray`, `.cbt2-modal`.

## Before → After

| Surface | Before | After |
|---|---|---|
| Phone drawer | Solid white/black, items invisible in dark, blur 46px | Transparent glass (tokens above), white text in dark, blur 16px, items see-through so the page shows behind; staggered entrance for all 13 items |
| Site header | Near-opaque white/black bar | Glass strong + 16px blur, hairline glass border |
| Nav dropdowns / account + notification popovers | Solid white / solid dark panels | Glass strong, rounded 18px, glass shadow |
| Cards (`.glass-card`) | Mixed solid/translucent whites | Unified glass-card: translucent bg, 10px blur, soft glass border + shadow (light & dark) |
| Member portal sidebar | Solid surface panel | Glass bg + 16px blur + glass border |
| Django exco portal sidebar | `rgba(255,255,255,.84)` blur 24 / near-solid dark | Same tokens as phone drawer (`.34` light / `.40` dark, blur 16) |
| Auth modal | Solid white / solid black card | Glass strong modal |
| Guide panel | Solid glass-card | Glass standard panel |
| Quran surah rail | Solid white sticky panel; slim dock solid green | Glass panel; closed dock keeps deep-green glass, open dock = glass strong overlay |
| Quran phone settings sheet + ayah sheet | Solid var(--is-surface) sheets | Glass strong sheets (blur 16) |
| Quran phone floating dock | Near-opaque dark pill (.9 alpha) | Translucent dark glass (`.62` + blur 16) — content peeks through |
| Islam Center tabs bar | Solid track | Glass strong track |
| Hadith audio bar | Solid surface-2 panel | Glass card panel |
| Memorize now-playing tray | Solid dark pill | Translucent dark glass (`.68` + blur 16) |
| CBT confirm/exit/warning modals | Solid surface cards | Glass strong modals |

## Rules for new UI

1. Use `.namets-glass` / `.namets-glass-soft`, or adapt an existing class
   above to the tokens. Never hard-code a new rgba/blur combo.
2. Text on dark glass must be white (check both themes in screenshots).
3. Keep the fixed transparency level — do not add settings sliders.
4. Verify in light **and** dark, desktop **and** phone, before shipping.

# Islam Center — Implementation Plan

**Companion to:** `ISLAM_CENTER_RESEARCH.md`, `DESIGN_SYSTEM_PLAN.md`
**Status:** Proposed — 2026-12-08. Awaiting approval before any code.
**Governing idea:** one content model, one reader, one learning engine, one admin studio — layered on the existing design system, not beside it.
**Constraint:** this plan does not reopen ADR-0001…0007. Where it touches them, it complies.

---

## 0. Definition of done

An Islam Center that a public visitor can browse without an account, a signed-in student can learn in with progress saved, a teacher can review, and an EXCO can monitor — with every religious claim traceable to a source, every module switchable by an admin, and a certificate that can be verified by a third party.

Concretely:

- `/islam` is a prerendered, crawlable hub linked from Home, Academics, the main menu and the Dashboard.
- Quran reader: 114 surahs, ≥6 translations, ≥2 tafsirs, per-ayah audio, tajweed toggle, bookmarks, last-read.
- Hadith: 9 collections, grade-filtered, chapter browsing, search, daily hadith.
- Sirah: sourced timeline + lessons. Prophets: 25, source-typed. Duas: 100+, 19 categories.
- Learning: paths → modules → units → quizzes, XP, levels, streaks, hifz plan, khatmah plan.
- Certificates: per-module (auto) + final (assessed and approved by NAMETS), both verifiable.
- Admin: create/edit/reorder/publish/unpublish modules and units, upload MD/images/audio/3D, assign editors, see audit log.
- EXCO: cohort progress, completion, at-risk learners, certificate queue.
- i18n: UI in en/ar/ha/yo/fr, RTL for Arabic, content language fallback.
- Budgets: hub < 120 KB JS gzip, reader < 180 KB, 3D chunk < 150 KB lazy, LCP < 2.5 s on Fast 3G.
- Zero unlicensed content; `/islam/about-sources` generated from the DB.

---

## 1. Architecture

```
                    ┌──────────────────────────────────────────────┐
                    │ Cloudflare Worker (existing facade)          │
                    │ /islam/*        → prerendered SPA            │
                    │ /islam-assets/* → R2, immutable, range OK    │
                    │ /api/v1/islam/* → Django (or Supabase cache) │
                    └───────────────┬──────────────┬───────────────┘
                                    │              │
                    ┌───────────────▼────┐   ┌─────▼──────────────────┐
                    │ Supabase           │   │ Django (Render)        │
                    │ namets_content_    │   │ islamcenter app        │
                    │ cache: islam-*     │   │  models / importers    │
                    │ (public reads)     │   │  Ninja API             │
                    └────────────────────┘   │  admin studio          │
                                             │  learning engine       │
                                             └─────┬──────────────────┘
                                                   │
                                    ┌──────────────▼───────────────┐
                                    │ Postgres                     │
                                    │ content + progress + certs   │
                                    └──────────────────────────────┘

  Browser: React 18 SPA
    /islam                 hub (prerendered)
    /islam/quran           reader
    /islam/hadith          browser
    /islam/sirah           timeline
    /islam/prophets        library
    /islam/duas            collection
    /islam/learn           paths
    /islam/learn/:slug     module
    /islam/hifz            memorisation
    /islam/me              progress
    /islam/verify/:number  public certificate check
    /islam/studio          admin (permission-gated)
```

### 1.1 Why a Django app, not a separate service

- Auth, roles, admin, ORM, migrations, cache and deployment already exist.
- The content is relational and editorial; Django admin + a custom studio is the shortest path.
- A second service would double the free-tier cold-start surface and the auth problem.
- The one exception is the **Rust/WASM tajweed module**, which runs in the browser and needs no service.

### 1.2 Read/write split

| Path | Read from | Write to |
|---|---|---|
| Public catalogues (modules, surahs, hadith, sirah, prophets, duas) | Supabase `islam-*` keys, fallback Django | Django → Supabase invalidation on save |
| User progress, XP, streaks, hifz, certificates | Django (auth) | Django |
| Admin studio | Django (auth + permission) | Django → invalidate cache |
| Certificate verification | Django (public, rate-limited) | — |
| Static assets (fonts, audio, 3D, images) | R2 via Worker | Upload API |

Cache keys follow `core/supabase_cache.py`: `islam-modules`, `islam-module-<slug>`, `islam-quran-surahs`, `islam-quran-surah-<n>`, `islam-hadith-collections`, `islam-hadith-<collection>-<page>`, `islam-sirah-timeline`, `islam-prophets`, `islam-duas`, `islam-learn-paths`. Write invalidation is immediate; TTL is 5 minutes per ADR-0002.

---

## 2. Data model

New app: `islamcenter`. All models get `created_at`, `updated_at`, and `is_published` where content is editorial.

### 2.1 Content spine

```python
class IslamModule(models.Model):
    slug            = SlugField(unique=True)
    title           = CharField(160)
    subtitle        = CharField(240, blank=True)
    kind            = CharField(choices=[quran, hadith, sirah, prophets, tauheed,
                                         fiqh, tajweed, duas, history, learning, kids])
    description_md  = TextField(blank=True)
    icon            = CharField(60)          # icon name, not emoji soup
    accent          = CharField(30)          # token name, e.g. 'accent-emerald'
    hero_media      = FK(IslamMedia, null=True, blank=True)
    audience        = CharField(choices=[public, student, kids, all])
    requires_auth   = BooleanField(default=False)
    enabled         = BooleanField(default=True)
    order           = PositiveIntegerField(default=0)
    est_minutes     = PositiveIntegerField(default=0)
    prerequisite    = FK('self', null=True, blank=True)
    version         = CharField(20, default='1.0')
    published_at    = DateTimeField(null=True, blank=True)
```

```python
class IslamUnit(models.Model):
    module          = FK(IslamModule, related_name='units')
    parent          = FK('self', null=True, blank=True)   # tree: chapter → lesson
    slug            = SlugField()
    title           = CharField(200)
    summary         = TextField(blank=True)
    body_md         = TextField(blank=True)               # Markdown, sanitised on save
    language        = CharField(8, default='en')
    order           = PositiveIntegerField(default=0)
    est_minutes     = PositiveIntegerField(default=5)
    content_type    = CharField(choices=[lesson, chapter, timeline, article, quiz, practice])
    quiz            = FK(IslamQuiz, null=True, blank=True)
    is_published    = BooleanField(default=False)
    published_at    = DateTimeField(null=True, blank=True)
    unique_together = (module, slug, language)
```

```python
class IslamBlock(models.Model):
    """Structured body for rich content (video, 3D, callout, ayah, hadith, quiz)."""
    unit        = FK(IslamUnit, related_name='blocks')
    order       = PositiveIntegerField()
    kind        = CharField(choices=[markdown, image, audio, video, model3d,
                                     ayah, hadith, dua, callout, quiz, timeline])
    payload     = JSONField(default=dict)   # validated per kind
    media       = FK(IslamMedia, null=True, blank=True)
    source      = FK(IslamSource, null=True, blank=True)
```

```python
class IslamMedia(models.Model):
    kind        = CharField(choices=[image, audio, video, model3d, font, pdf])
    file        = FileField(upload_to='islam/media/', null=True, blank=True)
    external_url= URLField(blank=True)
    alt         = CharField(240, blank=True)
    credit      = CharField(240)            # required
    license     = CharField(120)            # required
    source_url  = URLField(blank=True)
    sha256      = CharField(64, blank=True)
    width/height/duration = IntegerField(null=True)
```

```python
class IslamSource(models.Model):
    kind        = CharField(choices=[quran, hadith, tafsir, book, fatwa, dataset, other])
    citation    = CharField(300)            # "Surah Al-Baqarah 2:286"
    detail      = TextField(blank=True)
    url         = URLField(blank=True)
    author      = CharField(200, blank=True)
    publisher   = CharField(200, blank=True)
    year        = CharField(20, blank=True)
    grade       = CharField(choices=[quran, mutawatir, sahih, hasan, daif,
                                     scholarly, disputed, none], default='none')
    license     = CharField(120, blank=True)
    retrieved_at= DateTimeField(null=True)
    import_batch= CharField(64, blank=True)
```

### 2.2 Quran

```python
class QuranSurah(models.Model):
    number, name_ar, name_en, name_translit, revelation_place, verses_count

class QuranAyah(models.Model):
    surah = FK(QuranSurah)
    number = PositiveIntegerField()         # ayah in surah
    text_uthmani = TextField()
    text_simple  = TextField(blank=True)    # diacritic-free for search
    juz, page, hizb = PositiveIntegerField()
    sajda = BooleanField(default=False)
    unique_together = (surah, number)

class QuranEdition(models.Model):
    slug, language, translator, publisher, license, source_url, is_default

class QuranTranslation(models.Model):
    edition = FK(QuranEdition)
    ayah    = FK(QuranAyah)
    text    = TextField()
    footnotes = TextField(blank=True)
    unique_together = (edition, ayah)

class QuranTafsir(models.Model):
    edition, ayah, text, source_url
```

Indexes: `(surah, number)`, `text_simple` GIN trigram, `(edition, ayah)`.

### 2.3 Hadith

```python
class HadithCollection(models.Model):
    slug, name_en, name_ar, author, authenticity, source_url, license

class HadithChapter(models.Model):
    collection, number, title_en, title_ar, parent

class Hadith(models.Model):
    collection, chapter, number_in_book, arabic, translation, translator
    grade = CharField(...)                  # source's own words
    graded_by = CharField(blank=True)
    is_publishable = BooleanField(default=False)  # computed
    source_url, import_batch
    unique_together = (collection, number_in_book)
```

`is_publishable` rule (mirrors Mihrab's policy): true only if a named grader records `sahih`/`hasan` and no cited grader records `daif`; ungraded rows are excluded from learning paths and shown only in the "full collection" view with a warning.

### 2.4 Sirah, prophets, duas, fiqh, tauheed

```python
class SirahEra(models.Model):  slug, title, start_year, end_year, order
class SirahEvent(models.Model):
    era, slug, title, summary_md, hijri_date, gregorian_date, location
    source = FK(IslamSource), certainty = CharField(...), order
class Prophet(models.Model):
    slug, name_en, name_ar, name_translit, epithet, era, order
class ProphetChapter(models.Model):
    prophet, slug, title, order, language, kids_version = BooleanField
class ProphetParagraph(models.Model):
    chapter, order, text, phase = CharField([quran, ibn_kathir, hadith])
    # references are m2m to IslamSource with a locator JSON
class DuaCategory(models.Model): slug, title, icon, order
class Dua(models.Model):
    category, title, arabic, transliteration, translation, reference, source
class FiqhTopic(models.Model): slug, title, parent, madhab, order
class FiqhRuling(models.Model):
    topic, question, answer_md, madhab, sources = M2M(IslamSource), reviewed_by, reviewed_at
class AqeedahTopic(models.Model): slug, title, body_md, order, sources
class TajweedRule(models.Model): slug, name_en, name_ar, colour, description_md
```

### 2.5 Learning and gamification

```python
class LearningPath(models.Model):
    slug, title, description_md, level, audience, est_weeks, is_published

class PathModule(models.Model):
    path, module, order, is_required

class Enrollment(models.Model):
    user, path, started_at, completed_at, status
    unique_together = (user, path)

class UnitProgress(models.Model):
    user, unit, status = [not_started, in_progress, completed]
    seconds_spent, completed_at, last_position JSON
    unique_together = (user, unit)

class XPTransaction(models.Model):
    user, amount, reason, ref_type, ref_id, created_at
    # ledger, never a mutable total

class UserLevel(models.Model):  user, xp_total, level, updated_at
class Streak(models.Model):     user, current, longest, last_active_date, freezes_left
class Badge(models.Model):      slug, title, description, icon, rule JSON
class UserBadge(models.Model):  user, badge, awarded_at

class IslamQuiz(models.Model):
    module, title, pass_mark, time_limit, is_assessed
class IslamQuestion(models.Model):
    quiz, text, options JSON, correct_index, explanation, source, difficulty
class IslamQuizAttempt(models.Model):
    user, quiz, score, total, percentage, answers JSON, passed, taken_at

class HifzPortion(models.Model):
    user, surah, ayah_start, ayah_end, status, strength
class HifzReview(models.Model):
    portion, due_date, interval_days, result = [needed_help, fine, fluent]
class LearningPlan(models.Model):
    user, kind = [hifz, khatmah, custom], target_date, daily_target, config JSON
class DailyActivity(models.Model):
    user, date, xp, minutes, units_completed, prayers_logged, unique_together(user, date)

class Certificate(models.Model):
    user, kind = [module, path, final], module/path nullable
    number = CharField(unique=True)          # NAMETS-ISL-2026-000123
    status = [pending, approved, rejected, revoked]
    score, issued_at, approved_by, approved_at, pdf_url, metadata JSON

class CertificateReview(models.Model):
    certificate, reviewer, decision, note, created_at
```

### 2.6 Permissions and audit

```python
class IslamEditor(models.Model):
    user, scope = [global, module], module (nullable), role = [editor, reviewer, admin]

class IslamAuditLog(models.Model):
    user, action, model, object_id, before JSON, after JSON, created_at
```

Roles map to Django groups: `islam_editor`, `islam_reviewer`, `islam_admin`. EXCO gets read-only analytics via `is_exco` (no content write). Superusers bypass.

---

## 3. Content pipeline

### 3.1 Importers (`islamcenter/management/commands/`)

| Command | Source | Notes |
|---|---|---|
| `import_quran` | Tanzil / alquran.cloud | Text + surah metadata; idempotent by `(surah, ayah)`. |
| `import_translations --edition en.sahih` | alquran.cloud / QuranEnc | One edition per run; stores translator, licence, source URL. |
| `import_tafsir --edition ibn-kathir` | Quran.com corpus | Footnotes preserved. |
| `import_hadith --collection bukhari` | hadith-json (ISC) | Normalises to `Hadith`; computes `is_publishable`. |
| `import_sirah` | Nawaetu dataset (CC BY 4.0) | 302 sections; records DOI + book. |
| `import_prophets` | islamic-prophets-stories (MIT) | 25 prophets, en/bn/ar; maps `Reference` → `IslamSource`. |
| `import_duas` | Hisn al-Muslim (MIT) | 19 categories. |
| `import_tajweed_rules` | ahkam_tajweed taxonomy | Seeds `TajweedRule`. |
| `audit_provenance` | — | Fails if a published row lacks a source/licence. |

Every command writes an `ImportBatch` with URL, timestamp, SHA-256, row counts, and is safe to re-run.

### 3.2 Media

- Uploads go to R2 (`islam/media/<kind>/<uuid>.<ext>`) with `Cache-Control: immutable`.
- Images are resized at upload (max 1600 px, WebP + fallback).
- Audio is normalised to 96 kbps mono MP3 + Opus, range requests enabled.
- 3D `.glb` only, Draco-compressed, < 2 MB, with a poster image.
- Video: link to YouTube/Vimeo (privacy-enhanced) rather than hosting.

### 3.3 Markdown authoring

Admin-added modules use Markdown with YAML front-matter, exactly like `kisah-nabi`:

```md
---
title: "The Year of the Elephant"
module: sirah
order: 3
language: en
sources:
  - quran: "Surah Al-Fil 105:1-5"
  - book: "Ar-Rāḥiq al-Makhtūm, ch. 1"
---

The year of the Prophet's birth...
```

Rendered with a strict allowlist (`clean_html` already exists), no raw `<script>`, images and blocks resolved through `IslamMedia`.

---

## 4. API design

All under `/api/v1/islam/`. Public endpoints `auth=None`; personal endpoints `auth=AUTH`; studio endpoints require `islam_editor`/`islam_admin`.

### 4.1 Public

| Method | Path | Returns |
|---|---|---|
| GET | `/modules` | Enabled modules for the audience, ordered. |
| GET | `/modules/{slug}` | Module + units (published only) + sources count. |
| GET | `/quran/surahs` | 114 surahs + metadata. |
| GET | `/quran/surahs/{n}?translations=en.sahih,ar.muyassar&tafsir=ibn-kathir` | Ayahs + requested editions. |
| GET | `/quran/ayah/{s}:{a}` | Ayah, translations, tafsir, tajweed annotations, audio URLs. |
| GET | `/quran/search?q=` | Diacritic-insensitive search, paginated. |
| GET | `/quran/reciters` | Reciter catalogue + URL templates. |
| GET | `/hadith/collections` | 9 collections + counts. |
| GET | `/hadith/{collection}/chapters` | Chapter tree. |
| GET | `/hadith/{collection}?chapter=&grade=&page=` | Paginated hadith. |
| GET | `/hadith/{collection}/{number}` | Hadith + grade + source link. |
| GET | `/hadith/search?q=&collection=&grade=` | Search. |
| GET | `/hadith/daily` | Deterministic daily hadith (same for everyone). |
| GET | `/sirah/timeline` | Eras + events. |
| GET | `/sirah/{slug}` | Event/lesson detail + sources. |
| GET | `/prophets` | 25 prophets. |
| GET | `/prophets/{slug}` | Chapters + paragraphs + references. |
| GET | `/duas/categories`, `/duas?category=` | Duas. |
| GET | `/tauheed`, `/tauheed/{slug}` | Topics. |
| GET | `/fiqh?madhab=&topic=` | Rulings. |
| GET | `/tajweed/{s}:{a}` | Annotations (from WASM or cached). |
| GET | `/prayer/times?lat=&lng=&method=&date=` | Times + qibla + hijri. |
| GET | `/learn/paths` | Published paths. |
| GET | `/learn/paths/{slug}` | Path + modules + units. |
| GET | `/certificates/verify/{number}` | Public verification (rate-limited). |

### 4.2 Authenticated

| Method | Path | Body |
|---|---|---|
| POST | `/progress/unit` | `{unit, seconds, position}` |
| POST | `/progress/complete` | `{unit}` |
| POST | `/quiz/{id}/submit` | `{answers[]}` → score, XP, pass |
| POST | `/hifz/portion` | `{surah, ayah_start, ayah_end}` |
| POST | `/hifz/review` | `{portion, result}` |
| GET | `/me/dashboard` | XP, level, streak, next review, certificates, continue-learning |
| GET | `/me/plan` | Active learning plan + today's portion |
| POST | `/me/plan` | Create/update plan |
| POST | `/certificates/request` | `{kind, module|path}` |
| GET | `/me/certificates` | List + status |

### 4.3 Studio (editor/admin)

| Method | Path |
|---|---|
| GET/POST/PATCH/DELETE | `/studio/modules`, `/studio/modules/{slug}` |
| POST | `/studio/modules/{slug}/toggle` |
| GET/POST/PATCH/DELETE | `/studio/units`, `/studio/units/{id}` |
| POST | `/studio/units/{id}/publish` |
| POST | `/studio/units/reorder` |
| POST | `/studio/media` (multipart) |
| GET/POST | `/studio/sources` |
| GET | `/studio/imports`, POST `/studio/imports/{name}/run` |
| GET | `/studio/audit` |
| GET | `/studio/certificates?status=pending`, POST `/studio/certificates/{id}/review` |
| GET | `/studio/analytics/cohort` (EXCO read-only) |

OpenAPI is auto-generated by Ninja at `/api/v1/docs`; every endpoint gets a Pydantic schema and a test.

---

## 5. Frontend

### 5.1 Routes

```
/islam                     hub
/islam/quran               surah index
/islam/quran/:surah        reader (?ayah=, ?translation=, ?tafsir=)
/islam/hadith              collections
/islam/hadith/:collection  chapter browser
/islam/hadith/:collection/:number
/islam/sirah               timeline
/islam/sirah/:slug         lesson/event
/islam/prophets            grid
/islam/prophets/:slug      reader (kids toggle)
/islam/duas                categories
/islam/duas/:category
/islam/tauheed
/islam/fiqh
/islam/tajweed
/islam/learn               paths
/islam/learn/:slug         module
/islam/learn/:slug/:unit   lesson
/islam/hifz                memorisation
/islam/me                  progress
/islam/verify/:number      public verification
/islam/studio              admin (gated)
```

Public routes are prerendered at build time per ADR-0001; authenticated routes are client-rendered.

### 5.2 Integration points (the user's explicit ask)

| Surface | Change |
|---|---|
| `Layout.tsx` `NAV` | Add `{ label: 'Islam Center', to: '/islam' }` between Academics and Events; add a child group `Quran`, `Hadith`, `Sirah`, `Learn`, `Hifz`. |
| `Layout.tsx` `DRAWER` | Add Islam Center after Academics. |
| `Layout.tsx` user popover | Add `🕌 My Islam Progress` → `/islam/me` when signed in. |
| `Home.tsx` | Replace the `api.alquran.cloud` `QuranSection` with a preview from `/islam/quran/ayah/today`; add an "Islam Center" band with 4 entry tiles + a 3D hero. |
| `Academics.tsx` | Add an "Islam Center" card/row above courses: Learn, Quran, Hadith, Hifz. |
| `Dashboard.tsx` | New section `islam` (respecting `dashboard_sections`): streak, level, continue-learning, next hifz review, certificates. Add a quick-action tile. |
| `App.tsx` | Register the routes above. |
| Legacy templates | Freeze per ADR-0005; the old Quran/hadith widgets are removed when the SPA route ships. |

### 5.3 Screens

**Hub (`/islam`).** A calm hero (one lazy Three.js scene: geometric star dome + drifting light, reduced-motion fallback to a still image), then six module cards with accent tokens, a "continue learning" strip for signed-in users, and a source note. No carousel of everything.

**Quran reader.** Two-column on desktop (surah rail + text), single column on mobile. Sticky toolbar: surah picker, translation picker, tafsir picker, reciter, tajweed toggle, font size, bookmark. Ayah card: Arabic (Amiri Quran), translation, actions (play, copy, share, bookmark, tafsir). Tajweed mode colours letters from WASM annotations and shows a legend. Word-by-word highlight when timing data exists.

**Hadith browser.** Collection cards → chapter list → hadith list with grade chips → detail with Arabic, translation, grade, source link, "add to learning path" (editor only). Daily hadith card on the hub.

**Sirah.** Horizontal era timeline (scroll-snap, not a heavy library), event cards, detail with sources and a map placeholder. Certainty badge (`quran`, `sahih`, `scholarly`, `disputed`).

**Prophets.** Grid of 25, detail as a book with chapters, source chips per paragraph, kids toggle switching to simpler text + illustrations, audio narration where licensed.

**Duas.** Category chips, dua cards with Arabic/transliteration/translation, copy, "play" if audio exists, source.

**Learn.** Path → module → unit with a progress rail. Unit renders blocks (markdown, ayah, hadith, image, audio, 3D, quiz). End-of-unit quiz; pass → XP + next unit. Module completion → certificate request.

**Hifz.** Surah grid (114), "memorised up to here", review queue for today, `Needed help / Fine / Fluent`, streak, juz heatmap.

**Me.** Level ring, XP, streak calendar, minutes learned, modules completed, certificates, next review, download/print.

**Studio.** Table of modules with toggles and order; unit editor with Markdown + block palette + media picker + source picker; publish checklist (source present, media credited, quiz pass mark set); audit log; certificate queue.

### 5.4 Design system compliance

- Tokens only, no raw hex; use `design/tokens.css` and the `ui/` primitives from Phase 2.
- Arabic typography: Amiri Quran for ayah text, Amiri Naskh for duas, self-hosted WOFF2, `font-display: swap`.
- Dark mode and RTL are first-class, not afterthoughts.
- Motion: CSS transitions + View Transitions for page changes; Three.js only in the hub hero and one optional "Kaaba orbit" module; `prefers-reduced-motion` disables all of it.
- Every screen has loading, empty, error and offline states.

### 5.5 3D and animation policy

| Use | Tech | Budget |
|---|---|---|
| Hub hero (dome/starfield/light) | Three.js, lazy `import()` | ≤150 KB gzip, ≤2 s init, 30 fps cap, pause when off-screen |
| Timeline transitions | CSS scroll-snap + opacity/translate | 0 KB |
| Micro-interactions | CSS | 0 KB |
| Celebrations (level up, certificate) | CSS + confetti canvas (small) | ≤15 KB |
| Educational 3D (e.g. Hajj route, masjid plan) | Three.js, one scene per module, lazy | ≤300 KB each, opt-in |
| PlayCanvas | **Not used** | Heavier runtime, no benefit over Three.js for our scenes |

---

## 6. Gamification specification

### 6.1 XP

| Action | XP |
|---|---:|
| Complete a unit | 20 |
| Pass a unit quiz (≥ pass mark) | 50 |
| Quiz score bonus (per 10% above pass) | +10 |
| Complete a module | 200 |
| Hifz review (any result) | 10 |
| New portion memorised | 40 |
| 7-day streak | 100 |
| 30-day streak | 500 |
| Daily login with a learning action | 5 |

XP is a **ledger** (`XPTransaction`); `UserLevel.xp_total` is a cached sum. This makes awards auditable and reversible.

### 6.2 Levels

`xp_needed(level) = round(100 * level^1.5)`. Level 2 at 283 XP, level 5 at 1,118, level 10 at 3,162. Display a ring + next-level delta; never a fake progress bar.

### 6.3 Streak

- A day counts if the user completes a unit, a quiz, or a hifz review.
- Timezone: `Africa/Lagos` (store user TZ, default Lagos).
- One free "freeze" per 7 days, earned by a 7-day streak; shown honestly.
- Breaking a streak is not punished with lost XP, only reset to 1.

### 6.4 Badges (seed set)

`first_lesson`, `first_module`, `seven_day`, `thirty_day`, `hundred_day`, `juz_amma`, `half_quran`, `hafiz`, `night_learner` (tahajjud-time study), `ramadan_complete`, `sirah_scholar`, `hadith_student`, `fiqh_student`, `kids_star`, `certified`.

### 6.5 Certificates

**Module certificate** — automatic when:
1. all required units completed;
2. module quiz passed at ≥80%;
3. no unresolved content warnings.
Issued with number `NAMETS-ISL-<year>-<seq>`, status `approved` (auto), PDF generated, QR to `/islam/verify/<number>`.

**Path certificate** — all modules + a 60% capstone MCQ.

**Final certificate** — the institutional one:
1. candidate completes the full path and the capstone (100 MCQ + 5 short answers, 90 min, proctored via the existing CBT anti-cheat);
2. capstone score ≥70%;
3. a NAMETS reviewer opens the submission, sees answers + score + progress, and approves/rejects with a note;
4. on approval: signed PDF (name, number, path, date, QR), status `approved`, `approved_by` recorded;
5. verification page shows name, path, date, status — never private data.

Revocation is a status change, not a delete; the verification page reflects it.

### 6.6 Learning plans

- **Hifz:** portion → intervals `1, 3, 7, 14, 30` days, capped by user choice (week/fortnight/month). `Needed help` resets to 1 day, `Fine` advances one step, `Fluent` advances two.
- **Khatmah:** 30/60/90 days or a finish date; daily portion computed from remaining pages; "done today" advances.
- **Custom:** modules + weeks + minutes/week; generates a weekly checklist.

---

## 7. Admin and permissions

### 7.1 Module registry

`IslamModule.enabled` plus per-audience flags let an admin turn a module off without deleting it. Toggling off:
- hides it from `/islam/modules` and the nav;
- returns 404 for its public detail endpoint;
- keeps progress rows intact for when it returns.

Scheduled publish: `published_at` in the future hides until then.

### 7.2 Editing

- Markdown editor with live preview, block insertion, media picker, source picker.
- Drag-to-reorder units and modules (writes `order`).
- Draft/published states; preview URL works for editors only.
- Publish checklist enforced server-side: title, ≥1 source, media credited, quiz pass mark if quiz, no broken media.
- Version note on each publish (`version`, `changelog`).

### 7.3 Roles

| Role | Can |
|---|---|
| `islam_editor` | Create/edit units and media in assigned modules; cannot publish. |
| `islam_reviewer` | Publish/unpublish, approve sources, review certificates, edit fiqh/tauheed. |
| `islam_admin` | Everything, including module toggles, imports, role assignment. |
| `is_exco` | Read-only cohort analytics and certificate queue. |
| Superuser | Bypass. |

### 7.4 Audit

Every create/update/publish/toggle/import/certificate decision writes `IslamAuditLog` with before/after JSON. The studio shows a filterable log.

---

## 8. Internationalisation

- **UI languages (v1):** English, Arabic (RTL), Hausa, Yoruba, French.
- **Content languages:** per-row `language`; fallback `ha → en`, `yo → en`, `ar → en` when a translation is missing, with a visible "shown in English" note.
- **Quran translations:** curated editions, each with translator + licence; never machine-translated.
- **Numbers/dates:** `Intl` with the user's locale; Hijri date via the existing helper, with a day adjustment setting.
- **Fonts:** Amiri Quran, Amiri Naskh, Inter (UI); subset and self-host.
- **RTL:** logical CSS properties only; test the reader, timeline and studio in Arabic.

---

## 9. Audio

| Layer | Decision |
|---|---|
| Per-ayah recitation | Stream from EveryAyah / `cdn.islamic.network`; URL template per reciter. |
| Per-surah recitation | mp3quran servers; store base URL + surah filename. |
| Adhan | 2–3 recordings with clear licence; upload to R2. |
| Sirah/prophet narration | NAMETS-commissioned MP3 (owned), stored on R2. |
| Caching | IndexedDB cache for the last N surahs (opt-in, size-capped); service worker range support. |
| Player | One global audio element, mini-player, lock-screen metadata where supported, sleep timer, speed. |
| Word highlighting | Only where timing JSON exists; otherwise ayah-level highlight. |

No audio is mirrored without permission; we store URLs and metadata, not third-party files.

---

## 10. Rust / WASM

**Ship:** `islam-tajweed-wasm`.

- Crate: `ahkam_tajweed` (MIT/Apache), compiled with `wasm-pack` to `wasm32-unknown-unknown`.
- Input: Uthmani ayah text. Output: `[{start, end, rule}]` character spans.
- Bundle: ~80–150 KB WASM, lazy-loaded only when tajweed is enabled.
- JS wrapper: `ui/islam/tajweed.ts`, typed, with a pure-TS fallback that returns no annotations.
- Tests: Rust unit tests in CI + a JS golden test over 20 ayahs.

**Defer:** Arabic search service. Start with Postgres `unaccent` + `pg_trgm` + `tsvector`. Revisit only if p95 > 150 ms with real data.

**Reject:** Rust prayer times, Rust API, Rust PDF, Rust audio. They add risk and no user-visible benefit.

---

## 11. Security and performance

### 11.1 Security

- Public endpoints are read-only and rate-limited (per IP + per key) at the Worker.
- Studio endpoints require role checks on every request, not just in the UI.
- Markdown is sanitised server-side with an allowlist; `dangerouslySetInnerHTML` only through the approved renderer.
- Uploads: MIME sniffing, size caps, image re-encode, `.glb` validation, no SVG from untrusted users.
- Certificate verification is rate-limited and returns only public fields.
- No PII in the Supabase public cache; progress and certificates never go there.
- CSP allows `self`, R2, the chosen audio hosts; no inline scripts except the existing nonce.
- Audit log is append-only.

### 11.2 Performance budgets

| Surface | JS gzip | LCP (Fast 3G) | Notes |
|---|---:|---:|---|
| `/islam` hub | ≤120 KB | ≤2.5 s | 3D lazy, poster first |
| Quran reader | ≤180 KB | ≤2.5 s | per-surah JSON ≤120 KB |
| Hadith list | ≤150 KB | ≤2.5 s | paginated 25 |
| Learn unit | ≤160 KB | ≤2.5 s | blocks lazy |
| Studio | ≤220 KB | ≤3 s | authenticated, desktop-first |
| 3D chunk | ≤150 KB | — | only on hub/opt-in |

- Route-level code splitting.
- Images: AVIF/WebP, `srcset`, width/height set.
- Fonts: subset, `font-display: swap`, preload only the reader's Arabic font.
- Cache: immutable for assets; 5 min for API; `stale-while-revalidate` for catalogues.
- Measure in CI with `size-limit` and a Lighthouse budget; fail the build on regression.

---

## 12. Phases

Layered on `DESIGN_SYSTEM_PLAN.md`. Phases 0–5 there remain the foundation; the Islam Center starts once tokens and primitives exist, and runs in parallel with consolidation.

| Phase | Islam Center work | Depends on | Effort | Exit criteria |
|---|---|---|---:|---|
| **A — Foundation** | `islamcenter` app, models, migrations, admin registration; importers for Quran, hadith, sirah, prophets, duas; provenance gate; `/islam` hub + nav/home/academics/dashboard links; module registry with toggles | DS Phase 0–1 | 3–4 wk | Hub live, content in DB, sources enforced, nav wired |
| **B — Read** | Quran reader (text, translations, tafsir, audio, bookmarks, last-read); hadith browser + search + daily; duas; prayer page upgrade (adhan-js, methods, offsets) | A + DS Phase 2 | 5–6 wk | Reader at parity with quran.com basics; hadith grade policy live |
| **C — Narrate** | Sirah timeline + lessons; prophets library (kids toggle); tauheed; fiqh (madhab-labelled, reviewed); tajweed WASM | B | 4–5 wk | All content domains browsable with sources |
| **D — Learn** | Learning paths, units, quizzes, XP/levels/streaks, hifz + khatmah plans, progress dashboard | C | 5–6 wk | A student can complete a module and earn a certificate |
| **E — Govern** | Studio (CRUD, Markdown, media, reorder, publish checklist, audit); roles; EXCO cohort analytics; certificate queue | D | 4–5 wk | Admin can ship a module without a developer; EXCO can monitor |
| **F — Excel** | Final assessment + signed PDF + public verification; i18n (ha/yo/fr/ar); 3D hero polish; offline PWA; open API | E | 4–5 wk | Verifiable final certificate; 5 UI languages |

**Total ≈ 25–31 working weeks** with one full-time developer, less if the design system primitives land early and content imports are parallelised. Phases A and B deliver a usable product in ~9 weeks.

### 12.1 Phase A task list (first sprint)

1. Create app, settings, URLs, empty Ninja router.
2. Models + migrations + Django admin.
3. `IslamSource` validation and `audit_provenance` command.
4. Import Quran text + 2 translations; hadith 9 books; duas.
5. `/api/v1/islam/modules` + `/quran/surahs` + `/duas`.
6. Supabase cache keys + invalidation hook.
7. `/islam` hub route, nav, home band, academics card, dashboard tile.
8. Playwright smoke test + axe check.

---

## 13. Testing

- **Backend:** model validation, provenance gate, importers idempotent, permission matrix, certificate state machine, XP ledger invariants.
- **API:** schema snapshot + contract tests for every endpoint; auth tests for studio.
- **Frontend:** Vitest for hooks/utils; Playwright for reader, quiz, hifz, certificate; axe on every route; visual snapshots in light/dark/RTL.
- **Content:** golden tests for a sample of ayahs (text + translation), hadith grade filter, sirah source presence.
- **Performance:** Lighthouse CI budgets per route; `size-limit`.
- **Security:** upload fuzzing, markdown XSS corpus, rate-limit tests.

---

## 14. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Content licensing | Provenance gate, curated editions, `/islam/about-sources`, CI notices. |
| Theological error | Reviewer role, madhab labels, source grades, correction workflow, no AI fatwas. |
| Scope creep | Module registry + phases; 3D and kids mode last. |
| Low-end devices | Budgets, lazy 3D, no heavy libraries, offline-first reader. |
| Free-tier limits | Supabase cache, R2 assets, prerender, pagination. |
| Admin misuse | Draft/publish split, audit log, role separation, source requirement. |
| Certificate fraud | Signed record, verification page, QR, sequential numbers, revocation. |
| Team bandwidth | Reuse design system; one vertical slice at a time; no bespoke CSS. |

---

## 15. Decisions requested

| # | Decision | Recommendation |
|---|---|---|
| I1 | Build as a Django app inside NAMETS | **Yes** — reuse auth/admin/ORM/deploy. |
| I2 | Content in Postgres with `IslamSource` on every publishable row | **Yes** — non-negotiable for trust and editing. |
| I3 | Quran translations: curate 6–10, not 105 | **Yes** — quality, payload, licensing. |
| I4 | Hadith: publish only ṣaḥīḥ/ḥasan; show grades in source words | **Yes** — matches Mihrab's policy and scholarly norms. |
| I5 | Fiqh: madhab-labelled, reviewer-approved, no AI rulings | **Yes**. |
| I6 | Rust: tajweed WASM only in v1 | **Yes** — honest use. |
| I7 | 3D: Three.js, one hero + opt-in module scenes; no PlayCanvas | **Yes** — impact without cost. |
| I8 | Certificates: module auto, final human-assessed, public verification | **Yes** — the differentiator. |
| I9 | UI languages v1: en/ar/ha/yo/fr | **Yes** — Nigerian audience + Arabic. |
| I10 | Phase order A→F, ship A+B first | **Yes** — value in ~9 weeks. |

Once these are approved, implementation starts at Phase A and each phase gets its own ADR where it makes a lasting choice (content model, certificate signing, WASM boundary).

# Islam Center — Source Research & Salvage Report

**Companion to:** `DESIGN_SYSTEM_PLAN.md`, `FRONTEND_AUDIT.md`
**Status:** Research complete — 2026-12-08. No Islam Center code written yet.
**Scope:** 31 repositories in `~/Downloads/github files` (~0.6 GB) + Mihrab (`MihrabHQ/Mihrab`) + the current NAMETS codebase.
**Question answered:** what can we legally and sensibly take, what must we only learn from, what does NAMETS already have, and what will make our Islam Center better than every source we studied.

---

## 0. Executive summary

The repos contain a **large amount of reusable religious *data*** and a **small amount of reusable *code***. The split matters:

| Category | Count | What it means for us |
|---|---|---|
| Permissively licensed code/data (MIT / ISC / Apache-2.0) | 6 repos | Can copy/adapt with attribution. |
| Copyleft code (AGPL-3.0 / GPL-3.0) | 2 repos (Nawaetu, Mihrab, IslamBot) | **Reference only.** Copying code would force NAMETS to publish its source under AGPL/GPL. We will not. |
| No licence at all | ~20 repos | **Reference only.** Default copyright applies; we may learn the pattern, not copy the files. |
| Content with its own licence (Tanzil CC BY 3.0, KFGQPC, HadeethEnc, QuranEnc, ODbL) | several | Usable **if** attribution and the source's own terms are honoured. This is a separate decision from the repo's code licence. |

**The headline assets we can actually use:**

- **Quran:** 114 surahs of Uthmani text + English, juz/page/sajda metadata, per-surah recitation timing (`quran_website`, MIT); 105 translation SQL dumps in 42 languages (`IslamicDatabase`, no repo licence → **audit before use**); 5.3 MB of character-indexed tajweed annotations (`quran-tajweed`, no licence → **regenerate with the MIT/Apache Rust engine instead of copying**).
- **Hadith:** 40,943 hadith in the 9 books, Arabic + English, chapter metadata (`hadith-json`, ISC), and a 50,884-hadith superset across 17 books.
- **Prophets:** 25 prophets, English/Bengali/Arabic, every paragraph typed as `quran | ibn-kathir | hadith` with a reference object (`islamic-prophets-stories`, MIT). This schema is the best thing in the whole folder.
- **Sirah:** 302 sourced sections across 5 eras from two CC BY 4.0 datasets (`nawaetu`, AGPL code → take the **dataset**, not the code); 16 lessons, 18 timeline events, 10 shamail cards, 12 quizzes, 16 Arabic MP3s (`sirah-islamic-history-studio`, no licence → reference/negotiate).
- **Duas:** Hisn al-Muslim JSON (MIT upstream, used by Mihrab).
- **Prayer:** `adhan-js` (MIT) is production-grade; `Mihrab` documents 24 calculation methods, high-latitude rules, and per-authority timetables.
- **Tajweed engine:** `ahkam_tajweed` (MIT OR Apache-2.0), 35+ rules, 220+ tests, zero dependencies, Rust — **compiles to WASM**.
- **Fiqh:** `fiqh-mcp-server` (MIT) has a clean `FiqhEntry` schema and madhab filtering, but its data is scraped from IslamQA/Sunnah.com and needs a provenance audit; the *pattern* is excellent.
- **Admin/CMS:** `darul-tauhid-tv` (no licence) has the table shape we want (`posts`, `pages`, `categories`, `user_roles`, `analytics_events`); we re-implement the idea in Django, not the code.
- **Mihrab** is the single best *product* reference: 604-page text mushaf, 59 reciters, 14 translations, 13 languages, hifz scheduler (1→3→7→14→30 days), khatmah plans, a strict "only ṣaḥīḥ/ḥasan" hadith policy, and a source-attribution table we should imitate almost line for line. Its code is AGPL — **read it, do not copy it.**

**What NAMETS already has** (so we extend, not duplicate): Islamiyya courses/registration/certificates, CBT engine with question bank and anti-cheat, library, results, prayer schedule, mosque info, Q&A, articles, Supabase content cache, Django Ninja API v1, React 18 SPA, roles (`is_staff`, `is_exco`, `can_assign_offices`, `is_alumni`).

**The gap none of the repos fill, and our differentiator:** an Islamic learning platform **inside a real academic institution**, with cohorts, teacher review, EXCO oversight, XP/streaks, module certificates and a final certificate the NAMETS team actually assesses and signs. Every repo is a personal companion app or a static site. None has institutional accountability. That is the product.

**Rust verdict:** use it for exactly **two** things — the tajweed annotator compiled to WASM, and (later, only if measured) Arabic search. It will not make prayer times, the reader, or the API faster in any way a user notices. Everything else is honest over-engineering.

---

## 1. Method and inventory

Every repo was inspected for: size, stack, licence file/`package.json`, README claims, data assets, external APIs, and whether the code is copyable. Files were read, not just listed. Mihrab was downloaded as a tarball because `git clone` stalled on this network.

| Repo | Size | Stack | Licence | Verdict |
|---|---:|---|---|---|
| `IslamicDatabase-master` | 158 MB | MySQL dumps + SQLite | none | **Data candidate, audit first** |
| `hadith-json-main` | 142 MB | TypeScript/JSON | ISC | **Adopt data** |
| `hadith-api-master` | 69 MB | TS/Vercel | MIT | Data (Indonesian) + API pattern |
| `kafa-sirah-master` | 44 MB | Next.js | none | Reference (kids pedagogy, images) |
| `quran_website-2.0.0` | 42 MB | Next.js | MIT | **Adopt JSON structure + reader UX** |
| `islam-website-main` | 38 MB | React + Express | none | Reference (API shape) |
| `prophets-stories-main` | 19 MB | static HTML + MP3 | none | Reference (audio assets only) |
| `sirah-islamic-history-studio-main` | 15 MB | vanilla JS PWA | none | Reference / negotiate |
| `nawaetu-main` | 11 MB | Next.js | **AGPL-3.0** | **Reference only**; dataset is CC BY 4.0 |
| `quran-tajweed-master` | 6.8 MB | JSON + rule trees | none | Regenerate, don't copy |
| `The-Prophets-gh-pages` | 6.7 MB | static | none | Reference (31 images) |
| `islamic-prophets-stories-main` | 4.8 MB | React/Vite | **MIT** | **Adopt schema + content** |
| `fiqih-main` | 3.0 MB | static | none | Reject |
| `IslamBot-master` | 2.5 MB | Python/Discord | **GPL-3.0** | **Reference only** |
| `Islamic_History_Website-main` | 2.5 MB | Flask + HF dataset | none | Reference |
| `darul-tauhid-tv-main` | 1.6 MB | React/Supabase | none | Reference (CMS schema) |
| `adhan-js-develop` | 972 KB | TypeScript | **MIT** | **Adopt library** |
| `WaqtX-main` | 912 KB | vanilla JS | none | Reference (history schema) |
| `audio.quran.com-main` | 716 KB | SvelteKit + Postgres | none | Reference (audio URL pattern) |
| `ahkam_tajweed-master` | 576 KB | **Rust** | **MIT/Apache** | **Adopt crate** |
| `fiqh-mcp-server-main` | 464 KB | TS + Chroma | **MIT** | **Adopt schema**, audit data |
| `tauhid-islam-master` | 372 KB | Next.js | none | Reference |
| `kisah-nabi-main` | 180 KB | Jekyll Markdown | none | Reference (MD format) |
| `Sirah-main` | 132 KB | HTML/JS | none | Reject |
| `interactive-islamic-history-main` | 88 KB | HTML | none | Reject |
| `Comprehensive-Islamic-App-…` | 100 KB | single HTML | none | Reference (radio/audio URLs) |
| `awesome-Islam-master` | 72 KB | Markdown | none | Reference (link list) |
| `Mihrab` | ~20 MB | React Native | **AGPL-3.0** | **Reference only** |

---

## 2. What NAMETS already has (do not rebuild)

### 2.1 Backend models (`academics/models.py`)

| Model | What it gives us |
|---|---|
| `IslamiyyaCourse`, `IslamiyyaSettings` | Session-based enrolment, fees, Paystack, WhatsApp group, instructions. |
| `IslamiyyaRegistration` | Name, level, courses, payment, **`certificate_issued`, `certificate_number`, `certificate_issued_by`** — the certificate spine already exists. |
| `CBTCourse`, `QuestionBank`, `CBTAttempt`, `CBTViolation` | Quiz engine, scoring, difficulty, anti-cheat, saved attempts. |
| `AttendanceSession`, `AttendanceRecord` | Cohort attendance. |
| `Course`, `Tutor`, `Material`, `Exam`, `Result`, `TimetableEntry` | Tutorial/academic plumbing. |
| `Book`, `BookCategory` | E-library with covers, files, external links. |
| `UserResourceSubmission`, `CompetitionResult` | Community contributions and results. |

### 2.2 API (`api/api.py`, Django Ninja, `/api/v1/`)

Existing public endpoints include `/home`, `/courses`, `/events`, `/announcements`, `/prayer-times`, `/library`, `/cbt`, `/islamiyya`, `/mosque`, `/questions`, `/resources`, `/about`, `/gallery`. Auth uses `django_auth` + Supabase JWT + `DjangoTokenAuth`. The SPA reads public data from Supabase (`namets_content_cache`) first, then Render.

### 2.3 Frontend

- Routes already include `/academics/islamiyya`, `/academics/cbt`, `/academics/library`, `/prayer-times`, `/questions`.
- `Layout.tsx` has a nav config (`NAV`, `DRAWER`) and a user popover — both are single insertion points.
- `Dashboard.tsx` already has a section system driven by `settings.dashboard_sections` and a quick-action grid — the Islam Center tile and progress card drop straight in.
- `Home.tsx` has a `QuranSection` fetching `api.alquran.cloud` — this becomes a thin preview of the real reader.
- `static/js/islamic_widgets.js` and `prayer_topbar.js` hold the legacy widgets; per ADR-0005 they get frozen and replaced, not extended.

### 2.4 What is missing

No Quran reader, no translation switching, no tafsir, no tajweed, no hadith browser, no sirah timeline, no prophets library, no duas, no hifz, no XP/streaks, no learning paths, no module toggles, no source attribution, no certificate verification, no EXCO learning analytics.

---

## 3. Repo findings by domain

### 3.1 Quran text, translations, tafsir

**`quran_website-2.0.0` (MIT) — adopt the data shape and reader patterns.**

- `public/json/surah/*.json`: 114 files. Schema is clean and exactly what a reader needs:
  ```json
  {"number":2,"name":{"ar":"البقرة","en":"The Cow","transliteration":"Al-Baqarah"},
   "revelation_place":{"ar":"مدنية","en":"medinan"},
   "verses_count":286,"words_count":6144,"letters_count":25613,
   "verses":[{"number":1,"text":{"ar":"الٓمٓ","en":"Alif, Lam, Meem"},
              "juz":1,"page":2,"sajda":false}]}
  ```
- `quranMp3.json`: reciter catalogue with `server` base URLs (mp3quran.net), Arabic/English names, riwaya.
- `public/json/audio/audio_surah_*.json`: per-ayah timing segments for word/ayah highlighting.
- Reader UX worth copying: copy/share a verse, verse numbering component, audio player, surah list, "Quran PDF" view.

**`IslamicDatabase-master` (no licence) — data candidate only after an audit.**

- `Quran/Sql/<Language>/*.sql`: **105 translation dumps across 42 languages**, each a `(index, sura, aya, text)` table. English has 12 editions (Ahmed Ali, Arberry, Daryabadi, Hilali, Itani, Mubarakpuri, Pickthall, Shakir, Yusuf Ali, Wahiduddin, transliteration). Arabic has Jalalayn and Muyassar.
- The SQL headers name **Tanzil.net** as the source. Tanzil text is **CC BY 3.0** — usable with attribution — but the *repo* has no licence, so we should ingest from Tanzil/alquran.cloud directly and use these files only as a cross-check.
- Do **not** ship all 105 editions. Curate ~10 (English ×3, Arabic tafsir ×2, French, Hausa, Yoruba, Arabic-simple, transliteration) and lazy-load the rest.

**`quran-tajweed-master` (no licence) — do not copy the JSON.**

- `output/tajweed.hafs.uthmani-pause-sajdah.json` is 5.3 MB of `{surah, ayah, annotations:[{start,end,rule}]}` with character offsets, plus 70+ `rule_trees/*.json`.
- Excellent idea, wrong artefact: 5.3 MB is too big to ship to a mid-range Android phone, and the licence is absent. We regenerate annotations at runtime/build time with `ahkam_tajweed` (MIT/Apache) or fetch `text_uthmani_tajweed` from the Quran.com API. Keep the **rule taxonomy** (hamzat wasl, lam shamsiyyah, madd 2/246, ghunnah, idghaam variants, qalqalah, etc.) as our enum.

**`audio.quran.com-main` (no licence) — reference only.**

- Its `audio-url.js` shows the mp3→opus upgrade trick (`/mp3/` → `/opus/`) and a Postgres schema for reciters/sections. Useful for our CDN naming, not for code.

**External APIs already proven in these repos:** `api.quran.com/v4` (uthmani, translations, tafsirs, footnotes, `text_uthmani_tajweed`), `api.alquran.cloud` (editions, surah/ayah), `cdn.islamic.network` (per-ayah audio), `mp3quran.net` (per-surah servers), `quranenc.com` (published translations with footnotes).

### 3.2 Hadith

**`hadith-json-main` (ISC) — adopt.**

- `db/by_book/the_9_books/*.json`: 9 books, **40,943 hadith** (Bukhari 7,277; Muslim 7,459; Nasai 5,768; Abu Dawud 5,276; Ibn Majah 4,345; Tirmidhi 4,053; Darimi 3,406; Malik 1,985; Ahmad 1,374).
- Schema: `{id, metadata, chapters:[…], hadiths:[{id,idInBook,chapterId,bookId,arabic,english,…}]}`.
- Also `by_book/forties`, `by_book/other_books`, and `by_chapter/*` for chapter-first browsing.
- **Caveat:** the ISC licence covers the *repository code*. The hadith text itself is compiled from public collections and appears derived from sunnah.com. Before publishing, run a provenance check and prefer sources that explicitly permit republication (HadeethEnc, Open-Hadith-Data ODbL/DbCL) for the text we display, with a "read on sunnah.com" link for the rest.

**`hadith-api-master` (MIT) — adopt the Indonesian translation layer.**

- `books/*.json`: list of `{number, arab, id}` where `id` is Indonesian translation. Useful if we add Bahasa Indonesia; otherwise a schema reference.
- Its `crawler/` is a warning, not a tool: do not re-crawl third-party sites.

**`IslamBot-master` (GPL-3.0) — reference only.**

- Shows the exact Quran.com API calls for translations/tafsir and a `Fortress of the Muslim` dua source. Copy the *endpoint knowledge*, not the Python.

**Mihrab's hadith policy is the model to adopt:**

> A hadith is served only when a named grader calls it ṣaḥīḥ or ḥasan and no cited grader calls it weak. The app grades nothing itself; each hadith shows its grade in the source's own words.

We will implement this as a **database constraint + editorial rule**, not a UI filter: `Hadith.grade` is nullable, `Hadith.is_publishable` is computed, and the admin refuses to publish an ungraded/weak hadith into a learning path without a reviewer override and a visible warning.

### 3.3 Sirah and Islamic history

**`nawaetu-main` (AGPL-3.0) — take the dataset, not the code.**

- `src/data/sirah/sections.json`: **302 sections across 5 eras**, sourced from *Ar-Rāḥiq al-Makhtūm* via two **CC BY 4.0** Mendeley datasets (DOI `10.17632/mwmzf8c2r5.1`, `10.17632/zvn9cjn8nh.1`).
- Its README content-source table is the best attribution pattern in the folder: content → publisher → notes, with translations shown unchanged and linked.
- Because the app is AGPL, we may not copy its React components. The **data** is CC BY 4.0 and can be imported with attribution to the dataset and the book.

**`sirah-islamic-history-studio-main` (no licence) — reference / negotiate.**

- `data/sirah-history.json`: `meta`, 4 pillars, **16 lessons**, 7 timeline eras, **18 timeline events**, 6 shamail categories, **10 shamail cards**, **12 quiz questions**, references.
- `audio/`: **16 Arabic MP3 narrations** (~29 MB), generated by `scripts/generate-audio.py` with a pronunciation dictionary.
- Great structure: pillar → lesson → timeline → shamail → quiz. Without a licence we cannot copy the JSON or audio; we can rebuild the structure and commission our own narration.

**`WaqtX-main` (no licence) — reference only.**

- `js/history-data.js`: **58 entries** typed `event | person | place | dynasty | civilization`, with `date.hijri/gregorian`, `era`, source attribution and an "evidence certainty" field. That certainty field is a genuinely good idea: we should expose `source_strength` (`quran`, `mutawatir`, `sahih`, `hasan`, `scholarly opinion`, `disputed`).
- `daily-islam.js`: 30 daily ayahs with reflection prompts.

**`Islamic_History_Website-main` (no licence)** — Flask + a Hugging Face Arabic dataset + fuzzy search. Only the "search Arabic history by fuzzy match" idea is useful.

**`kisah-nabi-main` (no licence)** — 27 Markdown files with YAML front-matter (`title`, `description`, `order`). This is the exact authoring format we should support for admin-added modules: **Markdown + front-matter**, rendered safely.

### 3.4 Prophets

**`islamic-prophets-stories-main` (MIT) — adopt the schema and content.**

- `src/types/prophet.ts` defines the strongest content model in the folder:
  - `ProphetId` union of 25 prophets.
  - `Language = 'en' | 'bn' | 'ar'`.
  - `ContentPhase = 'quran' | 'ibn-kathir' | 'hadith'`.
  - `Reference = QuranReference | IbnKathirReference | HadithReference`, where the hadith reference carries `collection`, `number`, `narrator`, `text`, and `grade: 'sahih' | 'hasan' | 'daif'`.
  - `StoryParagraph { id, text, phase, references[] }` — **every paragraph is source-typed**.
  - `StoryChapter`, `Lesson`, `KidsChapter`, `QuizQuestion`, bookmarks, reading progress.
- This is the model we should generalise to **all** Islam Center content: a unit body is a list of blocks, and each block may carry references.

**`The-Prophets-gh-pages` (no licence)** — 31 images across `images/prophets` and `images/stories`; useful as visual reference only.

**`prophets-stories-main` (no licence)** — per-prophet HTML storybooks with MP3 narration. Reference for the "listen to the story" pattern.

**`kafa-sirah-master` (no licence)** — 5 grades × 5 lessons = **25 lessons**, each a list of `story | interactive | fact | quiz` content items, with achievement definitions (`first-lesson`, `darjah1-complete`, …). Excellent **kids-mode pedagogy**; re-implement, don't copy.

### 3.5 Duas, dhikr, prayer

**Hisn al-Muslim JSON (MIT, via Mihrab's source list)** — 100+ duas in 19 categories with Arabic, transliteration, translation, reference. Adopt.

**`adhan-js-develop` (MIT)** — production prayer-time library: `CalculationMethod`, `CalculationParameters`, `Coordinates`, `HighLatitudeRule`, `Madhab`, `PrayerTimes`, `SunnahTimes`, `Qibla`, `PolarCircleResolution`, `Rounding`, `Shafaq`. Adopt directly (or run it in a tiny Worker/edge function and cache).

**Mihrab's prayer documentation** — 24 calculation methods (17 AlAdhan + Dubai, JAKIM, Kemenag, Tunisia, Portugal, Jordan, Sweden), high-latitude rules, per-prayer offsets, Hanafi/standard Asr, Maliki second times, Ramadan Umm al-Qura adjustment. We do not need all of it on day one; we need **method selection + local mosque offset**, because NAMETS users will trust the mosque timetable over a generic API.

**`WaqtX-main`** — prayer UI and daily content reference.

### 3.6 Fiqh, tauheed, aqeedah

**`fiqh-mcp-server-main` (MIT) — adopt the schema, audit the data.**

- `FiqhEntry` schema: question, answer, madhab, category, sources, grade. `source-formatter.ts` shows how to render citations consistently.
- `scripts/convert_hadith.py`, `convert_islamqa.py`, `scrape_islamqa.py`, `scrape_sunnah_com.py`: **do not run these against third-party sites.** Scraping IslamQA/Sunnah.com violates their terms and creates a provenance problem. Use the schema; source rulings from explicitly licensed collections or NAMETS scholars.
- Semantic search via OpenAI embeddings + Chroma is a pattern, not a dependency. We can do Postgres full-text + `pgvector` later.

**`tauhid-islam-master` (no licence)** — Next.js tauheed site; reference for topic ordering (tawhid al-rububiyyah / al-asma wa-sifat / al-ibadah, shirk, iman, etc.).

**`fiqih-main` (no licence)** — static Indonesian site with certification page. Reject code; note the "sertifikasi" (certification) idea, which matches our certificate goal.

**Theological guardrail:** fiqh content must be **madhab-labelled** and **reviewer-approved**. We will not generate rulings with an LLM, and we will not present a single "correct" answer where the schools differ. The UI shows the madhab and the source, and a disclaimer that NAMETS is not a fatwa authority.

### 3.7 Learning, gamification, admin

**`kafa-sirah-master`** — grade → lesson → content item (`story`, `interactive`, `fact`, `quiz`) and an achievements page with `unlocked`, `progress`, `total`. Adopt the model: **progress is per item, achievement is derived, never stored as a boolean the client controls.**

**`darul-tauhid-tv-main` (no licence)** — Supabase CMS tables: `posts`, `pages`, `categories`, `tags`, `profiles`, `user_roles`, `comments`, `analytics_events`, `site_settings`, `notification_log`, `push_subscriptions`. This is the shape of an admin-editable module system. We re-implement in Django with `draft/published`, `sort_order`, `placement`, `is_published`.

**Mihrab** — the deepest gamification-adjacent model: hifz portions with a **1 → 3 → 7 → 14 → 30 day** revision schedule capped at a week/fortnight/month, self-report (`Needed help` / `Fine` / `Fluent`), khatmah plans (30/60/90 days or a finish date), prayer journal with streaks and "what is owed", fasting log, tasbih. Adopt the *algorithm*, write our own code.

**`IslamBot`** — command taxonomy (quran, hadith, tafsir, dua, salaah, hijri) is a good checklist for feature parity.

### 3.8 Meta / reference

- `awesome-Islam-master` — app/software link list; useful for competitive scanning only.
- `awesome-architecture-main`, `system-design-primer-master`, `public-apis-master` — unrelated to Islam; ignore.
- `Comprehensive-Islamic-App-…` — single 102 KB HTML file; shows radio streams and `cdn.islamic.network` audio URLs. Reference only.

---

## 4. Cross-repo feature matrix

`●` = strong implementation, `○` = partial, `–` = absent.

| Feature | NAMETS | Mihrab | Nawaetu | Sirah Studio | Prophets (MIT) | Kafa Sirah | WaqtX | IslamBot | Quran Website | Hadith JSON |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| Quran text (Uthmani) | ○ | ● | ● | – | – | – | – | ● | ● | – |
| Multi-translation | – | ● (14) | ○ | – | – | – | – | ● (100+) | ○ (EN) | – |
| Tafsir | – | ● | ○ | – | ○ | – | – | ● | – | – |
| Tajweed | – | ● | – | – | – | – | – | – | – | – |
| Per-ayah audio | – | ● (59) | ● | – | – | – | – | – | ● | – |
| Hadith browser | – | ● | ● | – | ○ | – | – | ● | – | ● |
| Hadith grading | – | ● | ● | – | ● | – | – | ○ | – | ○ |
| Sirah timeline | – | ○ | ● | ● | ○ | ● | ● | – | – | – |
| Prophets (25) | – | – | – | – | ● | ○ | – | – | – | – |
| Duas | – | ● | ● | – | – | – | ○ | ● | – | – |
| Prayer times | ● | ● | ● | – | – | – | ● | ● | – | – |
| Qibla | – | ● | ● | – | – | – | ○ | – | – | – |
| Hijri calendar | ● | ● | ● | – | – | – | ○ | ● | – | – |
| Fiqh | – | ○ | – | – | – | – | – | – | – | – |
| Tauheed | – | – | – | – | – | – | – | – | – | – |
| Hifz / memorisation | – | ● | – | – | – | – | – | – | – | – |
| Learning plans | – | ● | ○ | – | ○ | ● | – | – | – | – |
| Streaks / XP | – | ● | ● | – | ○ | ● | – | – | – | – |
| Quizzes | ● | – | ○ | ● | ● | ● | – | – | – | – |
| Certificates | ○ | – | – | – | – | – | – | – | – | – |
| Admin-editable modules | ○ | – | – | – | – | – | – | – | – | – |
| Multi-language UI | – | ● (13) | ● | – | ● (3) | – | ○ | – | – | – |
| Offline | – | ● | ● | ● | – | – | – | – | – | – |
| Source attribution | ○ | ● | ● | ● | ● | ○ | ● | ○ | ○ | ○ |
| Institutional cohort | ● | – | – | – | – | – | – | – | – | – |
| EXCO analytics | – | – | – | – | – | – | – | – | – | – |

**Reading of the matrix:** we can match every consumer feature with licensed data, and we already own the one column nobody else has — institutional cohort + certificates + EXCO oversight.

---

## 5. Licensing and provenance — the hard rules

This is the highest-risk area. A single unlicensed image or scraped tafsir can expose NAMETS. The rules below are non-negotiable and will be enforced in code.

### 5.1 Code

| Licence | Repos | What we may do |
|---|---|---|
| MIT / ISC / Apache-2.0 | `islamic-prophets-stories`, `hadith-json`, `hadith-api`, `adhan-js`, `quran_website`, `ahkam_tajweed`, `fiqh-mcp` | Copy/adapt with the copyright notice and licence text preserved in `THIRD_PARTY_NOTICES.md`. |
| AGPL-3.0 | `nawaetu`, `Mihrab` | **Read only.** No code, no components, no styles, no copied algorithms expressed as code. If we ever want to reuse code, the whole NAMETS backend would have to be AGPL — rejected. |
| GPL-3.0 | `IslamBot` | **Read only.** |
| None | everything else | **Read only.** Ideas and data structures are not copyrightable; files are. |

### 5.2 Content

| Content | Source | Terms | Action |
|---|---|---|---|
| Quran Uthmani text | Tanzil.net | CC BY 3.0 | Attribute "Quran text: Tanzil.net (CC BY 3.0)" in the reader footer and About. |
| Translations | Tanzil / alquran.cloud / QuranEnc | CC BY 3.0 / publisher terms | Show translator, edition and "unchanged" note. Link to source. |
| Tafsir | Quran.com corpus / spa5k mirror / alquran.cloud | per-edition | Store edition metadata + URL; do not strip footnotes. |
| KFGQPC mushaf fonts | King Fahd Complex | KFGQPC terms | Use the official page fonts only under their terms; keep the notice. |
| Tajweed colours | KFGQPC / QUL | KFGQPC terms | Same. |
| Recitation audio | EveryAyah / mp3quran / islamic.network | per-provider | **Link/stream, do not mirror** unless the provider permits it. Cache only with permission. |
| Hadith text | HadeethEnc / Open-Hadith-Data (ODbL/DbCL) / sunnah.com | ODbL share-alike for the DB; site terms for sunnah.com | Prefer HadeethEnc + Open-Hadith-Data. Attribute and link. Do not re-crawl sunnah.com. |
| Hisn al-Muslim duas | MIT JSON | MIT | Attribute. |
| Sirah sections | Mendeley datasets (CC BY 4.0) | CC BY 4.0 | Attribute dataset DOI + *Ar-Rāḥiq al-Makhtūm*. |
| Prophet stories | MIT repo | MIT | Attribute repo + original references. |
| Images / 3D / audio we commission | NAMETS | owned | Record author, date, licence in `IslamMedia`. |

### 5.3 Enforcement

1. Every publishable row must have at least one `IslamSource` (or a `license_note` for NAMETS-owned content). A model `clean()` + admin validation blocks publish otherwise.
2. `IslamMedia` requires `credit`, `license`, and `source_url`; uploads without them stay `draft`.
3. A `/islam/about-sources` page lists every source, edition and licence, generated from the database — not hand-maintained.
4. `THIRD_PARTY_NOTICES.md` is generated from a manifest and checked in CI.
5. Import scripts record `import_batch`, `source_url`, `retrieved_at`, and a SHA-256 of the payload.

---

## 6. What none of them do — our differentiation

1. **Institutional accountability.** Cohorts, enrolment, attendance, teacher review, EXCO dashboards, and a certificate the NAMETS team actually signs. No repo has this.
2. **A verifiable certificate.** Public `/verify/<number>` page + QR on the PDF, backed by a signed record. Islamiyya already stores `certificate_number`; we extend it.
3. **Source-first reading.** Every paragraph and hadith carries a visible citation chip; a global "show sources" toggle; grade badges; a "why is this here?" panel. Most apps hide provenance in an About page.
4. **Nigerian context.** Hausa/Yoruba/Arabic/English UI, local mosque timetable + offsets, Ramadan/Eid local announcements, low-data PWA.
5. **A learning path, not a content dump.** Weekly plan, estimated minutes, prerequisites, quizzes, revision, and a capstone — the difference between a library and a school.
6. **Hifz with a teacher in the loop.** Spaced repetition + optional recitation recording reviewed by a NAMETS tutor, not just self-report.
7. **Kids mode.** Prophets stories + kafa-sirah pedagogy + illustrated timelines, toggleable by a parent.
8. **Ramadan mode.** Countdown, khatmah plan, taraweeh log, zakat calculator, Eid takbir.
9. **"Ask a scholar" integration.** The existing Q&A becomes a routed, SLA-tracked channel attached to a lesson.
10. **Open API for other Muslim organisations** (later): modules, sources, and certificate verification as JSON.

---

## 7. Rust assessment (honest)

Rust is installed (`rustc 1.99.1`) and the repo has a genuinely good crate. But "use Rust" must mean "use it where it wins", not "rewrite the backend".

| Candidate | Verdict | Why |
|---|---|---|
| **Tajweed annotation → WASM** | **Yes** | `ahkam_tajweed` is zero-dependency, 35+ rules, 220+ tests. Compiling to `wasm32-unknown-unknown` lets the browser highlight rules per ayah without shipping the 5.3 MB JSON. Small binary, deterministic, testable. |
| Arabic search (normalisation, diacritic folding, fuzzy) | **Later, if measured** | Postgres `unaccent` + `pg_trgm` + `tsvector` will handle our scale (thousands of rows). Only move to a Rust service (e.g. Tantivy) if search p95 exceeds ~150 ms. |
| Prayer time calculation | **No** | `adhan-js` is correct and audited; a Rust rewrite adds risk for zero user-visible gain. |
| Quran text serving / API | **No** | Django + cache is fine; the bottleneck is the free Render instance, not Python. |
| Audio transcoding / image processing | **No** | Do it at upload time with existing tooling or a managed service. |
| Certificate PDF generation | **No** | Python (`WeasyPrint`/`reportlab`) is adequate. |
| Hijri conversion | **No** | Pure arithmetic; JS/Python is fine. |

**Decision:** one Rust artefact in v1 — `islam-tajweed-wasm` — with a thin JS wrapper and the Rust tests run in CI. Revisit search after we have real query logs.

---

## 8. Recommended stack decisions

| Area | Decision | Rationale |
|---|---|---|
| Backend | New Django app `islamcenter`, mounted in `INSTALLED_APPS`, API under `/api/v1/islam/…` via the existing Ninja API | Reuses auth, admin, ORM, cache, deployment. No new service. |
| Content | Postgres as the source of truth; importers for licensed datasets; `IslamSource` on every unit | Enables admin editing, provenance, search, and toggles. |
| Large assets | R2/Cloudinary behind the Cloudflare Worker, immutable URLs, `Cache-Control: public, max-age=31536000, immutable` | Keeps Render free tier out of the hot path (ADR-0002/0007). |
| Public reads | Supabase `namets_content_cache` keys `islam-*`, write-invalidated, 5-min TTL | Matches ADR-0002. |
| Private writes | Django API with JWT cookie auth (ADR-0004) | Progress, XP, certificates, admin. |
| Frontend | React routes under `/islam`, prerendered public pages, existing design tokens/primitives | ADR-0001/0003/0006. |
| Quran data | Ingest Tanzil-derived text + curated translations; serve per-surah JSON | Small payloads, offline-friendly. |
| Tajweed | Rust→WASM at runtime | Avoids 5.3 MB payload; licensed. |
| 3D | Three.js, **one** lazy hero scene + CSS/View-Transitions elsewhere | Visual impact without wrecking low-end Android. PlayCanvas rejected (heavier, less familiar, no benefit here). |
| Audio | Stream per-ayah/per-surah from providers; optional local cache in IndexedDB for PWA | Licensing-safe, data-friendly. |
| Search | Postgres FTS first | Sufficient until proven otherwise. |
| i18n | UI: `en`, `ar`, `ha`, `yo`, `fr`; content per-row language with fallback | Nigerian audience + Arabic RTL. |

---

## 9. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Unlicensed content slips in | Medium | High (legal) | Provenance gate, `IslamSource` required, CI notice check, editorial review. |
| Theologically incorrect content | Medium | High (trust) | Scholar reviewer role, madhab labels, no AI fatwas, source grades, correction workflow. |
| Scope explosion | High | High (delivery) | Module registry + phased plan; ship Quran/hadith/duas first, 3D last. |
| Free Render tier cold starts | High | Medium | Supabase cache + static assets on CDN + prerender. |
| Low-end Android performance | High | Medium | JS/CSS budgets, no 3D on the critical path, `prefers-reduced-motion`, lazy audio. |
| Dataset schema drift | Medium | Low | Importers are idempotent and versioned; store `import_batch`. |
| Certificate fraud | Low | Medium | Signed record, verification page, QR, sequential numbers, audit log. |
| Team bandwidth | High | High | Build on the design system; one vertical slice at a time; no bespoke CSS. |

---

## 10. Bottom line

We do **not** need to copy anyone's app. We need to:

1. **Ingest licensed content** into a NAMETS-owned schema (Quran, curated translations, tafsir, hadith, sirah, prophets, duas, fiqh, tauheed).
2. **Build one excellent reader/learning surface** on the existing design system, not 30 pages of pasted widgets.
3. **Wrap it in the thing only NAMETS can offer** — cohorts, teacher review, EXCO oversight, XP/streaks, module certificates, and a final assessed certificate with public verification.
4. **Use Rust for the one job it wins** (tajweed WASM) and resist the rest.

The implementation plan that follows turns this into phases, models, endpoints, screens, and acceptance criteria.

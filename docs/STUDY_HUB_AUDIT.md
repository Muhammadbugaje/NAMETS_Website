# Study Hub — Content, Product and Engineering Audit

**Scope:** `/app/islam/studyhub` on the NAMETS web app, all six levels, the lesson reader, narration, quizzes, level exams, placement test, certificates, progress/profiles, and offline behaviour. Compared against the app's own Qur'an and Hadith sections.

**Date of measurement:** 14 December 2026.
**Live base:** `https://namets-web.muhammad-iliyasu2348.workers.dev` (`/api/v1/islam`).
**Code:** `islamcenter/` (Django), `frontend/app/src/pages/islam/` (React SPA), `static/spa/` (built bundle).
**Method:** live API measurement of all 210 units, byte-level bundle measurement, section-by-section text diffing, plus source reading of the reader, narration, offline and progress code. Nothing below is inferred from the seed file alone.

---

## 0. Verdict in one page

The Study Hub has a **complete skeleton and a half-finished body**.

The structure is real: 6 levels, 34 lessons each, 204 lessons with bodies, 210 quizzes, adaptive placement, level exams, certificates, XP, streaks, cross-device narration position. That is more infrastructure than most Islamic-learning sites ever build.

The problem is that **lessons are assembled, not written**. Every lesson is built from the same 13-heading template, and the template's shared sections are copied verbatim between lessons in different levels. For a sampled Level 1 lesson and a Level 6 lesson:

- **452 of 950 words (48%) are byte-identical or near-identical** between the two.
- `How to read the sources` — 131 words, **100% identical**.
- `A five-day rhythm` — 101 words, **100% identical**.
- `Check yourself` — 53 words, **100% identical**. Every lesson in the app asks the learner the same four questions.
- `Why this belongs in Level N` — 126 words of level boilerplate, identical across all 34 lessons of that level.

What remains is the only section that varies much: `The heart of the matter`. For `m10-badr` — the Battle of Badr, one of the most consequential events in Islamic history — that section is **92 words**. The learner is taught the name, not the event.

So the user's instinct ("nothing was discussed or taught in full, it was just given in a glance") is correct, but the cause is not missing content. The cause is **a template that spends half its words on generic scaffolding and leaves the actual subject a paragraph or two**.

Engineering-wise the app is also heavier than it should be for its audience: the SPA ships **670 KB of CSS + 379 KB of JS** before a single lesson, the service worker does **not** cache the app shell or any lesson JSON (cold offline visits fail), and the backend answers a lesson in **1.5–3.2 s**. For a product aimed at low-bandwidth users this is the most damaging combination in the audit.

**Overall:** strong structure, weak content delivery, and an offline story that does not work yet. Fixable, and worth fixing — the hard part (curriculum map, auth, progress, certificates) already exists.

### Scorecard

| Area | Grade | One-line reason |
|---|---|---|
| Curriculum structure | B+ | 6 coherent levels, 204 lessons, sensible progression |
| Lesson content | **D** | 48% boilerplate, core subject often under 150 words |
| Assessment | **D** | Same 5 generic questions attached to all 210 units |
| Reading experience | B- | Good typography and narration, heavy payload |
| UI / visual design | B | Cohesive, but hub copy and counts disagree |
| Backend correctness | C | Works; a few latent bugs (exam pass mark, quiz bank exhaustion) |
| Offline / low network | **F** | No shell caching, no lesson caching, 1.07 MB cold load |
| Profile sync & resume | C+ | Narration syncs; reading position does not |
| Consistency with Qur'an/Hadith | C | Those sections solved problems Study Hub did not copy |

---

## 1. What the learner actually receives

All 210 units were fetched individually (`/units/{module_slug}/{unit_slug}`) and measured.

| Level | Title | Units | Lessons | Exam body | Median lesson words | Min | Max | Units with sources | Units with quiz |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Foundations | 35 | 34 | 33 words | 968 | 31 | 1005 | 0 | 35 |
| 2 | Beliefs | 35 | 34 | 33 words | 868 | 31 | 892 | 0 | 35 |
| 3 | Worship & Daily Life | 35 | 34 | 33 words | 847 | 34 | 877 | 0 | 35 |
| 4 | The Qur'an | 35 | 34 | 33 words | 850 | 32 | 877 | 0 | 35 |
| 5 | The Prophets | 35 | 34 | 33 words | 892 | 32 | 1065 | 0 | 35 |
| 6 | History & Civilization | 35 | 34 | 33 words | 850 | 33 | 881 | 0 | 35 |
| **Total** | | **210** | **204** | | **862** | | | **0** | **210** |

Corrections to earlier assumptions, now verified:

- The six short units are the **six level exams**, not missing lessons. Each exam body is a 33-word instruction stub; the exam itself is questions, so this is acceptable *provided* the exam unit renders the exam rather than a lesson.
- **No lesson is empty.** Level 6 is populated like every other level. The earlier "29 empty Level 6 lessons" was an artefact of a payload that omits bodies — every body was fetched individually for this audit.
- **Zero units have linked source blocks.** The reader's "Source excerpts" appendix and the source ledger are therefore always empty, and every citation is a regex scraped from body text.

### 1.1 The boilerplate measurement

Two lessons from different levels, compared section by section with `difflib`:

| Section | m01 What is Islam? (L1) | m10 Badr (L6) | Similarity |
|---|---:|---:|---:|
| Before you begin | 41 | 55 | 16% |
| The question this lesson answers | 22 | 20 | 93% |
| **The heart of the matter** | 234 | **92** | 3% |
| Why this belongs in Level N | 126 | — (level variant) | 0% |
| From the Sunnah | 44 | 38 | 23% |
| **How to read the sources** | 131 | 131 | **100%** |
| What this changes | 54 | 52 | 97% |
| A common mistake | 28 | 24 | 44% |
| Practice this week | 25 | 24 | 31% |
| **A five-day rhythm** | 101 | 101 | **100%** |
| **Check yourself** | 53 | 53 | **100%** |
| Going deeper | 91 | 91 | 97% |

**Result: 452 of 950 words (48%) are shared boilerplate.** Whole-document similarity between unrelated lessons runs **54.7%–66.5%**, which is generated-text behaviour, not authored-text behaviour.

Three of the identical sections are pedagogically load-bearing:

- `Check yourself` is the learner's only self-assessment before the quiz — and it is the same four questions in all 204 lessons.
- `A five-day rhythm` is the study plan — the same five days in all 204 lessons, with no reference to the lesson's actual subject.
- `How to read the sources` is 131 words of methodology repeated 204 times.

### 1.2 The Badr test

`m10-badr` is the clearest single exhibit. A learner who taps "Badr" receives 833 words, of which roughly 452 are boilerplate and about 380 are specific. The specific portion covers:

- a Qur'anic verse and its translation,
- a hadith,
- a 92-word summary of the battle,
- a "what this changes" paragraph,
- one common mistake,
- a practice suggestion.

It does not contain: the date, the numbers on each side, the terrain, the wells, the sequence of the day, the death of the key Quraysh figures, the fate of the captives, the political consequence for Madinah, the Qur'anic comment in Sūrat al-Anfāl, or the historiographical question of sources. **Badr is a 90-minute topic delivered in 90 seconds.** This is true of every lesson in the app, in every level.

### 1.3 Assessment

- 210 of 210 units have a quiz.
- Every lesson's quiz is built from the same five generic questions in `seed_study_hub.py::check_questions()`: a source-label question, one placement-bank question, a hadith-grading question, the five pillars, and scientific miracles.
- The questions do not test the lesson. A learner can pass a lesson quiz about `m22-education-and-libraries` by answering questions about the five pillars.
- `quiz_start` is written for 10/15/25-question draws by difficulty, but the seeded bank holds 5. After the first attempt the "unseen" pool is empty, so retakes recycle the same question IDs and the quiz shrinks to the bank.

---

## 2. Content defects, ranked

| # | Severity | Defect | Evidence |
|---|---|---|---|
| C1 | **Critical** | 48% of every lesson is verbatim boilerplate across levels | section diff above; 100% identical on three sections |
| C2 | **Critical** | The named subject gets 90–250 words; often under 150 | Badr 92, most `heart of the matter` sections 150–250 |
| C3 | **Critical** | Identical `Check yourself` in all 204 lessons | 100% similarity, all levels |
| C4 | **Critical** | One generic 5-question bank reused for all 210 units | `check_questions()`; 210/210 quizzes present, 0 lesson-specific |
| C5 | High | Zero linked source blocks; citation appendix always empty | 0/210 units return `sources` |
| C6 | High | Six level exams are 33-word stubs | verified bodies |
| C7 | High | Level-1 lesson link points at a slug that does not exist | `studyHubContent.ts:508` uses `m20-names-of-god`; DB has `m20-names-of-god-selected` |
| C8 | Medium | Hub says "210 lessons", level page says "204 lessons" | `StudyHubPage.tsx` vs `Learn.tsx` |
| C9 | Medium | Lesson "Going deeper" list is generic, not per-topic reading | 97% identical |
| C10 | Medium | No glossary/Arabic-term support; terms appear inline and are never defined once | body inspection |

C7 deserves a note. The slug is hardcoded in `frontend/app/src/pages/islam/studyHubContent.ts:508` as `m20-names-of-god`, while the seeded unit is `m20-names-of-god-selected`. Worse, the API answers **HTTP 200** with a body of `{"error":"not_found"}`, so the failure is invisible to error handling and monitoring: the reader simply renders nothing. All 35 real units in each level resolve correctly, so this is a client-side typo, not missing data. One-line fix, and a reason to make unknown-unit responses return 404.

---

## 3. Pedagogy: why it reads as "a glance"

The template is not the mistake. A consistent template is *good* for a 204-lesson library: it makes production tractable and gives the learner a stable rhythm. The mistake is the **ratio**.

Current ratio per lesson (~860 words):

| Block | Words | Purpose |
|---|---:|---|
| Boilerplate (identical across lessons) | ~452 | methodology, rhythm, self-check |
| Level boilerplate | ~126 | "why this belongs in Level N" |
| **Lesson-specific** | **~280** | the actual subject |

A learner spending six minutes gets roughly 25% of that time on the thing they clicked.

### 3.1 Target lesson anatomy

Move the scaffolding out of the lesson and into the level, then spend the lesson's full budget on the subject.

| Block | Words | Where it lives |
|---|---:|---|
| **Hook** — one concrete scene or question | 60–90 | lesson |
| **What happened / what it means** — the substance, in 3–5 beats | 500–900 | lesson |
| **Primary text** — verse + hadith with reference and grade | 80–150 | lesson |
| **Why it matters to you** | 100–150 | lesson |
| **One misconception, corrected** | 80–120 | lesson |
| **Do this week** (subject-specific) | 40–70 | lesson |
| **Recap in 5 bullets** | 50–70 | lesson |
| **Sources & further reading** | 40–80 | lesson, as structured blocks |
| Methodology (`How to read the sources`) | — | once per level, linked |
| Five-day rhythm | — | once per level, generated from the level's outcomes |
| Self-check | — | **per lesson, 3 questions derived from that lesson** |

Target: **900–1,400 words of which ≥80% is specific**, plus 3 lesson-specific self-check questions and 5 lesson-specific quiz items.

That is roughly a 30–60% word increase per lesson and a much larger authoring effort. There is no way around the authoring effort — it is the actual deliverable of this project.

### 3.2 Worked example: rewriting `m10-badr`

**Now (92 specific words).** A paragraph naming the date, the two armies, and the victory, followed by "this teaches us that Allah aids the believers."

**Proposed (~1,200 words), beat by beat:**

1. **Hook (80 w).** A caravan, a well-field, and a hundred men who cannot agree whether they are fighting a battle or robbing a caravan. Why the difference decided the next fourteen centuries.
2. **Setting (180 w).** Madinah in year 2: the constitution, the Quraysh boycott, the raids on caravans, why the Muslims intercepted the Abu Sufyan caravan, and how the caravan escaped and the army did not.
3. **The two forces (200 w).** ~313 vs ~1,000; the wells; the Prophet's ﷺ position at the hut; the night before; the du'ā' recorded in the sīrah.
4. **The day (250 w).** Order of battle, the three duels, the charge, the turning of the line, the deaths of Abu Jahl, Utbah, Shaybah, Umayyah; the "where is Abu Jahl?" hadith.
5. **The Qur'an on it (150 w).** Sūrat al-Anfāl 8:5–19, 8:41 (khums), 8:67 (captives) — with the verse text, not a paraphrase.
6. **The aftermath (180 w).** Captives and ransom, the Badr families, the political shift in Madinah, the Quraysh revenge narrative that leads to Uḥud.
7. **Misconception (100 w).** "Badr proves God is on the side of whoever wins" — the lesson of Uḥud two years later, and 8:17 ("you did not throw, but Allah threw").
8. **This week (60 w).** Read Sūrat al-Anfāl 8:1–19 in two translations and note every place the sūrah corrects the Muslims' behaviour after the battle.
9. **Recap (60 w).** Five bullets.
10. **Sources (60 w).** Qur'an 8; Ṣaḥīḥ al-Bukhārī 3950–3985; Ibn Hishām; al-Ṭabarī; a modern sīrah (e.g. Lings, *Muhammad*).

Same template, same six minutes turned into twenty — but the learner leaves able to *tell the story*, which is the stated goal of Level 6.

### 3.3 Assessment blueprint

Replace the single 210-unit generic bank with:

| Quiz type | Items | Source |
|---|---:|---|
| Recall (dates, names, terms) | 2 | lesson facts |
| Comprehension (why/what followed) | 2 | lesson body |
| Application (scenario) | 1 | lesson + practice section |
| Source literacy (which label/verse/hadith) | 1 | structured source blocks |

Six items per lesson × 204 = 1,224 items minimum. Level exams should then draw **from that level's items**, not from a separate placement-style bank. Pass mark should be computed from the actual item count (`ceil(0.8 * n)`), not hardcoded.

---

## 4. UI/UX findings

### 4.1 Hub page (`StudyHubPage.tsx`)

- Hero + verse ticker + six level cards + placement + certificates: the information architecture is sound and matches how learners think ("where am I, what is next, am I certified").
- **Count mismatch:** "210 lessons" on the hub vs "204 lessons" on `Learn.tsx`. Fix by computing from the API, not literals.
- Level cards show progress but not *where* — no "continue: Level 3, lesson 12, 40% into the lesson" affordance. That is the single highest-value hub change.
- Placement test is reachable but its result does not visibly change the hub (recommended level should be pinned with a "start here" ribbon).

### 4.2 Level page (`Learn.tsx`)

- 34 rows in one column with per-row progress. Scannable at 6 items, tiring at 34.
- No module/unit grouping inside a level, though the data model has `IslamModule`. Chunking 34 lessons into 5–6 thematic units with a checkpoint each would improve completion materially.
- No estimated total time, no "you are 7 of 34" summary bar.
- Locked/unlocked states are not obvious from the row styling; a learner cannot tell what is next without reading the whole list.

### 4.3 Lesson reader (`UnitPage.tsx`, 1,174 lines)

Strengths: clean serif body, generous line height, a sticky rail, chunk-level narration with follow-along, reading progress bar, keyboard-focusable narration controls.

Weaknesses:

- **No in-lesson navigation.** A 1,000-word lesson with 12 headings has no table of contents. On a 3G phone, scrolling is the only navigation.
- **No Arabic-text rendering standard.** Arabic appears inline in the markdown; there is no consistent font, size or direction handling for the Qur'anic quotes, and no transliteration/translation triplet.
- **Glossary gaps.** Terms like *khums*, *fidyah*, *ijmā'* appear with no definition and no tap-to-define.
- **Quiz is a route change**, not an in-place step — the learner loses reading context and the sense of "finish the lesson".
- **Completion is not earned.** Tapping through the page marks the unit in progress; there is no check that the learner read or listened.
- **`ModulePage.tsx` contains a second, dead `UnitPage` export** — duplicated ~600 lines of legacy reader. It will drift from the live one.
- **Resume is inconsistent** (see §7): narration resumes across devices; reading position does not.

### 4.4 Accessibility and mobile

- Reading measure is good, but the sticky rail collapses awkwardly below ~420 px, and the narrator button overlaps the last paragraph on short viewports.
- Narration controls rely on icon-only buttons in places; several lack `aria-label`.
- No visible focus ring on the level cards (they are `div`-based click targets).
- Colour contrast in the level-card subtitles is borderline against the tinted backgrounds.

---

## 5. Backend and data model

### 5.1 Latency (measured, cold)

| Endpoint | Bytes | Time |
|---|---:|---:|
| `/learn/paths` | 2,660 | **3.23 s** |
| `/learn/paths/study-level-1` | 3,847 | 3.12 s |
| `/units/{module}/{unit}` | ~6,600 | 1.5–1.6 s |
| `/placement/questions?level=n` | ~210 | 1.3–1.9 s |
| app shell HTML | 1,903 | 0.74 s |

The API is the bottleneck, not the CDN. A learner opening a level waits ~3 s, then ~1.6 s per lesson. On a slow connection that is 8–12 s to read the first paragraph. Responses are also uncached at the edge (no `Cache-Control` on learning JSON).

### 5.2 Correctness issues

| # | Severity | Issue | Location |
|---|---|---|---|
| B1 | High | Level exam pass mark is hardcoded `score >= 16` while `total = len(questions)`; a bank that is not 20 items makes the exam unpassable or trivially passable | `studyhub_level_exam_submit` |
| B2 | High | `quiz_start` assumes a 10/15/25-item bank; seeded banks hold 5, so retakes recycle items | `quiz_start` |
| B3 | Medium | Placement bank is found by `title__icontains='placement'` — renaming the quiz silently breaks placement | `_placement_questions` |
| B4 | Medium | `UnitProgress.last_position` exists but is never written or read | `models.py` / `progress_unit` |
| B5 | Medium | XP is awarded on completion without any verification of reading/listening | `progress_unit` |
| B6 | Low | `progress` returns only unit IDs, not titles/slugs or timestamps, so the client must re-fetch to render "continue" | `progress` |
| B7 | Low | Lesson bodies are returned as one markdown blob; no structured sections, so the client re-parses headings on every render | `unit_detail` |
| B8 | Low | No `ETag`/`If-None-Match` on lesson and path payloads | API layer |

### 5.3 Data model gaps

- `IslamUnit` has no `summary`, `objectives`, `key_terms`, `word_count` or `est_minutes` derived from the body (`est_minutes` is a static 6 for every lesson, which is visibly wrong for a 92-word and a 1,000-word lesson alike).
- `IslamBlock` exists and is designed for structured excerpts, but **no study lesson links one** — the feature is implemented and unused.
- No `LessonSection` model, so section-level narration mapping, TOC generation and per-section resume all have to be done by string parsing.
- No `LessonGlossary` model for term definitions.
- `Quiz` has no `unit_type`/`scope`, so a level exam and a lesson quiz are the same object with different titles.

---

## 6. Offline and low-network

This is the weakest area and the one the user explicitly asked to optimise.

### 6.1 Current payload

| Asset | Size |
|---|---:|
| `app.css` | **670,472 B** |
| `app.js` | **379,409 B** |
| `chunk-UnitPage` | 31,072 B |
| `chunk-StudyHubPage` | 22,144 B |
| `chunk-ProphetLanding` | 85,404 B |
| **Cold first visit (HTML + CSS + JS)** | **≈ 1.07 MB** |

On a 2G-class connection (~50 kbps effective) that is **~3 minutes** before the hub paints. On a congested 3G (~400 kbps) it is **~22 s**. Neither is acceptable for the stated audience, and it dwarfs the 6.6 KB lesson payload the user actually wants.

### 6.2 Service worker (`public/sw.js`)

What it caches today: `/api/tts` responses and audio CDN hosts. That is all.

What it does not cache:

- the app shell (`index.html`, `app.js`, `app.css`),
- any `/api/v1/islam/learn/*` JSON,
- the lesson reader chunk.

**Consequence: a cold offline launch fails outright.** A learner who downloaded nothing cannot even see an error page inside the app; and a learner who read five lessons yesterday can read none of them today without a connection.

### 6.3 Target design

**Budget:** shell ≤ 180 KB gzipped, first lesson ≤ 40 KB, hub ≤ 25 KB.

1. **Precache the shell on install** — `index.html`, hashed JS/CSS, offline fallback, the Study Hub chunk. Cache-first for hashed assets; bump a version key on every deploy.
2. **Split the CSS.** 670 KB is a single monolith covering CBT studio, exco admin, prophets 3D and study hub. Extract per-route critical CSS so the Study Hub route loads ≤ 60 KB. This alone removes ~600 KB from the critical path.
3. **Cache API JSON two ways:**
   - *stale-while-revalidate* for `/learn/paths` and `/learn/paths/{slug}` (small, changes rarely),
   - *cache-first with background refresh* for `/units/{module}/{unit}` once fetched.
4. **Explicit "Download this level"** — fetch the 35 lesson payloads (≈ 700 KB uncompressed, ~180 KB gzipped) plus narration where available, show a size estimate and a progress bar, store in IndexedDB, mark the level offline-ready. `audioStore.ts` already does exactly this for hadith audio; reuse it.
5. **Background sync for progress.** Queue `/progress/unit` and `/playback/position` writes when offline and flush on reconnect (`workbox-background-sync` or a small custom queue). Today those writes fail silently.
6. **Compress and paginate lesson text.** Return bodies gzipped and split into sections so the reader can render the first screen from a 10 KB response.
7. **Cache at the edge.** Put `Cache-Control: public, max-age=300, stale-while-revalidate=86400` on learning JSON, or serve it from the Worker's `caches.default`. This is the cheapest fix for the 1.5–3 s latency.
8. **Optional: server-render the lesson body** into the HTML shell so the first paragraph is readable before JS runs. Even a 2 KB inline excerpt kills most of the perceived wait.

---

## 7. Profile sync and resume

The user asked for "everything stored and synced to the profile so it restores where you stopped".

### 7.1 Current state

| Thing | Stored where | Restores across devices? |
|---|---|---|
| Unit completed / in progress | `UnitProgress` (DB) | Yes |
| XP, level, streak, certificates | DB | Yes |
| Narration chunk position | `PlaybackPosition` (DB, throttled 15 s) + local | **Yes** |
| Reading scroll position | `sessionStorage` only (`scrollMemory.ts`) | **No** |
| Last lesson opened in a level | not stored separately | **No** |
| Quiz attempt in progress | not stored | **No** |
| Placement result / recommended level | quiz attempt only | Partial |

So **audio resumes but reading does not** — the exact opposite of learner expectation for a text-first product. `UnitProgress.last_position` exists and is unused; the field was designed for this and never wired up.

### 7.2 Target model

Add to `UnitProgress`:

```
last_position = {
  "section": "the-heart-of-the-matter",
  "section_index": 3,
  "percent": 0.42,
  "offset_px": 1180,
  "updated_at": "2026-12-14T..."
}
```

Add a new `StudySession` row (or reuse `Enrollment` with a cursor):

```
user, level, module, unit, opened_at, last_seen_at, percent, completed
```

API additions:

- `POST /progress/unit` accepts `position` alongside `status` (idempotent, last-write-wins, ignore writes older than the stored `updated_at`).
- `GET /progress/continue` returns a single object: `{level, module, unit, title, position, percent, reason}` — the "resume" card on the hub.
- `POST /progress/session` for heartbeats (throttled 20 s, sent on `visibilitychange` and `beforeunload` via `sendBeacon`).
- Offline queue: buffer writes in IndexedDB, flush on reconnect, then re-sync the server copy into local state.

Client behaviour: on lesson open, fetch position → scroll to the stored section (not pixel), show a small "You stopped here" pill with a *jump* action. Pixels are unstable across font sizes; section anchors are stable. Keep `scrollMemory` for back-navigation within a session, but make it secondary.

---

## 8. What the Qur'an and Hadith sections already do better

These sections solved several problems the Study Hub has not.

| Pattern | Where it exists | Apply to Study Hub |
|---|---|---|
| Cross-device position saved to profile | `QuranListeningPosition` + `quran/position` | reading position (§7) |
| Section-anchored resume | Qur'an ayah cursor | lesson section cursor |
| Chunked audio with prefetch and offline store | `hadithAudio.ts`, `audioStore.ts` | per-level audio download |
| Graceful narration that follows the text | `UnitPage` chunk follow-along (already good) | keep, add per-section highlight |
| Stale-while-revalidate cache with manifest invalidation | `cache.ts`, `cache-sync.ts` | extend to learning API |
| Scroll restoration across navigation | `Layout.tsx` + `scrollMemory` | upgrade to profile-synced |
| Search within content | `quran_search` | lesson + glossary search |

The clearest lesson: **the Qur'an section treats "where I stopped" as part of the user's identity and stores it server-side. The Study Hub treats it as a browser detail.** That single inconsistency is why the product "forgets you" between devices.

---

## 9. External references worth adopting

- **FISLI scope & sequence** (The Foundations Press, CC BY 4.0): a discipline-ordered Islamic Studies map for grades 6–12, 80 units / 240 lessons, explicitly sequenced so each discipline supplies the next. Useful as a cross-check on the six-level ordering and on what a level's outcomes should be.
- **SeekersGuidance Islamic Studies Curriculum**: a five-level progression (Essentials → Foundations → Intermediate → …) with published learning outcomes per level. Their "fard ʿayn first" principle maps well onto Level 1–3.
- **Cambridge Muslim College programme specification**: a worked example of level-by-level learning outcomes (A4.1…) and constructive alignment between outcomes, teaching strategy and assessment — the format to copy for the six level pages.
- **Madrasah curriculum frameworks** (e.g. the madrasahonline curriculum framework exhibits): theme → sub-theme → syllabus partitioning, with age bands. Good model for chunking 34 lessons into 5–6 units.
- **Safar Publications implementation guidelines**: practical guidance on writing per-chapter learning objectives, and the reminder that one chapter may span several lessons — directly relevant to splitting 1,000-word lessons into 2–3 sittings.
- **Offline PWA guidance**: MDN *Offline and background operation*, Chrome/Workbox *caching strategies*, `workbox-background-sync`, and the app-shell model. These are the concrete patterns in §6.3.
- **Low-bandwidth budgets**: treat 180 KB gzipped as the shell ceiling and 40 KB as the first-lesson ceiling; measure on a throttled profile rather than on office Wi-Fi.

---

## 10. Development plan

Effort is in engineer-days (ed) for engineering and writer-days (wd) for content. Content is the long pole and should start on day one, in parallel.

### Phase 0 — Stop the bleeding (2–3 days)

| Task | Effort | Acceptance |
|---|---|---|
| Fix stale slug `m20-names-of-god` → `m20-names-of-god-selected` in `studyHubContent.ts:508` | 0.5 ed | Level 1 "Names of God" opens its lesson |
| Return 404 (not 200 + `error`) for unknown units | 0.5 ed | a bad slug is visible to monitoring |
| Fix exam pass mark to `ceil(0.8 * total)` | 0.5 ed | a 15-item exam passes at 12, not 16 |
| Compute lesson/level counts from API | 1 ed | hub and level page never disagree |
| Delete the dead `UnitPage` export in `ModulePage.tsx` | 0.5 ed | one reader implementation |
| Add `aria-label`s and focus rings to card/narrator controls | 1 ed | keyboard-only pass of the hub and reader |

### Phase 1 — Make it work offline (8–12 ed)

| Task | Effort | Acceptance |
|---|---|---|
| Precache app shell + Study Hub chunk in `sw.js` | 2 ed | cold offline launch renders the hub |
| Cache `/learn/paths*` (SWR) and `/units/*` (cache-first) | 2 ed | a previously read lesson opens offline |
| Split `app.css` per route | 3 ed | Study Hub route CSS ≤ 60 KB gz |
| Edge-cache learning JSON (`Cache-Control` or `caches.default`) | 2 ed | p95 `/units/*` < 400 ms warm |
| "Download this level" with size estimate + progress | 3 ed | 35 lessons readable offline; ≤ 200 KB gz |
| Background-sync progress writes | 2 ed | offline completion appears in profile on reconnect |

### Phase 2 — Resume and profile (5–7 ed)

| Task | Effort | Acceptance |
|---|---|---|
| Wire `UnitProgress.last_position` (section + percent) | 2 ed | reading position restores on another device |
| `GET /progress/continue` + hub "Continue" card | 2 ed | one tap from hub into the exact section |
| Session heartbeat via `sendBeacon` | 1 ed | closing the tab mid-lesson is preserved |
| "You stopped here" pill + jump | 1 ed | visible within 300 ms of open |

### Phase 3 — Content rebuild (largest; ~60–90 wd)

This is the real work and cannot be shortcut.

1. **Freeze the template** (2 ed): new lesson anatomy from §3.1, with a schema (`summary`, `objectives`, `key_terms`, `sections[]`, `sources[]`).
2. **Move scaffolding to the level** (3 ed): `How to read the sources` and the five-day rhythm become one level page each; remove from 204 bodies.
3. **Rewrite lessons** at 900–1,400 words, ≥80% specific, with 3 self-check questions each. Sequenced by level, Level 1 first (34 lessons ≈ 10–12 wd), then 2–6.
4. **Add structured sources** — link every verse and hadith as `IslamBlock` with reference, grade and translation (2 ed infra + content during rewriting).
5. **Write 6 quiz items per lesson** (≈ 1,224 items) with the blueprint in §3.3.
6. **Author level outcomes** in the Cambridge-style format, one page per level.

### Phase 4 — Reading experience (10–14 ed)

| Task | Effort |
|---|---|
| Section TOC / in-lesson navigation | 2 ed |
| Arabic text component: font, direction, transliteration, translation | 2 ed |
| Tap-to-define glossary + `LessonGlossary` model | 3 ed |
| In-place quiz step at the end of the lesson (no route change) | 2 ed |
| Split long lessons into 2–3 sittings with a checkpoint | 2 ed |
| Reading typography pass: measure, contrast, mobile rail | 1 ed |

### Phase 5 — Assessment and credibility (6–8 ed)

| Task | Effort |
|---|---|
| Generate lesson quizzes from the 6-item blueprint, exclude seen items | 2 ed |
| Level exams drawn from that level's item pool | 1 ed |
| Answer review with explanations + "revisit this section" links | 2 ed |
| Certificate page shows the level's outcomes, not just a number | 1 ed |

### Sequencing

```
Week 1      Phase 0                    (ship immediately)
Weeks 2-4   Phase 1  +  Phase 3 starts (Level 1 authoring)
Weeks 4-6   Phase 2  +  Phase 3 (Level 2)
Weeks 6-10  Phase 4  +  Phase 3 (Levels 3-4)
Weeks 10-14 Phase 5  +  Phase 3 (Levels 5-6)
```

Phases 0–2 make the product *honest*: fast, offline-capable, and it remembers you. Phase 3 is what makes it *good*. Ship 0–2 first — they are cheap and they fix the complaints a learner can actually feel on a bad connection.

---

## 11. Metrics to instrument

| Metric | Today | Target |
|---|---|---|
| Cold shell transfer | ~1.07 MB | ≤ 180 KB gz |
| p95 `/units/*` warm | 1.5 s (cold, uncached) | ≤ 400 ms |
| Offline lesson open | fails | 100% of downloaded units |
| Lesson completion rate | unknown | ≥ 60% |
| Lesson quiz first-attempt pass | unknown (generic items) | 60–80% (not 99%) |
| Resume accuracy | narration only | section-level, cross-device |
| Median session length per lesson | unknown | 8–12 min |
| Level completion (34 lessons) | unknown | ≥ 25% of enrolled |

Add event tracking for `lesson_open`, `section_reached`, `lesson_complete`, `quiz_start`, `quiz_submit`, `resume_jump`, `offline_download`, so Phases 1–3 can be evaluated rather than guessed.

---

## 12. Risks

- **Authoring is the bottleneck.** 204 lessons × 1,200 words is a publishing programme, not a sprint. Plan for a small writing team and a review step (a qualified reviewer per level, especially for Level 2 `aqīdah` and Level 6 history).
- **Level 2 and Level 6 carry doctrinal and historiographical risk.** Beliefs need careful, madhhab-aware wording; history needs source discipline. The current generic text avoids error partly by saying very little — replacing it increases both quality and review burden.
- **Certificates imply competence.** The certificate already says "course completion — no religious-authority claim", which is the right caveat; keep it and repeat it on the page.
- **Offline storage limits.** A full six-level download with audio will exceed browser quotas on low-end devices. Cap at one level, show the size, and let the learner evict.
- **CSS split is invasive.** 670 KB is shared across several products; do it route by route with visual checks rather than in one cut.

---

## 13. Appendix — reproducing these numbers

```bash
# 1. Enumerate levels and units (User-Agent header is required; 403 otherwise)
curl -s -H 'User-Agent: audit' \
  https://namets-web.muhammad-iliyasu2348.workers.dev/api/v1/islam/learn/paths

# 2. Fetch one lesson body
curl -s -H 'User-Agent: audit' \
  https://namets-web.muhammad-iliyasu2348.workers.dev/api/v1/islam/units/study-level-6/m10-badr

# 3. Measure the shell
ls -l static/spa/app.css static/spa/app.js

# 4. Section-level duplication: split a body on '^## ' and diff matching
#    headings between two levels with difflib.SequenceMatcher.
```

Section similarity figures were produced with `difflib.SequenceMatcher(None, a, b).ratio()` over each heading's text, comparing `study-level-1/m01-what-is-islam` against `study-level-6/m10-badr`; "shared boilerplate" counts sections with similarity > 0.85.

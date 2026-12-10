# EE-Hub CBT → NAMETS CBT gap analysis

EE-Hub (`Downloads/eehub-2/cbt`, itself ported from NAMETS and extended)
was audited file-by-file (`models.py`, `access.py`, `importers.py`,
`views_staff.py`, `views_exam.py`, `templates/cbt/*`). This document
records what EE-Hub has that NAMETS lacked, and what was integrated.

## Feature comparison

| EE-Hub feature | NAMETS before | Integrated now |
|---|---|---|
| Hosted tests (`Test` + sections drawn from banks, windows, duration) | Anonymous self-practice only, global settings | ✅ `HostedCBTTest` with title/course/difficulty/count/duration/window, draft→live→closed, 6-char access code |
| Eligible list (`Candidate`: reg no, extra minutes, source) | None — anyone could practise | ✅ `CBTEligibility` (reg, name, email, **school**, extra minutes, source); upload Excel/CSV, pull from tutorial enrollments, add manually, export list |
| Eligibility sources: course registration pull | n/a | ✅ “Add enrolled students” from `TutorialEnrollment` of the linked general course |
| Live monitor (KPIs, per-candidate progress/strikes/time-left, violations feed, 5s refresh) | None | ✅ Monitor API + tutor dashboard: KPI chips, candidate table with progress/current Q/strikes/last-seen, auto-refresh, force-submit |
| Invigilator actions: force-submit, extra time | None | ✅ Force-submit now; extra minutes per candidate at eligibility level |
| Question import: Excel template (styled .xlsx + how-to sheet), preview with per-row errors, Word import | Django-admin-only import, no preview | ✅ Template download (.xlsx), upload preview with row errors + confirm, CSV accepted; Word import deferred |
| Question export | Django admin export | ✅ Export bank as CSV from tutor dashboard / studio |
| Question kinds: multi-select, true/false, numeric, text, images, marks/partial credit, negative marking, scaled scores, publish-gated results, leaderboard, analysis | Single-answer MCQ A–D only | ❌ Deferred (NAMETS bank model is MCQ-only by design; noted for a later phase) |
| Student question palette (right aside on desktop, drawer on phone, legend + counts + Submit inside) | Bottom dots only | ✅ “All questions” glass drawer: every question with snippet, status, counts, click-to-jump, Submit inside |
| Submit anytime | Only via last question | ✅ Submit from palette/overview, topbar Exit → submit/abandon |
| Server-fixed deadline, same paper on resume | Session-based, similar | ✅ Kept; hosted tests also enforce window + eligibility server-side |
| Option shuffling per attempt | Question order shuffled at draw; options fixed A–D | ❌ Deferred (would break saved-letter grading model) |
| Tutor tests scoped to class (programme/level), tutor dashboard | Tutors are `Tutor` rows linked to general `Course`s by email; CBT courses are a separate pool | ✅ `CBTCourse.course` FK links the pools; tutor access = tutor of linked general course (email match) or name/slug match; **a tutor cannot touch another tutor's course**; superadmin/staff with `view_questionbank` see all |
| Permissions model: manager > lecturer (own courses) > class tutor (own+shared banks) | Studio perm `academics.view_questionbank` only | ✅ Three tiers adapted: superadmin/staff-perm (all) → course tutor (own courses only) → everyone else (403) |

## NAMETS-only extras kept

- Anonymous practice flow (no account needed) — EE-Hub requires sign-in.
- Per-question timing mode + tab-switch warning (EE-Hub has strikes/auto-submit; NAMETS keeps warn + monitor visibility).
- Glass design standard applied to all new tutor/monitor UI.

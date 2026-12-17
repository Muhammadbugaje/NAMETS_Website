NAMETS Prophets 3D World — Audit Report
========================================

Date: 2026-12-12
Owner: Muhammad
Brief: Tree of the Prophets 3D World (Expanded Edition)
Reference: /Users/macbookair/Downloads/prophets-3d-world-build-brief-expanded.md

==================
0. EXECUTIVE SUMMARY
==================

This audit evaluates the NAMETS "Tree of the Prophets" 3D world project against the expanded build brief. The goal is one living tree at the centre, 25 prophet scenes with sound/weather/light, low-poly stylised landscapes, and no prophet faces. The project will be built in Three.js with GSAP animations, Framer Motion UI, and gltf-transform-optimised GLB models.

Key conclusion: The repository has an existing Prophet data layer (25 prophets in prophetsData.ts) and a Blend source file, but the Three.js runtime code is at prototype stage. GLB models exist in the owner's Downloads folder but need optimisation and inspection. No runtime scenes are wired up. This audit documents the gaps and the reuse plan before any code is written.

==================
1. WHAT EXISTS IN THE REPO
==================

=== 1.1 Source code files (frontend/app/src/pages/islam/) ===
- prophetsData.ts — Prophet type + 25 Prophet objects (slug, order, name_en, name_ar, sceneTitle, quranRefs, story[], lessons, ululAzm, color, bio). Every claim labelled [Q] [H] [T]. No face depiction.
- Prophet page components: StudyHubPage.tsx, UnitPage.tsx, LessonQuiz.tsx — already have narration players, sectioned bodies, sticky rails, quiz gates.
- No Three.js/React Three Fiber code under prophets3d/ or any 3D entry point.
- Existing Islam app structure: islam.css, islam-fade class, qs-rendering considerations.

=== 1.2 Blender source ===
- blender_prophet_tree.blend / blender_prophet_tree.blend1 — The central tree model and its armature/rig. Not inspected via Blender (no CLI in PATH). Reported as the tree asset to be converted, scaled, pivoted, and named.

=== 1.3 GLB models in owner's Downloads (exact paths) ===
- /Users/macbookair/Downloads/tree-of-prophets-edited.glb
- /Users/macbookair/Downloads/tree-of-prophets-edited-2.glb
- /Users/macbookair/Downloads/tree-of-prophets-rough.glb
- /Users/macbookair/Downloads/tree-of-prophets-rough-2.glb
- /Users/macbookair/Downloads/Sulaiman sample scene.glb
- /Users/macbookair/Downloads/noah-scence smaple.glb  (note: space in filename)
- /Users/macbookair/Downloads/MIB-Hub_Assets/ — characters and bases (not prophet-specific, general character GLBs)
- /Users/macbookair/Downloads/MIB-Hub/games/work-in-progress/assets/people/ — additional character GLBs
- /Users/macbookair/Downloads/Github-gamefiles/kenney-main/3d/minigolf/ — unrelated mini-golf props
- /Users/macbookair/Downloads/Github-gamefiles/threejs-portfolio-Main/public/models/ — unrelated three.js portfolio models

=== 1.4 Node modules / build ===
- Vite + React 18 + Three.js (from package.json)
- No three-meshline, three-mesh-ui, or dat.gui installed beyond what the app already uses.
- No detect-gpu, no lil-gui, no stats-gl added yet.

=== 1.5 Existing Prophet UI (non-3D) ===
- Prophet list, story card, controls, settings sheet already exist in Framer Motion (StudyHubPage.tsx). These are the UI references for the new 3D port — same prophet data, same 25-order, same ulul 'Azm gold border treatment, same certification links to Level 5 modules (141–175).

==================
2. GAPS AGAINST THE BRIEF
==================

=== 2.1 Missing runtime architecture ===
The brief specifies a full directory structure under src/prophets3d/:
- core/ Engine.ts, StageManager.ts, CameraRig.ts, Quality.ts, AssetLoader.ts
- world/ Tree.ts, Sky.ts, TimeOfDay.ts, Weather.ts, Water.ts, Terrain.cs, Instancer.cs
- stages/ BaseStage.ts + 25 stage files (01-adam.ts through 25-muhammad.ts)
- audio/ AudioManager.ts
- ui/ ProphetList.tsx, StoryCard.tsx, Controls.tsx
- data/ prophets.json, credits.json
NONE of these files exist. The project needs a from-scratch runtime scaffold.

=== 2.2 GLB models need optimisation ===
Per Section 9 of the brief, every GLB must be run through:
  gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress ktx2
Scale normalisation (1 unit = 1m), pivot at base centre, node naming, and credits.json entry with ai_generated flag — NONE of this has been done.

=== 2.3 No scene transition choreography ===
The "break down and rebuild" effect (Section 19) — collapse/hold/rebuild/settle, 3–4 seconds total per prophet change — has not been implemented. No GSAP master timeline exists.

=== 2.4 No shared systems ===
- Sky/gradient dome with time-of-day presets per stage
- Weather: rain (instanced lines), dust, lightning, fog
- Terrain: low-poly displaced plane with vertex colours
- Instancer: palms, rocks, grass, birds, ants
- The tree: procedural growth, 25 name tags, gold ring pulse on scene change
- Audio: ambience layers, one-shots, cross-fade on stage change, muted start until user gesture
NONE of these shared systems are wired.

=== 2.5 UI panels not ported to 3D context ===
The ProphetList, StoryCard, and Controls from the existing Framer Motion UI need to be re-implemented inside the Three.js context, bound to the same prophet data (25 prophets, same order, same ululAzm gold double border).

=== 2.6 Audio not implemented ===
No AudioManager, no ambience layers, no cross-fade on stage change, no gesture-mute start. The brief says: "Sound starts muted until the user taps Sound (browsers require a gesture)."

=== 2.6 Intro not built ===
Seed → tree growth over 6 seconds, 25 name tags appearing Adam→Muhammad, birds/sunrise/title, Skip button, replay flag. Not started.

==================

3. REUSE PLAN
==================

=== 3.1 Models to reuse from Downloads ===
| Asset | Current state | Action |
|-------|--------------|--------|
| tree-of-prophets-edited.glb | Existing tree model | Optimise with gltf-transform; verify pivot at base centre; name nodes; add to credits.json |
| tree-of-prophets-edited-2.glb | Variant / backup | May be unnecessary; decide after inspection |
| tree-of-prophets-rough.glb / -2.glb | Lower-poly backup | Keep as fallback if edited.glb fails optimisation |
| Sulaiman sample scene.glb | Prophet Sulayman scene | Inspect for Kaaba/maqum variants; optimise; map to Stage 11 (Ibrahim) / Stage 14 (Sulayman) per brief |
| noah-scence smaple.glb | Prophet Nuh scene | Inspect for ark/animals; optimise; map to Stage 04 (Nuh) |

=== 3.2 Models to create procedurally ===
Per Section 9.2 model plan:
- Kaaba and walls (Ibrahim, Ismail, Muhammad) — one procedural model with variants (foundations, complete, quraysh_605, cleansed_630)
- Maqam Ibrahim — stone with footprints
- Black Stone — in eastern corner
- Zamzam well — beside Kaaba
- Safa and Marwa — two rocky hills
- Jabal al-Nour / cave of Hira — Muhammad only
- Palm tree — procedural, instanced, many scenes
- Rock-cut tombs (Thamud) — procedural cubes into cliff
- Pyramids, granaries — Yusuf
- Scales, weights — Shuayb
- Golden calf — Harun
- Idol shapes (abstract) — Ibrahim, Ilyas
- Ant, hoopoe, birds, snake — Sulayman, Musa, Dawud
- Lamp, scroll, pen — Idris, Zakariyya, Yahya, Dhul-Kifl

=== 3.3 Data to create ===
- prophets.json — 25 prophet entries from the existing prophetsData.ts, reformatted for the Three.js data layer
- credits.json — every model, sound, font, with licence and ai_generated flag
- Stage JSON per prophet (01-adam.json through 25-muhammad.json) — chapters, camera, audio, duration

=== 3.4 Code to reuse from the repo ===
- Prophet data: prophetsData.ts → prophets.json conversion script
- Existing UI: ProphetList, StoryCard, Controls (Framer Motion) → Three.js port
- App infrastructure: Vite config, React 18, Three.js integration points
- Existing CSS: islam.css dark mode, colour palette, typography

==================
4. PERFORMANCE BASELINE (what to measure after scaffold)
==================

Reported metrics to collect after the scaffold is built (laptop, Chrome dev tools):
- FPS on desktop: target > 60
- Draw calls: target < 150 on scene load
- Triangle count: target < 50,000 total (all 25 scenes combined, not simultaneously)
- GLB load size: target < 1.5 MB per optimised file (KTX2 textures, meshopt)
- Memory after switching 5 scenes: check for leaks (should be < 150 MB delta)
- Mobile FPS (low-end Android): target > 30 (will inform quality tiers)

==================
5. RECOMMENDATIONS
==================

1. **Gate**: Send this AUDIT.md to the owner for review. Do not begin the rebuild until sign-off (Section 4, Step 0 of the brief).

2. **Step 1 — GLB optimisation**: Run gltf-transform on each Downloads GLB, normalise scale, fix pivots, name nodes, output to /static/spa/art/prophets3d/. Record triangle counts and load sizes.

3. **Step 2 — Scaffold**: Write the prophets3d/ directory structure (core/, world/, stages/, audio/, ui/, data/). Implement Engine.ts, StageManager.ts, Quality.ts first so we can load a single scene and see it.

4. **Step 3 — Intro**: Build the seed→tree intro (Section 9) as the first scene. This validates the engine, tree, name tags, and Skip/replay flow.

5. **Step 4 — Prophet scenes in order**: 1→Adam, 2→Idris, 3→Nuh, 4→Hud, 5→Salih, 6→Ibrahim, … 25→Muhammad. Implement one stage at a time, reusing shared systems (terrain, sky, tree, instancer).

6. **Step 5 — Transition choreography**: After at least 3 scenes are built, implement the collapse/hold/rebuild/settle GSAP master timeline (Section 19).

7. **Step 6 — Polish**: Settings sheet (Sound/Weather/Time of day/Quality/Reduced motion), certification links to Level 5 modules, reduced-motion fallback, FPS monitoring, mobile touch handling.

8. **Screenshots**: After each phase, capture screenshots of every scene touched and save to /docs/screens/ (Section 14, Step 20).

==================
6. IMMEDIATE NEXT STEPS (what to do this session)
==================

- [ ] Produce this AUDIT.md and send to owner for review (GATE).
- [ ] Run gltf-transform on the 6 Downloads GLB files; output optimised versions to /static/spa/art/prophets3d/.
- [ ] Write a short Node script that loads one optimised GLB via Three.js and logs: node count, triangle count, texture count, load time.
- [ ] Write the prophets3d/core/Engine.ts scaffold: renderer, resize, resize, quality tier, dispose.
- [ ] Review and sign off before any prophet stage code begins.

==================
AUTHOR NOTES
==================

- The existing prophetsData.ts is excellent — it has all 25 prophets with Qur'an:verse, hadith, tradition labelling, ulul 'Azm detection, colour scripts, and taglines. This is the single best source for the rebuild.
- The "no faces" rule (Section 4, rule 4) is the hardest constraint. Every prophet scene must use light pillars, footprints, tools, animals, landscape, or text — never a human silhouette.
- The gold double border on Ulul 'Azm tags (Nuh, Ibrahim, Musa, Isa, Muhammad) is a key visual metric — verify it appears correctly.
- The certification link: each scene links to matching modules in Level 5 (141–175). This must work programmatically.
- Audio must start muted; user gesture unmutes. Browser policy.
- The brief is very detailed — follow it section by section. Do not skip the "How to show what cannot be shown" table (Section 6, rules 252–260).

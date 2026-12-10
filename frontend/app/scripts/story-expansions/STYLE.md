# NAMETS Prophet Story — Deep-Dive Chapter Style Guide

You are writing additional chapters for the NAMETS "Stories of the Prophets" experience.
The existing base chapters are a concise spine. Your chapters are the **second act**: deeper,
slower, more human, more atmospheric, and richer in context. They must feel like a premium
audiodrama / documentary narration, not a Wikipedia summary.

## Output contract

Write **valid JSON only** to the path given in your task. No markdown fences, no commentary.

```json
{
  "slug": "adam",
  "part": 1,
  "chapters": [
    {
      "title": "The Announcement in the Highest Assembly",
      "summary": "One sentence that sets up the chapter.",
      "scene": "garden",
      "ambience": "garden",
      "paragraphs": [
        "Paragraph one…",
        "Paragraph two…"
      ],
      "quranRefs": ["2:30", "2:31"],
      "sourceNote": "Qur'an 2:30–33; Ibn Kathir, Qisas al-Anbiya [T]."
    }
  ]
}
```

- `scene` must be one of: `garden, stars, flood, dunes, mountain, fire, night, spring, well,
  healing, scales, sea, mount, birds, palace, sunrise, palms, deepsea, lamp, purity,
  claybirds, hira`.
- `ambience` must be one of: `rain, sea, fire, desert, wind, night, cave, water, garden,
  courtyard, dawn, deepsea`.
- `paragraphs`: 8–16 paragraphs per chapter. Each paragraph 45–110 words. Total chapter
  length **800–1,100 words**. This matters: the narration is timed by word count.
- Use double quotes; escape internal quotes. No trailing commas. Validate with
  `python3 -m json.tool <file>` before finishing.

## Voice and craft

- Literary past tense, intimate third person. Short, clean sentences mixed with longer
  sensory ones. Read it aloud in your head — it is narration.
- Build each chapter as a scene: place, time of day, weather, sound, one concrete object,
  a human gesture, a moment of tension, a turn, a quiet landing.
- Give minor figures names only when the tradition names them. Otherwise use "a elder",
  "his cousin", "the women of the household".
- Dialogue is powerful. Use it sparingly. If a line is from the Qur'an, quote it exactly
  and cite it inline like `[Q 11:42]`. If it is from tradition, attribute it in the prose
  ("it is reported that…") and add `[T]`. Never invent a Qur'anic verse or a hadith.
- End chapters on a turn, a question, or an image — not a summary.
- Do not use modern slang. Avoid purple prose and clichés ("little did they know", "the
  air was thick with tension"). Prefer precise, fresh images.
- No depictions of prophets: never describe a prophet's face, body, clothing in detail, or
  physical appearance. Show the scene through other people, light, objects, weather,
  landscapes and sound. The same rule applies to angels: describe light, presence, wind,
  voices — not forms.
- Respect the Sunni baseline of the existing content. Avoid sectarian arguments, graphic
  violence, and speculative cosmology. Where scholars differ, say so gently in a
  `sourceNote` and keep the narration on the agreed outline.
- Do not contradict the Qur'an. Do not add miracles that are not in the Qur'an or a
  well-known authentic hadith; if a traditional detail is beautiful but weak, label it [T].
- Include the emotional and domestic texture: meals, doors, dust, water, children,
  animals, work, waiting, grief, friendship. The user specifically asked for "every tiny
  detail", not only the famous event.
- Each chapter should stand alone but flow into the next. The set should have a shape:
  opening, deepening, crisis, aftermath, legacy.

## Research

Read the existing base chapters first:
`/Users/macbookair/Desktop/Web/NAMETS_Web/namets website/frontend/app/public/content/prophets/<slug>.json`

Then use:
- `/Users/macbookair/Downloads/islam notes/Islam Foundations Research Guide (Part 1).md`
  (the prophet's section, source-labelling rules, and the story template)
- `/tmp/nadwi.txt` — Sayyid Abul Hasan Ali Nadwi, *Stories of the Prophets* (183 pp.)
- `/tmp/assadi.txt` — al-Sa'di, *The Beacons of Brightness* (183 pp.)
- `/tmp/lings.txt` — Martin Lings, *Muhammad: His Life Based on the Earliest Sources*
  (Muhammad only; 362 pp.)
- The PDFs in `/Users/macbookair/Downloads/islam notes/` if you need to check a passage.
- The Qur'an references in the base JSON and the guide.

Do not copy long passages from these books. Read for facts and atmosphere, then write
original prose. Short Qur'anic quotations are fine with citations.

## What not to do

- Do not edit any file except your assigned JSON output.
- Do not repeat the base chapters' exact sentences.
- Do not write a summary of the whole life; write the assigned scenes.
- Do not mention "the reader", "dear friend", or the NAMETS platform inside the story.
- Do not add a table of contents or metadata outside the JSON contract.

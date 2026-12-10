import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const SRC = '/Users/macbookair/Downloads/github files/islamic-prophets-stories-main/src/data/stories'
const OUT = '/Users/macbookair/Desktop/Web/NAMETS_Web/namets website/frontend/app/public/content/prophets'
const MANIFEST = '/Users/macbookair/Desktop/Web/NAMETS_Web/namets website/frontend/app/src/pages/islam/storyManifest.ts'
const DATA_TS = '/Users/macbookair/Desktop/Web/NAMETS_Web/namets website/frontend/app/src/pages/islam/prophetsData.ts'
const slugOrder = [
  'adam','idris','nuh','hud','salih','ibrahim','lut','ismail','ishaq','yaqub','yusuf','ayyub',
  'shuayb','musa','harun','dhul-kifl','dawud','sulayman','ilyas','al-yasa','yunus','zakariya','yahya','isa','muhammad',
]
fs.mkdirSync(OUT, { recursive: true })
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true })

const load = (lang) => {
  const lines = slugOrder.map((s) => `import ${s.replace(/-/g, '_')} from '${SRC}/${s}/chapters.${lang}.ts';`)
  const entry = `${lines.join('\n')}\nexport default {${slugOrder.map((s) => `${JSON.stringify(s)}: ${s.replace(/-/g, '_')}`).join(',')}};`
  const f = `/tmp/stories-${lang}.ts`
  fs.writeFileSync(f, entry)
  execFileSync('npx', ['--yes', 'esbuild', f, '--bundle', '--format=esm', `--outfile=/tmp/stories-${lang}.mjs`], { stdio: 'ignore' })
  return import(`/tmp/stories-${lang}.mjs?t=${Date.now()}`)
}
const loadMeta = () => {
  fs.writeFileSync('/tmp/meta-entry.ts', `export { PROPHETS } from '${DATA_TS}';`)
  execFileSync('npx', ['--yes', 'esbuild', '/tmp/meta-entry.ts', '--bundle', '--format=esm', '--outfile=/tmp/meta.mjs'], { stdio: 'ignore' })
  return import(`/tmp/meta.mjs?t=${Date.now()}`)
}

const enAll = await load('en')
const arAll = await load('ar')
const { PROPHETS } = await loadMeta()

const sceneRules = [
  ['flood', 7, /\b(ark|flood|deluge|rain|storm|drowned|judi|waves?)\b/i],
  ['whale', 6, /\b(whale|fish|belly of the|ocean floor)\b/i],
  ['deepsea', 5, /\b(ocean|deep sea|underwater|depths?)\b/i],
  ['sea', 6, /\b(sea|parted|split|corridor of water|pharaoh.*drown|drowned.*pharaoh)\b/i],
  ['fire', 8, /\b(fire|flame|furnace|blazing|embers?|burn(ed|ing|s)?)\b/i],
  ['garden', 7, /\b(garden|paradise|jannah|eden|flowers?|fruit trees?|river|stream)\b/i],
  ['well', 8, /\b(well|pit|cistern|bucket|rope)\b/i],
  ['spring', 6, /\b(spring|zamzam|fountain|water gush|hajar ran|safa|marwah)\b/i],
  ['hira', 9, /\b(hira|cave of hira|first revelation|read in the name)\b/i],
  ['healing', 7, /\b(healed|healing|illness|disease|patience.*body|restored.*health)\b/i],
  ['scales', 6, /\b(scales|balance|justice|judg(e|ment)|measure)\b/i],
  ['palace', 7, /\b(palace|king|kingdom|throne|court|temple|egypt|storehouse|governor)\b/i],
  ['birds', 5, /\b(birds?|hoopoe|wings|flight|fly|flew)\b/i],
  ['dunes', 6, /\b(desert|dune|sand|wind|towers?|ad\b|thamud|caravan)\b/i],
  ['mount', 5, /\b(mountain|sinai|tur|cliff|rock|valley)\b/i],
  ['mountain', 4, /\b(mountain|hill|highland|cave)\b/i],
  ['stars', 6, /\b(stars?|night sky|dream|vision|constellation|moon)\b/i],
  ['sunrise', 5, /\b(dawn|sunrise|morning light|first light|daybreak)\b/i],
]
const fallback = ['garden','stars','flood','dunes','mountain','fire','night','spring','well','healing','palace','sea','mount','birds','sunrise','palms','deepsea','lamp','purity','claybirds','hira']
const imageFor = (scene) => {
  const map = { whale: 'deepsea', mount: 'mount', hira: 'hira', fire: 'fire', claybirds: 'claybirds', purity: 'purity', lamp: 'lamp', palms: 'palms', generic: 'mountain' }
  return `/art/photos/${map[scene] || scene}.jpg`
}
const ambienceFor = (scene) => ({
  garden: 'garden', flood: 'rain', sea: 'sea', deepsea: 'deepsea', whale: 'deepsea',
  fire: 'fire', dunes: 'desert', desert: 'desert', mountain: 'wind', mount: 'wind',
  stars: 'night', night: 'night', hira: 'cave', cave: 'cave', spring: 'water', well: 'water',
  healing: 'garden', scales: 'wind', palace: 'courtyard', birds: 'garden', sunrise: 'dawn',
  palms: 'garden', lamp: 'cave', purity: 'dawn', claybirds: 'garden',
}[scene] || 'wind')
const sceneFor = (ch, i, order) => {
  const hay = `${ch.title || ''} ${ch.summary || ''} ${(ch.paragraphs || []).slice(0, 3).map((p) => p.text || '').join(' ')}`
  let best = null, bestScore = 0
  for (const [scene, weight, re] of sceneRules) {
    const matches = (hay.match(re) || []).length
    const score = matches * weight
    if (score > bestScore) { best = scene; bestScore = score }
  }
  if (!best) best = fallback[(order + i) % fallback.length]
  if (best === 'whale') best = 'deepsea'
  return best
}
const words = (s) => (s || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
const minutesFor = (chapters) => {
  const w = chapters.reduce((n, c) => n + (c.paragraphs || []).reduce((m, p) => m + words(p.text), 0), 0)
  return Math.max(1, Math.round(w / 145))
}
const clean = (s) => (s || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim()

const manifest = {}
for (const p of PROPHETS) {
  const srcSlug = ({ alyasa: 'al-yasa', zakariyya: 'zakariya' })[p.slug] || p.slug
  const en = enAll.default[srcSlug]
  const ar = arAll.default[srcSlug] || []
  if (!en) { console.warn('MISSING', p.slug); continue }
  const chapters = en.map((ch, i) => {
    const arCh = ar[i]
    const scene = sceneFor(ch, i, p.order)
    const paragraphs = (ch.paragraphs || []).map((para, j) => {
      const arText = arCh?.paragraphs?.[j]?.text || ''
      const text = clean(para.text)
      const qref = text.match(/(?:Qur['’]?an|Q)\s*(\d{1,3}:\d{1,3}(?:[-,]\d{1,3})?)/i)?.[1]
        || text.match(/\[Q\s*([^\]]+)\]/)?.[1] || ''
      return { en: text, ar: clean(arText), ...(qref ? { ref: qref } : {}) }
    }).filter((x) => x.en)
    return {
      id: ch.id || `${p.slug}-ch-${i + 1}`,
      title: clean(ch.title),
      titleAr: clean(arCh?.title || ''),
      summary: clean(ch.summary),
      summaryAr: '',
      scene,
      ambience: ambienceFor(scene),
      image: imageFor(scene),
      paragraphs,
      words: paragraphs.reduce((n, x) => n + words(x.en), 0),
      minutes: Math.max(1, Math.round(paragraphs.reduce((n, x) => n + words(x.en), 0) / 145)),
    }
  })
  // Authored deep-dive chapters (scripts/story-expansions). Appended after the
  // base chapters and marked `extra` so the UI can introduce them as a second act.
  const expDir = '/Users/macbookair/Desktop/Web/NAMETS_Web/namets website/frontend/app/scripts/story-expansions'
  for (const part of fs.existsSync(expDir) ? fs.readdirSync(expDir).filter((f) => f.startsWith(p.slug + '-part') && f.endsWith('.json')).sort() : []) {
    try {
      const exp = JSON.parse(fs.readFileSync(path.join(expDir, part), 'utf8'))
      for (const ch of exp.chapters || []) {
        const scene = ch.scene || 'mountain'
        const paragraphs = (ch.paragraphs || []).map((text) => ({ en: clean(String(text)), ar: '' })).filter((x) => x.en)
        if (!paragraphs.length) continue
        chapters.push({
          id: `${p.slug}-extra-${chapters.length + 1}`,
          title: clean(ch.title), titleAr: '',
          summary: clean(ch.summary || ''),
          summaryAr: '',
          scene, ambience: ch.ambience || ambienceFor(scene), image: imageFor(scene),
          paragraphs,
          words: paragraphs.reduce((n, x) => n + words(x.en), 0),
          minutes: Math.max(1, Math.round(paragraphs.reduce((n, x) => n + words(x.en), 0) / 145)),
          extra: true,
          quranRefs: ch.quranRefs || [],
          sourceNote: clean(ch.sourceNote || ''),
        })
      }
    } catch (e) { console.warn('expansion failed', part, e.message) }
  }
  const totalWords = chapters.reduce((n, c) => n + c.words, 0)
  const totalMinutes = Math.max(1, Math.round(totalWords / 145))
  const coverMap = { adam:'garden', idris:'stars', nuh:'flood', hud:'dunes', salih:'mountain', ibrahim:'fire', lut:'night', ismail:'spring', ishaq:'stars', yaqub:'night', yusuf:'well', ayyub:'healing', shuayb:'spring', musa:'sea', harun:'mountain', 'dhul-kifl':'dunes', dawud:'mountain', sulayman:'palace', ilyas:'mountain', alyasa:'garden', yunus:'deepsea', zakariyya:'lamp', yahya:'purity', isa:'healing', muhammad:'hira' }
  const coverScene = coverMap[p.slug] || chapters[0]?.scene || 'mountain'
  const data = {
    slug: p.slug, order: p.order, nameEn: p.name_en, nameAr: p.name_ar, biblical: p.biblical || '',
    meaning: p.meaning, relation: p.relation, tagline: p.tagline, sceneTitle: p.sceneTitle,
    quranRefs: p.quranRefs, people: p.people, period: p.period, ululAzm: !!p.ululAzm,
    color: p.color, bio: p.bio, lessons: p.lessons, ageNote: p.ageNote,
    cover: imageFor(coverScene), coverScene, totalWords, totalMinutes, chapters,
    sources: [
      'Qur’an — verses cited inline with [Q].',
      'Classical tradition — Ibn Kathir, Qisas al-Anbiya; al-Tabari; al-Tha‘labi [T].',
      'Hadith — Sahih al-Bukhari and Sahih Muslim where marked [H].',
    ],
  }
  fs.writeFileSync(path.join(OUT, `${p.slug}.json`), JSON.stringify(data))
  manifest[p.slug] = {
    order: p.order, nameEn: p.name_en, nameAr: p.name_ar, cover: data.cover,
    chapters: chapters.map((c) => ({ title: c.title, minutes: c.minutes, scene: c.scene })),
    totalMinutes, totalWords,
  }
  console.log(p.slug, chapters.length, 'ch', totalWords, 'words', totalMinutes, 'min')
}

const ts = `// Generated by scripts/build-prophet-stories.mjs — do not edit by hand.\nexport interface StoryChapterMeta { title: string; minutes: number; scene: string }\nexport interface StoryMeta { order: number; nameEn: string; nameAr: string; cover: string; chapters: StoryChapterMeta[]; totalMinutes: number; totalWords: number }\nexport const STORY_MANIFEST: Record<string, StoryMeta> = ${JSON.stringify(manifest, null, 2)}\nexport function storyMeta(slug: string): StoryMeta | undefined { return STORY_MANIFEST[slug] }\n`
fs.writeFileSync(MANIFEST, ts)
console.log('wrote', MANIFEST)

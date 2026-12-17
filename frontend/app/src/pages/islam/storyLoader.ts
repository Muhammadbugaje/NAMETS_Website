/**
 * Story loader + reading progress for the new Prophets experience.
 *
 * Long stories live as static JSON under /content/prophets/<slug>.json and are
 * fetched lazily (never bundled), then kept in memory for the session and in the
 * browser HTTP cache across visits. Chapter art is served from /art/photos with
 * a dev/production-aware URL helper.
 */
import { STORY_MANIFEST, storyMeta, type StoryMeta } from './storyManifest'
import type { SceneKind } from './prophetsData'

export type { StoryMeta }

export interface StoryParagraph {
  en: string
  ar?: string
  ref?: string
}

export interface StoryChapter {
  id: string
  title: string
  titleAr?: string
  summary: string
  summaryAr?: string
  scene: SceneKind
  ambience: string
  image: string
  paragraphs: StoryParagraph[]
  words: number
  minutes: number
  extra?: boolean
  quranRefs?: string[]
  sourceNote?: string
}

export interface ProphetStory {
  slug: string
  order: number
  nameEn: string
  nameAr: string
  biblical?: string
  meaning: string
  relation: string
  tagline: string
  sceneTitle: string
  quranRefs: string[]
  people: string
  period: string
  ululAzm?: boolean
  color: string
  bio: string
  lessons: string[]
  ageNote: string
  cover: string
  coverScene: SceneKind
  totalWords: number
  totalMinutes: number
  chapters: StoryChapter[]
  sources: string[]
}

/* ------------------------------------------------------------ asset paths */
/** Production builds sit under /static/spa/, dev serves public/ at the root. */
export function assetUrl(path: string): string {
  if (!path) return path
  if (/^(https?:|data:|blob:)/.test(path)) return path
  const clean = path.replace(/^\//, '')
  return import.meta.env.DEV ? `/${clean}` : `${import.meta.env.BASE_URL}${clean}`
}

/* ---------------------------------------------------------------- loading */
const memory = new Map<string, ProphetStory>()
const inFlight = new Map<string, Promise<ProphetStory>>()

export function cachedStory(slug: string): ProphetStory | undefined {
  return memory.get(slug)
}

export async function loadStory(slug: string): Promise<ProphetStory> {
  const cached = memory.get(slug)
  if (cached) return cached
  const pending = inFlight.get(slug)
  if (pending) return pending
  const url = `${assetUrl(`content/prophets/${slug}.json`)}`
  const promise = fetch(url, { cache: 'force-cache' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Story unavailable (${res.status})`)
      const data = (await res.json()) as ProphetStory
      memory.set(slug, data)
      return data
    })
    .finally(() => inFlight.delete(slug))
  inFlight.set(slug, promise)
  return promise
}

/** Prefetch quietly when a prophet card is hovered/focused. */
export function prefetchStory(slug: string): void {
  if (memory.has(slug)) return
  const url = assetUrl(`content/prophets/${slug}.json`)
  const link = document.createElement('link')
  link.rel = 'prefetch'
  link.href = url
  link.as = 'fetch'
  link.crossOrigin = 'anonymous'
  document.head.appendChild(link)
}

/* -------------------------------------------------------------- progress */
export interface StoryProgress {
  chapter: number
  paragraph: number
  updatedAt: number
  /** Highest chapter index fully heard. */
  completed: number
  /** Exact narration checkpoint inside the paragraph. */
  chunk?: number
  /** Seconds into the current chunk (mid-word resume). */
  offset?: number
  /** Fraction of the current chunk already heard (0–1). */
  chunkRatio?: number
  /** Character offset inside the paragraph — survives voice changes. */
  charOffset?: number
  /** Overall paragraph progress 0–1, for visual restore. */
  ratio?: number
}

const KEY = (slug: string) => `namets:prophet:progress:${slug}`

export function loadProgress(slug: string): StoryProgress | null {
  try {
    const raw = localStorage.getItem(KEY(slug))
    if (!raw) return null
    const p = JSON.parse(raw) as StoryProgress
    if (typeof p.chapter !== 'number' || typeof p.paragraph !== 'number') return null
    return p
  } catch {
    return null
  }
}

export function saveProgress(
  slug: string,
  chapter: number,
  paragraph: number,
  completed = 0,
  exact?: { chunk?: number; offset?: number; chunkRatio?: number; charOffset?: number; ratio?: number },
): StoryProgress {
  const prev = loadProgress(slug)
  const next: StoryProgress = {
    chapter,
    paragraph,
    updatedAt: Date.now(),
    completed: Math.max(prev?.completed ?? 0, completed),
    chunk: Math.max(0, Math.floor(exact?.chunk ?? 0)),
    offset: Math.max(0, Number(exact?.offset) || 0),
    chunkRatio: Math.max(0, Math.min(1, Number(exact?.chunkRatio) || 0)),
    charOffset: Math.max(0, Math.floor(exact?.charOffset ?? 0)),
    ratio: Math.max(0, Math.min(1, Number(exact?.ratio) || 0)),
  }
  try { localStorage.setItem(KEY(slug), JSON.stringify(next)) } catch { /* storage full/blocked */ }
  return next
}

export function markChapterDone(slug: string, chapter: number): StoryProgress {
  const prev = loadProgress(slug)
  const ch = Math.max(0, Math.floor(chapter))
  if (!prev) {
    return saveProgress(slug, ch, 0, ch)
  }
  const next: StoryProgress = {
    ...prev,
    updatedAt: Date.now(),
    completed: Math.max(prev.completed ?? 0, ch),
  }
  try { localStorage.setItem(KEY(slug), JSON.stringify(next)) } catch { /* storage full/blocked */ }
  return next
}

export interface ContinueEntry {
  slug: string
  chapter: number
  paragraph: number
  percent: number
  updatedAt: number
  totalMinutes: number
  chapterTitle: string
}

/** The most recently touched story, if any. Synchronous manifest-level scan. */
export function latestProgress(): ContinueEntry | null {
  let best: ContinueEntry | null = null
  for (const slug of Object.keys(STORY_MANIFEST)) {
    const p = loadProgress(slug)
    if (!p) continue
    const meta = storyMeta(slug)
    if (!meta) continue
    let before = 0
    for (let i = 0; i < p.chapter && i < meta.chapters.length; i++) before += meta.chapters[i].minutes
    const ch = meta.chapters[Math.min(p.chapter, meta.chapters.length - 1)]
    const within = 0
    const percent = Math.min(100, ((before + within) / Math.max(1, meta.totalMinutes)) * 100)
    if (!best || p.updatedAt > best.updatedAt) {
      best = {
        slug,
        chapter: p.chapter,
        paragraph: p.paragraph,
        percent,
        updatedAt: p.updatedAt,
        totalMinutes: meta.totalMinutes,
        chapterTitle: ch ? ch.title : '',
      }
    }
  }
  return best
}

export function storyFinished(slug: string): boolean {
  return (loadProgress(slug)?.completed ?? -1) >= (storyMeta(slug)?.chapters.length ?? Infinity) - 1
}

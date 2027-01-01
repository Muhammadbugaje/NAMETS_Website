/** The opening animation of the home page: which one plays, how fast and how often. */
export type Scene = 'night' | 'dawn' | 'lanterns' | 'pattern'
export type When = 'always' | 'daily' | 'never'
export interface OpeningPrefs { scene?: Scene | 'mix'; speed?: number; when?: When }

export const SCENES: { value: Scene | 'mix'; label: string; hint: string }[] = [
  { value: 'mix', label: 'A different one each time', hint: 'All four, in turn' },
  { value: 'night', label: 'The Kaaba at night', hint: '3D, under the stars' },
  { value: 'dawn', label: 'The Kaaba at dawn', hint: '3D, as the sky warms' },
  { value: 'lanterns', label: 'Lanterns', hint: 'Rising over the minarets' },
  { value: 'pattern', label: 'Gold star pattern', hint: 'Drawn line by line' },
]
const ALL: Scene[] = ['night', 'dawn', 'lanterns', 'pattern']
const KEY = 'namets.opening', TURN = 'namets.opening.turn', LAST = 'namets.opening.last'
const today = () => new Date().toDateString()

export function openingPrefs(): OpeningPrefs {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} }
}
export function saveOpeningPrefs(next: OpeningPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private window */ }
}

/** Older site settings called the two first styles "cube" and "sweep". */
export function asScene(style: unknown): Scene | 'mix' {
  if (style === 'sweep') return 'dawn'
  return ALL.includes(style as Scene) ? style as Scene : 'mix'
}

/** Whether this visitor wants it now. The page shell asks the same question before any script loads. */
export function openingDue(): boolean {
  const { when } = openingPrefs()
  if (when === 'never') return false
  try { return when !== 'daily' || localStorage.getItem(LAST) !== today() } catch { return true }
}

/** The scene for this visit. The shell has already chosen one, so that its first picture matches. */
export function nextScene(siteStyle: unknown): Scene {
  const chosen = (window as { NAMETS_OPENING?: Scene }).NAMETS_OPENING
  if (chosen && ALL.includes(chosen)) return chosen
  const want = openingPrefs().scene || asScene(siteStyle)
  if (want !== 'mix') return want
  try {
    const n = Number(localStorage.getItem(TURN)) || 0
    localStorage.setItem(TURN, String((n + 1) % ALL.length))
    return ALL[n % ALL.length]
  } catch { return 'night' }
}
export function openingPlayed() {
  try { localStorage.setItem(LAST, today()) } catch { /* private window */ }
}

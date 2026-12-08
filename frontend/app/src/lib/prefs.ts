export type Theme = 'auto' | 'light' | 'dark'
export type Accent = 'emerald' | 'gold' | 'sapphire' | 'teal' | 'violet' | 'rose'
export type Density = 'comfortable' | 'compact' | 'roomy'
export type Motion = 'on' | 'off'
export type Layout = 'rail' | 'wide' | 'compact'

export interface UiPrefs {
  theme: Theme
  accent: Accent
  density: Density
  motion: Motion
  layout: Layout
}

export const DEFAULT_UI: UiPrefs = {
  theme: 'auto',
  accent: 'emerald',
  density: 'comfortable',
  motion: 'on',
  layout: 'rail',
}

export const THEMES: { value: Theme; label: string; hint: string }[] = [
  { value: 'auto', label: 'Auto', hint: 'Follow this device' },
  { value: 'light', label: 'Light', hint: 'Cream and emerald' },
  { value: 'dark', label: 'Dark', hint: 'Night reading' },
]

export const ACCENTS: { value: Accent; label: string }[] = [
  { value: 'emerald', label: 'Emerald' },
  { value: 'gold', label: 'Gold' },
  { value: 'sapphire', label: 'Sapphire' },
  { value: 'teal', label: 'Teal' },
  { value: 'violet', label: 'Violet' },
  { value: 'rose', label: 'Rose' },
]

export const LAYOUTS: { value: Layout; label: string; hint: string }[] = [
  { value: 'rail', label: 'Rail', hint: 'Content + right rail' },
  { value: 'wide', label: 'Wide', hint: 'Full-width content' },
  { value: 'compact', label: 'Compact', hint: 'Denser, focused' },
]

export const DENSITIES: { value: Density; label: string }[] = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
  { value: 'roomy', label: 'Roomy' },
]

function resolvedTheme(theme: Theme): 'light' | 'dark' {
  if (theme !== 'auto') return theme
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function applyUiPrefs(ui: Partial<UiPrefs> | null | undefined) {
  const prefs = { ...DEFAULT_UI, ...(ui || {}) }
  const root = document.documentElement
  const theme = resolvedTheme(prefs.theme)
  root.setAttribute('data-theme', theme)
  root.setAttribute('data-theme-choice', prefs.theme)
  root.setAttribute('data-accent', prefs.accent)
  root.setAttribute('data-density', prefs.density)
  root.setAttribute('data-motion', prefs.motion)
  root.setAttribute('data-layout', prefs.layout || 'rail')
  root.style.colorScheme = theme
  try {
    localStorage.setItem('namets.prefs', JSON.stringify(prefs))
  } catch {
    /* private mode */
  }
}

function localPrefs(): Partial<UiPrefs> | null {
  try {
    const raw = localStorage.getItem('namets.prefs')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function initUiPrefs() {
  applyUiPrefs(localPrefs())
  try {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener?.('change', () => {
      if (document.documentElement.getAttribute('data-theme-choice') === 'auto') {
        applyUiPrefs(localPrefs())
      }
    })
  } catch {
    /* older browser */
  }
}

import { useEffect, useState } from 'react'

/**
 * Quran display preferences hook.
 * Stores user's preferred view mode, font size, and layout.
 */
export function useQuranDisplay() {
  const prefKey = 'namets:quranDisplay'

  const defaultPrefs = {
    viewMode: 'page', // 'page' | 'dual' | 'single' | 'modern'
    fontSize: 'medium', // 'small' | 'medium' | 'large' | 'xlarge'
    layout: 'arabic', // 'arabic' | 'arabic-translit' | 'arabic-translation' | 'translation-only'
    theme: 'auto', // 'auto' | 'light' | 'dark'
    showAyahNumbers: true,
    showTranslation: true,
    showTafsir: false,
  }

  const rawPrefs = localStorage.getItem(prefKey)
  const [prefs, setPrefs] = useState<typeof defaultPrefs>(() => {
    try {
      const parsed = rawPrefs ? JSON.parse(rawPrefs) : {}
      return { ...defaultPrefs, ...parsed }
    } catch {
      return { ...defaultPrefs }
    }
  })

  // Save to localStorage on change
  useEffect(() => {
    localStorage.setItem(prefKey, JSON.stringify(prefs))
  }, [prefs])

  const setPreference = (key: keyof typeof defaultPrefs, value: typeof defaultPrefs[keyof typeof defaultPrefs]) => {
    setPrefs({ ...prefs, [key]: value })
  }

  const toggleViewMode = (mode: typeof defaultPrefs['viewMode']) => setPreference('viewMode', mode)
  const setFontSize = (size: typeof defaultPrefs['fontSize']) => setPreference('fontSize', size)
  const setLayout = (layout: typeof defaultPrefs['layout']) => setPreference('layout', layout)
  const setTheme = (theme: typeof defaultPrefs['theme']) => setPreference('theme', theme)

  return {
    prefs,
    setPreference,
    toggleViewMode,
    setFontSize,
    setLayout,
    setTheme,
    // Computed values
    fontSizeClass: {
      small: 'text-sm',
      medium: 'text-base',
      large: 'text-lg',
      xlarge: 'text-xl',
    }[prefs.fontSize],
    layoutClass: prefs.layout,
  }
}

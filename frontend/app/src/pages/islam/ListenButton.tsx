import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { speakHadith } from '../../lib/hadithAudio'
import { loadNarratorConfig } from './Narrator'

interface Props {
  text: string
  label?: string
  className?: string
}

/** Strip light markdown so the narrator reads prose, not symbols. */
function plain(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_>`|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Compact listen button for study content. Uses the same streamed Aura
 * narration pipeline as the prophet stories, so voices, rate and the Google
 * fallback are identical everywhere.
 */
export default function ListenButton({ text, label = 'Listen', className }: Props) {
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<null | (() => void)>(null)
  const clean = plain(text).slice(0, 12000)

  const stop = () => {
    stopRef.current?.()
    stopRef.current = null
    setPlaying(false)
  }

  useEffect(() => () => { stopRef.current?.() }, [])

  const toggle = () => {
    if (playing) { stop(); return }
    if (!clean) return
    const cfg = loadNarratorConfig()
    setPlaying(true)
    stopRef.current = speakHadith({
      arabic: '',
      english: clean,
      kind: 'en',
      rate: cfg.rate,
      englishVoice: cfg.englishVoice,
      onDone: () => { stopRef.current = null; setPlaying(false) },
      onError: () => { stopRef.current = null; setPlaying(false) },
    })
  }

  return (
    <button
      type="button"
      className={className || 'islam-btn ghost'}
      onClick={toggle}
      aria-pressed={playing}
      title={playing ? 'Stop narration' : 'Read this page aloud'}
    >
      <Icon name={playing ? 'pause' : 'volume'} size={15} />
      {playing ? 'Stop' : label}
    </button>
  )
}

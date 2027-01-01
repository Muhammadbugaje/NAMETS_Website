import { useSearchParams } from 'react-router-dom'
import { BrandLoader } from '../components/NametsLoader'
import { nextScene, asScene } from '../lib/opening'

/** Bare loader, framed by the Exco settings preview (desktop + phone). */
export default function LoaderPreview() {
  const [q] = useSearchParams()
  const speed = Math.min(200, Math.max(50, Number(q.get('speed')) || 100))
  const scene = asScene(q.get('style'))
  return <BrandLoader scene={scene === 'mix' ? nextScene('night') : scene} speed={speed} layer label="Loader preview" />
}

import { useSearchParams } from 'react-router-dom'
import { BrandLoader } from '../components/NametsLoader'

/** Bare loader, framed by the Exco settings preview (desktop + phone). */
export default function LoaderPreview() {
  const [q] = useSearchParams()
  const speed = Math.min(200, Math.max(50, Number(q.get('speed')) || 100))
  return <BrandLoader style={q.get('style') === 'sweep' ? 'sweep' : 'cube'} speed={speed} layer label="Loader preview" />
}

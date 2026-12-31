import type { WorldFeatures } from './Stage'

/** What administration allows, and whether this device can draw the 3D world. */
export async function worldSupport(): Promise<{ features: WorldFeatures; flat: boolean }> {
  let features: WorldFeatures = {}
  try {
    const r = await fetch('/api/v1/islam/prophet-world/settings', { credentials: 'same-origin' })
    if (r.ok) features = await r.json()
  } catch { /* offline: the defaults below are safe */ }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string; saveData?: boolean } }
  const weak = (nav.deviceMemory ?? 4) < 2 || (nav.hardwareConcurrency ?? 4) < 2
  const slow = !!nav.connection?.saveData || /2g$/.test(nav.connection?.effectiveType ?? '')
  let gl = false
  try {
    const test = document.createElement('canvas').getContext('webgl2')
    gl = !!test
    test?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { /* treated as unavailable */ }
  return { features, flat: features['islam.3d'] === false || weak || slow || !gl }
}

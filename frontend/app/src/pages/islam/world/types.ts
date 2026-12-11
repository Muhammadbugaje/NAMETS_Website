/** Public API for the Prophet World engine (2D page ↔ Three.js stage). */
export type WorldScene =
  | 'garden' | 'stars' | 'flood' | 'dunes' | 'mountain' | 'fire' | 'night'
  | 'spring' | 'well' | 'healing' | 'scales' | 'sea' | 'mount' | 'birds'
  | 'palace' | 'sunrise' | 'purity' | 'claybirds' | 'hira' | 'deepsea'
  | 'palms' | 'lamp' | 'generic'

export interface WorldHandle {
  /** Retarget the environment directly by scene preset. */
  setScene(scene: string): void
  /** Retarget the whole world to a prophet (scene, props, water, weather). */
  setProphet(slug: string | undefined): void
  /** Highlight one of the 25 nodes on the tree (-1 clears). */
  setActiveIndex(index: number): void
  /** 0 = noon, 1 = midnight. Drives sun↔moon, sky and stars. */
  setTimeOfDay(t: number): void
  /** Toggle rain / embers / dust / bubbles / fireflies. */
  setWeather(enabled: boolean): void
  /** Ease the camera back to the establishing shot. */
  resetView(): void
  /** Guided shot for one story chapter; user orbit always takes over. */
  chapter(n: number): void
  setQuality(tier: 'low' | 'medium' | 'high'): void
  setReducedMotion(enabled: boolean): void
  setGardenHunt(enabled: boolean): void
  revealHidden(): boolean
  replayIntro(): void
  skipIntro(): void
  dispose(): void
}

export interface WorldOptions {
  scene: string
  prophetSlug?: string
  activeIndex?: number
  onReady?: (handle: WorldHandle) => void
  /** 0–100 while the Blender GLB library loads. */
  onProgress?: (percent: number, label: string) => void
  /** Fired when a prophet node is clicked in the 3D tree. */
  onNodePick?: (index: number) => void
}

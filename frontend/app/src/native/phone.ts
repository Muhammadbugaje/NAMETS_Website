import { isApp } from './bridge'

/** The parts only the phone app needs. They are their own download, so the website never fetches them. */
export let phone: typeof import('./Chrome') | null = null
export async function loadPhone() { if (isApp) phone = await import('./Chrome') }

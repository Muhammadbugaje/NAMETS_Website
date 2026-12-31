/** A placement test in progress, kept on this device until it is finished. */
export interface Question { id: number; text: string; options: string[]; order: number }
export type Scores = Record<number, { correct: number; total: number }>
export interface Run { level: number; asked: number; scores: Scores; seen: number[]; question: Question | null }

export const NEW_RUN: Run = { level: 3, asked: 0, scores: {}, seen: [], question: null }

const storageKey = (userId: string | number) => `namets:placement:${userId}`

export function readRun(userId: string | number): Run | null {
  try {
    return JSON.parse(localStorage.getItem(storageKey(userId)) || 'null') as Run | null
  } catch { return null }
}

export function saveRun(userId: string | number, run: Run | null) {
  try {
    if (run) localStorage.setItem(storageKey(userId), JSON.stringify(run))
    else localStorage.removeItem(storageKey(userId))
  } catch { /* private browsing: the test still works for this visit */ }
}

'use client'

/**
 * Polling that doesn't make every part of the app wake up at the same instant:
 * each feed has its own base interval, every tick gets random jitter, and the
 * whole thing slows down when the person has stopped interacting with the page
 * (SWR already pauses polling while the tab is hidden).
 */
let lastActivity = typeof window === 'undefined' ? 0 : Date.now()

if (typeof window !== 'undefined') {
  const touch = () => {
    lastActivity = Date.now()
  }
  for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
    window.addEventListener(event, touch, { passive: true })
  }
}

export function pollEvery(baseMs: number) {
  return () => {
    const idleMs = Date.now() - lastActivity
    const slowdown = idleMs > 5 * 60_000 ? 6 : idleMs > 60_000 ? 3 : 1
    const jitter = 0.8 + Math.random() * 0.4 // ±20%
    return Math.round(baseMs * slowdown * jitter)
  }
}

/** How often each feed refreshes while someone is actively using the page. */
export const POLL = {
  openChat: 4_000,
  notifications: 15_000,
  comments: 30_000,
  chatList: 20_000,
  discovery: 60_000,
  site: 30_000,
  directory: 45_000,
} as const

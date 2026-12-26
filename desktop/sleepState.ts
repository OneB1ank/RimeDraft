import { useLayoutEffect, useState } from 'react'

const key = 'rimedraft:guide-v1'
const scrollHosts = '.hb-list,.hb-lab-results,[data-rd-rank],.hb-guide .overflow-y-auto'
const values = new Map<string, unknown>()
let restored: Record<string, unknown> | undefined

function snapshot() {
  if (!restored) {
    restored = Object.create(null) as Record<string, unknown>
    try {
      const raw = sessionStorage.getItem(key)
      sessionStorage.removeItem(key)
      if (raw && raw.length <= 8192) {
        const data = JSON.parse(raw)
        if (data && typeof data === 'object' && !Array.isArray(data)) restored = data
      }
    } catch { /* An unavailable session store should never block startup. */ }
  }
  return restored!
}

// Only restore controls owned by the current UI. No settings, player data,
// live picks, API responses or generated recommendations are persisted.
export function useGuideField<T>(name: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const prior = snapshot()[name]
    return prior !== undefined ? prior as T : typeof initial === 'function'
      ? (initial as () => T)() : initial
  })
  useLayoutEffect(() => {
    delete snapshot()[name]
    values.set(name, value)
    return () => { values.delete(name) }
  }, [name, value])
  return [value, setValue] as const
}

export function useGuideSleep(ready: boolean, id: string | null) {
  useLayoutEffect(() => {
    if (!ready || !id || typeof document === 'undefined') return
    const hosts = () => Array.from(document.querySelectorAll<HTMLElement>(scrollHosts))
    const positions = snapshot().scroll
    let frame = 0
    if (Array.isArray(positions)) {
      // Wait for virtual rows and their measured spacer heights.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          hosts().forEach((element, i) => {
            if (Number.isFinite(positions[i])) element.scrollTop = positions[i]
          })
          delete snapshot().scroll
        })
      })
    }
    const park = (e: Event) => {
      if (!document.querySelector('.hb-guide') || document.querySelector(
        '[role="dialog"],[role="alertdialog"],[data-shortcut-recording="true"],.hb-purchases'
      )) return
      const body = JSON.stringify({ ...Object.fromEntries(values), scroll: hosts().map(el => el.scrollTop) })
      if (body.length > 8192) return
      try {
        sessionStorage.setItem(key, body)
        e.preventDefault()
      } catch { /* Preserve the complete window when state can't be saved. */ }
    }
    document.addEventListener('rimedraft:park', park)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      document.removeEventListener('rimedraft:park', park)
    }
  }, [ready, id])
}

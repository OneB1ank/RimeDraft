import { useLayoutEffect, useState } from 'react'

const scrollHosts = '.hb-list,.hb-lab-results,.hb-choices,[data-rd-rank],.hb-guide .overflow-y-auto'
const values = new Map<string, unknown>()
let restored: Record<string, unknown> = Object.create(null)

// Preserve only controls known to this build. Validate against the current
// catalog, since the extension could have changed while the window slept.
export function restoreGuide(raw: unknown, heroes: object, augments: object) {
  if (typeof raw !== 'string' || raw.length > 8192) return
  try {
    const state = JSON.parse(raw)
    const hero = state?.hero
    if (typeof hero !== 'string' || !Object.hasOwn(heroes, hero)) return
    const fields: Record<string, unknown> = Object.create(null)
    const pick = (key: string, allowed?: string[]) => {
      const v = state[key]
      if (typeof v === 'string' && (!allowed || allowed.includes(v))) fields[key] = v
    }
    pick('directory')
    pick('role', ['all','fav','mage','marksman','tank','fighter','assassin','support'])
    pick('tab:'+hero, ['overview','explore','augments','archetypes','pivots','samples','history'])
    pick('rank:'+hero)
    pick('filter:'+hero)
    pick('view:'+hero, ['matches','stages','bands','skills'])
    pick('round:'+hero, ['1','2','3','4'])
    if (typeof state['archive:'+hero] === 'boolean') fields['archive:'+hero] = state['archive:'+hero]
    pick('group:'+hero, ['all','three','large'])
    pick('tier:'+hero, ['prismatic','gold','silver'])
    const ids = state['selected:'+hero]
    if (Array.isArray(ids) && ids.length <= 2 && new Set(ids).size === ids.length &&
        ids.every(id => typeof id === 'string' && Object.hasOwn(augments, id))) {
      fields['selected:'+hero] = ids
      const evidence = state['evidence:'+hero]
      if (typeof evidence === 'string' && ids.length === 2 && evidence.startsWith(ids.join('-')+'-') &&
          Object.hasOwn(augments, evidence.slice(ids.join('-').length+1))) fields['evidence:'+hero] = evidence
    }
    if (typeof state['linked:'+hero] === 'boolean') fields['linked:'+hero] = state['linked:'+hero]
    if (Array.isArray(state.scroll) && state.scroll.length <= 20 && state.scroll.every(Number.isFinite))
      fields.scroll = state.scroll
    restored = fields
    return hero
  } catch { return }
}

// Only restore controls owned by the current UI. No settings, player data,
// live picks, API responses or generated recommendations are persisted.
export function useGuideField<T>(name: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const prior = restored[name]
    return prior !== undefined ? prior as T : typeof initial === 'function'
      ? (initial as () => T)() : initial
  })
  useLayoutEffect(() => {
    values.set(name, value)
    return () => { values.delete(name) }
  }, [name, value])
  return [value, setValue] as const
}

// Capture before the catalog refresh unmounts the basic guide. The caller
// may resume only after the same hero loads with real combination data.
// No previous results, game state or preferences cross the refresh.
export function captureBaseQuery(hero:string|null, augments:object) {
  if (!hero || values.get('tab:'+hero)!=='explore' || values.has('view:'+hero)) return
  const ids=values.get('selected:'+hero)
  if (!Array.isArray(ids) || ids.length>2 || !ids.every(id=>typeof id==='string' && Object.hasOwn(augments,id))) return
  const copy=[...new Set(ids)]
  const tier=values.get('tier:'+hero)
  return ()=>{
    restored={['tab:'+hero]:'explore',['selected:'+hero]:copy,['tier:'+hero]:tier}
  }
}

export function useGuideSleep(ready: boolean, id: string | null) {
  useLayoutEffect(() => {
    if (!ready || !id || typeof document === 'undefined') return
    const hosts = () => Array.from(document.querySelectorAll<HTMLElement>(scrollHosts))
    const positions = restored.scroll
    let frame = 0
    if (Array.isArray(positions)) {
      // Wait for virtual rows and their measured spacer heights.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          hosts().forEach((element, i) => {
            if (Number.isFinite(positions[i])) element.scrollTop = positions[i]
          })
          restored = Object.create(null)
        })
      })
    }
    if (!positions) restored = Object.create(null)
    const park = (e: Event) => {
      if (!document.querySelector('.hb-guide') || document.querySelector(
        '[role="dialog"],[role="alertdialog"],[data-shortcut-recording="true"],.hb-purchases,.hb-community-toggle[aria-expanded="true"],.rd-formation details[open],.rd-base[aria-busy="true"]'
      )) return
      const toggle=document.querySelector<HTMLElement>('.hb-toggle-picker[aria-expanded="true"]')
      if (toggle?.getClientRects().length) return
      const body = JSON.stringify({ hero: id, ...Object.fromEntries(values), scroll: hosts().map(el => el.scrollTop) })
      if (body.length > 8192) return
      if (e instanceof CustomEvent && e.detail) e.detail.controls = body
    }
    document.addEventListener('rimedraft:park', park)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      document.removeEventListener('rimedraft:park', park)
    }
  }, [ready, id])
}

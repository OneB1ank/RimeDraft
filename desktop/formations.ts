import type { ComboObservation, ResgObservations } from './mayhem'

// Different orderings and inverse indexes can describe the very same games.
// Pick one published observation per SET of items. Never infer an order here.
export function equipmentSets(data: ResgObservations | undefined, cards: readonly string[]) {
  if (!data || !cards.length || cards.length > 2 || new Set(cards).size !== cards.length) return []
  const key = [...cards].sort().join('-')
  const match = new Map<string,ComboObservation>()
  for (const rows of [data.kits?.[key], data.equipment[key]]) {
    if (!Array.isArray(rows)) continue
    for (const row of rows) {
      const [ids,n] = row
      const set = [...ids].sort().join('-')
      if (n > (match.get(set)?.[1] ?? 0)) match.set(set,row)
    }
  }
  return [...match.values()].sort((a,b)=>b[1]-a[1])
}

export interface Formation {
  cards: string[]
  equipment: string[]
  missing: string[]
  games: number
  winRate: number
  supported: boolean
  label: string
  detail: string
}

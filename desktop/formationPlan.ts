import { equipmentSets, type Formation } from '@shared/formations'
import type { EffectiveBuildStyle, GameLiveState, SeedBundle } from '@shared/types'
import { hardAugmentConflict } from '@shared/augmentCompatibility'
import { itemFitsStyle } from '../data/boundItemSelection'
import { observationsFor } from './mayhemEvidence'
import { completedItemIds, createItemEligibility, ownsItemOrEvolution, type ItemEligibility } from './itemConstraints'

/** Index into an exact card or pair. With three or four picks the pair
 * remains a subset, never a proxy for a measured 3/4-card equipment route.
 * A preview must involve the offered card. Do not repeat an unrelated pair. */
export function formationPlan(
  bundle: SeedBundle, state: GameLiveState, heroId: string, style: EffectiveBuildStyle,
  canBuy?: ItemEligibility, preview?: string
): Formation | undefined {
  const source = observationsFor(bundle,heroId)?.resg
  if (!source || state.selectedArchetypeId || state.myHeroId !== heroId) return
  const ids = [...new Set(state.pickedAugmentIds)]
  if (!ids.length || ids.length > 4 || (preview && !ids.includes(preview))) return
  const cards = ids.map(id=>bundle.augments[id])
  if (cards.some(c=>!c) || cards.some((c,i)=>hardAugmentConflict(cards.slice(0,i),c,bundle.meta))) return
  const owned = completedItemIds(bundle,state.currentItemIds)
  if (owned.length >= 3) return
  const eligible = canBuy ?? createItemEligibility(bundle,state)
  const lanes = ids.flatMap((a,i)=>ids.slice(i+1).map(b=>[a,b]))
  // Only consult a single-card table if there isn't a qualifying pair.
  if (!preview || ids.length===1) for (const id of ids) lanes.push([id])
  let best: Formation | undefined
  for (const lane of lanes) {
    if ((preview && !lane.includes(preview)) || (best && best.cards.length > lane.length)) continue
    const pair=lane.length===2
    const key=[...lane].sort().join('-')
    const group=pair ? source.pairs.find(([ids])=>ids.join('-')===key)
      : source.singles.find(([id])=>id===lane[0])
    for (const [equipment,games,rate] of equipmentSets(source,lane)) {
      if (games < (pair ? 500 : 1000) || (best && best.games >= games)) break
      if (!group || group[1]<games || equipment.some(id=>!bundle.items[id])) continue
      if (!owned.every(id=>equipment.some(base=>ownsItemOrEvolution(bundle,[id],base)))) continue
      const missing=equipment.filter(id=>!ownsItemOrEvolution(bundle,state.currentItemIds,id))
      // Imperial Mandate is classified as support, but appears on observed
      // AP paths. Require a matching, independently measured AP route and core.
      const corroborated=(card:string)=>bundle.mayhem?.builds[card]?.routes.some(([tag,order,n])=>
        tag==='ap' && n>=1000 && equipment.every(k=>order.includes(k)))
      const fits=(id:string)=>itemFitsStyle(bundle,id,style,true) ||
        (style==='AP' && id==='4005' && equipment.some(k=>itemFitsStyle(bundle,k,'AP')) &&
          (games>=1000 ? lane.some(corroborated) : pair && lane.every(corroborated)))
      if (!missing.length || !equipment.every(fits) ||
          !missing.every((id,i)=>eligible(id,missing.slice(0,i)))) continue
      const basis = preview && pair && ids.length>2
        ? '配'+bundle.augments[lane.find(id=>id!==preview)!].name
        : pair ? '双卡' : '单卡'
      const label = basis + (owned.length ? '补强' : '共现') + ' · ' +
        missing.map(id=>bundle.items[id].name).join(' + ')
      const detail = lane.map(id=>bundle.augments[id].name).join(' + ') + ' · ' +
        equipment.map(id=>bundle.items[id].name).join(' + ') + ' · ResG ' +
        games.toLocaleString('zh-CN') + ' 场，共同持有，顺序未知'
      // Frequent sets on their own are descriptive. Avoid promoting a losing
      // item pair merely because it was the most common on this champion.
      const supported=rate>=0.5 && rate>group[2] && games>=1000 && group[1]>=2*games
      best={ cards:lane, equipment, missing, games, winRate: rate, label, detail, supported }
      break
    }
  }
  return best
}

// Haste alone does not require a physical build. Preserve a measured AP
// core when both selected cards show the same three-item AP route and
// a joint item observation backs it. Never infer a three-card item rate.
export function matchesSpellCore(bundle:SeedBundle,state:GameLiveState,hero:string) {
  if (!state.pickedAugmentIds.includes('2087') || state.pickedAugmentIds.length<2 ||
      !bundle.mayhem?.resg) return false
  const kit=formationPlan(bundle,state,hero,'AP',undefined,'2087')
  return !!kit && kit.cards.length===2 && kit.cards.every(id=>
    bundle.mayhem!.builds[id]?.routes.some(([style,order,n])=>style==='ap' && n>=1000 &&
      kit.equipment.every(k=>order.includes(k))))
}

// At most a small tie-breaker. No boost for a set after the planned build
// diverges. Ordered evidence and an unordered set never stack on one item.
export function kitWeight(kit: Formation | undefined, id: string, planned: readonly string[]) {
  if (!kit?.supported || !kit.missing.includes(id) || !planned.every(k=>kit.missing.includes(k))) return 0
  return (kit.cards.length === 2 ? 5 : 2) * kit.games / (kit.games+1500)
}

export function previewFormation(bundle: SeedBundle,state: GameLiveState,heroId:string,
  style:EffectiveBuildStyle, routeIds:string[], candidate:string, canBuy?:ItemEligibility) {
  if (state.selectedArchetypeId || state.pickedAugmentIds.length < 2 ||
      state.myHeroId !== heroId || !state.pickedAugmentIds.includes(candidate)) return
  const eligible = canBuy ?? createItemEligibility(bundle,state)
  const observed=formationPlan(bundle,state,heroId,style,eligible,candidate)
  if (observed) return { text: observed.label, detail: observed.detail, games: observed.games, cards: observed.cards }
  const pending: string[]=[]
  for (const id of routeIds) {
    if (pending.length===2) break
    if (bundle.items[id] && eligible(id,pending) &&
        !ownsItemOrEvolution(bundle,[...state.currentItemIds,...pending],id)) pending.push(id)
  }
  if (!pending.length) return
  const label=pending.map(id=>bundle.items[id].name).join(' → ')
  return { text: '推演 · '+label, detail: '按流派与已购装备推演，无这组强化的实测购买顺序' }
}

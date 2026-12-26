import type { FountainShoppingPlan } from './types'

// Show one actionable balance. An off-path counter component spends gold
// without necessarily reducing the target's price by the same amount.
export function goldSummary(plan:FountainShoppingPlan) {
  const {currentGold:gold,targetEffectiveCost:cost,shortfallAfterComponents:after}=plan
  if (gold===undefined || !Number.isFinite(gold) || gold<0) return
  const credit=plan.targetFullGold-cost
  const applied=credit>0?'已抵 '+credit+' · ':''
  if (plan.canCompleteNow) return applied+'合成后剩 '+(gold-cost)+' 金'
  if (after!==undefined && plan.recommendedComponents.length) return '买后还差 '+after+' 金'
  return applied+'持有 '+gold+' 金'
}

// A recipe can require two copies of the same component. Keep the gold
// and quantity visible without treating distinct components as duplicates.
export function componentText(parts:readonly {itemId?:string;name:string;cost:number}[]) {
  const groups=new Map<string,{name:string;cost:number;qty:number}>()
  for (const {itemId,name,cost} of parts) {
    const key=(itemId ?? name)+'\0'+cost
    const part=groups.get(key)
    if (part) part.qty++
    else groups.set(key,{name,cost,qty:1})
  }
  return Array.from(groups.values(),({name,cost,qty})=>
    name+(qty>1?' ×'+qty:'')+' '+(cost*qty)+' 金').join(' + ')
}

// The active partner is named immediately above. Never shorten a set
// associated with a different partner to make it appear to be the same.
export function kitText(text:string,partner:string|undefined) {
  const rest=partner && text.startsWith('配'+partner) ? text.slice(1+partner.length)
    : partner && text.startsWith('双卡') ? text.slice(2) : ''
  const line=/^(?:共现|补强) · /.test(rest) ? rest : text
  // The desktop guide and tooltip retain the full original. On 720p a
  // compact separator avoids losing the final item or the observation count.
  return line.replace(/^共现 · /,'常配 ').replace(/^补强 · /,'补 ')
    .replaceAll(' + ','+').replaceAll(' → ','→').replace(' · ','·')
}

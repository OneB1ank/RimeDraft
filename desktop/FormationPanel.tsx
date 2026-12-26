import React from 'react'
import type { AugmentMeta, ItemMeta } from '@shared/types'
import type { MayhemGuide } from '@shared/mayhem'
import { equipmentSets } from '@shared/formations'
import { hardAugmentConflict } from '@shared/augmentCompatibility'
import { ItemLine, SampleLabel } from './GuideElements'

type Props = {
  data: MayhemGuide
  selected: string[]
  augments: Record<string,AugmentMeta>
  items: Record<string,ItemMeta>
}

// Each observation has a single home. Candidate evidence lives beside
// that candidate. This section describes items for the *current* hand.
export function FormationPanel({data,selected,augments,items}:Props) {
  if (!selected.length || selected.length>2 || new Set(selected).size!==selected.length ||
      selected.some(id=>!augments[id]) ||
      (selected.length===2 && hardAugmentConflict([augments[selected[0]]],augments[selected[1]],data.source))) return null
  const kits=equipmentSets(data.resg,selected)
  if (!kits.length) return null
  const min=selected.length===2 ? 500 : 1000
  const first2=kits.find(([ids,n])=>ids.length===2 && n>=min)
  const first3=kits.find(([ids,n])=>ids.length===3 && n>=min)
  const extra=kits.filter(row=>row!==first2 && row!==first3)
  const equipment=(row:(typeof kits)[number])=>{
    const [ids,games,rate]=row
    return <div key={ids.join('-')} className="hb-row hb-route-row" data-rd-kit-row="">
      <span className="hb-route-label">{ids.length===2?'两件套':'三件套'}</span>
      <ItemLine ids={ids} items={items} ordered={false} compact />
      <SampleLabel games={games} rate={rate} minimum={min} />
    </div>
  }
  return <section className="hb-section rd-formation" aria-label="常见装备">
    <div className="hb-section-heading">
      <h2>{selected.length===2?'已选双卡':'已选强化'}的常见装备</h2>
      <small>ResG · 同局持有，先后未知</small>
    </div>
    {first2 && equipment(first2)}
    {first3 && equipment(first3)}
    {extra.length>0 && <details>
      <summary>{first2 || first3 ? '其他 ' : '较少样本 · '}{extra.length} 组装备</summary>
      {extra.map(equipment)}
    </details>}
  </section>
}

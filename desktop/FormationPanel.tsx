import React from 'react'
import type { AugmentMeta, ItemMeta } from '@shared/types'
import type { MayhemGuide } from '@shared/mayhem'
import { equipmentSets } from '@shared/formations'
import { hardAugmentConflict } from '@shared/augmentCompatibility'
import { ComboNames, ItemLine, SampleLabel } from './GuideElements'

type Props = {
  data: MayhemGuide
  selected: string[]
  augments: Record<string,AugmentMeta>
  items: Record<string,ItemMeta>
}

export function FormationPanel({data,selected,augments,items}:Props) {
  if (!selected.length || selected.some(id=>!augments[id]) ||
      (selected.length===2 && hardAugmentConflict([augments[selected[0]]],augments[selected[1]],data.source))) return null
  const trios=data.trios.filter(([ids])=>selected.every(id=>ids.includes(id)) &&
    ids.every((id,i)=>augments[id] && !hardAugmentConflict(ids.slice(0,i).map(k=>augments[k]),augments[id],data.source)))
    .sort((a,b)=>b[1]-a[1])
  const kits=equipmentSets(data.resg,selected)
  const first2=kits.find(([ids])=>ids.length===2)
  const first3=kits.find(([ids])=>ids.length===3)
  const extra=kits.filter(row=>row!==first2 && row!==first3)
  if (!kits.length && !trios.length) return null
  const equipment=(row:(typeof kits)[number])=>{
    const [ids,games,rate]=row
    return <div key={ids.join('-')} className="hb-row hb-route-row">
      <span className="hb-route-label">{ids.length===2?'两件套':'三件套'}</span>
      <ItemLine ids={ids} items={items} ordered={false} compact />
      <SampleLabel games={games} rate={rate} />
    </div>
  }
  return <section className="hb-section rd-formation" aria-label="成型参考">
    <div className="hb-section-heading">
      <h2>成型参考</h2>
      <small>{selected.length===2?'同时匹配两张已选':'匹配当前已选'} · 按场次</small>
    </div>
    {trios.length>0 && <div className="hb-row hb-combo-row" data-rd-trio="">
      <small>完整三卡</small>
      <ComboNames ids={trios[0][0]} augments={augments} selected={selected}/>
      <SampleLabel games={trios[0][1]} rate={trios[0][2]}/>
    </div>}
    {!!trios.length && <p className="hb-hint">ARAMGG 全球三卡 · {trios[0][1]<500?'不足 500 场，只作参考。':'同局持有，不代表选取顺序。'}</p>}
    {kits.length>0 && <>
      <p className="rd-kit-label">ResG · {selected.length===2?'已选双卡':'已选单卡'}的常见装备</p>
      {first2 && equipment(first2)}
      {first3 && equipment(first3)}
      {extra.length>0 && <details>
        <summary>其他 {extra.length} 组装备</summary>
        {extra.map(equipment)}
      </details>}
      <p className="hb-hint">装备为同局持有，先后未知。{trios.length>0?'与三卡分开统计。':''}</p>
    </>}
  </section>
}

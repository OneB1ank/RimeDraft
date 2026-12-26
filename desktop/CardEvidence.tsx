import React from 'react'
import type { AugmentMeta } from '@shared/types'
import type { ComboObservation, MayhemGuide } from '@shared/mayhem'
import type { NextAugment } from './nextAugments'
import { SampleLabel } from './GuideElements'

type Props = {
  data: MayhemGuide
  augments: Record<string,AugmentMeta>
  selected: string[]
  row: NextAugment
}

// Only mounted while a player inspects one third-card suggestion. One row
// per published cohort. Never add games or infer a joint rate from two pairs.
export function CardEvidence({data,augments,selected,row}:Props) {
  if (selected.length!==2 || selected.includes(row.id) ||
      ![...selected,row.id].every(id=>augments[id])) return null
  const matches=(entry:ComboObservation,ids:string[])=>
    entry[0].length===ids.length && ids.every(k=>entry[0].includes(k))
  const triple=data.trios.find(v=>matches(v,[...selected,row.id]))
  const label=(date?:string)=>date?' · '+date.slice(5).replace('-','/'):''
  const lines=selected.flatMap(partner=>{
    const pair=[partner,row.id]
    const index=data.pairs.findIndex(v=>matches(v,pair))
    const resg=data.resg?.pairs.find(v=>matches(v,pair))
    const stamp=index<(data.recentPairCount??0) ? data.source.pairDate : data.source.kitDate
    return [
      {name:'ARAMKit',date:stamp,sample:data.pairs[index],partner},
      {name:'ResG',date:data.resg?.date,sample:resg,partner}
    ].filter(v=>v.sample)
  }).sort((a,b)=>b.sample![1]-a.sample![1])
  return <div className="rd-evidence" aria-label={augments[row.id].name+'的搭配依据'}>
    {triple?<div className="rd-evidence-row">
      <b>同时匹配两张</b><small>ARAMGG{label(data.source.trioDate)}</small>
      <SampleLabel games={triple[1]} rate={triple[2]}/>
    </div>:<p>没有这三张同时出现的样本。</p>}
    {lines.map(({name,date,partner,sample})=>sample &&
      <div className="rd-evidence-row" key={name+partner}>
        <span>搭配{augments[partner].name}</span><small>{name}{label(date)}</small>
        <SampleLabel games={sample[1]} rate={sample[2]}/>
      </div>)}
    <p>{row.kind==='round'?'暂按同英雄的第三轮单卡表现参考。':
        row.kind==='partial'?'本次排序采用与「'+augments[row.partner!].name+'」的双卡记录。':
        '本次排序采用完整三卡记录。'}
      {lines.length>0 && '各行可能包含同一场对局，场次不能相加。'}</p>
  </div>
}

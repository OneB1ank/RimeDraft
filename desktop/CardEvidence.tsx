import { recommendationSamples } from '@shared/observationLimits'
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

type Evidence = {
  key: string
  label: string
  source: string
  sample: ComboObservation
  primary: boolean
}

export function evidenceRows({data,augments,selected,row}:Props):Evidence[] {
  const cards=[...selected,row.id]
  if (selected.length!==2 || new Set(cards).size!==3 || row.kind==='round' ||
      !cards.every(id=>augments[id])) return []
  const matches=(entry:ComboObservation,ids:string[])=>
    entry[0].length===ids.length && ids.every(k=>entry[0].includes(k))
  const suffix=(date?:string)=>date?' · '+date.slice(5).replace('-','/'):''
  const lines: Evidence[]=[]
  const triple=data.trios.find(v=>matches(v,cards))
  if (triple) lines.push({key:'trio',label:'三卡',source:'ARAMGG'+suffix(data.source.trioDate),
    sample:triple,primary:row.kind==='trio'})
  for (const partner of selected) {
    const ids=[partner,row.id]
    const index=data.pairs.findIndex(v=>matches(v,ids))
    const date=index<(data.recentPairCount??0) ? data.source.pairDate : data.source.kitDate
    const resg=data.resg?.pairs.find(v=>matches(v,ids))
    const label='搭配'+augments[partner].name
    if (index>=0) lines.push({key:'kit'+partner,label,source:'ARAMKit'+suffix(date),sample:data.pairs[index],
      primary:!row.resg && row.partner===partner})
    if (resg) lines.push({key:'resg'+partner,label,source:'ResG'+suffix(data.resg?.date),sample:resg,
      primary:!!row.resg && row.partner===partner})
  }
  return lines.sort((a,b)=>Number(b.primary)-Number(a.primary) || b.sample[1]-a.sample[1])
}

// Replace the summary on expansion. The primary cohort stays first.
// Different sources for the same pair are useful to audit, not extra votes.
export function CardEvidence({name,lines}:{name:string;lines:Evidence[]}) {
  if (!lines.length) return null
  const seen=new Set<string>()
  const other:Evidence[]=[]
  const main:Evidence[]=[]
  for (const row of lines) {
    const key=row.sample[0].slice().sort().join('-')
    if (seen.has(key)) other.push(row)
    else {
      seen.add(key)
      main.push(row)
    }
  }
  const render=({key,label,source,sample,primary}:Evidence)=>(
    <div className="rd-evidence-row" data-rd-primary={primary || undefined} key={key}>
      {primary ? <b>{label}</b> : <span>{label}</span>}
      <small>{source}</small>
      <SampleLabel games={sample[1]} rate={sample[2]}
        minimum={sample[0].length===3?recommendationSamples.trio:recommendationSamples.pair}/>
    </div>
  )
  return <div className="rd-evidence" aria-label={name+'的搭配依据'}>
    {main.map(render)}
    {other.length>0 && <details>
      <summary>其他来源 · {other.length} 条</summary>
      {other.map(render)}
    </details>}
    {lines.length>1 && <p>各组对局可能重叠，场次不能相加。</p>}
  </div>
}

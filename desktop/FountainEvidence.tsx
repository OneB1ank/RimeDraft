import React from 'react'
import type { Formation } from '@shared/formations'
import type { PurchaseChoice } from '@shared/mayhem'
import type { ItemMeta } from '@shared/types'

type Items = Record<string, ItemMeta>

function Measurement({role,label,detail,source,games,rate}:{
  role: 'purchase-observation' | 'equipment-formation'
  label: string
  detail: string
  source: 'ResG' | 'ARAMKit'
  games: number
  rate: number
}) {
  if (!Number.isSafeInteger(games) || games<500 || !(rate>=0 && rate<=1)) return null
  return (
    <div data-hud-role={role} title={detail}
      className="flex items-center gap-2 min-w-0 text-xs leading-4 tabular-nums">
      <span className="min-w-0 flex-1 whitespace-normal text-slate-100">{label}</span>
      <span className="shrink-0 text-[11px] text-slate-300">{source} · {games.toLocaleString('zh-CN')} 场</span>
      <b className="shrink-0 min-w-[3.45rem] text-right text-sky-100">{(100*rate).toFixed(2)}%</b>
    </div>
  )
}

// The purchase target is already the first item in the strip. Name only
// additional pieces here and never suggest an order for an unordered set.
export function FormationReference({formation,target,items}:{
  formation:Formation
  target?:string
  items:Items
}) {
  const {cards,equipment,missing,games,winRate}=formation
  if (!missing.length || (cards.length===1 && games<1000)) return null
  const current=!!target && missing.includes(target)
  const rest=missing.filter(id=>id!==target).map(id=>items[id]?.name)
  if (rest.some(name=>!name)) return null
  const cohort=cards.length===2?'双卡':'单卡'
  const pieces=equipment.length===3?'三件套':'两件套'
  const label=rest.length
    ? (current ? cohort+'常配' : '后续常配')+' · '+rest.join('+')
    : cohort+' · '+pieces+'共现'
  return <Measurement role="equipment-formation" label={label}
    detail={formation.detail} source="ResG" games={games} rate={winRate}/>
}

export function PurchaseReference({choice,items}:{choice:PurchaseChoice; items:Items}) {
  if (!items[choice.itemId]) return null
  const pair=!!choice.pairIds
  const ordered=choice.order
  if (ordered && (ordered.length!==3 || !ordered.every(id=>items[id]))) return null
  const slot=ordered ? ordered.indexOf(choice.itemId)+1 : choice.position
  if (!pair && (!slot || slot<1)) return null
  const cohort=choice.augmentName || (choice.augmentId ? '单卡' : '本英雄')
  const label=pair ? '双卡 · 三件套共现'
    : cohort+(ordered ? ' · 三件套第 ' : ' · 第 ')+slot+' 件'
  const detail=pair ? '两张已选强化和三件装备同局持有，先后未知'
    : ordered ? '三件顺序 · '+ordered.map(id=>items[id]?.name).join(' → ')
      : '该购买位置的独立样本，鞋履也占一格'
  return <Measurement role="purchase-observation" label={label}
    detail={detail} source={pair?'ResG':'ARAMKit'} games={choice.games} rate={choice.winRate}/>
}

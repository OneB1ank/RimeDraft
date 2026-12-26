import { recommendationSamples } from '@shared/observationLimits'
import { CardEvidence, evidenceRows } from './CardEvidence'
import { useGuideField } from '../hooks/sleepState'
import React, { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import type { AugmentMeta, AugmentRarity } from '@shared/types'
import type { MayhemGuide } from '@shared/mayhem'
import { hardAugmentConflict } from '@shared/augmentCompatibility'
import { RARITY_LABEL } from './heroGuideStyles'
import { CatalogIcon, SampleLabel } from './GuideElements'
import { nextAugments } from './nextAugments'

interface Props {
  data: MayhemGuide
  augments: Record<string, AugmentMeta>
  selected: string[]
  onPick: (id: string) => void
}

export function NextAugmentPanel({ data, augments, selected, onPick }: Props) {
  const [expanded, setExpanded] = useGuideField('evidence:'+data.heroId,'')
  const [rarity, setRarity] = useGuideField<AugmentRarity | undefined>('tier:'+data.heroId,undefined)
  const rows = useMemo(
    () => nextAugments(data, augments, selected, rarity).map(row => ({
      row, lines: evidenceRows({data,augments,selected,row})
    })),
    [data, augments, selected, rarity]
  )
  const third = selected.length === 2
  const conflict =
    third && hardAugmentConflict([augments[selected[0]]], augments[selected[1]], data.source)
  const first=rows[0]
  const roundOnly=first?.row.kind==='round'
  return (
    <section className="hb-section hb-next-panel" aria-label="下一张强化建议">
      <div className="hb-section-heading">
        <h2>{third ? '第三张建议' : '第二张建议'}</h2>
        <div className="hb-rounds" role="group" aria-label="下一张品阶">
          {([undefined, 'prismatic', 'gold', 'silver'] as const).map((tier) => (
            <button
              key={tier ?? 'all'}
              type="button"
              aria-pressed={rarity === tier}
              onClick={() => setRarity(tier)}
            >
              {tier ? RARITY_LABEL[tier] : '全部'}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true">
        {!first ? (
          <p className="hb-blank">
            {conflict === 'ultimate'
              ? '回归基本功会禁用终极技能，和另一张强化冲突。请移除其中一张。'
              : conflict === 'conversion'
                ? '这两张强化的属性转换方向相反。请移除其中一张。'
                : '当前品阶没有足够样本。'}
          </p>
        ) : (
          <>
            {roundOnly && <div className="hb-next-source">
              <small>第 {third?3:2} 轮单卡胜率 · ARAMKit</small>
            </div>}
            {rows.map(({row,lines},index)=>{
              const card=augments[row.id]
              const key=[...selected,row.id].join('-')
              const inspect=lines.length>1
              const exact=lines.some(({sample})=>sample[0].length===3 && sample[1]>=recommendationSamples.trio)
              const open=inspect && expanded===key
              const source=row.kind==='trio'?'ARAMGG':row.resg?'ResG':'ARAMKit'
              const detail=row.partner ? '双卡 · '+augments[row.partner].name
                : row.kind==='trio' ? '完整三卡' : row.kind==='pair' ? '双卡' : ''
              return <React.Fragment key={key}>
                <div className={'hb-row hb-next-row hb-'+card.rarity}>
                  {rows.length>1 && <span className="hb-next-order">{index ? '备选' : '首选'}</span>}
                  <div className="hb-next-card" title={card.name+' · '+card.desc}>
                    <CatalogIcon src={card.iconUrl} label={card.name}/>
                    <div>
                      <b>{card.name}</b>
                      <small><span>{RARITY_LABEL[card.rarity]}</span>
                        {!open && detail && ' · '+detail}
                        {!open && !roundOnly && ' · '+source}
                      </small>
                    </div>
                  </div>
                  {inspect && <button type="button" className="hb-link" aria-expanded={open}
                    aria-label={(open?'收起':'查看')+card.name+(exact?'的三卡依据':'的搭配依据')}
                    onClick={()=>setExpanded(open?'':key)}>{open?'收起':exact?'看三卡':'看依据'}</button>}
                  {!open && <SampleLabel games={row.games} rate={row.rate}/>}
                  {!third && <button type="button" className="hb-link" onClick={()=>onPick(row.id)}
                    aria-label={'选入'+card.name+'，看第三张'}>看第三张 <ArrowRight size={13}/></button>}
                </div>
                {open && <CardEvidence name={card.name} lines={lines}/>}
              </React.Fragment>
            })}
          </>
        )}
      </div>
    </section>
  )
}

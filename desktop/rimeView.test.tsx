import { componentText,kitText } from '../src/shared/itemText'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { it, expect } from 'vitest'
import { mayhemFixture } from './helpers/mayhemFixture'
import { ChoiceWindow } from '../src/renderer/src/components/ChoiceWindow'
import { featuredCombos, matchingCombos } from '../src/renderer/src/components/guideRows'
import { restoreGuide } from '../src/renderer/src/hooks/sleepState'
import { CardEvidence } from '../src/renderer/src/components/CardEvidence'
import { nextAugments } from '../src/renderer/src/components/nextAugments'
import { FormationPanel } from '../src/renderer/src/components/FormationPanel'
import { kitText, componentText } from '../src/shared/itemText'
import { SpatialCardBadge } from '../src/renderer/src/features/hud/components/SpatialCardBadge'
import type { SituationalAugmentEval } from '@shared/types'
import type { MayhemGuide } from '@shared/mayhem'

const seed=mayhemFixture()
const data:MayhemGuide={
  ...seed.mayhem,byAugment:{},trios:[[['1068','1373','2087'],405,0.7753]],
  resg:{date:'2026-12-22',pairs:[],singles:[],equipment:{},
    kits:{'1068-1373':[[['3118','4005'],2111,0.443391757]]}}
}
it('separates an exact small triple from equipment without arrows or ordering claims',()=>{
  const html=renderToStaticMarkup(<FormationPanel data={data} selected={['1373','1068']}
    augments={seed.augments} items={seed.items}/>)
  for(const label of ['完整三卡','小样本','405','77.53%','残疫','帝国指令','44.34%','先后未知','分开统计']) expect(html).toContain(label)
  expect(html).toContain('lucide-plus')
  expect(html).not.toContain('lucide-chevron-right')
  expect(renderToStaticMarkup(<FormationPanel data={data} selected={['2087','1206']}
    augments={seed.augments} items={seed.items}/>)).toBe('')
})
it('keeps the partner, actual pieces and gold visible in the badge and shopping row',()=>{
  const row='配缩小引擎共现 · 帝国指令 + 残疫 + 视界专注'
  expect(kitText(row,'缩小引擎')).toBe('共现·帝国指令+残疫+视界专注')
  expect(kitText(row,'循环往复')).toBe('配缩小引擎共现·帝国指令+残疫+视界专注')
  expect(kitText('推演 · 残疫 → 视界专注',undefined)).toBe('推演·残疫→视界专注')
  const book={name:'恶魔法典',itemId:'3108',cost:850}
  expect(componentText([book,book,{...book,cost:400}])).toBe('恶魔法典 ×2 1700 金 + 恶魔法典 400 金')
})
it('reserves compact space for measured lead choices and suppresses conflicts',()=>{
  const card:SituationalAugmentEval={
    augmentId:'2087',rankingScore:66,ruleAdjustment:0,primaryTag:'单卡观测',verdictLabel:'首选',
    verdict:'S',isRecommendedPick:true,hasConflict:false,situationReasons:[],
    statistics:{games:10000,wins:5400,observedWinRate:.54,smoothedWinRate:.54,deltaFromHero:.02,lowSample:false},
    formation:{text:'双卡共现 · 残疫 + 帝国指令',detail:'共同持有，顺序未知',games:2111}
  }
  const render=(ev:SituationalAugmentEval,full=false)=>renderToStaticMarkup(
    <SpatialCardBadge ev={ev} meta={seed.augments[ev.augmentId]} opacityMode="glass"
      isBest={ev.isRecommendedPick} isTrap={ev.hasConflict} densityMode={full?'detailed':'compact'}/>)
  expect(render(card)).toContain('双卡共现')
  expect(render({...card,hasConflict:true},true)).not.toContain('双卡共现')
  const fallback={...card,formation:{text:'推演 · 残疫',detail:'推演'}}
  expect(render(fallback)).not.toContain('推演')
  expect(render(fallback,true)).toContain('推演')
})

it('identifies both pair cohorts and the exact triple without inventing or adding games',()=>{
  const selected=['1373','1068']
  const sample:MayhemGuide={...data,
    source:{...data.source,pairDate:'2026-12-25'},recentPairCount:2,
    pairs:[[['1373','2087'],70481,.6451],[['1068','2087'],65361,.6313]]}
  const row=nextAugments(sample,seed.augments,selected)[0]
  expect(row).toMatchObject({id:'2087',kind:'partial',games:70481,trioContext:{games:405}})
  const render=(d:MayhemGuide)=>renderToStaticMarkup(
    <CardEvidence data={d} augments={seed.augments} selected={selected} row={row}/>)
  const html=render(sample)
  for (const text of ['ARAMGG','12/24','ARAMKit','12/25','405','77.53%','小样本','64.51%',
    '70,481','65,361','63.13%','缩小引擎','循环往复','不能相加']) expect(html).toContain(text)
  expect(html).not.toContain('135,842')
  const noTrio=render({...sample,trios:[]})
  expect(noTrio).not.toContain('77.53%')
  expect(noTrio).toContain('没有这三张')
})
it('discards invalid, stale and oversized sleep controls',()=>{
  for(const body of [undefined, 1, '{', '{"hero":"unknown"}', ' '.repeat(8193)])
    expect(restoreGuide(body,seed.heroes,seed.augments)).toBeUndefined()
})

it('chooses the most played observations without sorting full catalogs or mounting off-screen choices',()=>{
  const sample:MayhemGuide={...data,resg:{...data.resg!,pairs:[[['1068','1373'],4617,.4421]]}}
  const all=matchingCombos(sample,[])
  expect(featuredCombos(sample)).toEqual([2,3].map(n=>all.find(r=>r.ids.length===n)))
  expect(featuredCombos({...sample,pairs:[],trios:[],resg:undefined})).toEqual([])
  const cards=Object.keys(seed.augments)
  const html=renderToStaticMarkup(<ChoiceWindow cards={cards} filter="all">{id=><button>{id}</button>}</ChoiceWindow>)
  expect(cards.length).toBeGreaterThan(100)
  expect(html.match(/<button/g)?.length).toBe(24)
})

it('keeps equipment evidence scoped to the partner, and totals identical parts only',()=>{
  const text='配缩小引擎共现 · 帝国指令 + 残疫 + 视界专注'
  expect(kitText(text,'缩小引擎')).toEqual('共现 · 帝国指令 + 残疫 + 视界专注')
  for (const other of ['缩小','循环往复',undefined]) expect(kitText(text,other)).toEqual(text)
  const book={name:'恶魔法典',cost:850}
  expect(componentText([book,book])).toEqual('恶魔法典 ×2 1700 金')
  expect(componentText([book,{...book,cost:400}])).toEqual('恶魔法典 850 金 + 恶魔法典 400 金')
})

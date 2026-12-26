import { alignSlots, rowFootprint } from '../src/renderer/src/features/hud/components/BadgeFrame'
import { computeGameAugmentCardBoxesForCount, buildResolutionAwareCardSlots } from '@shared/layoutGeometry'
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
import { BaseLinks, baseChoices } from '../src/renderer/src/components/BaseLinks'
import type { HeroAugmentStat, HeroDetailGuide, SituationalAugmentEval } from '@shared/types'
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
  for (const other of ['缩小','循环往复',undefined]) {
    expect(kitText(row,other)).toBe('配缩小引擎共现·帝国指令+残疫+视界专注')
  }
  expect(kitText('推演 · 残疫 → 视界专注',undefined)).toBe('推演·残疫→视界专注')
  const book={name:'恶魔法典',itemId:'3108',cost:850}
  expect(componentText([book,book])).toEqual('恶魔法典 ×2 1700 金')
  expect(componentText([book,{...book,itemId:'3109'}])).toEqual('恶魔法典 850 金 + 恶魔法典 850 金')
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

it('shows only compatible single-card counts without a local joint sample',()=>{
  const ids=['2087','1205','1206','1004','1011','1068','1373']
  const ranks:HeroAugmentStat[]=ids.map(augmentId=>({
    augmentId,games:8000,wins:4000,rawWinRate:.5,smoothedWinRate:.5,deltaWinRate:0,pickShare:.1,
    lowSample:augmentId==='1373',verdict:augmentId==='1068'?'TRAP':'A',verdictLabel:''
  }))
  const guide:Pick<HeroDetailGuide,'hero'|'augments'|'samples'>={
    hero:seed.heroes['22'],augments:ranks,
    samples:{patch:'16.24',modeLabel:'常规',snapshotAt:'2026-12-23',highAugments:[],partial:false,
      items:[],spells:[],augments:[
        ['1206',2999,2998],['1004',4000,4001],['1011',3000,1550],['2087',8000,5200],
        ['2087',8000,5200],['1068',30000,28000],['1373',9000,8900],['1205',4500,2520]
      ]}
  }
  const choices=(...ids:string[])=>baseChoices(guide,seed.augments,ids)
  expect(choices().rows.map(row=>row.card.id)).toEqual(['2087','1205','1011'])
  expect(choices('1004').rows.map(row=>row.card.id)).not.toContain('1011')
  expect(choices('1206').rows.map(row=>row.card.id)).not.toContain('1205')
  expect(choices('1011','1004')).toEqual({conflict:'ultimate',rows:[]})
  expect(choices('1206','1205')).toEqual({conflict:'conversion',rows:[]})
  expect(choices('bad').rows).toEqual([])
  expect(choices('1373','1373').rows).toEqual([])
  expect(choices('1373','1068').rows[0]).toMatchObject({rate:.65,games:8000,theme:'技能急速'})
  expect(baseChoices(guide,seed.augments,['1068'],'silver').rows.map(r=>r.card.id)).toEqual(['1205'])
  expect(baseChoices({...guide,samples:undefined},seed.augments,[]).rows).toEqual([])
  const html=renderToStaticMarkup(<BaseLinks guide={guide} augments={seed.augments} onOpen={()=>{}}/>)
  for(const label of ['单卡参考','导入本地扩展','65.00%','8,000','3,000','已排除明确冲突']) expect(html).toContain(label)
  expect(html).not.toMatch(/组合胜率|三卡胜率|双卡胜率|实测组合|77\.53%/)
})

it('aligns simulator cards to the resized stage and preserves partial live anchors and nudges',()=>{
  for(const count of [2,3,4] as const) {
    const ids=['1068','1373','2087','1011'].slice(0,count)
    const slots=buildResolutionAwareCardSlots(ids)
    for(const [w,h] of [[1024,720],[1366,768],[1920,1080],[2560,1440],[3440,1440]]) {
      const boxes=computeGameAugmentCardBoxesForCount(w,h,count,0.5,-0.5)
      const sim=alignSlots(boxes,{cardSlots:slots,connectionMode:'simulator'},w,0.5)
      for(const b of sim) expect(b.centerX).toBe(b.cardFrame.x+b.cardFrame.width/2)
      expect(rowFootprint(sim,w)).toBe(sim[0].cardFrame.width)
      const partial=[{...slots[count-1],xRatio:.713}]
      const live=alignSlots(boxes,{cardSlots:partial,connectionMode:'live-in-game'},w,0.5)
      expect(live[count-1].centerX).toBeCloseTo(w*.718,4)
      expect(live[0].centerX).toBe(sim[0].centerX)
      expect(partial[0].xRatio).toBe(.713)
      const crowd=[{...boxes[0],centerX:300},{...boxes[1],centerX:415}]
      expect(rowFootprint(crowd,w)).toBe(107)
    }
  }
})

it.each(['compact','detailed'] as const)('shows a labeled single rate, delta and count exactly once in %s mode', densityMode=>{
  const statistics={games:5200,wins:2850,observedWinRate:.548,smoothedWinRate:.544,deltaFromHero:.024,lowSample:false}
  const card:SituationalAugmentEval={
    augmentId:'2087',rankingScore:66,ruleAdjustment:0,primaryTag:'单卡观测',verdictLabel:'首选',
    verdict:'S',isRecommendedPick:true,hasConflict:false,situationReasons:['基于同英雄单卡平滑统计排序'],statistics
  }
  const render=(updates:Partial<SituationalAugmentEval>={})=>renderToStaticMarkup(
    <SpatialCardBadge ev={{...card,...updates}} meta={seed.augments[card.augmentId]} opacityMode="glass"
      isBest isTrap={false} densityMode={densityMode}/>)
  const flat=(html:string)=>html.replace(/<[^>]*>/g,'')
  const single=render()
  expect(single).toContain('aria-label="国服单卡平滑胜率 54.4%"')
  expect(flat(single).match(/54\.4%/g)).toHaveLength(1)
  expect(flat(single)).toContain('5.2k场')
  expect(flat(single)).toContain('+2.4点')
  expect(flat(single)).not.toMatch(/54\.8%|66%/)
  const comboSample={ids:['1373','2087'],games:70481,winRate:.6451,source:'ARAMKit' as const}
  const combo=flat(render({comboSample,comboPartnerName:'缩小引擎'}))
  for(const t of ['54.4%','双卡','64.51%','7.0万场']) expect(combo).toContain(t)
  expect(combo.match(/54\.4%/g)).toHaveLength(1)
  if(densityMode==='detailed') expect(combo).toContain('英雄胜率 52.0%')
  const alternate=render({statistics:{...statistics,games:1800,lowSample:true},referenceOnly:true,
    rerollAction:'reroll',isRecommendedPick:false})
  expect(alternate).toMatch(/data-rd-state=""[^>]*>[\s\S]*?小样本参考[\s\S]*?建议重随[\s\S]*?<\/div>\s*<span data-rd-name=/)
  expect(alternate).toContain('data-hud-role="single-win-rate"')
  const low=flat(render({statistics:{...statistics,games:1800,lowSample:true},referenceOnly:true}))
  expect(low).toContain('1.8k场·低样本')
  expect(low).toContain('54.4%')
  for(const bad of [null,{...statistics,games:0},{...statistics,games:Infinity},
    {...statistics,deltaFromHero:NaN}, ...[NaN,Infinity,-.01,1.01].map(smoothedWinRate=>({...statistics,smoothedWinRate}))]){
    const missing=flat(render({statistics:bad,comboSample}))
    expect(missing).toContain('暂无样本')
    expect(missing).not.toMatch(/%|NaN|Infinity/)
  }
  const skip=flat(render({excluded:true,situationReasons:['已排除'],comboSample}))
  expect(skip).toContain('—')
  expect(skip).not.toMatch(/%|首选|5.2k场/)
})

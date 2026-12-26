import { FormationReference, PurchaseReference } from '../src/renderer/src/features/hud/components/FountainEvidence'
import { alignSlots, rowFootprint } from '../src/renderer/src/features/hud/components/BadgeFrame'
import { computeGameAugmentCardBoxesForCount, buildResolutionAwareCardSlots } from '@shared/layoutGeometry'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { it, expect } from 'vitest'
import { mayhemFixture } from './helpers/mayhemFixture'
import { ChoiceWindow } from '../src/renderer/src/components/ChoiceWindow'
import { featuredCombos, matchingCombos } from '../src/renderer/src/components/guideRows'
import { restoreGuide } from '../src/renderer/src/hooks/sleepState'
import { CardEvidence, evidenceRows } from '../src/renderer/src/components/CardEvidence'
import { NextAugmentPanel } from '../src/renderer/src/components/NextAugmentPanel'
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
it('shows only measured gear in the equipment section, never the candidate trio again',()=>{
  const html=renderToStaticMarkup(<FormationPanel data={data} selected={['1373','1068']}
    augments={seed.augments} items={seed.items}/>)
  for(const label of ['已选双卡的常见装备','2,111','残疫','帝国指令','44.34%','先后未知']) expect(html).toContain(label)
  expect(html).not.toMatch(/三卡|77\.53%|405场|ARAMGG/)
  expect(html).toContain('lucide-plus')
  expect(html).not.toContain('lucide-chevron-right')
  expect(renderToStaticMarkup(<FormationPanel data={data} selected={['2087','1206']}
    augments={seed.augments} items={seed.items}/>)).toBe('')
})
it('keeps the partner, actual pieces and gold visible in the badge and shopping row',()=>{
  const row='配缩小引擎共现 · 帝国指令 + 残疫 + 视界专注'
  expect(kitText(row,'缩小引擎')).toBe('常配 帝国指令+残疫+视界专注')
  expect(kitText('双卡共现 · 残疫 + 帝国指令','循环往复')).toBe('常配 残疫+帝国指令')
  expect(kitText('双卡补强 · 帝国指令','循环往复')).toBe('补 帝国指令')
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
    formation:{text:'双卡共现 · 残疫 + 帝国指令',detail:'共同持有，顺序未知',games:2111,cards:['1373','2087']}
  }
  const render=(ev:SituationalAugmentEval,full=false)=>renderToStaticMarkup(
    <SpatialCardBadge ev={ev} meta={seed.augments[ev.augmentId]} opacityMode="glass"
      pickedIds={['1373']} augments={seed.augments}
      isBest={ev.isRecommendedPick} isTrap={ev.hasConflict} densityMode={full?'detailed':'compact'}/>)
  expect(render(card)).toContain('双卡共现')
  expect(render({...card,hasConflict:true},true)).not.toContain('双卡共现')
  const fallback={...card,formation:{text:'推演 · 残疫',detail:'推演'}}
  expect(render(fallback)).not.toContain('推演')
  expect(render(fallback,true)).not.toContain('推演')
  for (const changes of [{games:499},{cards:['1068','2087']},{cards:['1068','1373']},{cards:undefined}])
    expect(render({...card,formation:{...card.formation!,...changes}},true)).not.toContain('共现')
})

it('identifies both pair cohorts and the exact triple without inventing or adding games',()=>{
  const selected=['1373','1068']
  const sample:MayhemGuide={...data,
    source:{...data.source,pairDate:'2026-12-25'},recentPairCount:2,
    pairs:[[['1373','2087'],70481,.6451],[['1068','2087'],65361,.6313]]}
  const row=nextAugments(sample,seed.augments,selected)[0]
  expect(row).toMatchObject({id:'2087',kind:'partial',games:70481,partner:'1373'})
  const render=(d:MayhemGuide)=>renderToStaticMarkup(
    <CardEvidence name="大法师" lines={evidenceRows({data:d,augments:seed.augments,selected,row})}/>)
  const html=render(sample)
  for (const text of ['ARAMGG','12/24','ARAMKit','12/25','405','77.53%','小样本','64.51%',
    '70,481','65,361','63.13%','缩小引擎','循环往复','不能相加']) expect(html).toContain(text)
  expect(html).not.toContain('135,842')
  const noTrio=render({...sample,trios:[]})
  expect(noTrio).not.toContain('77.53%')
  expect(noTrio).not.toMatch(/三卡|没有这三张|同时匹配两张|ARAMGG/)
  expect(html.indexOf('70,481')).toBeLessThan(html.indexOf('405'))
  const larger=render({...sample,trios:[[['1068','1373','2087'],999,.82]]})
  expect(larger).toContain('小样本')
  expect(larger.split('82.00%')).toHaveLength(2)
  expect(render({...sample,trios:[[['1068','1373','2087'],1000,.66]]})).not.toContain('小样本')
  for(const value of ['70,481','405','77.53%','64.51%','63.13%']) expect(html.split(value)).toHaveLength(2)
  expect(evidenceRows({data:sample,augments:seed.augments,selected:['1373','1373'],row})).toEqual([])
  const collapsed=renderToStaticMarkup(<NextAugmentPanel data={sample} augments={seed.augments}
    selected={selected} onPick={()=>{}}/>)
  expect(collapsed).toContain('64.51%')
  expect(collapsed).toContain('看依据')
  expect(collapsed).not.toContain('看三卡')
  const panel=(d:MayhemGuide)=>renderToStaticMarkup(
    <NextAugmentPanel data={d} augments={seed.augments} selected={selected} onPick={()=>{}}/>)
  const onlyPair:MayhemGuide={...sample,pairs:sample.pairs.slice(0,1),recentPairCount:1,trios:[]}
  expect(panel(onlyPair)).not.toMatch(/看依据|看三卡|三卡依据/)
  expect(panel({...sample,trios:[[['1068','1373','2087'],999,.82]]})).not.toContain('看三卡')
  expect(panel({...sample,trios:[[['1068','1373','2087'],1000,.67]]})).toContain('看三卡')
  expect(panel({...sample,trios:[[['1068','2018','2087'],1000,.67]]})).not.toContain('看三卡')
  const source=render({...sample,resg:{...data.resg!,pairs:[[['1373','2087'],2199,.7331]]}})
  expect(source.split('<details>')[0]).not.toContain('73.31%')
  expect(source.split('<details>')[1]).toContain('其他来源')
  expect(source.split('73.31%')).toHaveLength(2)
  expect(collapsed).not.toMatch(/77\.53%|405场|另有三卡|小样本|排序兼顾|分开看/)
  const sparse={...sample,pairs:[],recentPairCount:0}
  expect(nextAugments(sparse,seed.augments,selected)
    .every(row=>row.kind==='round')).toBe(true)
  expect(sparse.trios[0][1]).toBe(405)
})
it('discards invalid, stale and oversized sleep controls',()=>{
  for(const body of [undefined, 1, '{', '{"hero":"unknown"}', ' '.repeat(8193)])
    expect(restoreGuide(body,seed.heroes,seed.augments)).toBeUndefined()
})

it('chooses the most played observations without sorting full catalogs or mounting off-screen choices',()=>{
  const sample:MayhemGuide={...data,resg:{...data.resg!,pairs:[[['1068','1373'],4617,.4421]]}}
  const all=matchingCombos(sample,[])
  expect(featuredCombos(sample)).toEqual([all.find(r=>r.ids.length===2)])
  expect(all.find(r=>r.ids.length===3)?.games).toBe(405)
  expect(featuredCombos({...sample,pairs:[],resg:undefined})).toEqual([])
  const enough:MayhemGuide={...sample,trios:[[['1068','1373','2087'],1000,.64]]}
  expect(featuredCombos(enough)).toEqual([2,3].map(n=>matchingCombos(enough,[]).find(r=>r.ids.length===n)))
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

it.each(['compact','detailed'] as const)('shows the single rate and count exactly once without a repeated verdict in %s mode', densityMode=>{
  const statistics={games:5200,wins:2850,observedWinRate:.548,smoothedWinRate:.544,deltaFromHero:.024,lowSample:false}
  const card:SituationalAugmentEval={
    augmentId:'2087',rankingScore:66,ruleAdjustment:0,primaryTag:'单卡观测',verdictLabel:'首选',
    verdict:'S',isRecommendedPick:true,hasConflict:false,situationReasons:['基于同英雄单卡平滑统计排序'],statistics
  }
  const render=(updates:Partial<SituationalAugmentEval>={})=>renderToStaticMarkup(
    <SpatialCardBadge ev={{...card,...updates}} meta={seed.augments[card.augmentId]} opacityMode="glass"
      pickedIds={['1373']} augments={seed.augments}
      isBest isTrap={false} densityMode={densityMode}/>)
  const flat=(html:string)=>html.replace(/<[^>]*>/g,'')
  const single=render()
  expect(single).toContain('aria-label="国服单卡平滑胜率 54.4%"')
  expect(flat(single).match(/54\.4%/g)).toHaveLength(1)
  expect(flat(single)).toContain('5,200场')
  expect(flat(single)).not.toMatch(/较英雄|英雄胜率|[+-]2.4点|推荐分|平滑统计|单卡观测/)
  expect(flat(single)).not.toMatch(/54\.8%|66%/)
  const comboSample={ids:['1373','2087'],games:70481,winRate:.6451,source:'ARAMKit' as const}
  const combo=flat(render({comboSample,comboPartnerName:'缩小引擎'}))
  for(const t of ['54.4%','双卡','64.51%','70,481场']) expect(combo).toContain(t)
  expect(combo.match(/54\.4%/g)).toHaveLength(1)
  expect(combo).not.toMatch(/英雄胜率|52\.0%|领先|高分|娱乐/)
  const alternate=render({statistics:{...statistics,games:1800,lowSample:true},referenceOnly:true,
    rerollAction:'reroll',isRecommendedPick:false})
  expect(flat(alternate)).toContain('重随')
  expect(flat(alternate)).not.toMatch(/%|首选|参考/)
  const low=flat(render({statistics:{...statistics,games:180,lowSample:true},referenceOnly:true}))
  expect(low).toContain('180场')
  expect(low).toContain('样本少')
  expect(low).not.toMatch(/%|首选|低样本|参考/)
  for(const bad of [null,{...statistics,games:0},{...statistics,games:Infinity},
    {...statistics,deltaFromHero:NaN}, ...[NaN,Infinity,-.01,1.01].map(smoothedWinRate=>({...statistics,smoothedWinRate}))]){
    const missing=flat(render({statistics:bad,comboSample}))
    expect(missing).toContain('无统计')
    expect(missing).not.toMatch(/%|NaN|Infinity/)
  }
  const skip=flat(render({excluded:true,situationReasons:['已排除'],comboSample}))
  expect(skip).toContain('已排除')
  expect(skip).not.toMatch(/%|首选|5,200场|—/)
})

it('requires the current candidate and two distinct confirmed partners for a measured third pick',()=>{
  // Lucian, 易损 + 大腕 + 珠光手镯. The joint samples come from the pinned snapshots.
  const held=['1092','3018']
  const trio={ids:['1092','3018','3123'],games:1462,winRate:.7469,source:'ARAMGG' as const}
  const pair={ids:['1092','3123'],games:376810,winRate:.632,source:'ARAMKit' as const,partial:true}
  const base:SituationalAugmentEval={
    augmentId:'3123',rankingScore:60,ruleAdjustment:0,primaryTag:'',verdictLabel:'',
    verdict:'A',isRecommendedPick:true,hasConflict:false,situationReasons:[],
    statistics:{games:6000,wins:3000,observedWinRate:.5,smoothedWinRate:.5,deltaFromHero:0,lowSample:false},
    comboSample:trio,comboPartnerName:'陈旧的搭档'
  }
  const show=(pickedIds:string[],changes:Partial<SituationalAugmentEval>={},full=true,spent=false)=>
    renderToStaticMarkup(<SpatialCardBadge ev={{...base,...changes}} meta={seed.augments['3123']}
      pickedIds={pickedIds} augments={seed.augments} opacityMode="glass" isBest isTrap={false}
      densityMode={full?'detailed':'compact'} spent={spent}/>).replace(/<[^>]*>/g,'')
  for (const picked of [held, [...held].reverse()]) {
    const html=show(picked)
    expect(html).toContain('选后三卡')
    expect(html).toContain('1,462场')
    expect(html.match(/74\.69%/g)).toHaveLength(1)
    const both={comboSample:pair,secondaryCombo:trio}
    expect(show(picked,both)).toContain('选后三卡')
    expect(show(picked,both)).not.toContain('双卡')
    const brief=show(picked,both,false)
    for (const label of ['双卡 · 易损','376,810场','63.20%']) expect(brief).toContain(label)
    expect(brief).not.toMatch(/三卡|陈旧|74\.69%/)
  }
  for (const hand of [[],['1092'],['1092','1092'],['3018','1068'],[...held,'1068'],[...held,'3123'],['1092','?']])
    expect(show(hand)).not.toMatch(/三卡|74\.69%|1,462场/)
  for (const patch of [{ids:['1092','1092','3123']},{ids:['1092','3018','1068']},
    {partial:true},{games:999},{games:Infinity},{games:1000.5},{winRate:NaN},{winRate:1.01},{winRate:-1},
    {source:'ARAMKit' as const}]) {
    expect(show(held,{comboSample:{...trio,...patch}})).not.toMatch(/三卡|74\.69%|NaN|Infinity/)
  }
  for (const patch of [{hasConflict:true},{referenceOnly:true},{excluded:true},{comboSample:undefined}])
    expect(show(held,patch)).not.toContain('三卡')
  const replacement=show(held,{rerollAction:'reroll'},true,true)
  expect(replacement).toContain('选后三卡')
  expect(replacement).toContain('首选')
  expect(replacement).not.toMatch(/重随|已刷|有余再刷/)
  const small={...trio,games:405}
  expect(show(held,{comboSample:small,secondaryCombo:pair})).toContain('双卡 · 易损')
  expect(show(held,{comboSample:small,secondaryCombo:pair})).not.toContain('三卡')
  for (const patch of [{games:499},{ids:['3018','1092']},{ids:['3018','3018']},{ids:['1068','3123']}])
    expect(show(held,{comboSample:{...pair,...patch}})).not.toMatch(/双卡|63\.20%/)
  expect(show(held,{comboSample:{...pair,games:500}})).toContain('500场')
  expect(show(held,{comboSample:{...trio,games:1000}})).toContain('选后三卡')
})

it('keeps the strongest supported recommendation when a second provider adds an unrelated row',()=>{
  const single:MayhemGuide={...data,pairs:[
    [['1373','2087'],58054,.6917],
    [['1373','2018'],13107,.7565],
    [['1373','1068'],499,.9899],
  ],trios:[],resg:undefined}
  const mixed:MayhemGuide={...single,resg:{...data.resg!,pairs:[
    [['1373','1030'],1684,.5594],
    [['1373','2087'],1151,.7812]
  ]}}
  for(const source of [single,mixed]) {
    const result=nextAugments(source,seed.augments,['1373'])
    expect(result[0]).toMatchObject({id:'2018',games:13107,rate:.7565})
    expect(result[1]).toMatchObject({id:'2087',games:58054,rate:.6917})
    expect(result.some(r=>r.id==='1068')).toBe(false)
  }
  // A marginally higher rate on the smallest admissible sample must not
  // outweigh a much better supported observation.
  const near:MayhemGuide={...mixed,pairs:[[['1373','2018'],500,.70],single.pairs[0]]}
  expect(nextAugments(near,seed.augments,['1373'])[0].games).toBe(58054)
  const third:MayhemGuide={...single,trios:[[['1373','2018','1030'],999,.98]]}
  expect(nextAugments(third,seed.augments,['1373','2018']).some(row=>row.kind==='trio')).toBe(false)
  expect(matchingCombos(third,['1373','2018']).find(row=>row.ids.length===3)?.games).toBe(999)
})

it('uses the same Talon partner when two published pairs tie exactly, in either order',()=>{
  const pairs: MayhemGuide['pairs'] = [
    [['1310','3118'],951,.5247],
    [['1025','1310'],951,.5247]
  ]
  for(const order of [pairs, pairs.slice().reverse()]){
    const snapshot:MayhemGuide={...data,heroId:'91',pairs:[],trios:[],
      resg:{...data.resg!,pairs:order}}
    for(const held of [['1025','3118'],['3118','1025']])
      expect(nextAugments(snapshot,seed.augments,held)[0]).toMatchObject({
        id:'1310',partner:'1025',games:951,rate:.5247,resg:true
      })
  }
})

it('names each shopping target once and distinguishes a completed set from a purchase slot',()=>{
  const formation={cards:['1373','1068'],equipment:['3118','4005','4628'],missing:['4628'],
    games:1115,winRate:.4484,label:'双卡补强 · 视界专注',detail:'视界专注 · 先后未知',supported:false}
  const choice={itemId:'4628',augmentId:'1373',augmentName:'缩小引擎',order:['4005','3118','4628'],
    games:119416,winRate:.4147}
  const line=(setup=formation,target='4628')=>renderToStaticMarkup(
    <FormationReference formation={setup} items={seed.items} target={target}/>).replace(/<[^>]+>/g,'')
  expect(line()).not.toMatch(/视界专注|残疫|帝国指令/)
  for (const term of ['双卡','三件套共现','1,115','44.84%','ResG']) expect(line()).toContain(term)
  expect(line({...formation,missing:['4005','4628']})).toContain('帝国指令')
  expect(line({...formation,missing:['4005','4628']})).not.toContain('视界专注')
  expect(line(formation,'3089')).toContain('后续常配')
  expect(line({...formation,games:499})).toBe('')
  expect(line({...formation,games:999,cards:['1373']})).toBe('')
  const receipt=(patch:Partial<typeof choice>={})=>renderToStaticMarkup(
    <PurchaseReference choice={{...choice,...patch}} items={seed.items}/>).replace(/<[^>]+>/g,'')
  expect(receipt()).not.toContain('视界专注')
  const plain=receipt({augmentId:undefined,augmentName:undefined})
  expect(plain).toContain('本英雄 · 三件套第 3 件')
  expect(plain).not.toContain('缩小引擎')
  for(const term of ['缩小引擎','三件套第 3 件','119,416','41.47%','ARAMKit'])expect(receipt()).toContain(term)
  for (const patch of [{games:499},{winRate:NaN},{winRate:-.1},{winRate:1.2},{itemId:'invalid'},{order:['4005','3118']}])
    expect(receipt(patch)).toBe('')
})

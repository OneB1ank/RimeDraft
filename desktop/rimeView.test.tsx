import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { it, expect } from 'vitest'
import { mayhemFixture } from './helpers/mayhemFixture'
import { FormationPanel } from '../src/renderer/src/components/FormationPanel'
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

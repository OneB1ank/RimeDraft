import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildHeroDetailGuide as guide, buildAugmentReverseDetail as reverse } from '../src/main/data/synergyEngine'
import { buildHeroDetailGuide as original, buildAugmentReverseDetail as oldReverse } from '../src/main/data/synergyEngine.original'
import { jointObservation as joint } from '../src/main/ai/mayhemEvidence'
import { jointObservation as reference } from '../src/main/ai/mayhemEvidence.original'
import type { SeedBundle } from '@shared/types'
import type { MayhemObservations } from '@shared/mayhem'

it('every Plus hero guide still has identical ranking, items and labels',()=>{
  const base: SeedBundle=JSON.parse(readFileSync('resources/seed-data/seed-bundle.json','utf8'))
  const ids=Object.keys(base.heroes)
  expect(ids).toHaveLength(173)
  for(const id of ids) expect(guide(base,id)).toEqual(original(base,id))
  const some=ids[0]
  const card=base.heroAugments[some][0][0]
  const alternate = {...base,cnCalibratedWinRates:{['augment:'+some+':'+card]:0.607}}
  expect(guide(alternate,some)).toEqual(original(alternate,some))
},30000)

it('preserves Plus scoring on precisely the eligible hand and sample subset',()=>{
  let calls = 0
  for (const n of [151,405,500,2000,50000]) for (const g of [300,500,8000]) {
    for (const baseline of [0,299,300,800]) for (const rate of [0.3,0.58,0.77]) {
      const singles=['1','2','3','4'].map(k=>[k,baseline,0.52])
      const data = {heroId:'22',source:{patch:'16.24',mode:'normal'},
        overall:singles,trioSingles:[['1',600,0.55],['2',330,0.52],['3',500,0.5]],
        pairs:[[['1','2'],g,0.6],[['1','3'],g,rate]],
        resg:{pairs:[[['1','4'],g,0.56]],singles},
        trios:[[['1','2','3'],n,rate]]} as unknown as MayhemObservations
      const bundle={mayhem:data,meta:{patch:'16.24',mode:'normal'},augments:{
        1:{name:'候选'},2:{name:'甲'},3:{name:'乙'},4:{name:'丙'}
      }} as unknown as SeedBundle
      for(const keys of [[],['2'],['2','3'],['3','2'],['2','3','4'],['4','3'],['5']]){
        const partners=keys.map(id=>({id}))
        // Use the original implementation on a separately filtered oracle.
        // Its original raw thresholds allowed 151-game triples to affect picks.
        const eligible={...data,pairs:g>=500 ? data.pairs : [],
          resg:{...data.resg!,pairs:g>=500 ? data.resg!.pairs : []},
          trios:n>=1000 && partners.length===2 ? data.trios : []}
        const expected=reference({...bundle,mayhem:eligible},'22','1',partners)
        expect(joint(bundle,'22','1',partners)).toEqual(expected)
        calls++
      }
    }
  }
  expect(calls).toBe(1260)
})

it('all augment reverse lookups match Plus, including equal-score ordering',()=>{
  const data: SeedBundle=JSON.parse(readFileSync('resources/seed-data/seed-bundle.json','utf8'))
  const ids=Object.keys(data.augments)
  for(const id of ids) expect(reverse(data,id)).toEqual(oldReverse(data,id))
  function sample(fn:typeof reverse){
    const times=[]
    for (let run=0;run<3;run++) {
      const start=performance.now()
      for(const id of ids) fn(data,id)
      times.push(performance.now()-start)
    }
    return times
  }
  console.log('Full reverse passes, ms',JSON.stringify({count:ids.length,plus:sample(oldReverse),rust:sample(reverse)}))
},30000)

it('isolates the fresh pair prior from earlier pairs and stage baselines',()=>{
  const data = {heroId:'22',source:{patch:'16.24',mode:'normal',pairDate:'2026-12-25'},
    overall:[['1',10000,0.4],['2',10000,0.42],['3',10000,0.42]],
    recentPairSingles:[['1',10000,0.65],['2',10000,0.62]],recentPairCount:1,
    pairs:[[['1','2'],1000,0.55],[['1','3'],1000,0.55]],
    trios:[],trioSingles:[]} as unknown as MayhemObservations
  const bundle={mayhem:data,meta:{patch:'16.24',mode:'normal'},augments:{
    1:{name:'候选'},2:{name:'新样本'},3:{name:'旧样本'}
  }} as unknown as SeedBundle
  expect(joint(bundle,'22','1',[{id:'2'}])?.points).toBeLessThan(0)
  expect(joint(bundle,'22','1',[{id:'3'}])?.points).toBeGreaterThan(0)
})

it('invalidates mutable cohorts and reuses only complete immutable snapshots',async()=>{
  const {jointScores}=await import('../src/main/data/rustCore')
  const data={overall:[['1',1000,.4],['2',1000,.45]],pairs:[[['1','2'],2500,.57]],
    trioSingles:[],trios:[]} as unknown as MayhemObservations
  const choose=()=>jointScores(data,'1',[{id:'2'}])
  expect(choose()?.points).toBeGreaterThan(0)
  data.overall[1][2]=.72
  expect(choose()?.points).toBeLessThan(0)
  data.pairs[0]=[['1','3'],500,.55]
  expect(choose()).toBeUndefined()
  data.pairs=[[['1','2'],3800,.59]]
  Object.freeze(data)
  expect(choose()?.sample.games).toBe(3800)
  expect(Object.isFrozen(data.pairs[0][0])).toBe(true)
  expect(Object.isFrozen(data.overall[1])).toBe(true)
  expect(choose()?.points).toBeLessThan(0)
})

it('uses identical thresholds in the scoring index and viewer without mutating archived rows',async()=>{
  const {jointScores}=await import('../src/main/data/rustCore')
  const singles=[['1',50000,.50],['2',50000,.5],['3',40000,.54]]
  const data=Object.freeze({overall:singles,trioSingles:singles,
    pairs:[[['1','2'],499,.99]],trios:[[['1','2','3'],999,.99]]
  }) as unknown as MayhemObservations
  const picked=[{id:'2'},{id:'3'}]
  expect(jointScores(data,'1',picked)).toBeUndefined()
  expect(data.pairs[0][1]).toBe(499)
  expect(data.trios[0][1]).toBe(999)
  const pair:MayhemObservations={...data,pairs:[[['1','2'],500,.65]]}
  expect(jointScores(pair,'1',picked)?.sample.games).toBe(500)
  expect(jointScores(pair,'1',picked)?.secondary).toBeUndefined()
  const both:MayhemObservations={...pair,trios:[[['1','2','3'],1000,.68]]}
  const answer=jointScores(both,'1',picked)!
  expect([answer.sample.games,answer.secondary?.games].sort((a,b)=>Number(a)-Number(b))).toEqual([500,1000])
  expect(jointScores(both,'1',[...picked,{id:'4'}])?.secondary).toBeUndefined()
  expect(jointScores(both,'1',[{id:'3'},{id:'4'}])).toBeUndefined()
})

it('resolves equal pair observations by canonical partner ID independently of source order',async()=>{
  const {jointScores}=await import('../src/main/data/rustCore')
  const pairs:MayhemObservations['pairs']=[
    [['1310','3118'],951,.5247],
    [['1310','1025'],951,.5247]
  ]
  for(const order of [pairs,pairs.slice().reverse()]) {
    const table={overall:[],trioSingles:[],trios:[],pairs:order} as unknown as MayhemObservations
    for(const hand of [['1025','3118'],['3118','1025']]) {
      const selected=jointScores(table,'1310',hand.map(id=>({id})))
      expect(selected?.sample.ids).toContain('1025')
      expect(selected?.sample.ids).not.toContain('3118')
    }
  }
})

import { describe, it, expect } from 'vitest'
import { formationPlan, kitWeight, previewFormation, matchesSpellCore } from '../src/main/ai/formationPlan'
import { makeDefaultCardSlots } from '../src/main/game/mockSimulator'
import { inferBuildRoute } from '../src/main/ai/playstyleEngine'
import { computeLocalTacticalAdvice } from '../src/main/ai/tacticalEngine'
import { equipmentSets } from '../src/shared/formations'
import { makeGameState, readSeedBundle } from './helpers/regressionFixtures'
import { mayhemFixture } from './helpers/mayhemFixture'
import { advances, reviewedEdition } from '../src/main/data/mayhemUpdates'
import { buildGithubBugReportUrl } from '../src/shared/diagSanitizer'
import { buildConfigBackupJson, parseConfigBackupJson, DEFAULT_APP_SETTINGS, DEFAULT_USER_PREFERENCES } from '../src/shared/configSchema'
import { sendDiagnosticReport } from '../src/main/diagnostics/reportTransport'

const seed=readSeedBundle()
const ashe=(picks=['1068','1373'],owned:string[]=[])=>makeGameState({
  myHeroId:'22',pickedAugmentIds:picks,currentItemIds:owned,selectedArchetypeId:null
})
function view() {
  const bundle=mayhemFixture(seed)
  bundle.mayhem.resg={
    date:'2026-12-22',singles:[],pairs:[[['1068','1373'],4617,0.4421]],
    equipment:{},kits:{'1068-1373':[[['3118','4005'],2111,0.443391757]]}
  }
  return bundle
}

describe('observed item sets and subsequent advice',()=>{
  it('keeps the observed AP route for Ashe and distinguishes frequency from performance',()=>{
    const data=view()
    const route=formationPlan(data,ashe(),'22','AP')
    expect(route?.games).toBe(2111)
    expect(route?.detail).toMatch(/残疫.*帝国指令.*顺序未知/)
    expect(kitWeight(route,'3118',[])).toBe(0)
    expect(formationPlan(data,ashe(undefined,['3118']),'22','AP')?.missing).toEqual(['4005'])
    expect(formationPlan(data,ashe(undefined,['4005','3118']),'22','AP')).toBeUndefined()
    expect(formationPlan(data,ashe(undefined,['3089']),'22','AP')).toBeUndefined()
    expect(formationPlan(data,ashe(),'22','TANK')).toBeUndefined()
    expect(formationPlan(data,ashe(),'22','AP',id=>id!=='4005')).toBeUndefined()
    data.mayhem.builds={}
    expect(formationPlan(data,ashe(),'22','AP')).toBeUndefined()
  })
  it('previews only sets involving the offered card, and states when a route is inferred',()=>{
    const bundle=view()
    const state=ashe(['1373','1068','2087'])
    const subset=formationPlan(bundle,state,'22','AP')
    expect(subset?.cards).toEqual(['1373','1068'])
    const result=previewFormation(bundle,state,'22','AP',['3118','3089'],'2087')
    expect(result?.text).toContain('推演')
    expect(result?.games).toBeUndefined()
    expect(previewFormation(bundle,state,'22','AP',[],'1068')?.games).toBe(2111)
    expect(formationPlan(bundle,{...state,selectedArchetypeId:'locked'},'22','AP')).toBeUndefined()
    expect(formationPlan(bundle,state,'36','AP')).toBeUndefined()
    expect(formationPlan(bundle,ashe(['1373','1068','1205','1206']),'22','AP')).toBeUndefined()
  })
  it('does not add overlapping observations, accept a stale version or promote a small set',()=>{
    const bundle=view()
    const source=bundle.mayhem.resg!
    source.kits!['1068-1373']=[[['3089','3118'],499,0.95]]
    source.equipment['1068-1373']=[[['3118','3089'],200,0.8]]
    expect(equipmentSets(source,['1373','1068']).map(row=>row[1])).toEqual([499])
    expect(formationPlan(bundle,ashe(),'22','AP')).toBeUndefined()
    source.kits!['1068-1373'][0][1]=1600
    const kit=formationPlan(bundle,ashe(),'22','AP')
    expect(kitWeight(kit,'3118',[])).toBeGreaterThan(0)
    expect(kitWeight(kit,'3118',[])).toBeLessThan(5)
    expect(kitWeight(kit,'3118',['4628'])).toBe(0)
    bundle.mayhem.source.patch='16.23'
    expect(formationPlan(bundle,ashe(),'22','AP')).toBeUndefined()
  })
  it('does not abandon a corroborated spell core for mana items on the third choice',()=>{
    const data=view()
    const m=data.mayhem
    m.builds['2087']={routes:[['ap',['4005','3118','4628'],64842,.5471]],slots:[[],[],[],[],[],[]]}
    m.resg!.pairs.push([['1373','2087'],2199,.7331])
    m.resg!.equipment['1373-2087']=[[['4005','3118','4628'],682,.7493]]
    const ids=['1373','1068','2087']
    expect(matchesSpellCore(data,ashe(ids),'22')).toBe(true)
    const route=(owned:string[])=>inferBuildRoute(data,ashe(ids,owned),seed.heroes['22'])
    expect(route([]).style).toBe('AP')
    expect(route(['3118']).style).toBe('AP')
    expect(route(['3031','6676']).style).toBe('AD_CRIT')
    expect(matchesSpellCore(data,{...ashe(ids),selectedArchetypeId:'22-crit'},'22')).toBe(false)
    const c=['2087','1011','1004']
    const offer=makeGameState({...ashe(ids.slice(0,2)),currentLevel:11,candidateAugmentIds:c,
      cardSlots:makeDefaultCardSlots(c),
      connectionMode:'simulator',simulatorScene:'level-7-pick'})
    const row=computeLocalTacticalAdvice(data,offer,'22',{forHud:true}).situationalCandidates[0]
    expect(row.routePreview?.style).toBe('AP')
    expect(row.formation?.games).toBe(682)
    expect(row.actionDirective).not.toMatch(/魔宗|冰霜之心/)
    m.resg!.equipment['1373-2087'][0][1]=499
    expect(matchesSpellCore(data,ashe(ids),'22')).toBe(false)
    m.resg!.equipment['1373-2087'][0][1]=682
    delete m.builds['2087']
    expect(matchesSpellCore(data,ashe(ids),'22')).toBe(false)
  })
  it('checks single-card samples and does not mix overlapping cohorts',()=>{
    const data=view()
    data.mayhem.resg!.singles=[['1373',50000,0.42]]
    data.mayhem.resg!.kits!['1373']=[[['3118','4005'],29439,0.4569]]
    expect(formationPlan(data,ashe(['1373']),'22','AP')?.games).toBe(29439)
    expect(formationPlan(data,ashe(),'22','AP')?.games).toBe(2111)
    data.mayhem.resg!.kits!['1373'][0][1]=999
    expect(formationPlan(data,ashe(['1373']),'22','AP')).toBeUndefined()
  })
})

describe('independent desktop edition',()=>{
  it('accepts old settings without carrying automatic reporting into this product',()=>{
    const backup=buildConfigBackupJson(DEFAULT_USER_PREFERENCES,DEFAULT_APP_SETTINGS)
    const body=JSON.parse(backup)
    expect(body.app).toBe('RimeDraft')
    body.app='HexBuddy'
    body.prefs.enableAutomaticDiagnostics=true
    expect(parseConfigBackupJson(JSON.stringify(body)).prefs.enableAutomaticDiagnostics).toBe(false)
    body.app='random'
    expect(()=>parseConfigBackupJson(JSON.stringify(body))).toThrow()
  })
  it('never includes local diagnostic details in URLs or sends to the original project',async()=>{
    const url=new URL(buildGithubBugReportUrl({version:'0.2.0',diagnostics:'private'}))
    expect(url.origin+url.pathname).toBe('https://github.com/OneB1ank/RimeDraft/issues/new')
    expect(url.href).not.toContain('private')
    let attempted=false
    await expect(sendDiagnosticReport(async()=>{attempted=true;throw Error('unexpected request')},
      {} as never,new AbortController(),0)).rejects.toThrow(/手动反馈/)
    expect(attempted).toBe(false)
  })
  it('only installs a compatible edition without a date regression',()=>{
    const base={...reviewedEdition,pairDate:'2026-12-25'}
    const latest={...base,linkVersion:1}
    expect(advances(base,latest)).toBe(true)
    expect(advances(latest,base)).toBe(false)
    expect(advances(latest,latest)).toBe(false)
    expect(advances({...base,trioDate:'2026-12-26'},latest)).toBe(false)
    expect(advances({...base,patch:'16.23'},latest)).toBe(false)
  })
})

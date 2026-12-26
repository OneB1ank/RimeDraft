// Node 24. Replay local, verified extension observations through the same
// TypeScript planner as the desktop. No Electron or game process is needed.
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { readFileSync, createReadStream, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { basename, join, posix, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { installEditions } from '../desktop/editions.mjs'
import { routes } from '../desktop/routes.mjs'
import { connectKernel } from '../desktop/kernel.mjs'
import { optimizePack } from '../desktop/packCache.mjs'

const [plus, filename, out, nativeCore] = process.argv.slice(2)
if (!filename) throw Error('Usage: node tools/check_routes.mjs PINNED_PLUS FILE.hbm [REPORT.json] [TRUSTED_BUILD/rimedraft.dll]')
const file = resolve(filename)
const assets = new Map()
const asset = n => readFileSync(new URL('../desktop/'+n,import.meta.url),'utf8').replaceAll('\r\n','\n')
const read = k => assets.get(k) ?? readFileSync(join(plus,k),'utf8').replaceAll('\r\n','\n')
const write = (k,v) => assets.set(k,v)
const once = (s,a,b) => {
  assert.equal(s.split(a).length,2,'Missing '+a)
  return s.replace(a,()=>b)
}
const links = JSON.parse(asset('links.json'))
const hash=createHash('sha256')
for await(const buf of createReadStream(file)) hash.update(buf)
assert.equal(hash.digest('hex'),links.sha256,'Unsupported file')
installEditions({read,write,asset,once,assert})
optimizePack({read,write,once})
function between(s,a,b,r){
  const i=s.indexOf(a), j=s.indexOf(b,i+a.length)
  assert.ok(i>=0 && j>i,'Missing '+a+' / '+b)
  return s.slice(0,i)+r+s.slice(j)
}
routes({read,write,asset,once,between})
if (nativeCore) {
  assert.equal(basename(nativeCore),'rimedraft.dll')
  // Load Koffi from the pinned checkout. Use an explicit build artifact,
  // without importing Electron or exercising any live game/desktop API.
  const ts=between(asset('rustCore.ts'),'  const nodeRequire =','  const library =',
    '  const nodeRequire = createRequire('+JSON.stringify(resolve(plus,'package.json'))+')\n'+
    '  const file = '+JSON.stringify(resolve(nativeCore))+'\n')
  write('src/main/data/rustCore.ts',ts)
  connectKernel({read,write,once,between})
}
// Resolve the pinned, read-only TypeScript modules in memory. The only
// evidence accessor this planner uses is observationsFor, unchanged by Rust.
registerHooks({
  resolve(id,ctx,next) {
    if (id.startsWith('audit:')) return {url:id,shortCircuit:true}
    if (!ctx.parentURL?.startsWith('audit:') || id.startsWith('node:')) return next(id,ctx)
    const path = id.startsWith('@shared/') ? 'src/shared/'+id.slice(8)
      : posix.join(posix.dirname(ctx.parentURL.slice(6)),id)
    assert.match(path,/^src\/[\w/-]+$/)
    return {url:'audit:'+path+'.ts',shortCircuit:true}
  },
  load(url,ctx,next) {
    if (!url.startsWith('audit:')) return next(url,ctx)
    const source=stripTypeScriptTypes(read(url.slice(6)),{mode:'transform'})
    return {source,format:'module',shortCircuit:true}
  }
})
const {MayhemPack}=await import('audit:src/main/data/mayhemPack.ts')
const {formationPlan,previewFormation,kitWeight}=await import('audit:src/main/ai/formationPlan.ts')
const {nextAugments}=await import('audit:src/renderer/src/components/nextAugments.ts')
const seed=JSON.parse(read('resources/seed-data/seed-bundle.json'))
const pack=await MayhemPack.open(file)
assert.ok(pack?.compatible(seed))
const base=pack.withProfiles(seed)
const state=(myHeroId,pickedAugmentIds,currentItemIds=[])=>({myHeroId,pickedAugmentIds,currentItemIds})
const report={examples:[],tiers:{},candidatePairs:0,matched:0,afterFirstItem:0,smallest:Infinity,heroes:0,boostable:0}

const {purchaseChoices}=await import('audit:src/main/ai/purchaseEvidence.ts')
const {planFountainSubItems}=await import('audit:src/main/ai/subItemPlanner.ts')
// A 429-game augment route used to claim the same items before the
// UI rejected it. The surviving route belongs to the whole champion.
const annie=await pack.forHero(base,'1')
const held='1002'
assert.equal(base.augments[held].name,'尖端发明家')
const weak=annie.mayhem.builds[held].routes.find(([kind,order,n])=>
  kind==='ap' && order[0]==='3118' && n===429)
assert.deepEqual(weak,['ap',['3118','4646','4645'],429,.4382])
const steps=[]
for(let i=0;i<3;i++) {
  const owned=weak[1].slice(0,i)
  const options=purchaseChoices(annie,state('1',[held],owned),'1','AP')
  assert.ok(options.every(row=>row.games>=500))
  const ref=options.find(row=>row.itemId===weak[1][i])
  assert.ok(ref && ref.augmentId===undefined && ref.games===77635 && ref.winRate===.4889)
  assert.deepEqual(ref.order,['3118','4646','4645'])
  steps.push({item:base.items[ref.itemId].name,games:ref.games,scope:'champion'})
}
const balance=(gold,extra)=>planFountainSubItems(base,'4628',[],gold,extra).shortfallAfterComponents
const goldChecks=[balance(2400),balance(1200,'3916')]
assert.deepEqual(goldChecks,[300,2300])
report.purchases={steps,goldChecks}

const cases=[
  ['22',['1068','1373'],'AP',2111,['3118','4005']],
  ['13',['1311','3036'],'AP',3502,['3089','6657']],
  ['236',['1092','3123'],'AD_CRIT',4674,['3031','6676']],
  ['36',['1152','1353'],'TANK',6482,['3083','3084']]
]
for (const [hero,ids,style,games,items] of cases) {
  const bundle=await pack.forHero(base,hero)
  const picks=state(hero,ids)
  const route=formationPlan(bundle,picks,hero,style)
  assert.equal(route?.games,games,hero+' '+JSON.stringify(route))
  assert.deepEqual(route.equipment,items)
  const preview=previewFormation(bundle,picks,hero,style,[],ids[0])
  assert.equal(preview?.games,games)
  const follow=formationPlan(bundle,state(hero,ids,[items[0]]),hero,style)
  assert.deepEqual(follow?.missing,[items[1]])
  // A frequently observed three-item set can still suggest its final component.
  const extra=formationPlan(bundle,state(hero,ids,items),hero,style)
  if (extra) {
    assert.equal(extra.equipment.length,3)
    assert.equal(extra.missing.length,1)
    assert.ok(!items.includes(extra.missing[0]) && extra.games>=500)
  }
  const next=nextAugments(bundle.mayhem,base.augments,ids)
  report.examples.push({hero:base.heroes[hero].name,style,description:route.detail,follow:follow.label,completed:extra?.label,
    next:next.map(v=>[base.augments[v.id].name,v.kind,v.games,v.rate])})
}
if (nativeCore) {
  const {computeLocalTacticalAdvice}=await import('audit:src/main/ai/tacticalEngine.ts')
  const {makeGameState}=await import('audit:tests/helpers/regressionFixtures.ts')
  report.replay=[]
  for(const [id,ids,expectedStyle,games,items] of cases) {
    const data=await pack.forHero(base,id)
    const sample=state(id,ids)
    const stages=[]
    for(const owned of [[],items.slice(0,1),items]) {
      const scenario=makeGameState({...sample,currentItemIds:owned,
        connectionMode:'simulator',simulatorScene:'fountain-buy',currentGold:2400,currentLevel:9,isDead:true})
      const plan=computeLocalTacticalAdvice(data,scenario,id,{forHud:true,drawerOpen:true})
      const pick=plan.immediateNextItem?.itemId
      assert.ok(!pick || !owned.includes(pick))
      if(plan.formation) {
        assert.ok(!plan.formation.missing.some(k=>owned.includes(k)))
        assert.ok(plan.formation.missing.every(k=>plan.dynamicBuildPlan.some(s=>s.itemId===k&&!s.owned)))
      }
      const compact=computeLocalTacticalAdvice(data,scenario,id,{forHud:true,drawerOpen:false})
      assert.equal(compact.dynamicBuildPlan.find(s=>!s.owned)?.itemId,pick)
      stages.push({owned,style:plan.route.style,advice:plan.formation?.label,
        next:pick && base.items[pick]?.name,route:plan.dynamicBuildPlan.map(v=>base.items[v.itemId]?.name)})
    }
    const held=ids.slice(0,1)
    const candidates=[ids[1],...data.heroAugments[id].map(r=>r[0]).filter(k=>!ids.includes(k)).slice(0,2)]
    const offer=makeGameState({...state(id,held),candidateAugmentIds:candidates,currentLevel:7,
      cardSlots:candidates.map((augmentId,slotIndex)=>({augmentId,slotIndex})),
      connectionMode:'simulator',simulatorScene:'level-7-pick'})
    const cards=computeLocalTacticalAdvice(data,offer,id,{forHud:true}).situationalCandidates
    assert.equal(cards.length,3)
    report.replay.push({id,expectedStyle,games,stages,offer:cards.map(c=>({
      label:base.augments[c.augmentId].name,style:c.routePreview?.style,preview:c.formation?.text,action:c.actionDirective
    }))})
  }
  console.log('REPLAY',JSON.stringify(report.replay))
}
const tiers=[151,300,500,1000]
for (const n of tiers) report.tiers[n]={trios:0,heroes:0}
const styles=['AP','AD_CRIT','AD_ONHIT','AD_CASTER','TANK','SUPPORT']
const timings=[]
const cpu=process.cpuUsage()
for(const id of Object.keys(base.heroes)) {
  const hero=await pack.forHero(base,id)
  const data=hero.mayhem
  assert.equal(data.heroId,id)
  for(const n of tiers){
    const count=data.trios.filter(row=>row[1]>=n).length
    report.tiers[n].trios+=count
    if(count)report.tiers[n].heroes++
  }
  const pairs=new Set([...Object.keys(data.resg.equipment),...Object.keys(data.resg.kits)].filter(k=>k.includes('-')))
  let matched=0
  for(const key of pairs) {
    if(![...(data.resg.equipment[key]??[]),...(data.resg.kits[key]??[])].some(row=>row[1]>=500))continue
    report.candidatePairs++
    const ids=key.split('-')
    for(const style of styles) {
      const start=performance.now()
      const plan=formationPlan(hero,state(id,ids),id,style,undefined,ids[0])
      timings.push(performance.now()-start)
      if(!plan)continue
      assert.equal(plan.cards.length,2)
      assert.deepEqual(plan.cards,ids)
      assert.ok(plan.games>=500 && plan.missing.length>=2)
      report.smallest=Math.min(report.smallest,plan.games)
      const [first]=plan.missing
      if(kitWeight(plan,first,[])>0)report.boostable++
      const pending=formationPlan(hero,state(id,ids,[first]),id,style,undefined,ids[1])
      if(pending) {
        assert.ok(!pending.missing.includes(first))
        report.afterFirstItem++
      }
      matched++
      break
    }
  }
  report.matched+=matched
  if(matched)report.heroes++
}
assert.equal(report.tiers[151].trios,638)
assert.equal(report.tiers[500].trios,10)
assert.equal(report.tiers[1000].trios,2)
assert.ok(report.matched>0)
const elapsed=process.cpuUsage(cpu)
timings.sort((a,b)=>a-b)
report.performance={calls:timings.length,medianMs:timings[Math.floor(timings.length/2)],
  p95Ms:timings[Math.floor(timings.length*.95)],cpuMsIncludingReads:(elapsed.user+elapsed.system)/1e3}
await pack.close()
if(out)writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({...report,replay:undefined}))

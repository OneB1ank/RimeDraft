// Local audit, run under Node 24 with a clean directory for the install test.
// Load the same TypeScript transformations used by Windows, without importing Electron.
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { installEditions } from '../desktop/editions.mjs'
const [plus, old, current, temp] = process.argv.slice(2)
if (!temp) throw Error('Usage: node tools/verify_links.mjs PLUS PAIRS.hbm LINKED.hbm NEW_DIRECTORY')
const cache = new Map()
function once(s,before,after) {
  assert.equal(s.split(before).length,2,before)
  return s.replace(before,()=>after)
}
function read(name) {
  return cache.get(name) ?? readFileSync(join(plus,name),'utf8').replaceAll('\r\n','\n')
}
function write(name,body){cache.set(name,body)}
function asset(name){return readFileSync(new URL('../desktop/'+name, import.meta.url),'utf8').replaceAll('\r\n','\n')}
installEditions({read,write,asset,once,assert})
// Pick up only the loader changes here, not renderer adaptation.
const { optimizePack } = await import('../desktop/packCache.mjs')
optimizePack({read,write,once})
function uri(name) {
  const source = read('src/main/data/'+name+'.ts').replace(
    /from '\.\/(mayhemPack|mayhemSchema)'/g,(_,child)=>"from '"+uri(child)+"'")
  const js=stripTypeScriptTypes(source,{mode:'transform'})
  return 'data:text/javascript;base64,'+Buffer.from(js).toString('base64')
}
const {MayhemUpdates,advances}=await import(uri('mayhemUpdates'))
const seed=JSON.parse(read('resources/seed-data/seed-bundle.json'))
const signal=new AbortController().signal
const local=join(temp,'sample-local.hbm')
mkdirSync(temp)
const updates=new MayhemUpdates(local)
assert.equal(updates.status(seed).available,true)
await assert.rejects(()=>updates.install(join(plus,'package.json'),seed,signal))
assert.equal(existsSync(local),false)
await updates.install(resolve(old),seed,signal)
const before=updates.status(seed)
assert.equal(before.available,true)
assert.equal(before.version.pairDate,'2026-12-25')
await assert.rejects(()=>updates.install(old,seed,signal),/已包含/)
await updates.install(resolve(current),seed,signal)
assert.equal(updates.status(seed).available,false)
const after=updates.status(seed)
assert.equal(after.version.linkVersion,1)
assert.equal(advances(after.version,before.version),false)
assert.equal(advances({...before.version,trioDate:'2026-12-26'},after.version),false)
const reloaded=new MayhemUpdates(local)
await reloaded.load()
const reader=reloaded.active(seed)
assert.equal(reader.info().heroes,173)
const base=reader.withProfiles(seed)
const hero=await reader.forHero(base,'22')
assert.ok(hero.mayhem.pairs.some(([ids,n])=>ids.includes('1373')&&ids.includes('2087')&&n===70481))
assert.ok(hero.mayhem.trios.some(([ids,n])=>ids.includes('1373')&&ids.includes('1068')&&ids.includes('2087')&&n===405))
assert.ok(hero.mayhem.resg.kits['1068-1373'].some(([ids,n])=>ids.join(',')==='3118,4005'&&n===2111))
assert.equal((await reader.purchases(base,'22',null)).heroId,'22')
assert.equal(await reader.forHero(base,'22'),hero)
reader.releaseBrowseCache()
assert.notEqual(await reader.forHero(base,'22'),hero)
const ids=Object.keys(base.heroes)
let trios=0,big=0,single2=0,pair2=0,pair3=0
const timings=[]
const cpu=process.cpuUsage()
for (const id of ids) {
  const start=performance.now()
  const view=await reader.forHero(base,id)
  assert.equal(view.mayhem?.heroId,id)
  timings.push(performance.now()-start)
  trios+=view.mayhem.trios.length
  big+=view.mayhem.trios.filter(row=>row[1]>=500).length
  for (const [key,kits] of Object.entries(view.mayhem.resg.kits))
    for(const [items] of kits)
      if(!key.includes('-')) single2++
      else if(items.length===2) pair2++
      else pair3++
}
const elapsed=process.cpuUsage(cpu)
timings.sort((a,b)=>a-b)
assert.deepEqual([trios,big,single2,pair2,pair3],[638,10,55042,7827,434])
const report = {heroes:ids.length,trios,big,single2,pair2,pair3,
  version:after.version,cpuMs:(elapsed.user+elapsed.system)/1000,
  medianMs:timings[86],p95Ms:timings[164],maxRSSKiB:process.resourceUsage().maxRSS}
await reader.close()
await reloaded.restore()
assert.equal(existsSync(local),false)
writeFileSync(join(temp,'verified.json'),JSON.stringify(report,null,2),{flag:'wx'})
console.log('PASS: upgrade, reject downgrade, cache reset, hero lookups, purchases, restore',report)

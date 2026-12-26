import { instrument } from './benchmark.mjs'
import { optimize } from './optimize.mjs'
// Apply only to an isolated, pinned Plus checkout. Never edit the user's Plus tree.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const plus = join(root, '.plus-build')
const git = (...args) => execFileSync('git',args,{cwd:plus,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),'9af16b7d9f493c4e0dd6eb2e2c7494ef42c6ae45')
const read = file => readFileSync(join(plus,file),'utf8').replaceAll('\r\n','\n')
const write = (file,text) => writeFileSync(join(plus,file),text)
function between(s, start, end, replace) {
  const first=s.indexOf(start), last=s.indexOf(end,first+start.length)
  assert.ok(first>=0 && last>first,'Missing source anchors: '+start+' / '+end)
  return s.slice(0,first)+replace+s.slice(last)
}
function once(s, before, after) {
  assert.equal(s.split(before).length,2,'Expected one '+before)
  return s.replace(before,()=>after)
}

const smoke = 'tests/native/electron-smoke.ts'
if(process.argv[2] === 'baseline'){
  assert.equal(git('status','--porcelain','--untracked-files=no'),'')
  const measure=readFileSync(join(root,'desktop','measure.inc'),'utf8')
  let test = read(smoke)
  test=once(test, "  await check(\n    'CN stats privacy UI",measure+"\n  await check(\n    'CN stats privacy UI")
  // Keep the original network-free baseline. A separate visual pass permits
  // only image GETs from the game's known CDNs, never client APIs or telemetry.
  test=once(test,'(_details, callback) => callback({ cancel: true })',`(details, callback) => {
    const url = new URL(details.url)
    const allow = process.env.RD_IMAGE_CHECK === '1' &&
      details.resourceType === 'image' && details.method === 'GET' &&
      url.protocol === 'https:' && !url.port &&
      ['game.gtimg.cn','raw.communitydragon.org','ddragon.leagueoflegends.com','cdn.communitydragon.org','ddragon.canisback.com'].includes(url.hostname)
    callback({cancel: !allow})
  }`)
  test=once(test,'    const image = await hud.webContents.capturePage()',
    '    await settleImages(hud)\n    const image = await hud.webContents.capturePage()')
  const drawer="    await writeFile(\n      join(reportDir, 'hud-shopping-drawer.png')"
  test=once(test,drawer,'    await settleImages(hud)\n'+drawer)
  write(smoke,test)
  instrument({read,write,once,fixture:name=>readFileSync(join(root,'desktop',name+'.inc'),'utf8')})
  process.exit(0)
}
function applyPerformanceChanges(){
  const fragment=name=>readFileSync(join(root,'desktop',name+'.inc'),'utf8')
  optimize({read,write,once,between,assert,rankWindow:fragment('rank')})
  instrument({read,write,once,fixture:fragment('timers')})
  assert.equal(git('diff','--name-only','HEAD','--','src/renderer','src/preload','src/main/window'),
    ['src/main/window/windowManager.ts','src/renderer/src/components/HeroGuide.tsx'].join('\n'))
  assert.ok(existsSync(join(plus,'resources/native/hexbuddy-ocr.exe')))
  console.log('Pinned Plus UI, sandboxed preload, scoped renderer optimizations.')
}
if(process.argv[2]==='optimize'){
  assert.ok(read('src/main/data/synergyEngine.ts').includes('guideScores'))
  applyPerformanceChanges()
  process.exit(0)
}
assert.ok(['hybrid','rust'].includes(process.argv[2]))
assert.equal(git('diff','--name-only','--','src','package.json'),'')
assert.ok(read(smoke).includes('guide.png'),'Run baseline preparation first')
const pkg=JSON.parse(read('package.json'))
pkg.name='rimedraft'
pkg.version='0.1.1'
pkg.description='霜策 · HexBuddy Plus 界面与 Rust 选卡引擎'
pkg.homepage='https://github.com/OneB1ank/RimeDraft'
pkg.repository.url=pkg.homepage+'.git'
pkg.bugs.url=pkg.homepage+'/issues'
pkg.license='GPL-3.0-only'
pkg.build.appId='io.github.oneb1ank.rimedraft'
pkg.build.productName='RimeDraft'
pkg.build.nsis.shortcutName='霜策 RimeDraft'
pkg.build.win.extraResources.push({from:'resources/native/rimedraft.dll', to:'native/rimedraft.dll'})
for(const name of ['LICENSE','NOTICE.md','README.md']){
  copyFileSync(join(root,name),join(plus,'resources','native',name))
  pkg.build.win.extraResources.push({from:'resources/native/'+name,to:'licenses/RimeDraft/'+name})
}
write('package.json',JSON.stringify(pkg,null,2)+'\n')
copyFileSync(resolve(process.env.CARGO_TARGET_DIR || join(root,'target'),'release','rimedraft.dll'),
  join(plus,'resources/native/rimedraft.dll'))
copyFileSync(join(root,'desktop','rustCore.ts'),join(plus,'src/main/data/rustCore.ts'))
write('src/shared/appBrand.ts',"export const APP_NAME = '霜策 RimeDraft'\n")

// Separate update manifests, executable names, startup task and temporary files.
for(const file of [...readdirSync(join(plus,'src/main/updater')).filter(s=>s.endsWith('.ts')).map(s=>'src/main/updater/'+s),
  'src/main/system/windowsStartupTask.ts']){
  const text=read(file)
  const out=text.replaceAll('OneB1ank/hex-aram-assistant-plus','OneB1ank/RimeDraft')
    .replaceAll('HexBuddyPlus','RimeDraft').replaceAll('hexbuddy-plus-updates','rimedraft-updates')
    .replaceAll('HexBuddy Plus','霜策 RimeDraft')
  if(out!==text)write(file,out)
}
assert.ok(read('src/main/updater/updateRelease.ts').includes("GITHUB_REPO = 'OneB1ank/RimeDraft'"))
const synergy='src/main/data/synergyEngine.ts'
let guide=read(synergy)
guide=once(guide,'  const tempStats = rawRows','  const scores = guideScores(bundle, heroId, hero.smoothedWinRate)\n  const tempStats = rawRows')
guide=once(guide,'.map(([augId, games, wins, lowSampleNum]) => {','.map(([augId, games, wins, lowSampleNum], index) => {')
guide=between(guide,'      const provisional = bundle.provisionalAugments','      const boundRaw =',
  '      const swr = scores[index * 7 + 5]\n      const delta = scores[index * 7 + 6]\n')
guide=between(guide,'  for (const [heroId, rows] of Object.entries(bundle.heroAugments)) {','    const [, games, wins] = hit',
  '  for (const [heroId, hit] of reverseHits(bundle.heroAugments, augmentId)) {\n    const hero=bundle.heroes[heroId]\n    if (!hero) continue\n')
write(synergy,"import { guideScores, reverseHits } from './rustCore'\n"+guide)

const evidence='src/main/ai/mayhemEvidence.ts'
let joint=read(evidence)
joint=between(joint,'// A hero can have','const singleTables','')
joint=joint.replace('ComboObservation, ','').replace('SeedBundle, SituationalAugmentEval','SeedBundle')
joint=between(joint,'  type Match = {','  const { ids, source, games, winRate } = sample',
  '  const primary = jointScores(data,id,partners)\n  if (!primary) return\n  const {sample,points,secondary,highlight}=primary\n')
joint=between(joint,'  const opposed = other','  const warning =',
  "  const extra = secondary ? '；另有' + (secondary.ids.length === 3 ? '三卡' : '双卡') + secondary.games + '场，仅展示' : ''\n")
joint=once(joint,'secondary: other?.sample,','secondary,')
write(evidence,"import { jointScores } from '../data/rustCore'\n"+joint)

// Preserve the original functions as test oracles outside the production entry.
for(const file of [synergy,evidence]){
  write(file.replace('.ts','.original.ts'),git('show','HEAD:'+file)+'\n')
}
write('tests/rimeParity.test.ts',readFileSync(join(root,'desktop','parity.test.ts'),'utf8'))

// Keep Plus's two-step validation and pin both supported offline files.
// Purchase pages retain their original ARAMKit date. Only pair samples change.
const pairEdition = JSON.parse(readFileSync(join(root,'desktop','pairs.json'),'utf8'))
assert.equal(pairEdition.date,'2026-12-25')
assert.match(pairEdition.sha256,/^[a-f0-9]{64}$/)
assert.ok(Number.isSafeInteger(pairEdition.bytes) && pairEdition.bytes>0)
const update='src/main/data/mayhemUpdates.ts'
let u=read(update)
u=once(u,'export const reviewedEdition = {','const pairEdition = '+JSON.stringify(pairEdition)+'\nexport const reviewedEdition = {')
u=once(u,"label: '16.24 · 12/24 · ResG 12/22'", "label: '16.24 · 双卡 12/25 · 三卡 12/24 · 出装 12/20'")
u=once(u,'  private async verified(',`  private bySize(size: number) {
    if (size===this.edition.bytes) return this.edition
    if (this.edition===reviewedEdition && size===pairEdition.bytes) return pairEdition
  }

  private async verified(`)
u=once(u,'    if (!info.isFile() || info.size !== this.edition.bytes) return',
  '    const expected = this.bySize(info.size)\n    if (!info.isFile() || !expected) return')
u=once(u,"hash.digest('hex') !== this.edition.sha256","hash.digest('hex') !== expected.sha256")
u=once(u,'input.size !== this.edition.bytes','!this.bySize(input.size)')
u=once(u,'    if (this.local?.compatible(base) && newerEdition(bundled?.info().version, this.edition))',
  '    if (this.local?.compatible(base) && (newerEdition(bundled?.info().version, this.edition) || (this.local.info().version.pairDate && !bundled?.info().version.pairDate)))')
u=once(u,'    const available = compatible && pack !== this.local && newerEdition(info?.version, this.edition)',
  '    const available = compatible && ((pack !== this.local && newerEdition(info?.version, this.edition)) || (this.edition === reviewedEdition && !info?.version.pairDate))')
u=once(u,"              : '已启用扩展，未发现更新的已核验版本。'",
  "              : info?.version.pairDate ? '双卡 12/25 · 三卡 12/24 · 出装 12/20。保留榜外旧双卡。' : '已启用扩展，未发现更新的已核验版本。'")
write(update,u)

const types='src/shared/mayhem.ts'
write(types,once(once(read(types),'export interface MayhemSource {','export interface MayhemSource {\n  pairDate?: string'),
  'export interface MayhemChunk extends CommonObservations {',
  'export interface MayhemChunk extends CommonObservations {\n  recentPairCount?: number\n  recentPairSingles?: Observation[]'))
const loader='src/main/data/mayhemPack.ts'
write(loader,once(read(loader),'      resgDate: header.resgDate','      pairDate: header.pairDate,\n      resgDate: header.resgDate'))
const schema='src/main/data/mayhemSchema.ts'
write(schema,once(read(schema),'    combos(value.pairs, 2) &&',`    combos(value.pairs, 2) &&
    ((value.recentPairCount === undefined && value.recentPairSingles === undefined) ||
      (typeof value.recentPairCount === 'number' && Number.isSafeInteger(value.recentPairCount) &&
       value.recentPairCount>=0 && Array.isArray(value.pairs) &&
       value.recentPairCount<=value.pairs.length && singles(value.recentPairSingles))) &&`))

if(process.argv[2]==='rust') applyPerformanceChanges()

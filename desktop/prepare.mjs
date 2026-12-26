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
  write(smoke,test)
  process.exit(0)
}
assert.equal(process.argv[2],'rust')
assert.equal(git('diff','--name-only','--','src','package.json'),'')
assert.ok(read(smoke).includes('guide.png'),'Run baseline preparation first')
const pkg=JSON.parse(read('package.json'))
pkg.name='rimedraft'
pkg.version='0.1.0'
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
// The renderer, layout, preload and its entire window API must stay intact.
assert.equal(git('status','--porcelain','--','src/renderer','src/preload','src/main/window'),'')
assert.ok(existsSync(join(plus,'resources/native/hexbuddy-ocr.exe')))
console.log('Plus renderer, HUD, window management and preload match the pinned source.')

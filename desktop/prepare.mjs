import { connectKernel } from './kernel.mjs'
import { instrument } from './benchmark.mjs'
import { installEditions } from './editions.mjs'
import { optimizePack } from './packCache.mjs'
import { brand } from './brand.mjs'
import { hibernate } from './hibernate.mjs'
import { catalog } from './catalog.mjs'
import { createRequire } from 'node:module'
import { lightSearch } from './lightSearch.mjs'
import { smallTitles } from './smallTitles.mjs'
import { ocrFrames } from './ocrFrames.mjs'
import { optimizeMatcher } from './ocrMatcher.mjs'
import { readability } from './readability.mjs'
import { routes } from './routes.mjs'
import { native } from './native.mjs'
import { optimize } from './optimize.mjs'
// Apply only to an isolated, pinned Plus checkout. Never edit the user's Plus tree.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, copyFileSync, readdirSync, existsSync } from 'node:fs'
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

const asset=name=>readFileSync(join(root,'desktop',name),'utf8').replaceAll('\r\n','\n')
const context={read,write,once,between,assert,asset}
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
function finish() {
  assert.ok(read('src/main/index.ts').includes('--optimize-for-size'))
  brand(context)
  optimizePack(context)
  hibernate(context)
  routes(context)
  readability(context)
  optimizeMatcher(context)
  ocrFrames(context)
  smallTitles(context)
  catalog(context)
  lightSearch({...context,pinyin:createRequire(join(plus,'package.json'))('pinyin-pro').pinyin})
  native(context)
  for (const name of ['rimeFormation.test.ts','rimeView.test.tsx'])
    write('tests/'+name,asset(name))
  for (const target of ['web','node']) {
    const file='tsconfig.'+target+'.json'
    const config=JSON.parse(read(file))
    config[target==='web'?'include':'exclude'].push('tests/rimeView.test.tsx')
    write(file,JSON.stringify(config,null,2)+'\n')
  }

  const pkg=JSON.parse(read('package.json'))
  pkg.version='0.2.0'
  pkg.build.win.icon='resources/rimedraft.ico'
  // All Windows runtime assets are already installed next to app.asar.
  // Do not bundle a second copy of seed data, native files or artwork.
  assert.ok(pkg.build.files.includes('resources/**/*'))
  pkg.build.files=pkg.build.files.filter(pattern=>!pattern.replace(/^!/,'').startsWith('resources/'))
  const seed=pkg.build.win.extraResources.find(row=>row.to==='seed-data')
  assert.ok(seed)
  seed.filter=['seed-bundle.json','augment-icon-fingerprints.json','augment-ocr-aliases.json']
  const ocr=pkg.build.win.extraResources.find(row=>row.to==='native/hexbuddy-ocr.exe')
  assert.ok(ocr)
  ocr.from='resources/native/rimedraft-ocr.exe'
  ocr.to='native/rimedraft-ocr.exe'
  copyFileSync(join(plus,'resources/native/hexbuddy-ocr.exe'),join(plus,ocr.from))
  for(const icon of ['icon.png','tray.png']) pkg.build.win.extraResources.push({from:'resources/'+icon,to:icon})
  write('package.json',JSON.stringify(pkg,null,2)+'\n')
  // Only these tracked files may be adapted. Never change the preload API.
  const expected=[
    "src/main/window/systemTray.ts",
    "src/main/window/windowManager.ts",
    "src/renderer/index.html",
    "src/renderer/src/App.tsx",
    "src/renderer/src/MainWorkspace.tsx",
    "src/renderer/src/components/AugmentDex.tsx",
    "src/renderer/src/components/CommandPalette.tsx",
    "src/renderer/src/components/CommandItemDetail.tsx",
    "src/renderer/src/components/commandItemSearch.ts",
    "src/renderer/src/components/PurchaseTable.tsx",
    "src/renderer/src/components/GuideElements.tsx",
    "src/renderer/src/components/GuideOverview.tsx",
    "src/renderer/src/components/guideRows.ts",
    "src/renderer/src/components/HeroGuide.tsx",
    "src/renderer/src/components/MayhemExplorer.tsx",
    "src/renderer/src/components/NextAugmentPanel.tsx",
    "src/renderer/src/components/SimulatorBar.tsx",
    "src/renderer/src/components/TierRadar.tsx",
    "src/renderer/src/components/nextAugments.ts",
    "src/renderer/src/features/hud/components/HudFountainRoadmap.tsx",
    "src/renderer/src/features/hud/components/HudFountainItemStrip.tsx",
    "src/renderer/src/features/hud/components/HudSimulatorUnderlay.tsx",
    "src/renderer/src/features/hud/components/HudSimulatorDock.tsx",
    "src/renderer/src/features/hud/components/HudSpatialBadgesLayer.tsx",
    "src/renderer/src/features/hud/components/HudTopControlBar.tsx",
    "src/renderer/src/features/hud/components/SpatialCardBadge.tsx",
    "src/renderer/src/features/hud/components/RerollCounter.tsx",
    "src/renderer/src/features/settings/components/HudAppearancePreview.tsx",
    "src/renderer/src/features/settings/hooks/useDiagnosticReports.ts",
    "src/renderer/src/features/settings/sections/AboutDiagnosticsSection.tsx",
    "src/renderer/src/features/settings/sections/DiagnosticReportsSection.tsx",
    "src/renderer/src/features/settings/sections/ExperimentalClientSection.tsx",
    "src/renderer/src/features/settings/sections/GeneralSection.tsx",
    "src/renderer/src/features/settings/sections/HudAppearanceSection.tsx",
    "src/renderer/src/features/settings/sections/MayhemPackageCard.tsx",
    "src/renderer/src/features/settings/sections/UpdateChannelSection.tsx",
    "src/renderer/src/hooks/useWorkspaceBootstrap.ts",
    "src/renderer/src/theme/explorer.css",
    "src/renderer/src/theme/workspace.css"
]
  const paths=git('diff','--name-only','HEAD','--','src/renderer','src/preload','src/main/window').split('\n')
  assert.deepEqual(paths.sort(),expected.sort())
  for(const file of paths) assert.doesNotMatch(read(file),/HexBuddy Plus|HexBuddyPlus|Hex<span>Buddy|hex-aram-assistant-plus/i)
  assert.doesNotMatch(read('package.json'),/hexbuddy|hex-aram-assistant/i)
  assert.ok(read('src/main/index.ts').includes('diagnosticReports.stop() // Local export'))
  assert.doesNotMatch(read('src/main/diagnostics/reportTransport.ts'),/\bfetcher\(/)
  console.log('RimeDraft renderer, icons, independent feedback, guide hibernation and formation routes enabled.')
}

if(['reference','optimize','finish'].includes(process.argv[2])){
  assert.ok(read('src/main/data/synergyEngine.ts').includes('guideScores'))
  if(process.argv[2]!=='finish') applyPerformanceChanges()
  if(process.argv[2]!=='reference') finish()
  process.exit(0)
}
assert.ok(['hybrid','rust'].includes(process.argv[2]))
assert.equal(git('diff','--name-only','--','src','package.json'),'')
assert.ok(read(smoke).includes('guide.png'),'Run baseline preparation first')
const pkg=JSON.parse(read('package.json'))
pkg.name='rimedraft'
pkg.version='0.1.1'
pkg.description='霜策 RimeDraft · 海克斯大乱斗选卡、组合与出装参考'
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
write('src/shared/observationLimits.ts',asset('observationLimits.ts'))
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
const [synergy,evidence]=connectKernel(context)

// Preserve the original functions as test oracles outside the production entry.
for(const file of [synergy,evidence]){
  write(file.replace('.ts','.original.ts'),git('show','HEAD:'+file)+'\n')
}
write('tests/rimeParity.test.ts',readFileSync(join(root,'desktop','parity.test.ts'),'utf8'))

installEditions(context)
if(process.argv[2]==='rust') {
  applyPerformanceChanges()
  finish()
}

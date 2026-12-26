// Test-only fixtures. No changes to the production runtime flags from env.
export function native({read,write,once,asset}) {
  const file='tests/native/electron-smoke.ts'
  let s="import {attachGuideSleep} from '../../src/main/window/idleWindow'\n"+
    "import {clearGuideCache} from '../../src/main/data/synergyEngine'\n"+read(file)
  s=once(s,"'--max-old-space-size=384 --optimize-for-size --max-semi-space-size=4'",
    "process.env.RD_SPACE === '2' ? '--max-old-space-size=384 --optimize-for-size --max-semi-space-size=2' : '--max-old-space-size=384 --optimize-for-size --max-semi-space-size=4'")
  s=once(s,"  const main = createWindow(false)",`  const main = createWindow(false)
  let evictions=0
  const asleep=attachGuideSleep(main,()=>main.loadFile(resolve('out/renderer/index.html')),()=>{
    evictions++
    clearGuideCache()
    syncService.releaseBrowseCache()
  },6100)`)
  s=once(s,"      main.minimize()\n      await profile('minimized')\n      main.restore()\n      await waitFor(main,ready)",asset('sleepCheck.inc'))
  s=once(s,"  await check(\n    'CN stats privacy UI",asset('linkCheck.inc')+"\n  await check(\n    'CN stats privacy UI")
  const choiceLoop="      for(const id of ['1373','1068']){"
  s=once(s,choiceLoop,asset('choiceCheck.inc')+'\n'+choiceLoop)
  s=once(s,"  broadcastGameState,","  broadcastCatalogUpdated,\n  broadcastGameState,")
  s=once(s,"import { createSimulatorScene }","import { createSimulatorScene, makeDefaultCardSlots }")
  const next="  await check(\n    'unknown connected mode clears live HUD"
  s="import {computeOcrCardBandCropRect,computeOcrTitleStripCropRect} from '@shared/layoutGeometry'\n"+
    "import {cropBgraSubRegion} from '../../src/main/ocr/win32ScreenCapture'\n"+s
  // Record the clean HUD on all editions before any extra fixture
  // captures, resizes or BGRA exports. The image-only pass skips profiling.
  s=once(s,next,'  const checkHudFixtures=async()=>{\n'+asset('hudCheck.inc')+
    '\n  }\n  if (!profiling) await checkHudFixtures()\n'+next)
  s=once(s,'    results.cursorProbe=hitTest\n', '    results.cursorProbe=hitTest\n    await checkHudFixtures()\n')
  s=once(s,'    if (Date.now() > deadline) throw new Error(`Renderer condition timed out: ${expression}`)',
    '    if (Date.now() > deadline) {\n'+
    '      console.error("RD_TIMEOUT",await evaluate(window,"document.body.innerText.slice(0,1400)"))\n'+
    '      await writeFile(join(reportDir,"timeout.png"),(await window.webContents.capturePage()).toPNG())\n'+
    '      throw new Error(`Renderer condition timed out: ${expression}`)\n    }')
  s=once(s,"      await waitFor(main, \"document.body.innerText.includes('助手设置中心')\")",`      await waitFor(main, "document.body.innerText.includes('助手设置中心')")
      assert.equal(await evaluate(main,\`(() => {
        const detail={controls:null}
        document.dispatchEvent(new CustomEvent('rimedraft:park',{detail}))
        return detail.controls
      })()\`),null,'Never unload a settings form')
      await evaluate(main,"document.querySelector('[data-settings-nav=hud]').click()")
      await waitFor(main,"document.querySelector('[data-hud-preview] [data-hud-role=single-win-rate]')?.textContent==='61.4%'")
      await evaluate(main,'new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
      await wait(200)
      const preview=await evaluate<string>(main,\`(()=>{
        const box=document.querySelector('[data-hud-preview]')
        const card=box.querySelector('[data-rd-placeholder]').getBoundingClientRect()
        const badge=box.querySelector('[data-hud-density]').getBoundingClientRect()
        const b=box.getBoundingClientRect()
        const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)
        return JSON.stringify({dx:card.left-badge.left,dw:card.width-badge.width,text:box.innerText,
          visible:box.contains(hit) && b.top>=0 && b.bottom<=innerHeight &&
            b.left>=0 && b.right<=innerWidth})
      })()\`)
      const view=JSON.parse(preview)
      assert.ok(view.visible && Math.abs(view.dx)<1 && Math.abs(view.dw)<1 && view.text.includes('61.4%') && view.text.includes('场') &&
        !/较英雄|领先|娱乐|高分|三卡/.test(view.text),preview)
      await writeFile(join(reportDir,'preview-hud.png'),(await main.webContents.capturePage()).toPNG())`)
  s="import {dictionaryLoaded,toPinyinIndex} from '../../src/shared/pinyin'\n"+s
  s=once(s,"    await profile('overview')",`    results.dictionaryAtOverview=dictionaryLoaded()
    await profile('overview')`)
  s=once(s,"    await profile('tray')",`    await profile('tray')
    const wasLoaded=dictionaryLoaded()
    const startSpelling=performance.now()
    const first=toPinyinIndex('大法师')
    const coldMs=performance.now()-startSpelling
    assert.equal(first.full,'dafashi')
    assert.equal(first.initials,'dfs')
    assert.ok(dictionaryLoaded())
    results.dictionary={wasLoaded,coldMs}
    console.log('RD_DICTIONARY',JSON.stringify([results.dictionaryAtOverview,results.dictionary]))
    await profile('trayWithDictionary')`)
  s=once(s,"    checks.push({\n      name,\n      status: 'failed',",
    "    console.error('RD_CHECK_FAILURE',name,String(error))\n    checks.push({\n      name,\n      status: 'failed',")
  s=once(s,'}, 225_000)','}, 300_000)')
  write(file,s)
  const launch='scripts/run-native-smoke.mjs'
  write(launch,once(read(launch),'timeout: 240_000','timeout: 315_000'))
}

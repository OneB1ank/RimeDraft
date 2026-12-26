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
  s=once(s,"import { createSimulatorScene }","import { createSimulatorScene, makeDefaultCardSlots }")
  const next="  await check(\n    'unknown connected mode clears live HUD"
  s=once(s,next,asset('hudCheck.inc')+'\n'+next)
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
      })()\`),null,'Never unload a settings form')`)
  s=once(s,'}, 165_000)','}, 230_000)')
  write(file,s)
  const launch='scripts/run-native-smoke.mjs'
  write(launch,once(read(launch),'timeout: 180_000','timeout: 245_000'))
}

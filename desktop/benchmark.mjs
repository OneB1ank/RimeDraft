// The production process settings are shared with the isolated window test.
// In both runs leave the QA GPU sandbox at its default.
export function instrument({read,write,once,fixture}) {
  const file='tests/native/electron-smoke.ts'
  const marker='// RimeDraft runtime flags'
  function flags() {
    const entry=read('src/main/index.ts')
    return entry.slice(entry.indexOf('// Trim Chromium'),entry.indexOf('// HexBuddy runs elevated'))
  }
  let s=read(file)
  if(typeof fixture==='string') {
    s="import {setVisionTick,syncVisionTimer} from '../../src/main/state/runtimeStore'\n"+s
    s=once(s,'\n}\n\nconst watchdog','\n'+fixture+'\n}\n\nconst watchdog')
    s=once(s,'sandbox: false,','sandbox: true,')
    const a=s.indexOf(marker), b=s.indexOf('// Pin only',a)
    write(file,s.slice(0,a)+marker+'\n'+flags()+s.slice(b))
    return
  }
  s="import {startHudCursorHitTestLoop,stopHudCursorHitTestLoop} from '../../src/main/window/hudInteraction'\n"+s
  s="import {scheduleIdleHudHibernation,clearHudIdleDestroyTimer,showMainWindow} from '../../src/main/window/windowManager'\n"+s
  s=once(s,'// Pin only',marker+'\n'+flags()+'// Pin only')
  s=once(s,'  async function settleImages',fixture('profile')+'\n  async function settleImages')
  s=once(s,'    const switched=await change()', "    await profile('overview')\n    const switched=await change()")
  s=once(s,'    const ids = await evaluate<string[]>', "    await profile('rank')\n    await hoverBench(main)\n"+fixture('checkRank')+"\n    const ids = await evaluate<string[]>")
  s=once(s,"    main.setContentSize(1280,720)",`    await profile('browse')
    if(profiling) {
      main.minimize()
      await profile('minimized')
      main.restore()
      await waitFor(main,ready)
    }
    main.setContentSize(1280,720)`)
  s=once(s,"  await check('noninteractive equipment labels","  await profile('both')\n  await check('noninteractive equipment labels")
  s=once(s,'\n}\n\nconst watchdog', '\n'+fixture('scenes')+'\n}\n\nconst watchdog')
  write(file,once(s,'}, 75_000)','}, 225_000)'))
  const launcher='scripts/run-native-smoke.mjs'
  write(launcher,once(read(launcher),'timeout: 90_000','timeout: 240_000'))
}

  if(profiling) await check('HUD-only, disconnected tray and real window restoration',async()=>{
    runtime.mainWindow=null
    await profile('hudOnly')
    // Diagnostic only. Use a test window with no game and no simulated
    // clicks. Compare the normal cursor loop with a paused loop in ABBA
    // order, after the unmodified HUD-only measurement has been recorded.
    const hitTest=[]
    try {
      for(const enabled of [true,false,false,true]) {
        if (enabled) startHudCursorHitTestLoop()
        else stopHudCursorHitTestLoop()
        await wait(200)
        const before=readProcesses()
        const started=performance.now()
        await wait(3000)
        const after=readProcesses()
        const span=performance.now()-started
        const host=after.filter(p=>p.pid===process.pid)
        hitTest.push({enabled,span,hostMsPerSec:1000*cpuUsed(before,host)/span,
          treeMsPerSec:1000*cpuUsed(before,after)/span,
          privateMiB:after.reduce((n,p)=>n+p.privateMiB,0)})
      }
    } finally { startHudCursorHitTestLoop() }
    results.cursorProbe=hitTest
    console.log('RD_CURSOR',JSON.stringify(hitTest))
    runtime.simulatorActive=false
    runtime.gameState={...runtime.gameState,connectionMode:'disconnected',
      simulatorScene:undefined,cardSlots:[],candidateAugmentIds:[]}
    scheduleIdleHudHibernation()
    await wait(9000)
    await profile('trayAfterMatch')
    clearHudIdleDestroyTimer()
    if(!hud.isDestroyed()) hud.destroy()
    runtime.hudWindow=null
    await profile('tray')
    const restores=[]
    for(let i=0;i<3;i++){
      const start=performance.now()
      showMainWindow()
      const win=runtime.mainWindow as BrowserWindow|null
      assert.ok(win)
      windows.push(win)
      if(win.webContents.isLoading()) await new Promise<void>(done=>win.webContents.once('did-finish-load',()=>done()))
      await waitFor(win,"document.querySelector('.hb-guide h1')?.innerText")
      await evaluate(win,'new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
      restores.push(performance.now()-start)
      win.destroy()
      await wait(350)
    }
    results.restoreMs=restores
    console.log('RD_RESTORE',JSON.stringify(restores))
    await saveProfile()
  })

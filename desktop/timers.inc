  await check('No vision timer without an active session; resume and stop once',async()=>{
    const simulator=runtime.simulatorActive
    const prior=runtime.latestLive
    const pinned=runtime.userPinnedHudWhileDisconnected
    let hits=0
    try {
      runtime.simulatorActive=false
      runtime.userPinnedHudWhileDisconnected=false
      setVisionTick(()=>{++hits})
      assert.equal(runtime.hudLoopTimer,null)
      runtime.userPinnedHudWhileDisconnected=true
      syncVisionTimer()
      const first=runtime.hudLoopTimer
      assert.ok(first, 'Pinning a HUD should start a timer')
      syncVisionTimer()
      assert.equal(runtime.hudLoopTimer,first)
      await wait(400)
      assert.ok(hits>0, 'Expected a pinned HUD tick')
      runtime.userPinnedHudWhileDisconnected=false
      syncVisionTimer()
      assert.equal(runtime.hudLoopTimer,null)
      runtime.latestLive={inGame:true} as NonNullable<typeof prior>
      syncVisionTimer()
      assert.ok(runtime.hudLoopTimer,'An active game should resume polling')
      runtime.simulatorActive=true
      syncVisionTimer()
      assert.equal(runtime.hudLoopTimer,null,'Simulated offers do not require screen capture')
      runtime.simulatorActive=false
      runtime.latestLive=prior
      syncVisionTimer()
      assert.equal(runtime.hudLoopTimer,null)
      const stopped=hits
      await wait(400)
      assert.equal(hits,stopped)
    } finally {
      runtime.simulatorActive=simulator
      runtime.userPinnedHudWhileDisconnected=pinned
      runtime.latestLive=prior
      setVisionTick()
    }
  })

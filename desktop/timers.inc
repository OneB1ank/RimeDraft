  await check('No vision timer without an active session; resume and stop once',async()=>{
    const prior=runtime.latestLive
    const pinned=runtime.userPinnedHudWhileDisconnected
    let hits=0
    try {
      setVisionTick(()=>{++hits})
      assert.equal(runtime.hudLoopTimer,null)
      runtime.userPinnedHudWhileDisconnected=true
      syncVisionTimer()
      const first=runtime.hudLoopTimer
      assert.ok(first)
      syncVisionTimer()
      assert.equal(runtime.hudLoopTimer,first)
      await wait(400)
      assert.ok(hits>0)
      runtime.userPinnedHudWhileDisconnected=false
      syncVisionTimer()
      assert.equal(runtime.hudLoopTimer,null)
      runtime.latestLive={inGame:true} as NonNullable<typeof prior>
      syncVisionTimer()
      assert.ok(runtime.hudLoopTimer)
      runtime.latestLive=prior
      syncVisionTimer()
      assert.equal(runtime.hudLoopTimer,null)
      const stopped=hits
      await wait(400)
      assert.equal(hits,stopped)
    } finally {
      runtime.userPinnedHudWhileDisconnected=pinned
      runtime.latestLive=prior
      setVisionTick()
    }
  })

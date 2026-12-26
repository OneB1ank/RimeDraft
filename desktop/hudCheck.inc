  await check('Third-card evidence and the next purchase stay in sync on the live HUD renderer',async()=>{
    const initial=runtime.gameState
    const prefs=runtime.currentPrefs
    const sendDensity=(hudDensity:'compact'|'detailed')=>{
      runtime.currentPrefs={...prefs,hudDensity}
      hud.webContents.send('prefs:updated',runtime.currentPrefs)
    }
    syncService.getHeroBundle=withAshe
    const offer=(held:string[],choices:string[])=>{
      const milestone=held.length===1?7:11
      runtime.gameState={
        ...createSimulatorScene('level-7-pick',baseAshe),myHeroId:'22',currentLevel:milestone,
        allyHeroIds:['22'],enemyHeroIds:[],enemyPlayers:[],currentItemIds:[],
        pickedAugmentIds:held,candidateAugmentIds:choices,cardSlots:makeDefaultCardSlots(choices),
        augmentSelection:{phase:'offered',offerId:'test-'+milestone,candidateIds:choices,
          milestone,rerolls:{observed:0,remaining:0}}}
      broadcastGameState()
    }
    const shop=(owned:string[])=>{
      runtime.gameState={
        ...createSimulatorScene('fountain-buy',baseAshe),myHeroId:'22',allyHeroIds:['22'],
        enemyHeroIds:[],enemyPlayers:[],currentGold:2400,currentLevel:11,
        currentItemIds:owned,pickedAugmentIds:['1068','1373']}
      broadcastGameState()
    }
    const textOf=(selector:string)=>'document.querySelector('+JSON.stringify(selector)+')?.innerText'
    const lead=textOf('[data-hud-card-slot="0"]')
    const setLine=textOf('[data-hud-role="equipment-formation"]')
    const capture=async (file:string, cards:boolean)=>{
      await settleImages(hud)
      await evaluate(hud,'new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
      await writeFile(join(reportDir,file+'.png'),(await hud.webContents.capturePage()).toPNG())
      const geometry = await evaluate<string>(hud,`(() => {
        const all = Array.from(document.querySelectorAll('[data-hud-card-slot]'))
        const boxes = all.map(b=>b.getBoundingClientRect())
        const bad=boxes.some((b,i)=>b.left < -1 || b.top < -1 || b.right > innerWidth+1 ||
          b.bottom > innerHeight+1 || (i && boxes[i-1].right>b.left+1))
        const panel=document.querySelector('[data-hud-role=shopping-panel]')
        const link=panel?.querySelector('[data-hud-role=equipment-formation]')
        const bottom=panel?.getBoundingClientRect().bottom
        return JSON.stringify({boxes,bad,visible:!!link && link.getBoundingClientRect().bottom<=bottom+1})
      })()`)
      const info=JSON.parse(geometry)
      console.log('RD_HUD',file,geometry)
      if(cards) assert.ok(info.boxes.length===3 && !info.bad,geometry)
      else assert.ok(info.visible,geometry)
    }
    try {
      sendDensity('compact')
      offer(['1068'],['1373','1375','2119'])
      await waitFor(hud,lead+"?.includes('缩小引擎') && "+lead+"?.includes('2,111场')")
      const second=await evaluate<string>(hud,lead)
      for(const k of ['首选','4,617场','44.21%','双卡共现','帝国指令','残疫']) assert.ok(second.includes(k),second)
      await capture('hud-second',true)
      sendDensity('detailed')
      offer(['1373','1068'],['2087','1011','1004'])
      await waitFor(hud,lead+"?.includes('大法师') && "+lead+"?.includes('405场')")
      const third=await evaluate<string>(hud,lead)
      for(const k of ['首选','64.51%','三卡','小样本','77.5%']) assert.ok(third.includes(k),third)
      assert.doesNotMatch(third,/冰霜之心|魔宗/)
      await capture('hud-third',true)
      shop([])
      await waitFor(hud,"document.querySelector('[aria-label=展开出装]')")
      await evaluate(hud,"document.querySelector('[aria-label=展开出装]').click()")
      await waitFor(hud,setLine+"?.includes('2,111')")
      await capture('hud-formation',false)
      shop(['3118'])
      await waitFor(hud,setLine+"?.includes('双卡补强') && "+setLine+"?.includes('帝国指令')")
      assert.doesNotMatch(await evaluate<string>(hud,setLine),/残疫/)
      await capture('hud-follow',false)
      shop(['3118','4005'])
      await waitFor(hud,setLine+"?.includes('视界专注') && "+setLine+"?.includes('1,115')")
      assert.doesNotMatch(await evaluate<string>(hud,setLine),/残疫|帝国指令/)
      await capture('hud-finish',false)
    } finally {
      syncService.getHeroBundle=normalGetHero
      runtime.currentPrefs=prefs
      hud.webContents.send('prefs:updated',prefs)
      runtime.gameState=initial
      broadcastGameState()
      await waitFor(hud,"document.querySelectorAll('[data-hud-card-slot]').length === 3")
    }
  })

  await check('Third-card evidence and the next purchase stay in sync on the live HUD renderer',async()=>{
    const initial=runtime.gameState
    const prefs=runtime.currentPrefs
    const sendDensity=(hudDensity:'compact'|'detailed',badgePosition:'top'|'bottom'='top')=>{
      runtime.currentPrefs={...prefs,hudDensity,badgePosition}
      hud.webContents.send('prefs:updated',runtime.currentPrefs)
    }
    syncService.getHeroBundle=withAshe
    const offer=(held:string[],choices:string[],hero='22')=>{
      const milestone=held.length===1?7:11
      runtime.gameState={
        ...createSimulatorScene('level-7-pick',baseAshe),myHeroId:hero,currentLevel:milestone,
        allyHeroIds:[hero],enemyHeroIds:[],enemyPlayers:[],currentItemIds:[],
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
      const screenshot=await hud.webContents.capturePage()
      await writeFile(join(reportDir,file+'.png'),screenshot.toPNG())
      // Capture only built-in simulated fixtures, never an actual screen.
      // Keep the exact BGRA band and Electron-resized strip for offline WinRT
      // replay on a separate Windows host with the Chinese language pack.
      if ((cards && !['hud-trio','hud-single','hud-bottom','hud-four','hud-four-detail','hud-two','hud-wide','hud-regular','hud-small-scale','hud-zoom-125','hud-zoom-150','hud-four-narrow','hud-laptop','hud-hd'].includes(file)) || file==='hud-formation' || file==='hud-finish') {
        const {width:w,height:h}=screenshot.getSize()
        const crop=computeOcrCardBandCropRect(w,h)
        const title=computeOcrTitleStripCropRect(w,h)
        const band=cropBgraSubRegion(screenshot.toBitmap(),w,h,crop.x,crop.y,crop.width,crop.height)
        assert.ok(band)
        const raw=cropBgraSubRegion(band.bgra,band.width,band.height,title.x-crop.x,title.y-crop.y,title.width,title.height)
        assert.ok(raw)
        const scaled=raw.height<92 ? nativeImage.createFromBitmap(raw.bgra,{width:raw.width,height:raw.height})
          .resize({width:Math.round(raw.width*(104/raw.height)),height:104,quality:'good'}).toBitmap()
          : Buffer.alloc(0)
        const header=Buffer.alloc(8)
        header.writeUInt32LE(w,0)
        header.writeUInt32LE(h,4)
        await writeFile(join(reportDir,file+'.bgra'),Buffer.concat([header,band.bgra,scaled]))
      }
      const geometry = await evaluate<string>(hud,`(() => {
        const all = Array.from(document.querySelectorAll('[data-hud-card-slot]'))
        const boxes = all.map(b=>b.getBoundingClientRect())
        const anchors = all.map((el,i)=>{
          const card=document.querySelector('[data-rd-sim-card="'+el.dataset.hudCardSlot+'"]')?.getBoundingClientRect()
          const rate=el.querySelector('[data-hud-role=single-win-rate]')
          const count=el.querySelector('[data-hud-role=single-games]')
          const ratePos=rate?.getBoundingClientRect()
          const title=el.querySelector('[data-rd-name]')?.getBoundingClientRect()
          const head=el.querySelector('[data-rd-heading]')?.getBoundingClientRect()
          const fits=title && head && title.top>=head.top-1 && title.bottom<=head.bottom+1 &&
            title.left>=boxes[i].left && title.right<=boxes[i].right &&
            (!ratePos || title.right<ratePos.left)
          const body=el.querySelector('[data-hud-density]')
          const children=Array.from(body.children, child=>child.getBoundingClientRect())
          const box=boxes[i], below=card && box.top>=card.bottom
          const gap=card ? (below ? box.top-card.bottom : card.top-box.bottom) : -1
          const scale=box.height/body.offsetHeight
          const headSpace=(children[0].top-box.top)/scale
          const tailSpace=(box.bottom-children.at(-1).bottom)/scale
          const inside=Math.max(0,...children.slice(1).map((c,j)=>(c.top-children[j].bottom)/scale))
          const compact=headSpace<=10 && tailSpace<=10 && inside<=5 &&
            children.every((c,j)=>c.height>0 && (!j || c.top>=children[j-1].bottom-1))
          return {fits,compact,headSpace,tailSpace,inside,below,
            titleLeft:title?.left-box.left,rateRight:box.right-ratePos?.right,
            x:card ? box.left+box.width/2-card.left-card.width/2 : null,
            w:card?.width,gap,px:ratePos?.height,value:rate?.innerText,count:count?.innerText,
            joint:el.querySelector('[data-hud-role=observed-sample]')?.innerText,
            repeated:el.querySelectorAll('[data-hud-role=single-win-rate]').length!==1 ||
              el.querySelectorAll('[data-hud-role=observed-sample]').length>1 ||
              /单卡基础|较英雄|英雄胜率|排序|领先|落后|高分|娱乐|小样本|避坑 ·|过渡备选|路线 ·|若选|平滑|推演/.test(el.innerText)}
        })
        // A common baseline on the side facing the cards, no shared height.
        // The lower placement also clears the reroll controls on each card.
        const aligned=anchors.every((a,i)=>a.fits && a.compact && !a.repeated &&
          a.x!=null && Math.abs(a.x)<1 && Math.abs(boxes[i].width-a.w)<1 &&
          a.gap>=0 && Math.abs(a.gap-innerHeight*(a.below ? .094 : .010))<1.6 &&
          Math.abs(a.gap-anchors[0].gap)<1 && a.below===anchors[0].below &&
          Math.abs(a.titleLeft-anchors[0].titleLeft)<1 && Math.abs(a.rateRight-anchors[0].rateRight)<1 &&
          a.px>0 && a.value?.endsWith('%') && a.count?.includes('场') &&
          ['width',a.below?'top':'bottom'].every(key=>Math.abs(boxes[i][key]-boxes[0][key])<1))
        const bad=boxes.some((b,i)=>b.left < -1 || b.top < -1 || b.right > innerWidth+1 ||
          b.bottom > innerHeight+1 || (i && boxes[i-1].right>b.left+1))
        const panel=document.querySelector('[data-hud-role=shopping-panel]')
        const link=panel?.querySelector('[data-hud-role=equipment-formation]')
        const bottom=panel?.getBoundingClientRect().bottom
        const dock=document.querySelector('[data-rd-dock]')
        const area=dock?.getBoundingClientRect()
        const corner=document.querySelector('[data-hud-role="top-capsule"]')?.getBoundingClientRect()
        const sideTools=!!document.querySelector('[data-rd-side-tools]')
        const covered=corner && boxes.some(b=>b.right>corner.left && b.left<corner.right &&
          b.top<corner.bottom && b.bottom>corner.top)
        const blocked=covered || dock && (area.left < -1 || area.right > innerWidth+1 || area.bottom>innerHeight+1 ||
          dock.firstElementChild.scrollWidth>dock.firstElementChild.clientWidth+1 ||
          boxes.some(b=>b.bottom>area.top+1))
        const critical = Array.from(document.querySelectorAll(
          '[data-rd-sim-title],[data-hud-card-slot] :is([data-rd-heading],[data-rd-state],[data-rd-rate],[data-rd-name],[data-hud-role=single-context],[data-rd-kit],[data-hud-role=formation],[data-hud-role=observed-sample],[data-hud-role=card-feature]),[data-hud-role=equipment-formation],[data-hud-role=purchase-observation],[data-hud-role=fountain-next-item],[data-hud-role=buy-now]'))
        const clipped=critical.filter(n=>n.scrollWidth>n.clientWidth+1 || [...n.children].some(c=>c.clientWidth && c.scrollWidth>c.clientWidth+1)).map(n=>n.innerText)
        const pics=[...document.images].filter(i=>i.getBoundingClientRect().width>0)
        const broken=pics.filter(i=>i.complete && !i.naturalWidth).length
        const fallback=pics.filter(i=>i.src.startsWith('data:image/svg') && i.naturalWidth>0).length
        const remote=pics.filter(i=>i.src.startsWith("https://") && i.naturalWidth>0).length
        return JSON.stringify({dpr:devicePixelRatio,sideTools,boxes,anchors,aligned,bad,blocked,clipped,broken,remote,fallback,visible:!!link && link.getBoundingClientRect().bottom<=bottom+1})
      })()`)
      const info=JSON.parse(geometry)
      console.log('RD_HUD',file,geometry)
      assert.equal(info.broken,0,geometry)
      assert.equal(info.blocked,false,geometry)
      assert.deepEqual(info.clipped,[],geometry)
      if (process.env.RD_IMAGE_CHECK==='1') assert.ok(info.remote>0,geometry)
      else assert.ok(info.fallback>0,geometry)
      if(cards) {
        if (file==='hud-four-narrow') assert.equal(info.sideTools,false,geometry)
        if (file==='hud-four-detail') {
          assert.equal(info.sideTools,true,geometry)
          assert.ok(info.anchors[0].px>=15,geometry)
        }
        const count=file==='hud-two'?2:file.startsWith('hud-four')?4:3
        assert.ok(info.boxes.length===count && !info.bad && info.aligned,geometry)
        assert.equal(info.anchors[0].below,file==='hud-bottom',geometry)
        if(file.includes('third') || file==='hud-bottom' || file==='hud-regular' || file==='hud-small-scale') {
          assert.deepEqual(info.anchors.map((a:{value:string})=>a.value),['61.4%','39.6%','41.9%'],geometry)
          assert.ok(info.boxes[0].height>Math.max(info.boxes[1].height,info.boxes[2].height)+7,geometry)
          assert.match(info.anchors[0].joint,/缩小引擎/)
          assert.ok(info.anchors.slice(1).every((a:{joint?:string})=>!a.joint),geometry)
        }
      }
      else assert.ok(info.visible,geometry)
    }
    // Legacy small-font layout is a separate test fixture. Restore the
    // production renderer before any other screenshot or timing.
    const legacy=async(file:string,pixels=11)=>{
      const set=(enable:boolean)=>evaluate(hud,`(()=>{
        const nodes=[...document.querySelectorAll('[data-rd-sim-title]')]
        nodes.forEach(el=>{
          if(${enable}) {
            el.dataset.rdOrig=el.style.cssText
            el.style.fontSize='${pixels}px'
            el.style.fontWeight='700'
            el.style.lineHeight='normal'
          } else {
            el.style.cssText=el.dataset.rdOrig
            delete el.dataset.rdOrig
          }
        })
        return nodes.length
      })()`)
      assert.equal(await set(true),3)
      try { await capture(file+'-small',true) }
      finally { await set(false) }
    }
    try {
      sendDensity('compact')
      offer(['1068'],['1373','1375','2119'])
      await waitFor(hud,lead+"?.includes('缩小引擎') && "+lead+"?.includes('2,111场')")
      const second=await evaluate<string>(hud,lead)
      for(const k of ['首选','4,617场','44.21%','常配','帝国指令','残疫']) assert.ok(second.includes(k),second)
      assert.equal(second.split('双卡').length,2,second)
      await capture('hud-second',true)
      await legacy('hud-second')
      for(const [file,candidates] of [
        ['hud-two',['1373','1375']],
        ['hud-four',['2018','1402','3078','1156']]
      ] as const) {
        offer(['1068'],[...candidates])
        await waitFor(hud,'document.querySelectorAll("[data-hud-card-slot]").length==='+candidates.length+' && '+lead+'?.includes('+JSON.stringify(baseAshe.augments[candidates[0]].name)+')')
        await capture(file,true)
      }
      // Regression cases include small titles with incomplete glyphs. The same
      // renderer and matcher see these examples regardless of image access.
      for(const [file,pixels,ids] of [
        ['ocr-silver-11',11,['1022','1046','1170']],
        ['ocr-gold-12',12,['1133','1071','1150']],
        ['ocr-prismatic-13',13,['1048','1115','1081']],
        ['ocr-silver-13',13,['1097','1087','1105']],
        ['ocr-gold-11',11,['1047','3118','1074']],
        ['ocr-prismatic-12',12,['1030','1225','1195']]
      ] as const) {
        offer(['1068'],[...ids])
        await waitFor(hud,'document.querySelectorAll("[data-hud-card-slot]").length===3 && '+lead+'?.includes('+JSON.stringify(baseAshe.augments[ids[0]].name)+')')
        await legacy(file,pixels)
      }
      sendDensity('detailed')
      offer(['1373','1068'],['2087','1011','1004','1156'])
      await waitFor(hud,'document.querySelectorAll("[data-hud-card-slot]").length===4 && '+lead+"?.includes('64.51%')")
      await capture('hud-four-detail',true)
      offer(['1373','1068'],['2087','1011','1004'])
      await waitFor(hud,'document.querySelectorAll("[data-hud-card-slot]").length===3 && '+lead+"?.includes('大法师') && "+lead+"?.includes('64.51%')")
      const third=await evaluate<string>(hud,lead)
      for(const k of ['首选','61.4%','889,094场','64.51%','双卡','70,481场']) assert.ok(third.includes(k),third)
      assert.doesNotMatch(third,/冰霜之心|魔宗/)
      for (const name of ['帝国指令','残疫','视界专注','682场']) assert.ok(third.includes(name),third)
      assert.doesNotMatch(third,/三卡|小样本|405场|77[.]5|17[.]4|高分|娱乐|较英雄|第 3 轮|路线|过渡|领先|单卡基础/)
      for (const term of ['缩小引擎','大法师','单卡','61.4%','64.51%','帝国指令'])
        assert.equal(third.split(term).length,2,third)
      const strip=await evaluate<string>(hud,'document.querySelector("[data-hud-role=picked-augments]").parentElement.innerText')
      assert.doesNotMatch(strip,/优先考虑|大法师|已用完|推荐分|已刷 0/)
      assert.match(strip,/缩小引擎/)
      await capture('hud-third',true)
      await legacy('hud-third')
      // Spending a reroll replaces a choice, it does not consume the new one.
      const offered=runtime.gameState.augmentSelection!
      runtime.gameState={...runtime.gameState,augmentSelection:{
        ...offered,spentSlots:[0],rerolls:{observed:1,remaining:0}}}
      broadcastGameState()
      await waitFor(hud,'document.querySelector("[data-hud-role=picked-augments]")?.parentElement.innerText.includes("已刷 1")')
      assert.equal(await evaluate<string>(hud,lead),third)
      runtime.gameState={...runtime.gameState,augmentSelection:offered}
      broadcastGameState()
      await waitFor(hud,'!document.querySelector("[data-hud-role=picked-augments]")?.parentElement.innerText.includes("已刷 1")')
      for(const [file,hudScale] of [['hud-regular',1],['hud-small-scale',.8]] as const) {
        runtime.currentPrefs={...runtime.currentPrefs,hudScale}
        hud.webContents.send('prefs:updated',runtime.currentPrefs)
        await wait(230)
        await capture(file,true)
      }
      sendDensity('detailed','bottom')
      await waitFor(hud,'document.querySelector("[data-hud-card-slot]")?.getBoundingClientRect().top>innerHeight*.65')
      await capture('hud-bottom',true)
      sendDensity('detailed')
      await waitFor(hud,'document.querySelector("[data-hud-card-slot]")?.getBoundingClientRect().bottom<innerHeight*.35')
      // A maximized 720p desktop can mask problems in the usual wide layouts.
      // Use the real renderer and restore the initial size before shopping.
      if(process.env.RD_IMAGE_CHECK==='1') {
        const [presetW,presetH]=hud.getContentSize()
        const resize=async (w:number,h:number)=>{
          hud.setContentSize(w,h)
          await waitFor(hud,'innerWidth==='+w+' && innerHeight==='+h)
          await wait(180)
        }
        try {
          for (const [w,h] of [[1920,1080],[2560,1440]]) {
            await resize(w,h)
            await capture('hud-third-'+h,true)
            if(h===1080) {
              const initialZoom=hud.webContents.getZoomFactor()
              try {
                for(const factor of [1.25,1.5]) {
                  // Emulate fractional pixel ratios in a real Electron page.
                  // Only the isolated test profile changes, never Windows DPI.
                  hud.webContents.setZoomFactor(factor)
                  await waitFor(hud,'Math.abs(devicePixelRatio-'+factor+')<0.01 && Math.abs(innerWidth*devicePixelRatio-1920)<3')
                  await wait(220)
                  await capture('hud-zoom-'+Math.round(factor*100),true)
                }
              } finally {
                hud.webContents.setZoomFactor(initialZoom)
                await waitFor(hud,'innerWidth===1920 && innerHeight===1080')
              }
            }
          }
          await resize(3440,1440)
          await capture('hud-wide',true)
          await resize(1366,768)
          await capture('hud-laptop',true)
          await resize(1280,720)
          await capture('hud-hd',true)
          // A 4:3 display leaves too little space for a vertical toolbar.
          await resize(1024,768)
          offer(['1373','1068'],['2087','1011','1004','1156'])
          await waitFor(hud,'document.querySelectorAll("[data-hud-card-slot]").length===4 && '+lead+"?.includes('64.51%')")
          await capture('hud-four-narrow',true)
          offer(['1373','1068'],['2087','1011','1004'])
          await waitFor(hud,'document.querySelectorAll("[data-hud-card-slot]").length===3')

        } finally {
          await resize(presetW,presetH)
        }
      }
      // A sufficiently supported *exact* candidate can be more informative
      // than either pair. Change only the hand to catch stale observations.
      offer(['1092','3018'],['3123','1011','1004'],'236')
      await waitFor(hud,lead+"?.includes('珠光手镯') && "+lead+"?.includes('74.69%')")
      const lucian=await evaluate<string>(hud,lead)
      for(const term of ['选后三卡','1,462场','2,424,285场']) assert.ok(lucian.includes(term),lucian)
      assert.doesNotMatch(lucian,/双卡|63[.]20|65[.]67|缩小引擎/)
      await capture('hud-trio',true)
      offer(['1068'],['3123','1011','1004'],'236')
      await waitFor(hud,'document.querySelector("[data-hud-role=picked-augments]")?.innerText.includes("循环往复") && !'+lead+"?.includes('74.69%')")
      const none=await evaluate<string>(hud,lead)
      assert.match(none,/珠光手镯/)
      assert.doesNotMatch(none,/双卡|三卡|共现|1,462场|推演|大腕|易损/)
      await capture('hud-single',true)
      shop([])
      await waitFor(hud,"document.querySelector('[aria-label=展开出装]')")
      await evaluate(hud,"document.querySelector('[aria-label=展开出装]').click()")
      const checkPurchase=async(target:string,n:number,formation:string[],route:string[])=>{
        const purchase=textOf('[data-hud-role="purchase-observation"]')
        await waitFor(hud,setLine+"?.includes("+JSON.stringify(formation[0])+") && "+
          purchase+"?.includes("+JSON.stringify(route[0])+")")
        const full=await evaluate<string>(hud,`[...document.querySelectorAll(
          '[data-hud-role=top-capsule],[data-hud-role=shopping-panel]')].map(e=>e.innerText).join(" ")`)
        assert.equal(full.split(target).length,2,full)
        const set=await evaluate<string>(hud,setLine)
        const ordered=await evaluate<string>(hud,purchase)
        for(const term of [...formation,'ResG']) assert.ok(set.includes(term),set)
        for(const term of [...route,'缩小引擎','三件套第 '+n+' 件','ARAMKit']) assert.ok(ordered.includes(term),ordered)
        assert.ok(!set.includes(target) && !ordered.includes(target),full)
      }
      await checkPurchase('帝国指令',1,['2,111','44.34%','残疫'],['119,416','41.47%'])
      const buy=textOf('[data-hud-role="buy-now"]')
      const budget=await evaluate<string>(hud,buy)
      assert.ok(budget.includes('合成后剩 0 金'),budget)
      assert.equal(budget.split('2400').length,2,budget)
      await capture('hud-formation',false)
      shop(['3118'])
      await checkPurchase('帝国指令',2,['2,111','44.34%','两件套共现'],['89,541','41.35%'])
      assert.doesNotMatch(await evaluate<string>(hud,setLine),/残疫/)
      await capture('hud-follow',false)
      shop(['3118','4005'])
      await checkPurchase('视界专注',3,['1,115','44.84%','三件套共现'],['119,416','41.47%'])
      assert.doesNotMatch(await evaluate<string>(hud,setLine),/残疫|帝国指令/)
      const parts=await evaluate<string>(hud,textOf('[data-hud-role="buy-now"]'))
      assert.ok(parts.includes('恶魔法典 ×2 1700 金') && parts.includes('买后还差 300 金'),parts)
      assert.doesNotMatch(parts,/持有|2400|NaN|undefined/)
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

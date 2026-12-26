  async function settleImages(view: BrowserWindow) {
    if (process.env.RD_IMAGE_CHECK==='1') {
      const images = await evaluate<{loaded:number;total:number}>(view,`(async()=>{
        const list=Array.from(document.images).filter(i=>{
          const b=i.getBoundingClientRect()
          return b.right>0&&b.bottom>0&&b.top<innerHeight&&b.left<innerWidth
        })
        await Promise.race([Promise.allSettled(list.map(i=>i.decode())),new Promise(done=>setTimeout(done,6500))])
        return {loaded:list.filter(i=>i.naturalWidth>0).length,total:list.length}
      })()`)
      console.log('Visible images',JSON.stringify(images))
    }
    await new Promise(done=>setTimeout(done,460))
  }
  await check('real guide, switching champions, reverse lookup and process totals', async () => {
    const started=performance.now()
    main.setContentSize(1440,900)
    main.showInactive()
    const ready = `document.querySelector('.hb-guide h1')?.innerText`
    await waitFor(main,ready)
    const initial=performance.now()-started
    const change = async () => {
      const next = await evaluate<string>(main,`(() => {
        const button = document.querySelector('[aria-label="英雄榜"] [data-hb-index][aria-pressed="false"][title]')
        if(!button) throw Error('No alternate champion')
        button.click()
        return button.title.split(' · ')[0]
      })()`)
      await waitFor(main, `document.querySelector('.hb-guide h1')?.innerText===${JSON.stringify(next)} && (${ready})`)
      return next
    }
    const switched=await change()
    await settleImages(main)
    await writeFile(join(reportDir,'overview.png'),(await main.webContents.capturePage()).toPNG())
    await evaluate(main,`[...document.querySelectorAll('.hb-guide-tabs [role=tab]')].find(b=>/强化排名|海克斯强化/.test(b.innerText)).click()`)
    await waitFor(main,`['棱彩阶强化','黄金阶强化','白银阶强化'].every(t => document.querySelector('.hb-guide section[aria-label="'+t+'"]')?.clientWidth>0)`)
    await settleImages(main)
    await writeFile(join(reportDir,'guide.png'),(await main.webContents.capturePage()).toPNG())
    const ids = await evaluate<string[]>(main,'window.hexbuddy.getBootstrap().then(d=>Object.keys(d.heroes))')
    const times = await evaluate<number[]>(main,`(async()=>{
      const list=[]
      for (const id of ${JSON.stringify(ids)}) {
        const start=performance.now()
        const guide = await window.hexbuddy.getHeroGuide(id)
        if(guide?.hero.id!==id) throw Error('Guide mismatch for '+id)
        list.push(performance.now()-start)
      }
      return list.sort((a,b)=>a-b)
    })()`)
    const reverse=await evaluate<string>(main,`(async()=>{
      const d=await window.hexbuddy.getBootstrap()
      const id=Object.keys(d.augments).find(id=>d.augments[id].name==='缩小引擎')
      const detail = id && await window.hexbuddy.getAugmentReverse(id)
      return detail ? id : ''
    })()`)
    assert.ok(reverse)
    await new Promise(done=>setTimeout(done,1000))
    const samples = []
    for(let i=0;i<5;i++){
      const metrics=app.getAppMetrics()
      samples.push({
        processes:metrics.length,
        privateMiB:metrics.reduce((n,m)=>n+(m.memory.privateBytes ?? 0),0)/1024,
        rssMiB:metrics.reduce((n,m)=>n+m.memory.workingSetSize,0)/1024,
        cpu:metrics.reduce((n,m)=>n+m.cpu.percentCPUUsage,0)
      })
      await new Promise(done=>setTimeout(done,300))
    }
    const record={switched,reverse,heroes:ids.length,resizeAndPaintMs:initial,
      p50:times[Math.floor(times.length*0.5)],p95:times[Math.floor(times.length*0.95)],samples:samples.slice(1)}
    await writeFile(join(reportDir,'metrics.json'),JSON.stringify(record,null,2))
    console.log('Guide checks',JSON.stringify(record))
    main.setContentSize(1280,720)
    await waitFor(main,'window.innerWidth===1280')
  })

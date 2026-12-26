  await check('Champion, selected cards and filter survive a second hibernation',async()=>{
    // Small deterministic fixture exercises the real IPC, not distributed in the app.
    const base=syncService.getBundle()
    const get=syncService.getHeroBundle
    syncService.getHeroBundle=async function(id:string) {
      if(id!=='22') return get.call(this,id)
      return {...base,mayhem:{
        heroId:id,source:{patch:base.meta.patch,mode:base.meta.mode,seq:base.meta.seq,
          pairDate:'2026-12-25',kitDate:'2026-12-20',kitMatches:49582740,trioDate:'2026-12-24',trioVersion:'16.24.5'},
        overall:[],trioSingles:[],stages:{1:[],2:[],3:[],4:[]},bands:[],skills:[],
        recentPairCount:2,pairs:[[['1373','2087'],70481,0.6451],[['1068','2087'],65361,0.6313]],
        trios:[[['1068','1373','2087'],405,0.7753]],
        resg:{date:'2026-12-22',pairs:[[['1068','1373'],4617,0.4421]],singles:[],equipment:{},
          kits:{'1068-1373':[[['3118','4005'],2111,0.443391757]]}},
        combat:[7253645,12679,13218,1270,114,0,61.2],general:{routes:[],slots:[[],[],[],[],[],[]]},
        builds:{'1373':{routes:[['ap',['4005','3118','4628'],119416,0.4147]],slots:[[],[],[],[],[],[]]}}
      }}
    }
    try {
      main.setContentSize(1440,900)
      const hero=base.heroes['22'].name
      const filter=JSON.stringify(hero)
      const input="document.querySelector('input[placeholder*=外号]')"
      await evaluate(main,`(()=>{
        const e=${input}
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${filter})
        e.dispatchEvent(new Event('input',{bubbles:true}))
        return true
      })()`)
      const button=`[...document.querySelectorAll('[data-hb-index][title]')].find(b=>b.title.startsWith(${filter}+' · '))`
      await waitFor(main,button)
      await evaluate(main,button+'.click()')
      const tab=`[...document.querySelectorAll('.hb-guide-tabs [role=tab]')].find(b=>b.innerText==='联动查询')`
      await waitFor(main,tab)
      await evaluate(main,tab+'.click()')
      for(const id of ['1373','1068']){
        const pick=`[...document.querySelectorAll('.hb-choices button')].find(b=>b.title.startsWith(${JSON.stringify(base.augments[id].name)}+' · '))`
        await waitFor(main,pick)
        await evaluate(main,pick+'.click()')
      }
      const combo='document.querySelectorAll(".hb-selected button").length===2 && document.querySelector(".rd-formation [data-rd-trio]")'
      await waitFor(main,combo)
      await settleImages(main)
      await writeFile(join(reportDir,'formation.png'),(await main.webContents.capturePage()).toPNG())
      const explain='document.querySelector(".hb-next-row button[aria-label$=搭配依据]")'
      await waitFor(main,explain)
      await evaluate(main,explain+'.click()')
      const record='document.querySelector(".rd-evidence")?.innerText'
      await waitFor(main,record)
      const evidence=await evaluate<string>(main,record)
      for(const value of ['70,481','65,361','405','77.53%','小样本','不能相加']) assert.ok(evidence.includes(value),evidence)
      await writeFile(join(reportDir,'evidence.png'),(await main.webContents.capturePage()).toPNG())
      if(profiling){
        const count=evictions
        main.minimize()
        for(let i=0;i<100 && evictions===count;i++) await wait(100)
        assert.ok(asleep() && evictions===count+1)
        const loaded=new Promise<void>(ok=>main.webContents.once('did-finish-load',()=>ok()))
        main.restore()
        await loaded
        await waitFor(main,combo)
        assert.equal(await evaluate(main,input+'.value'),hero)
        assert.equal(await evaluate(main,record),evidence)
      }
    } finally {
      syncService.getHeroBundle=get
      main.setContentSize(1280,720)
    }
  })

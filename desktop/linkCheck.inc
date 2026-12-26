  // Only a few rows are used in these native checks. No complete third-party
  // dataset is embedded in the desktop or sent to GitHub.
  const baseAshe=syncService.getBundle()
  const normalGetHero=syncService.getHeroBundle
  const withAshe:typeof normalGetHero=async function(this:typeof syncService,id:string): Promise<typeof baseAshe> {
    if(id==='236') return {...baseAshe,mayhem:{
      heroId:id,source:{patch:baseAshe.meta.patch,mode:baseAshe.meta.mode,seq:baseAshe.meta.seq,
        pairDate:'2026-12-25',kitDate:'2026-12-20',kitMatches:49582740,trioDate:'2026-12-24',trioVersion:'16.24.5'},
      overall:[['3123',1379906,.5761],['1092',1213038,.5806],['3018',775163,.5709]],
      recentPairSingles:[['3123',1829053,.5758],['1092',1608503,.5802],['3018',1026429,.5708]],
      recentPairCount:3,pairs:[[['1092','3123'],376810,.632],[['3018','3123'],242341,.6567],[['1092','3018'],209661,.6666]],
      trioSingles:[['3123',75940,.5851],['1092',69335,.5881],['3018',41834,.5744]],
      trios:[[['1092','3018','3123'],1462,.7469]],
      stages:{1:[],2:[],3:[],4:[]},skills:[],bands:[],combat:[6951022,43943,3785,2330,50,0,.4],
      general:{routes:[],slots:[[],[],[],[],[],[]]},builds:{}
    }}
    if(id!=='22') return normalGetHero.call(this,id)
    const base=baseAshe
    return {...base,mayhem:{
        heroId:'22',source:{patch:base.meta.patch,mode:base.meta.mode,seq:base.meta.seq,
          pairDate:'2026-12-25',kitDate:'2026-12-20',kitMatches:49582740,trioDate:'2026-12-24',trioVersion:'16.24.5'},
        overall:[['1373',850946,.4225],['1068',726495,.4174],['2087',384962,.5571],['1011',28950,.3865],['1004',6191,.4224],['1375',8852,.4124],['2119',5474,.4048]],
        recentPairSingles:[['1373',1132066,.4227],['1068',964554,.418],['2087',510811,.5582]],
        trioSingles:[['1373',50132,.4458],['1068',40734,.4322],['2087',26289,.6182]],stages:{
          1:[],2:[['1373',184760,.4263],['1375',5140,.4175],['2119',975,.361]],
          3:[['2087',97397,.5477],['1011',8764,.3902],['1004',1700,.4229]],4:[]
        },bands:[['2087',55942,437493,.187553,.16581]],skills:[],
        recentPairCount:2,pairs:[[['1373','2087'],70481,0.6451],[['1068','2087'],65361,0.6313]],
        trios:[[['1068','1373','2087'],405,0.7753]],
        resg:{date:'2026-12-22',pairs:[[['1068','1373'],4617,0.4421],[['1373','2087'],2199,.7331],[['1068','2087'],2110,.6711]],singles:[['1373',242873,.4505],['1068',200364,.438],['2087',128805,.6198]],equipment:{'1068-1373':[[['4005','3118','4628'],1115,.4484]],'1373-2087':[[['4005','3118','4628'],682,.7493]],'1068-2087':[[['4005','3118','4628'],664,.6883]]},
          kits:{'1068-1373':[[['3118','4005'],2111,0.443391757]]}},
        combat:[7253645,12679,13218,1270,114,0,61.2],general:{routes:[],slots:[[],[],[],[],[],[]]},
        builds:{
          '1373':{routes:[['ap',['4005','3118','4628'],119416,0.4147],['ap',['3118','4005','4628'],89541,0.4135]],slots:[[],[],[],[],[],[]]},
          '1068':{routes:[['ap',['4005','3118','4628'],102059,0.414],['ap',['3118','4005','4628'],80166,.4137]],slots:[[],[],[],[],[],[]]},
          '2087':{routes:[['ap',['4005','3118','4628'],64842,0.5471],['ap',['3118','4005','4628'],49034,.5435]],slots:[[],[],[],[],[],[]]}
        }
      }}
  }

  await check('Champion, selected cards and filter survive a second hibernation',async()=>{
    const base=baseAshe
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
      await waitFor(main,'document.querySelector(".hb-guide h1")?.innerText==='+filter)
      const actualRank=await evaluate<string>(main,button+'.querySelector("[data-rd-rank-label]").innerText')
      assert.equal(actualRank,String(base.heroes['22'].rank))
      const tab=`[...document.querySelectorAll('.hb-guide-tabs [role=tab]')].find(b=>b.innerText==='联动查询')`
      await waitFor(main,tab)
      await evaluate(main,tab+'.click()')
      await check('Base mode separates single rates and transfers the two picks on local catalog activation',async()=>{
        const basic="document.querySelector('.rd-base')"
        await waitFor(main,basic+'?.querySelector(".hb-next-row")')
        const message=await evaluate<string>(main,basic+'.innerText')
        assert.ok(message.includes('单卡参考') && message.includes('导入本地扩展'),message)
        assert.doesNotMatch(message,/组合胜率|三卡胜率|实测组合/)
        const findBasic=async(id:string,q:string,count:number)=>{
          await evaluate(main,`(()=>{
            const box=document.querySelector('.rd-base input')
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(box,${JSON.stringify(q)})
            box.dispatchEvent(new Event('input',{bubbles:true}))
          })()`)
          const option=`[...document.querySelectorAll('.rd-base .hb-choices button')].find(b=>b.title.startsWith(${JSON.stringify(base.augments[id].name)}+' · '))`
          await waitFor(main,option)
          await evaluate(main,option+'.click()')
          await waitFor(main,'document.querySelectorAll(".rd-base .hb-selected button").length==='+count)
        }
        await findBasic('1373',base.augments['1373'].pinyinInitials,1)
        await findBasic('1068',base.augments['1068'].name,2)
        const rare='document.querySelectorAll(".rd-base .hb-rounds button")[1]'
        await evaluate(main,rare+'.click()')
        await waitFor(main,rare+'?.ariaPressed==="true"')
        const checkRows=await evaluate<string[]>(main,'[...document.querySelectorAll(".rd-base .hb-next-row")].map(n=>n.innerText)')
        assert.ok(checkRows.length>0 && checkRows.every(v=>v.includes('场') && v.includes('%')),JSON.stringify(checkRows))
        console.log('RD_BASE_ROWS',JSON.stringify(checkRows))
        await settleImages(main)
        await writeFile(join(reportDir,'base-links.png'),(await main.webContents.capturePage()).toPNG())
        // Trigger the same catalog notification the app sends after a successful
        // import, without opening a file picker or moving any real extension.
        syncService.getHeroBundle=withAshe
        broadcastCatalogUpdated()
        await waitFor(main,'document.querySelector(".rd-formation [data-rd-kit-row]")')
        await waitFor(main,'document.querySelectorAll(".hb-selected button").length===2')
        await waitFor(main,'document.querySelectorAll(".hb-next-panel .hb-rounds button")[1]?.ariaPressed==="true"')
        await evaluate(main,'document.querySelector(".hb-next-panel .hb-rounds button").click()')
        await evaluate(main,'document.querySelector(".hb-source-header button").click()')
        await waitFor(main,'document.querySelectorAll(".hb-selected button").length===0')
      })
      for(const id of ['1373','1068']){
        const pick=`[...document.querySelectorAll('.hb-choices button')].find(b=>b.title.startsWith(${JSON.stringify(base.augments[id].name)}+' · '))`
        await waitFor(main,pick)
        await evaluate(main,pick+'.click()')
      }
      const combo='document.querySelectorAll(".hb-selected button").length===2 && document.querySelector(".rd-formation [data-rd-kit-row]")'
      await waitFor(main,combo)
      const results='document.querySelector(".hb-lab-results").innerText'
      const folded=await evaluate<string>(main,results)
      assert.doesNotMatch(folded,/三卡|405 场|77[.]53%|分开看|排序兼顾/)
      assert.match(folded,/看依据/)
      for(const term of ['64.51%','70,481','帝国指令','2,111','1,115']) assert.ok(folded.includes(term),folded)
      await settleImages(main)
      await writeFile(join(reportDir,'formation.png'),(await main.webContents.capturePage()).toPNG())
      await profile('linkedGuide')
      const explain='document.querySelector(".hb-next-row button[aria-label$=搭配依据]")'
      await waitFor(main,explain)
      await evaluate(main,explain+'.click()')
      const record='document.querySelector(".rd-evidence")?.innerText'
      await waitFor(main,record)
      const evidence=await evaluate<string>(main,record)
      const revealed=await evaluate<string>(main,results)
      for(const value of ['70,481','65,361','405','77.53%','小样本','不能相加','64.51%']) {
        assert.ok(evidence.includes(value),evidence)
        assert.equal(revealed.split(value).length,2,revealed)
      }
      await settleImages(main)
      await writeFile(join(reportDir,'evidence.png'),(await main.webContents.capturePage()).toPNG())
      const sources='document.querySelector(".rd-evidence details")'
      const otherRows=sources+'?.querySelectorAll(".rd-evidence-row")'
      assert.equal(await evaluate(main,otherRows+'?.length'),2)
      assert.equal(await evaluate(main,sources+'.open'),false)
      await evaluate(main,sources+'.querySelector("summary").click()')
      await waitFor(main,sources+'.open')
      const extra=await evaluate<string>(main,sources+'.innerText')
      for (const term of ['73.31%','67.11%','2,199','2,110']) assert.ok(extra.includes(term),extra)
      await evaluate(main,sources+'.querySelector("summary").click()')
      await waitFor(main,'!'+sources+'.open')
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
      const details=`[...document.querySelectorAll('.hb-lab-nav button')].find(b=>b.innerText==='出装明细')`
      await waitFor(main,details)
      await evaluate(main,details+'.click()')
      await waitFor(main,"document.querySelector('.hb-purchases')")
      assert.equal(await evaluate(main,`(() => {
        const detail={controls:null}
        document.dispatchEvent(new CustomEvent('rimedraft:park',{detail}))
        return detail.controls
      })()`),null,'Never unload a purchase detail view')
    } finally {
      syncService.getHeroBundle=normalGetHero
      main.setContentSize(1280,720)
    }
  })

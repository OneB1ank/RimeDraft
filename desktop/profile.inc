  // Keep the regular smoke and the online image check fast. The benchmark
  // measures only offline fixtures, on identical production renderers.
  const profiling = process.env.RD_IMAGE_CHECK !== '1'
  const wait = (ms:number) => new Promise<void>(done=>setTimeout(done,ms))
  const results: Record<string,unknown> = {}
  const saveProfile = async () => writeFile(join(reportDir,'profile.json'), JSON.stringify(results,null,2))
  const readProcesses = () => {
    const pid=(w:BrowserWindow|null) => w && !w.isDestroyed() ? w.webContents.getOSProcessId() : -1
    const guide=pid(runtime.mainWindow)
    const hud=pid(runtime.hudWindow)
    return app.getAppMetrics().map(m=>({
      role:m.pid===guide ? 'guide' : m.pid===hud ? 'hud' : m.name || m.type,
      pid:m.pid, privateMiB:(m.memory.privateBytes ?? 0)/1024, rssMiB:m.memory.workingSetSize/1024,
      cpuSeconds:m.cpu.cumulativeCPUUsage
    }))
  }
  type Processes = ReturnType<typeof readProcesses>
  const cpuUsed = (before:Processes,after:Processes) => after.reduce((sum,p) => {
    const start=before.find(q=>q.pid===p.pid)?.cpuSeconds
    if(start == null || p.cpuSeconds == null) throw Error('Missing CPU interval for '+p.role)
    return sum+Math.max(0,p.cpuSeconds-start)*1000
  },0)
  const quantile = (list:number[], q:number) =>
    [...list].sort((a,b)=>a-b)[Math.ceil(list.length*q)-1]
  async function profile(stage:string) {
    if(!profiling) return
    await wait(900)
    const samples=[]
    let prev=readProcesses()
    const start=performance.now()
    for(let i=0;i<9;++i){
      await wait(400)
      const tree=readProcesses()
      samples.push({
        tree, cpuMs:cpuUsed(prev,tree),
        privateMiB:tree.reduce((sum,p)=>sum+p.privateMiB,0),
        rssMiB:tree.reduce((sum,p)=>sum+p.rssMiB,0)
      })
      prev=tree
    }
    const duration=performance.now()-start
    // Measure three independent five-second intervals without polling.
    // Record garbage-collection time separately to expose occasional spikes.
    if (stage==='hudOnly' || stage==='tray' || stage==='both' || stage==='sleep') {
      const {PerformanceObserver}=await import('node:perf_hooks')
      const periods:Array<{span:number;cpuMsPerSec:number;byRole:(string|number)[][];gcMs:number;privateMiB:number}>=[]
      let gc=0
      const observer=new PerformanceObserver(rows=>{
        for(const row of rows.getEntries()) gc+=row.duration
      })
      observer.observe({entryTypes:['gc']})
      try {
        for (let i=0;i<3;i++) {
          gc=0
          const before=readProcesses()
          const started=performance.now()
          await wait(5000)
          const after=readProcesses()
          const span=performance.now()-started
          const cpuMsPerSec=cpuUsed(before,after)*1000/span
          const byRole=after.map(p=>[p.role,cpuUsed(before,[p])*1000/span])
          periods.push({span,cpuMsPerSec,byRole,gcMs:gc,privateMiB:after.reduce((n,p)=>n+p.privateMiB,0)})
        }
      } finally { observer.disconnect() }
      const ordered=periods.slice().sort((a,b)=>a.cpuMsPerSec-b.cpuMsPerSec)
      results['quiet_'+stage]={...ordered[1],periods}
      console.log('RD_QUIET',stage,JSON.stringify(periods))
    }
    const renderers=[]
    for(const w of [runtime.mainWindow,runtime.hudWindow]) {
      if(!w || w.isDestroyed() || !w.isVisible() || w.isMinimized()) continue
      renderers.push(await evaluate(w,`({
        pid:${w.webContents.getOSProcessId()},nodes:document.getElementsByTagName('*').length,
        images:document.images.length,decodedPixels:[...document.images].reduce((n,i)=>n+i.naturalWidth*i.naturalHeight,0),
        rows:document.querySelectorAll('[data-augment-row]').length,
        heapMiB:performance.memory?.usedJSHeapSize/1048576
      })`))
    }
    const summary={
      stage,privateMiB:quantile(samples.map(s=>s.privateMiB),.5),
      p95MiB:quantile(samples.map(s=>s.privateMiB),.95),
      rssMiB:quantile(samples.map(s=>s.rssMiB),.5),
      cpuMsPerSec:samples.reduce((n,s)=>n+s.cpuMs,0)*1000/duration,
      processes:prev.map(p=>[p.role,Math.round(p.privateMiB)]),renderers
    }
    console.log('RD_STAGE', JSON.stringify(summary))
    results[stage]={...summary, duration, heap:process.memoryUsage(),samples}
    await saveProfile()
  }
  async function hoverBench(view:BrowserWindow){
    if(!profiling) return
    const runs=[]
    for(let round=0;round<4;round++){
      const before=readProcesses()
      const frameMs=await evaluate<number[]>(view,`(async()=>{
        const rows=Array.from(document.querySelectorAll('[data-augment-row]')).filter(el=>{
          const b=el.getBoundingClientRect(), box=el.parentElement.getBoundingClientRect()
          return b.top>=box.top-1 && b.bottom<=box.bottom+1
        })
        if(rows.length<4) throw Error('Missing rank rows')
        const frame=()=>new Promise(done=>requestAnimationFrame(done))
        let t=await frame()
        const deltas=[]
        let last=null
        for(let i=0;i<48;i++){
          const row=rows[i%rows.length]
          last?.dispatchEvent(new MouseEvent('mouseout',{bubbles:true,relatedTarget:row}))
          row.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,relatedTarget:last}))
          last=row
          const now=await frame()
          deltas.push(now-t)
          t=now
        }
        last.dispatchEvent(new MouseEvent('mouseout',{bubbles:true}))
        await frame()
        return deltas
      })()`)
      const after=readProcesses()
      runs.push({cpuMs:cpuUsed(before,after),p95FrameMs:quantile(frameMs,.95)})
    }
    results.hover=runs
    console.log('RD_HOVER',JSON.stringify(runs))
    await saveProfile()
  }

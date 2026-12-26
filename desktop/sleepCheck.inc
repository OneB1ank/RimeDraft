      await check('Brand, rapid restores and parked rank state',async()=>{
        assert.ok(await evaluate(main,`document.title.includes("霜策") &&
          document.querySelector(".hb-brand b")?.textContent.includes("RimeDraft") &&
          document.querySelector(".hb-brand img")?.naturalWidth>0 && !document.body.innerText.includes("HexBuddy")`))
        const rankReady="document.querySelectorAll('[data-rd-rank]').length===3"
        await waitFor(main,rankReady)
        const pid=main.webContents.getOSProcessId()
        for(let i=0;i<2;i++){
          main.minimize()
          await wait(100)
          main.restore()
          await waitFor(main,rankReady)
        }
        assert.equal(main.webContents.getOSProcessId(),pid)
        assert.equal(asleep(),false)
        const positions="[...document.querySelectorAll('[data-rd-rank]')].map(e=>e.scrollTop)"
        const before=await evaluate<number[]>(main,`(async()=>{
          document.querySelectorAll('[data-rd-rank]').forEach((el,i)=>el.scrollTop=180+i*40)
          await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
          return ${positions}
        })()`)
        assert.ok(before.some(v=>v>0))
        main.minimize()
        await profile('minimized')
        for(let i=0;i<100 && !evictions;i++) await wait(100)
        assert.ok(main.isMinimized(),'Windows minimize state')
        assert.ok(asleep() && evictions===1,'Expected inert guide, URL '+main.webContents.getURL().slice(0,32))
        await profile('sleep')
        const start=performance.now()
        const loaded=new Promise<void>(done=>main.webContents.once('did-finish-load',()=>done()))
        main.restore()
        await loaded
        await waitFor(main,rankReady).catch(async err=>{
          const view=await evaluate(main,`({
            title:document.title,hero:document.querySelector('.hb-guide h1')?.innerText,
            tab:document.querySelector('.hb-guide-tabs [aria-selected=true]')?.innerText,
            status:document.querySelector('[role=alert]')?.innerText,
            top:document.body.innerText.slice(0,180)
          })`)
          console.error('RD_RESTORE',JSON.stringify(view))
          throw err
        })
        await evaluate(main,'new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))))')
        const ms=performance.now()-start
        assert.equal(asleep(),false)
        assert.equal(await evaluate(main,ready),switched)
        const after=await evaluate<number[]>(main,positions)
        assert.ok(after.every((n,i)=>Math.abs(before[i]-n)<=1),JSON.stringify({before,after}))
        results.wake={ms,before,after,pid,reloaded:main.webContents.getOSProcessId()}
        console.log('RD_WAKE',JSON.stringify(results.wake))
        await profile('awake')
      })

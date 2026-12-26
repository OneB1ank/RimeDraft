      await check('Virtual choices support the last card, keyboard travel and measured filters',async()=>{
        const firstChoice='document.querySelector("[data-rd-choice] button")'
        await waitFor(main,firstChoice)
        const probe=()=>evaluate<{count:number;mounted:number;end:number;home:number;first:string;same:boolean;grid:boolean;page:number}>(main,`(async()=>{
          const box=document.querySelector('.rd-choices')
          const first=box.querySelector('button').title
          const count=Number(box.dataset.count)
          const extent=box.scrollHeight
          const mounted=box.querySelectorAll('button').length
          const tick=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
          const move=async key=>{
            document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
            await tick()
            if (Math.abs(box.scrollHeight-extent)>1) throw Error('List height changed at '+key+' '+box.scrollHeight+' vs '+extent)
            const b=document.activeElement.getBoundingClientRect(),p=box.getBoundingClientRect()
            if (b.top<p.top-1 || b.bottom>p.bottom+1) throw Error('Offscreen choice: '+JSON.stringify({b,p,key,focused:document.activeElement.outerHTML.slice(0,90),scroll:box.scrollTop,
              size:box.scrollHeight,first:box.querySelector('[data-rd-choice]')?.dataset.rdChoice,
              last:[...box.querySelectorAll('[data-rd-choice]')].at(-1)?.dataset.rdChoice}))
            return Number(document.activeElement.parentElement.dataset.rdChoice)
          }
          box.querySelector('button').focus({preventScroll:true})
          const grid=getComputedStyle(box).display==='grid'
          if(grid && (await move('ArrowRight')!==1 || await move('ArrowLeft')!==0)) throw Error('Column key mismatch')
          const page=await move('PageDown')
          const end=await move('End')
          const home=await move('Home')
          for(const key of ['End','Home','End','Home']) {
            document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
            const at=Number(document.activeElement.parentElement?.dataset.rdChoice)
            if (at!==(key==='End'?count-1:0)) throw Error('Lost keyboard focus at '+key+' '+at)
          }
          await tick()
          return {count,mounted,end,home,first,grid,page,same:first===box.querySelector('button').title}
        })()`)
        const result=await probe()
        console.log('RD_CHOICES',JSON.stringify(result))
        assert.ok(!result.grid && result.page>0)
        assert.equal(result.end,result.count-1)
        assert.equal(result.home,0)
        assert.ok(result.same && result.mounted<result.count && result.mounted<=48)
        const three='document.querySelectorAll(".rd-groups button")[1]'
        const many='document.querySelectorAll(".rd-groups button")[2]'
        const rows='[...document.querySelectorAll(".hb-section:has(.rd-groups) .hb-combo-row")]'
        await evaluate(main,three+'.click()')
        await waitFor(main,rows+'.length===1 && '+rows+'[0].innerText.includes("77.53%")')
        await evaluate(main,many+'.click()')
        await waitFor(main,rows+'.length===5 && '+rows+'.every(b=>!b.innerText.includes("小样本"))')
        await evaluate(main,'document.querySelector(".rd-groups button").click()')
        await waitFor(main,rows+'.length===6')
        const oldScale=await evaluate<string|undefined>(main,'document.documentElement.dataset.fontScale')
        main.setContentSize(820,720)
        const toggle='document.querySelector(".hb-toggle-picker")'
        await waitFor(main,toggle+'?.clientWidth>0')
        await evaluate(main,toggle+'.click()')
        await waitFor(main,'document.querySelector(".rd-choices")?.clientHeight>0')
        for (const scale of ['normal','comfortable','large']) {
          await evaluate(main,'document.documentElement.dataset.fontScale='+JSON.stringify(scale))
          await wait(160)
          const compact=await probe()
          console.log('RD_CHOICES',scale,JSON.stringify(compact))
          assert.equal(compact.count,result.count)
          assert.ok(compact.grid && compact.same && compact.page>=2)
          assert.equal(compact.end,compact.count-1)
          assert.equal(compact.home,0)
        }
        await settleImages(main)
        await writeFile(join(reportDir,'narrow.png'),(await main.webContents.capturePage()).toPNG())
        await evaluate(main,toggle+'.click()')
        await evaluate(main,oldScale ? 'document.documentElement.dataset.fontScale='+JSON.stringify(oldScale)
          : 'delete document.documentElement.dataset.fontScale')
        main.setContentSize(1440,900)
        await waitFor(main,'innerWidth===1440 && document.querySelector(".rd-choices")?.clientHeight>0')
      })

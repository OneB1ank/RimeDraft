      await check('Virtual choices support the last card, keyboard travel and measured filters',async()=>{
        const firstChoice='document.querySelector("[data-rd-choice] button")'
        await waitFor(main,firstChoice)
        const result=await evaluate<{count:number;mounted:number;end:number;home:number;first:string;same:boolean}>(main,`(async()=>{
          const box=document.querySelector('.rd-choices')
          const first=box.querySelector('button').title
          const count=Number(box.dataset.count)
          const mounted=box.querySelectorAll('button').length
          const tick=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
          const move=async key=>{
            document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
            await tick()
            const b=document.activeElement.getBoundingClientRect(),p=box.getBoundingClientRect()
            if (b.top<p.top-1 || b.bottom>p.bottom+1) throw Error('Offscreen choice: '+JSON.stringify({b,p,key}))
            return Number(document.activeElement.parentElement.dataset.rdChoice)
          }
          box.querySelector('button').focus({preventScroll:true})
          const end=await move('End')
          const home=await move('Home')
          return {count,mounted,end,home,first,same:first===box.querySelector('button').title}
        })()`)
        console.log('RD_CHOICES',JSON.stringify(result))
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
      })

    await check('All three ranks can reach their last result and return',async()=>{
      const columns=await evaluate<{first:string;last:string;count:number;mounted:number}[]>(main,`(async()=>{
        const lists=[...document.querySelectorAll('.hb-guide section[aria-label$="阶强化"]')]
        const settle=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
        const summary=[]
        for(const section of lists){
          const box=section.querySelector('[data-augment-row]')?.parentElement
          if(!box) throw Error('missing list')
          const first=box.querySelector('[data-augment-row]').innerText
          const mounted=box.querySelectorAll('[data-augment-row]').length
          const count=Number(section.innerText.match(/(\\d+) 项/)[1])
          box.scrollTop=box.scrollHeight
          await settle()
          const rows=box.querySelectorAll('[data-augment-row]')
          const last=rows[rows.length-1]
          if (Number(last.dataset.rankIndex ?? count-1)!==count-1 ||
              Math.abs(last.getBoundingClientRect().bottom-box.getBoundingClientRect().bottom)>2)
            throw Error('unreachable last row '+section.ariaLabel)
          summary.push({first,last:last.innerText,count,mounted})
          box.scrollTop=0
          await settle()
          if(box.querySelector('[data-augment-row]').innerText!==first) throw Error('rank reset failed')
        }
        return summary
      })()`)
      assert.equal(columns.length,3)
      results.ranks=columns
      await saveProfile()
    })

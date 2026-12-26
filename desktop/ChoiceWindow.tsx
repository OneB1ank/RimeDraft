import React, { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { catalogWindow } from '../hooks/catalogWindow'

type Props = {
  cards: string[]
  filter: string
  children: (id: string) => React.ReactNode
}

// The wide catalog has one column. Its narrow popover uses two. Measure
// rows, not individual card offsets, so the final odd card remains reachable.
export function ChoiceWindow({cards,filter,children}:Props) {
  const ref=useRef<HTMLDivElement>(null)
  const [range,setRange]=useState({first:0,last:24,top:0})
  const count=cards.length
  useLayoutEffect(()=>{
    const host=ref.current
    if (!host) return
    const ruler=host.querySelector<HTMLElement>('.rd-ruler')!
    let step=0, columns=1, rows=0, height=0
    let offset=0
    host.scrollTop=0
    function update(top:number,reveal=-1) {
      if (!height || !step) return
      const next=catalogWindow(rows,height,step,top,Math.floor(reveal/columns))
      if (Math.abs(host!.scrollTop-next.top)>0.5) host!.scrollTop=next.top
      offset=next.top
      const first=next.start*columns, last=Math.min(count,next.end*columns)
      setRange(old=>old.first===first && old.last===last && old.top===next.start
        ? old : {first,last,top:next.start})
    }
    const measure=()=>{
      const size=ruler.getBoundingClientRect().height
      const visible=host.clientHeight
      if (!visible || !size) return
      const index=step ? (offset/step)*columns : 0
      columns=getComputedStyle(host).display==='grid'?2:1
      step=size
      height=visible
      rows=Math.ceil(count/columns)
      update(index*step/columns)
    }
    const scroll=()=>update(host.scrollTop)
    const key=(event:KeyboardEvent)=>{
      if (event.ctrlKey || event.altKey || event.metaKey || !step) return
      const el=event.target
      if (!(el instanceof HTMLButtonElement)) return
      const at=Number(el.parentElement?.dataset.rdChoice)
      if (!Number.isInteger(at)) return
      const page=Math.max(1,Math.floor(height/step))*columns
      const jumps:Record<string,number>={
        Home:0,End:count-1,ArrowUp:at-columns,ArrowDown:at+columns,PageUp:at-page,PageDown:at+page
      }
      if (columns===2) {
        jumps.ArrowLeft=at-1
        jumps.ArrowRight=at+1
      }
      if (!Object.hasOwn(jumps,event.key)) return
      event.preventDefault()
      const index=Math.max(0,Math.min(count-1,jumps[event.key]))
      // The newly focused node may be several screens outside the mounted
      // range. Commit keyboard jumps before transferring focus. A scroll
      // event queued by the previous key must not consume this request.
      const selector='[data-rd-choice="'+index+'"] button'
      if (host.querySelector(selector)) update(host.scrollTop,index)
      else flushSync(()=>update(host.scrollTop,index))
      const target=host.querySelector<HTMLButtonElement>(selector)
      if (target) {
        target.focus({preventScroll:true})
        if (Math.abs(host.scrollTop-offset)>0.5) host.scrollTop=offset
      }
    }
    measure()
    const resize=new ResizeObserver(measure)
    resize.observe(host)
    resize.observe(ruler)
    host.addEventListener('scroll',scroll,{passive:true})
    host.addEventListener('keydown',key)
    return ()=>{
      resize.disconnect()
      host.removeEventListener('scroll',scroll)
      host.removeEventListener('keydown',key)
    }
  },[count,filter])
  const from=range.first<count ? range.first : 0
  const to=Math.min(count,Math.max(from+1,range.last))
  return <div className="hb-choices rd-choices" ref={ref} data-count={count}
    style={{'--rows':count,'--pairs':Math.ceil(count/2)} as React.CSSProperties}>
    <span aria-hidden className="rd-ruler"/>
    {/* Keep the scroll extent stable even when React unmounts every old row. */}
    {count ? <div className="rd-choice-track" style={{'--before':range.top} as React.CSSProperties}>
      {cards.slice(from,to).map((id,i)=>
        <div key={id} data-rd-choice={from+i}>{children(id)}</div>)}
    </div> : <p className="hb-blank">没有匹配的强化</p>}
  </div>
}

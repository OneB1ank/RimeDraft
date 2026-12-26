
// Keep the original buttons in normal flow, including the last row's border
// rule. Measure actual adjacent rows so font scale, DPI and breakpoints work.
function RankWindow({ count, filter, children }: {
  count: number
  filter: string
  children: (start: number, end: number) => React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [viewport,setViewport] = useState({ start:0, end:18, step:0 })
  React.useLayoutEffect(() => {
    const box=ref.current
    if (!box) return
    box.scrollTop=0
    let step=0
    let height=box.clientHeight
    const update=() => {
      const bounds=step && height
        ? catalogWindow(count,height,step,box.scrollTop)
        : {start:0,end:Math.min(count,18)}
      setViewport(prev=>prev.start===bounds.start && prev.end===bounds.end && prev.step===step
        ? prev : {start:bounds.start,end:bounds.end,step})
    }
    const measure=() => {
      const first=box.querySelector<HTMLElement>('[data-augment-row]')
      const next=first?.nextElementSibling
      if (first && next?.hasAttribute('data-augment-row')) {
        const pitch=next.getBoundingClientRect().top-first.getBoundingClientRect().top
        const position=step ? box.scrollTop/step : 0
        if (pitch>0 && pitch!==step) {
          if (step) box.scrollTop=position*pitch
          step=pitch
        }
      }
      height=box.clientHeight
      update()
    }
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(box)
    // The fixed header also changes height when the user's font scale changes.
    if (box.previousElementSibling) observer.observe(box.previousElementSibling)
    box.addEventListener('scroll',update,{passive:true})
    return () => {
      observer.disconnect()
      box.removeEventListener('scroll',update)
    }
  },[count,filter])
  const {step}=viewport
  const start=viewport.start<count ? viewport.start : 0
  const end=Math.min(count,Math.max(start+2,viewport.end))
  return (
    <div ref={ref} style={{overflowAnchor:'none'}}
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.045]">
      {start>0 && <span aria-hidden style={{display:'block',border:0,height:start*step}} />}
      {children(start,end)}
      {end<count && <span aria-hidden style={{display:'block',border:0,height:(count-end)*step}} />}
    </div>
  )
}

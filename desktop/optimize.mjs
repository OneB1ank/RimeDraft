// Source anchors refer to the immutable Plus checkout. Reject unexpected versions.
export function optimize({read,write,once,between,assert,rankWindow}) {
  const entry = 'src/main/index.ts'
  const manager = 'src/main/window/windowManager.ts'
  const store = 'src/main/state/runtimeStore.ts'
  const synergy = 'src/main/data/synergyEngine.ts'

  // The preload only uses Electron's contextBridge, ipcRenderer and webFrame.
  // A sandboxed renderer no longer needs its own complete Node environment.
  let windows=read(manager)
  assert.equal(windows.match(/sandbox: false/g)?.length,2)
  windows=windows.replaceAll('sandbox: false','sandbox: true')
  windows=once(windows,'}, 120_000)','}, 8_000)')
  windows=once(windows,"import { broadcastGameState, runtime }","import { broadcastGameState, runtime, syncVisionTimer }")
  windows=once(windows,'  if (currentHud) {','  syncVisionTimer()\n  if (currentHud) {')
  windows=once(windows,'    return false\n  }\n\n  if (!userInitiated','    syncVisionTimer()\n    return false\n  }\n\n  if (!userInitiated')
  write(manager,windows)

  let state=read(store)
  state=once(state,'let deliveredHud:',`// Discovery still runs in the existing live and champ-select watchers.
let visionTick: (() => void) | undefined
export function setVisionTick(tick?: () => void): void {
  visionTick=tick
  syncVisionTimer()
}
export function syncVisionTimer(): void {
  const needed = !runtime.isQuitting && !runtime.simulatorActive &&
    (runtime.latestLive?.inGame || runtime.latestLcu?.inChampSelect || runtime.userPinnedHudWhileDisconnected)
  if (visionTick && needed) {
    runtime.hudLoopTimer ??= setInterval(visionTick,300)
  } else if (runtime.hudLoopTimer) {
    clearInterval(runtime.hudLoopTimer)
    runtime.hudLoopTimer=null
  }
}

let deliveredHud:`)
  state=once(state,'  runtime.gameState = { ...runtime.gameState, lastUpdatedAt: Date.now() }',
    '  syncVisionTimer()\n  runtime.gameState = { ...runtime.gameState, lastUpdatedAt: Date.now() }')
  write(store,state)
  let main=read(entry)
  main=once(main,"  registerHudBoundsSyncTrigger,","  registerHudBoundsSyncTrigger,\n  setVisionTick,")
  main=once(main,'    runtime.hudLoopTimer = setInterval(() => {','    setVisionTick(() => {')
  main=once(main,'    }, 300)','    })')
  main=once(main,'  if (runtime.hudLoopTimer) clearInterval(runtime.hudLoopTimer)','  setVisionTick()')
  main=once(main,'--max-old-space-size=384','--max-old-space-size=384 --optimize-for-size --max-semi-space-size=4')
  // Preserve the 300ms cancellation check for a pending report even in
  // the gap before the live watcher observes a game. No idle timer otherwise.
  main=once(main,`    setVisionTick(() => {
      diagnosticReports.suspendIfBlocked()`, '    setVisionTick(() => {')
  write(entry,main)
  const report='src/main/diagnostics/diagnosticReportService.ts'
  let service=once(read(report),'      this.inFlight = request',
    '      this.inFlight = request\n      const guard=setInterval(()=>this.suspendIfBlocked(),300)')
  service=once(service,'        if (this.inFlight === request) this.inFlight = null',
    '        clearInterval(guard)\n        if (this.inFlight === request) this.inFlight = null')
  write(report,service)

  // The pivot panel and the rank rows use identical bound items. Build them
  // once, including a fallback for cards missing from the valid rank table.
  let guide=read(synergy)
  const start=guide.indexOf('      const boundRaw =')
  const end=guide.indexOf('      return {\n        augmentId:',start)
  assert.ok(start>0 && end>start)
  const mapping=guide.slice(start,end).replace('const boundItems =','return')
  guide=between(guide,'      const boundRaw =','      return {\n        augmentId:',
    '      const boundItems = mapItems(augId)\n')
  guide=once(guide,'  const scores =', '  const mapItems = (augId:string) => {\n'+mapping+'  }\n  const scores =')
  guide=between(guide,'  const augmentPivotBuilds:', '    .filter((p) => p.items.length',`  const byCard = new Map(augments.map(st=>[st.augmentId, st.boundItems]))
  const augmentPivotBuilds: AugmentPivotBuild[] = Object.keys(boundMap)
    .map(augmentId => ({augmentId,items:byCard.get(augmentId) ?? mapItems(augmentId)}))
`)
  guide=once(guide,'const GUIDE_LIMIT = 8','const GUIDE_LIMIT = 3')
  write(synergy,guide)

  // Keep the original row JSX, labels, colors, hit targets and scroll containers.
  // Only reconcile the three lists when the underlying data or filter changes.
  const rank='src/renderer/src/components/HeroGuide.tsx'
  const view=read(rank)
  const a=view.indexOf('        <div\n          aria-label="英雄海克斯推荐"')
  const b=view.indexOf("      ) : resolvedTab === 'history'",a)
  assert.ok(a>0 && b>a)
  let block=view.slice(a,b)
  block=once(block,'<div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.045]">',
    '<RankWindow count={col.list.length} filter={query}>{(lo,hi) => <>')
  block=once(block,'{col.list.map((st) => {','{col.list.slice(lo,hi).map((st,offset) => {')
  block=once(block,'data-augment-row="1"','data-augment-row="1" data-rank-index={lo+offset}')
  block=once(block,'              </div>\n            </section>','              </>}</RankWindow>\n            </section>')
  const table=`
const RankColumns=React.memo(function RankColumns({
  columns,augments,query,setHoveredAug,onOpenInAugmentDex
}: {
  columns:Record<'prismatic'|'gold'|'silver',HeroAugmentStat[]>
  augments:HeroGuideProps['augments']
  query:string
  setHoveredAug:(value:HeroAugmentStat|null)=>void
  onOpenInAugmentDex:HeroGuideProps['onOpenInAugmentDex']
}) {
  return (
`+block+`  )
})
`
  write(rank,"import { catalogWindow } from '../hooks/catalogWindow'\n"+view.slice(0,a)+`        <RankColumns columns={columns} augments={augments} query={query}
          setHoveredAug={setHoveredAug} onOpenInAugmentDex={onOpenInAugmentDex} />
`+view.slice(b)+table+rankWindow)
}

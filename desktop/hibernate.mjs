export function hibernate({read,write,once,asset}) {
  write('src/main/window/idleWindow.ts',asset('idleWindow.ts'))
  write('src/renderer/src/hooks/sleepState.ts',asset('sleepState.ts'))
  const manager='src/main/window/windowManager.ts'
  let win=read(manager)
  win="import { attachGuideSleep } from './idleWindow'\nimport { clearGuideCache } from '../data/synergyEngine'\nimport { syncService } from '../state/runtimeStore'\n"+win
  win=once(win,`  runtime.mainWindow.webContents.once('did-finish-load', () => broadcastGameState())
  if (r.isUrl) runtime.mainWindow.loadURL(r.target)
  else runtime.mainWindow.loadFile(r.target)`,`  const guide=runtime.mainWindow
  const load=()=>r.isUrl ? guide.loadURL(r.target) : guide.loadFile(r.target)
  guide.webContents.on('did-finish-load', () => {
    if (guide.isMinimized()) return
    guide.webContents.send('window:maximized-changed',guide.isMaximized())
    broadcastGameState()
  })
  attachGuideSleep(guide,load,()=>{
    if (runtime.isQuitting || runtime.simulatorActive || runtime.latestLive?.inGame ||
        runtime.latestLcu?.inChampSelect || runtime.userPinnedHudWhileDisconnected) return
    clearGuideCache()
    syncService.releaseBrowseCache()
  })
  void load()`)
  write(manager,win)
  const ipc='src/main/ipc/registerDataAndGameIpc.ts'
  let handlers="import { guideControls, forgetControls } from '../window/idleWindow'\n"+read(ipc)
  handlers=once(handlers,"ipcMain.handle('data:get-bootstrap', () => {","ipcMain.handle('data:get-bootstrap', (event) => {")
  handlers=once(handlers,"      updateState: updateService.getState()", "      guideControls: guideControls(event.sender),\n      updateState: updateService.getState()")
  handlers=once(handlers, "ipcMain.handle('data:get-hero-guide', async (_, heroId: string) => {",
    "ipcMain.handle('data:get-hero-guide', async (event, heroId: string) => {\n    forgetControls(event.sender)")
  write(ipc,handlers)
  const sync='src/main/data/syncService.ts'
  write(sync,once(read(sync),'  extensionStatus() {',
    '  releaseBrowseCache() { this.mayhem?.releaseBrowseCache() }\n\n  extensionStatus() {'))
  const synergy='src/main/data/synergyEngine.ts'
  write(synergy,once(read(synergy),'const heroGuideCache =',
    'export function clearGuideCache() { heroGuideCache = new WeakMap() }\nlet heroGuideCache ='))
  const patch=(name,fields) => {
    let source = read('src/renderer/src/'+name)
    for(const [before,after] of fields) source=once(source,before,after)
    write('src/renderer/src/'+name,source)
  }
  patch('App.tsx',[['正在加载海斗攻略图鉴...','正在加载霜策图鉴…']])
  patch('MainWorkspace.tsx',[
    ['正在加载海斗攻略图鉴…','正在加载霜策图鉴…'],
    ['const Directory =',"import { useGuideSleep } from './hooks/sleepState'\n\nconst Directory ="],
    ['  // A live gold',`  useGuideSleep(mainView === 'heroes' && !commandOpen && !firstRunTourActive && !ws.syncing &&
    !!ws.heroGuide && ws.heroGuide.hero.id === ws.selectedHeroId, ws.selectedHeroId)
  // A live gold`]
  ])
  patch('hooks/useWorkspaceBootstrap.ts',[
    ['export function useWorkspaceBootstrap',"import { restoreGuide } from './sleepState'\n\nexport function useWorkspaceBootstrap"],
    ['        if (!updated.catalog) applyCatalog(boot)',`        if (!updated.catalog) {
          const selected = restoreGuide('guideControls' in boot ? boot.guideControls : undefined, boot.heroes, boot.augments)
          if (selected) setSelectedHeroId(selected)
          applyCatalog(boot)
        }`],
    ['    if (!selectedHeroId) return','    if (!selectedHeroId || !meta) return']
  ])
  const addImport=["import React,", "import { useGuideField } from '../hooks/sleepState'\nimport React,"]
  patch('components/HeroGuide.tsx',[addImport,
    ['useState<GuideViewTab>(home)',"useGuideField<GuideViewTab>('tab:'+guide.hero.id,home)"],
    ["setQuery] = useState('')","setQuery] = useGuideField('rank:'+guide.hero.id,'')"],
    ['<div ref={ref} style={{overflowAnchor:', '<div ref={ref} data-rd-rank="" style={{overflowAnchor:']
  ])
  patch('components/TierRadar.tsx',[addImport,
    ["setQuery] = useState('')","setQuery] = useGuideField('directory','')"],
    ["useState<'all' | 'fav' | HeroRole>('all')","useGuideField<'all' | 'fav' | HeroRole>('role','all')"]
  ])
  patch('components/MayhemExplorer.tsx',[addImport,
    ['useState<View>(initialPurchases', "useGuideField<View>('view:'+data.heroId, initialPurchases"],
    ['setSelected] = useState<string[]>(() =>',"setSelected] = useGuideField<string[]>('selected:'+data.heroId, () =>"],
    ["setQuery] = useState('')","setQuery] = useGuideField('filter:'+data.heroId,'')"],
    ["useState<Round>('1')","useGuideField<Round>('round:'+data.heroId,'1')"],
    ['setWithCombos] = useState(false)',"setWithCombos] = useGuideField('linked:'+data.heroId,false)"]
  ])
  patch('components/NextAugmentPanel.tsx',[addImport,
    ['useState<AugmentRarity>()',"useGuideField<AugmentRarity | undefined>('tier:'+data.heroId,undefined)"]
  ])
}

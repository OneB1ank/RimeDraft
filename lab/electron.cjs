const {app, BrowserWindow, ipcMain} = require('electron')
const {join} = require('node:path')
const {appendFileSync} = require('node:fs')
const {LAB_ORIGIN, LAB_TRACE, LAB_DATA} = process.env
app.setPath('userData', LAB_DATA)
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,BackForwardCache,CalculateNativeWinOcclusion')
app.commandLine.appendSwitch('renderer-process-limit','2')
app.commandLine.appendSwitch('js-flags','--max-old-space-size=384 --optimize-for-size --max-semi-space-size=4')
app.on('window-all-closed', () => {})
function view(page) {
  const hud = page.includes('#mini')
  const win = new BrowserWindow({
    width: hud ? 1280 : 1440, height: hud ? 720 : 900,
    frame: false, transparent: hud, alwaysOnTop: hud, useContentSize: true,
    webPreferences: {preload: join(__dirname,'preload.cjs'), sandbox:true, contextIsolation:true}
  })
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate', e=>e.preventDefault())
  win.loadURL(LAB_ORIGIN + page)
  return win
}
let guide, hud
function handle(msg) {
  appendFileSync(LAB_TRACE, msg+'\n')
  switch(msg) {
    case 'open': hud = view('hud.html#mini'); break
    case 'hud': guide.destroy(); break
    case 'background': hud.destroy(); setTimeout(()=>handle('restore'), 12000); break
    case 'restore': guide = view('guide.html?restore'); break
    case 'done': app.quit(); break
    default: if(msg.startsWith('error')) app.exit(2)
  }
}
ipcMain.on('trace',(event,msg)=>{
  if(event.senderFrame?.url.startsWith(LAB_ORIGIN)) handle(msg)
})
app.whenReady().then(()=>{ guide = view('guide.html') })

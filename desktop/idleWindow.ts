import type { BrowserWindow, WebContents } from 'electron'

// Keep the native taskbar button and window geometry. A separate inert
// document lets Chromium discard the React tree and decoded champion art.
const idlePage = 'data:text/html;charset=utf-8,' + encodeURIComponent(
  '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>霜策 RimeDraft</title>' +
  '<body style="background:#070b12;color:#b2c6d4;display:grid;place-items:center;height:98vh;font:14px system-ui">正在恢复图鉴…</body></html>'
)
// An opaque data: document may lose file: session storage. Pass one small
// snapshot to the next bootstrap of the SAME WebContents, never to the HUD.
const pending = new WeakMap<WebContents, string>()
export function guideControls(sender: WebContents) {
  return pending.get(sender)
}
export function forgetControls(sender: WebContents) {
  pending.delete(sender)
}
const save = `(() => {
  const detail = {controls:null}
  document.dispatchEvent(new CustomEvent("rimedraft:park",{detail}))
  return detail.controls
})()`

export function attachGuideSleep(
  win: BrowserWindow,
  resume: () => Promise<void>,
  release: () => void,
  delayMs = 30_000
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const contents = win.webContents
  let generation = 0
  let asleep = false
  const alive = () => !win.isDestroyed() && !win.webContents.isDestroyed()
  const minimized = () => alive() && win.isMinimized()
  const cancel = () => {
    generation++
    clearTimeout(timer)
    timer = undefined
  }
  const wake = () => {
    if (minimized()) return
    cancel()
    if (!asleep || !alive()) return
    asleep = false
    void resume().catch(() => {
      if (alive() && !asleep && win.webContents.getURL() === idlePage) void resume().catch(() => {})
    })
  }
  const park = async (token: number) => {
    if (!minimized() || token !== generation || asleep || win.webContents.isLoading() ||
        win.webContents.isDevToolsOpened() || win.webContents.isCurrentlyAudible()) return
    // A settings form, active dialog or a partial bootstrap never opts in.
    const saved = await win.webContents.executeJavaScript(save).catch(() => false)
    if (typeof saved !== 'string' || !saved || saved.length > 8192 ||
        !minimized() || token !== generation) return
    pending.set(contents, saved)
    asleep = true
    try {
      await win.loadURL(idlePage)
      if (asleep && alive()) {
        win.webContents.navigationHistory.clear()
        release()
        wake()
      }
    } catch {
      // An immediate restore can supersede the navigation (ERR_ABORTED).
      if (asleep && alive()) {
        asleep = false
        void resume().catch(() => {})
      }
    }
  }
  const arm = () => {
    cancel()
    const token = generation
    timer = setTimeout(() => void park(token), delayMs)
    timer.unref()
  }
  win.on('minimize', arm)
  win.on('restore', wake)
  win.on('show', wake)
  win.on('maximize', wake)
  win.on('focus', wake)
  win.once('closed', () => {
    cancel()
    forgetControls(contents)
    asleep = false
    release()
  })
  return () => asleep
}

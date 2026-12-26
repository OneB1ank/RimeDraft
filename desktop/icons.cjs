// Run with the already installed Electron executable in the isolated build.
// Render at native sizes for the tray, title bar and Windows icon directory.
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const build = path.resolve(__dirname, '../.plus-build')
const output = path.join(build,'resources')
const svg = fs.readFileSync(path.join(__dirname,'rimedraft.svg'))
app.setPath('userData', fs.mkdtempSync(path.join(app.getPath('temp'),'rd-icon-')))
app.whenReady().then(async () => {
  const window = new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true}})
  try {
    await window.loadURL('data:text/html;charset=utf-8,%3Ctitle%3ERimeDraft%3C%2Ftitle%3E')
    const frames = []
    for (const width of [16,20,24,32,40,48,64,128,256,512]) {
      const payload = await window.webContents.executeJavaScript(`(async()=>{
        const img=new Image()
        img.width=img.height=${width}
        img.src='data:image/svg+xml;base64,${svg.toString('base64')}'
        await img.decode()
        const canvas=document.createElement('canvas')
        canvas.width=canvas.height=${width}
        const ctx=canvas.getContext('2d')
        ctx.drawImage(img,0,0,canvas.width,canvas.height)
        if(ctx.getImageData(0,0,1,1).data[3] || !ctx.getImageData(canvas.width/2,canvas.height/2,1,1).data[3])
          throw new Error('Icon alpha check failed')
        return canvas.toDataURL('image/png').split(',')[1]
      })()`)
      const data=Buffer.from(payload,'base64')
      assert.equal(data.readUInt32BE(16),width)
      assert.equal(data.readUInt32BE(20),width)
      if (width===512) fs.writeFileSync(path.join(output,'icon.png'),data)
      else frames.push({width,data})
      if (width===20) fs.writeFileSync(path.join(output,'tray.png'),data)
    }
    const header=Buffer.alloc(6+frames.length*16)
    header.writeUInt16LE(1,2)
    header.writeUInt16LE(frames.length,4)
    let offset=header.length
    frames.forEach(({width,data},i)=>{
      const p=6+i*16
      header[p]=header[p+1]=width===256 ? 0 : width
      header.writeUInt16LE(1,p+4)
      header.writeUInt16LE(32,p+6)
      header.writeUInt32LE(data.length,p+8)
      header.writeUInt32LE(offset,p+12)
      offset+=data.length
    })
    const ico=Buffer.concat([header,...frames.map(frame=>frame.data)])
    assert.equal(ico.length,offset)
    fs.writeFileSync(path.join(output,'rimedraft.ico'),ico)
    console.log('RimeDraft icon frames',frames.map(v=>v.width))
  } finally { window.destroy() }
}).then(()=>app.exit(0),error=>{console.error(error);app.exit(1)})

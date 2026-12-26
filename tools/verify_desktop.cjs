// Run using the same Electron version the package targets. Resolve modules
// inside the staged ASAR so a locally installed dependency cannot hide a
// packaging error. No window, real profile, updater or client connection.
const { app, nativeImage } = require('electron')
const { createRequire } = require('node:module')
const { readFileSync, existsSync, readdirSync, mkdtempSync } = require('node:fs')
const { resolve, join, sep, relative } = require('node:path')
const assert = require('node:assert/strict')

app.setPath('userData', mkdtempSync(join(app.getPath('temp'),'rd-verify-')))
app.whenReady().then(()=>{
  const data=resolve(__dirname,'../.plus-build/release/win-unpacked/resources')
  const archive=join(data,'app.asar')
  const json=p=>JSON.parse(readFileSync(p,'utf8'))
  const pkg=json(join(archive,'package.json'))
  assert.equal(pkg.name,'rimedraft')
  assert.equal(pkg.version,'0.2.0')
  const main=join(archive,pkg.main)
  const inPackage=createRequire(main)
  const load=name=>{
    const p=inPackage.resolve(name)
    assert.ok(p.toLowerCase().startsWith((archive+sep).toLowerCase()),name+' resolved outside the shipping archive: '+p)
    return inPackage(name)
  }
  const {pinyin}=load('pinyin-pro')
  const initials=pinyin('大法师',{toneType:'none',type:'array',pattern:'first'}).join('').toLowerCase()
  assert.equal(initials,'dfs')
  const lib=load('koffi').load(join(data,'native','rimedraft.dll'))
  const abi=lib.func('uint32_t rd_abi(void)')()
  assert.equal(abi,2)
  const score=lib.func('int32_t rd_guides(_Inout_ double *data, uint32_t count, double base)')
  const rows=new Float64Array([600,1000,0,0,NaN,0,0])
  assert.equal(score(rows,1,.5),0)
  assert.ok(Number.isFinite(rows[5]) && rows[5]>.5 && rows[5]<=.6)
  for(const [name,w] of [['icon.png',512],['tray.png',20]]) {
    assert.deepEqual(nativeImage.createFromPath(join(data,name)).getSize(),{width:w,height:w})
  }
  assert.ok(!existsSync(join(archive,'resources','seed-data','seed-bundle.json')))
  const catalog=json(join(data,'seed-data','seed-bundle.json'))
  const champions=Object.keys(catalog.heroes).length
  assert.equal(champions,173)
  const aliases=json(join(data,'seed-data','augment-ocr-aliases.json'))
  assert.notEqual(aliases['珠光手镯'],'珠光护手')
  const files=[]
  function walk(p) {
    for(const child of readdirSync(p,{withFileTypes:true})) {
      const filename=join(p,child.name)
      if(child.isDirectory()) walk(filename)
      else files.push(filename)
    }
  }
  walk(archive)
  assert.ok(!files.some(p=>/\.hbm$/i.test(p)))
  const isJS=p=>/\.[cm]?js$/.test(p)
  const chunks=files.filter(p=>p.startsWith(join(archive,'out','main')+sep) && isJS(p))
  assert.ok(chunks.includes(main))
  const text=chunks.map(p=>readFileSync(p,'utf8')).join('\n')
  for(const label of ['OneB1ank/RimeDraft','rimedraft-ocr.exe','rimedraft.dll','io.github.oneb1ank.rimedraft'])
    assert.ok(text.includes(label),'Missing '+label)
  assert.doesNotMatch(text,/OneB1ank\/hex-aram-assistant-plus|HexBuddyPlus-(?:Setup|Portable)/i)
  const html=readFileSync(join(archive,'out','renderer','index.html'),'utf8')
  assert.match(html,/RimeDraft/)
  assert.doesNotMatch(html,/HexBuddy/i)
  console.log('RD_PACKAGE',JSON.stringify({version:pkg.version,abi,initials,
    champions,files:files.length,entry:relative(archive,main),score:rows[5]}))
}).then(()=>app.exit(0),err=>{ console.error(err); app.exit(1) })

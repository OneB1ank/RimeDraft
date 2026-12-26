// Node 24+, local Windows zh-CN. Replay only the named synthetic Windows
// fixtures, never a desktop or game window. No clipboard or client access.
// Uses the production matcher, image recovery, WinRT wire format and fusion.
// Compare the same frames with and without the one small-title retry.
import { registerHooks, stripTypeScriptTypes, createRequire } from 'node:module'
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve, basename, posix } from 'node:path'
import { spawn } from 'node:child_process'
import { once as event } from 'node:events'
import { createInterface } from 'node:readline'
import assert from 'node:assert/strict'
import { optimizeMatcher } from '../desktop/ocrMatcher.mjs'
import { ocrFrames } from '../desktop/ocrFrames.mjs'
import { smallTitles } from '../desktop/smallTitles.mjs'

const [checkout,fixtureRoot,exe,expectedHash,out]=process.argv.slice(2)
if (!checkout || !fixtureRoot) throw Error(
  'Usage: node tools/replay_ocr.mjs PINNED_PLUS QA/dist [HELPER.exe SHA256 [NEW_REPORT.json]]')
const root=resolve(checkout)
const asset=n=>readFileSync(new URL('../desktop/'+n,import.meta.url),'utf8').replaceAll('\r\n','\n')
const files = new Map()
const read=k=>{
  if (!files.has(k)) files.set(k,readFileSync(join(root,k),'utf8').replaceAll('\r\n','\n'))
  return files.get(k)
}
const write=(k,v)=>files.set(k,v)
const once=(s,a,b)=>{
  assert.equal(s.split(a).length,2,'Missing '+a)
  return s.replace(a,()=>b)
}
const between=(s,a,b,r)=>{
  const i=s.indexOf(a), j=s.indexOf(b,i+a.length)
  assert.ok(i>=0 && j>i,'Missing '+a+' / '+b)
  return s.slice(0,i)+r+s.slice(j)
}
const context={asset,read,write,once,between}
optimizeMatcher(context)
ocrFrames(context)
smallTitles(context)

const ocr='src/main/ocr/'
const capture=read(ocr+'win32ScreenCapture.ts')
// Isolate the pixel-copy routine. Never import the Windows capture layer.
const from=capture.indexOf('export function cropBgraSubRegion(')
const to=capture.indexOf('export async function captureDesktopFallbackImage(')
assert.ok(from>=0 && to>from)
write(ocr+'win32ScreenCapture.ts',capture.slice(from,to))
write(ocr+'tesseractOcrAdapter.ts',"export {computeBgraVisualSignature,hasVisualFrameChanged} from '@shared/visualSignature'")
write(ocr+'ocrTelemetry.ts','export const recordOcrTelemetry=()=>{}, setLastIconShadow=()=>{}')
write('src/main/logger/diagLogger.ts','export const logDiag=()=>{}')
write('src/main/logger/perfTelemetry.ts','export const perfTelemetry={record(){}}')
write(ocr+'iconFingerprintStore.ts',"import {io} from 'replay:ports'; export const getCompiledIconTemplates=()=>io.templates")
// Both control and experiment bypass Tesseract and only compare WinRT.
// Only these two adapter calls are replaced. Request parsing and column
// assignment, tiny-title gating and per-slot recovery are shared with the app.
write(ocr+'ocrEngineRouter.ts',[
  "import {io} from 'replay:ports'",
  "import {recoverSmallTitles} from './smallTitles'",
  'export async function runBestAvailableOcrOnBgra(b,w,h,cards,mode,auto,geometry,options,titles){',
  '  const initial=await io.recognize(b,w,h,cards,geometry)',
  '  if (!io.retry || !titles) return initial',
  '  return await recoverSmallTitles(titles,initial,(p,x,y,g)=>io.recognize(p,x,y,cards,g)) ?? initial',
  '}',
  "export function runBestAvailableOcrOnBuffer(){throw Error('Unexpected PNG request')}"
].join('\n'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const dictionary=createRequire(join(root,'package.json'))
registerHooks({
  resolve(id,ctx,next) {
    if(id.startsWith('replay:')) return {url:id,shortCircuit:true}
    if(!ctx.parentURL?.startsWith('replay:') || id.startsWith('node:')) return next(id,ctx)
    if(id==='electron'||id==='pinyin-pro') return {url:'replay:ports',shortCircuit:true}
    const path=id.startsWith('@shared/') ? 'src/shared/'+id.slice(8)
      : posix.join(posix.dirname(ctx.parentURL.slice(7)),id)
    assert.match(path,/^(src\/[\w/-]+|resources\/seed-data\/augment-ocr-aliases\.json)$/)
    return {url:'replay:'+path+(path.endsWith('.json')?'':'.ts'),shortCircuit:true}
  },
  load(url,ctx,next) {
    if(!url.startsWith('replay:')) return next(url,ctx)
    const name=url.slice(7)
    const source=name==='ports'
      ? 'export const io={},nativeImage={},pinyin=(...args)=>io.spell(...args)'
      : name.endsWith('.json') ? 'export default '+read(name)
      : stripTypeScriptTypes(read(name),{mode:'transform'})
    return {source,format:'module',shortCircuit:true}
  }
})
const {io,nativeImage}=await import('replay:ports')
io.spell=(...args)=>dictionary('pinyin-pro').pinyin(...args)
const {computeOcrCardBandCropRect,computeOcrTitleStripCropRect,computeGameAugmentCardBoxesForCount}=await import('replay:src/shared/layoutGeometry.ts')
const {compileIconTemplate}=await import('replay:src/shared/iconMatcher.ts')
const {cropBgraSubRegion}=await import('replay:'+ocr+'win32ScreenCapture.ts')
const {recognizeFromCardBandBgra,resetAutoOcrVisualCache}=await import('replay:'+ocr+'cardBandRecognition.ts')
const {matchWordsAdaptiveColumns}=await import('replay:'+ocr+'ocrColumnMatcher.ts')
const protocol=await import('replay:'+ocr+'winrtNativeProtocol.ts')
const cards=JSON.parse(read('resources/seed-data/seed-bundle.json')).augments
const {entries}=JSON.parse(read('resources/seed-data/augment-icon-fingerprints.json'))
io.templates=Object.entries(entries).filter(([id])=>cards[id])
  .map(([id,data])=>compileIconTemplate(id,Buffer.from(data,'base64'),cards[id].rarity)).filter(Boolean)
assert.ok(io.templates.length>100)
const scenarios={
  'hud-second':['1373','1375','2119'],
  'hud-third':['2087','1011','1004'],
  'hud-second-small':['1373','1375','2119'],
  'hud-third-small':['2087','1011','1004'],
  'hud-third-1080':['2087','1011','1004'],
  'hud-third-1440':['2087','1011','1004'],
  'ocr-silver-11-small':['1022','1046','1170'],
  'ocr-gold-12-small':['1133','1071','1150'],
  'ocr-prismatic-13-small':['1048','1115','1081'],
  'ocr-silver-13-small':['1097','1087','1105'],
  'ocr-gold-11-small':['1047','3118','1074'],
  'ocr-prismatic-12-small':['1030','1225','1195'],
  'hud-formation':[],'hud-finish':[]
}
const frames=[]
for(const dir of ['rust','images']) for(const [name,expected] of Object.entries(scenarios)) {
  const file=join(fixtureRoot,dir,name+'.bgra')
  if(!existsSync(file)) continue
  const buf=readFileSync(file)
  const gameW=buf.readUInt32LE(),gameH=buf.readUInt32LE(4)
  assert.ok(gameW>=800 && gameW<=3840 && gameH>=480 && gameH<=2160)
  const bandRect=computeOcrCardBandCropRect(gameW,gameH)
  const {x,y,width,height}=bandRect
  const end=8+width*height*4
  const bandBgra=buf.subarray(8,end)
  const title=computeOcrTitleStripCropRect(gameW,gameH)
  const raw=cropBgraSubRegion(bandBgra,width,height,title.x-x,title.y-y,title.width,title.height)
  assert.ok(raw)
  const scaled=buf.subarray(end)
  const sw=Math.round(raw.width*(104/raw.height))
  assert.equal(buf.length,end+(raw.height<92 ? sw*104*4 : 0),file)
  frames.push({name:dir+'/'+name,hash:sha(buf),gameW,gameH,bandRect,bandBgra,raw,scaled,expected})
}
assert.ok(frames.length>0,'No synthetic QA frames')
console.log('frames',frames.length,'templates',io.templates.length)
if (!exe) {
  // Portable check for hosts without the Chinese WinRT language package.
  // Exercise the complete import graph and input geometry only.
  for(const fx of frames) console.log(fx.name,fx.gameW,fx.gameH,fx.hash)
} else {
  assert.equal(process.platform,'win32')
  assert.equal(basename(exe),'rimedraft-ocr.exe')
  assert.match(expectedHash,/^[a-f0-9]{64}$/i)
  assert.equal(sha(readFileSync(exe)),expectedHash.toLowerCase())
  const worker=spawn(resolve(exe),[],{windowsHide:true,stdio:['pipe','pipe','inherit']})
  const exited=event(worker,'exit')
  const lines=createInterface({input:worker.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]()
  const next=async()=>{
    const row=await lines.next()
    assert.ok(!row.done,'Unexpected helper exit')
    return protocol.parseNativeOcrLine(row.value)
  }
  const results=[]
  try {
    const ready=await next()
    assert.equal(ready.kind,'ready','Chinese WinRT OCR language pack required')
    for(const fx of frames) {
      const {bandBgra,bandRect,gameW,gameH,expected,raw,scaled}=fx
      nativeImage.createFromBitmap=(pixels,size)=>({
        resize({width,height,quality}){
          assert.ok(pixels.equals(raw.bgra) && size.width===raw.width && size.height===raw.height)
          assert.equal(quality,'good')
          assert.equal(scaled.length,width*height*4)
          return {toBitmap:()=>scaled,getSize:()=>({width,height})}
        }
      })
      for(const isAutoPoll of [false,true]) for(const retry of [false,true]) {
        const calls=[]
        io.retry=retry
        io.recognize=async(pixels,w,h,augments,geom)=>{
          const start=performance.now()
          worker.stdin.write(protocol.encodeNativeOcrFrame(pixels,w,h))
          const line=await next()
          const ms=performance.now()-start
          assert.equal(line.kind,'result')
          const pass=matchWordsAdaptiveColumns(line.words,w,
            line.text.split(/[\r\n]+/).map(s=>s.trim()).filter(Boolean),augments,geom)
          calls.push({w,h,ms:+ms.toFixed(2),hits:pass.matchedIds})
          return pass
        }
        resetAutoOcrVisualCache(true)
        const result=await recognizeFromCardBandBgra({bandBgra,bandRect,gameW,gameH,
          augments:cards,engineMode:'auto',isAutoPoll,skipIfUnchanged:false,
          hotWindowKey:isAutoPoll?'fixture':'',startMs:Date.now(),sourceTag:'QA'})
        const slots=result.cardSlots.map(({slotIndex,augmentId})=>[slotIndex,augmentId])
        const correct=slots.filter(([i,id])=>expected[i]===id).length
        // The renderer respects the measured slot ratio outside the simulator.
        // Report the actual OCR center drift independently of layout checks.
        const boxes=computeGameAugmentCardBoxesForCount(gameW,gameH,3)
        const offsets=result.cardSlots.map(({slotIndex,xRatio})=>{
          const frame=boxes[slotIndex]?.cardFrame
          return frame ? +(xRatio*gameW-frame.x-frame.width/2).toFixed(2) : null
        })
        const row={file:fx.name,hash:fx.hash,gameW,gameH,mode:isAutoPoll?'hot':'manual',retry,
          expected:expected.length,correct,falseHits:slots.length-correct,slots,offsets,
          icons:result.iconMatchCount,confidence:result.iconConfidence,reason:result.diagnosticReason,calls}
        console.log(row.file,row.mode,retry?'retry':'control',correct+'/'+expected.length,
          'wrong',row.falseHits,'calls',calls.length)
        results.push(row)
      }
    }
    if(out) writeFileSync(out,JSON.stringify({helper:expectedHash,language:ready.language,results},null,2)+'\n',{flag:'wx'})
    for(const row of results.filter(r=>r.retry)) {
      assert.equal(row.falseHits,0,'Wrong card on '+row.file+' '+row.mode)
      const control=results.find(r=>!r.retry && r.file===row.file && r.mode===row.mode)
      assert.ok(row.correct>=control.correct,'Recognition regression on '+row.file+' '+row.mode)
      if (row.gameH>800) assert.equal(row.calls.length,control.calls.length)
    }
  } finally {
    if(worker.stdin.writable) worker.stdin.end(protocol.encodeNativeQuitFrame())
    const [code]=await exited
    assert.equal(code,0)
  }
}

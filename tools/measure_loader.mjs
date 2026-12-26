// Windows/Node 24. Compare the standard stream with the final reusable buffer.
// No install, Electron, temporary files or network access required.
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {installEditions} from '../desktop/editions.mjs'
import {optimizePack} from '../desktop/packCache.mjs'

const [root,filename]=process.argv.slice(2)
if(!filename || !global.gc)
  throw Error('Usage: node --expose-gc tools/measure_loader.mjs PINNED_PLUS VERIFIED.hbm')
const files=new Map()
const read=k=>files.get(k) ?? readFileSync(join(root,k),'utf8').replaceAll('\r\n','\n')
const asset=n=>readFileSync(new URL('../desktop/'+n, import.meta.url),'utf8').replaceAll('\r\n','\n')
const write=(k,v)=>files.set(k,v)
const once=(s,a,b)=>{
  assert.equal(s.split(a).length,2,a)
  return s.replace(a,()=>b)
}
const ctx={read,write,asset,once,assert}
installEditions(ctx)
const update='src/main/data/mayhemUpdates.ts'
const standard=read(update)
optimizePack(ctx)
const sharedReader=read(update)
function url(name) {
  const ts=read('src/main/data/'+name+'.ts').replace(
    /from '\.\/(mayhemPack|mayhemSchema)'/g,(_,child)=>"from '"+url(child)+"'")
  const js=stripTypeScriptTypes(ts,{mode:'transform'})
  return 'data:text/javascript;base64,'+Buffer.from(js).toString('base64')
}
const instances={}
for(const [id,body] of [['stream',standard],['buffer',sharedReader]]) {
  const visit='globalThis.measureChunk('
  const source=id==='stream'
    ? once(body,'hash.update(chunk)','hash.update('+visit+'chunk))')
    : once(body,'hash.update(bytesRead===buffer.length ? buffer : buffer.subarray(0,bytesRead))',
      'hash.update('+visit+'bytesRead===buffer.length ? buffer : buffer.subarray(0,bytesRead)))')
  write(update,source)
  const {MayhemUpdates}=await import(url('mayhemUpdates'))
  instances[id]=new MayhemUpdates(resolve(filename))
}
const results=[]
for(const id of ['stream','buffer','buffer','stream']) {
  global.gc()
  await new Promise(done=>setImmediate(done))
  global.gc()
  const unique=new WeakSet()
  let calls=0, bytes=0, high=0, buffers=0, allocated=0
  const before=process.memoryUsage().arrayBuffers
  globalThis.measureChunk=chunk=>{
    bytes+=chunk.length
    if(!unique.has(chunk.buffer)) {
      unique.add(chunk.buffer)
      buffers++
      allocated+=chunk.buffer.byteLength
    }
    if (++calls%16===1) high=Math.max(high,process.memoryUsage().arrayBuffers-before)
    return chunk
  }
  const start=performance.now()
  const cpu=process.cpuUsage()
  const active=instances[id]
  await active.load()
  const elapsed=performance.now()-start
  const used=process.cpuUsage(cpu)
  assert.equal(active.status({meta:{patch:'16.24',mode:'normal'}}).active,'local')
  assert.equal(bytes,JSON.parse(asset('links.json')).bytes)
  results.push({id,calls,bytes,buffers,allocatedMiB:allocated/1048576,sampledChangeMiB:high/1048576,wallMs:elapsed,cpuMs:(used.user+used.system)/1000})
  delete globalThis.measureChunk
}
const buffered=results.filter(r=>r.id==='buffer')
assert.ok(buffered.every(r=>r.buffers===1 && r.allocatedMiB===0.25))
console.log(JSON.stringify(results,null,2))

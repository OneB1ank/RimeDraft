export function optimizePack({read,write,once}) {
  const updates='src/main/data/mayhemUpdates.ts'
  let loader=once(read(updates),"import { createReadStream } from 'node:fs'","import { open } from 'node:fs/promises'")
  loader=once(loader,`    for await (const chunk of createReadStream(file, { signal, end: info.size - 1 }))
      hash.update(chunk)`,`    // One reusable buffer keeps startup and repeated local imports from
    // allocating an entire statistics package in transient stream chunks.
    const reader=await open(file,'r')
    try {
      const buffer=Buffer.allocUnsafe(Math.min(256*1024,info.size))
      for(let offset=0; offset<info.size;) {
        signal?.throwIfAborted()
        const {bytesRead}=await reader.read(buffer,0,Math.min(buffer.length,info.size-offset),offset)
        if (!bytesRead) return
        hash.update(bytesRead===buffer.length ? buffer : buffer.subarray(0,bytesRead))
        offset+=bytesRead
      }
      signal?.throwIfAborted()
      const after=await reader.stat()
      if (info.size!==after.size || info.mtimeMs!==after.mtimeMs) return
    } finally {
      await reader.close()
    }`)
  write(updates,loader)
  const pack='src/main/data/mayhemPack.ts'
  let cache=once(read(pack),'  private readonly recent =','  private recent =')
  cache=once(cache,'  async close(): Promise<void> {',`  releaseBrowseCache() {
    this.recent = new WeakMap()
    this.browsing = undefined
    this.catalog = undefined
    void this.close()
  }

  async close(): Promise<void> {`)
  cache=once(cache,'const MAX_HEROES = 4','const MAX_HEROES = 3')
  cache=once(cache,'      mayhem: {\n        ...chunk,','      mayhem: Object.freeze({\n        ...chunk,')
  cache=once(cache,'? chunk.bands : []\n      }','? chunk.bands : []\n      })')
  cache=cache.replace('four-hero LRU','hero LRU').replace('up to four heroes','up to three heroes')
  write(pack,cache)
  write(pack,once(read(pack),'await unzip(block, { maxOutputLength: 1024 * 1024 })',
    'await unzip(block, { maxOutputLength: 1024 * 1024, chunkSize: Math.max(16384,Math.min(131072,size*4)) })'))
}

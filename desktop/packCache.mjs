export function optimizePack({read,write,once}) {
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

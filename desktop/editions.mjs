// Applied only to the pinned Plus build. The full archives stay offline.
export function installEditions({read,write,once,assert,asset}){
const pairEdition = JSON.parse(asset('pairs.json'))
assert.equal(pairEdition.date,'2026-12-25')
assert.match(pairEdition.sha256,/^[a-f0-9]{64}$/)
assert.ok(Number.isSafeInteger(pairEdition.bytes) && pairEdition.bytes>0)
const links = JSON.parse(asset('links.json'))
assert.equal(links.linkVersion,1)
assert.match(links.sha256,/^[a-f0-9]{64}$/)
assert.ok(Number.isSafeInteger(links.bytes) && links.bytes > pairEdition.bytes)
const update = 'src/main/data/mayhemUpdates.ts'
let u=read(update)
u=once(u,'export const reviewedEdition = {',`const pairEdition = ${JSON.stringify(pairEdition)}
const linkedEdition = ${JSON.stringify(links)}
export const reviewedEdition = {`)
u=once(u,"label: '16.24 · 12/24 · ResG 12/22'", "label: '16.24 · 装备联动版 · 双卡 12/25 · 三卡 12/24'")
u=once(u,'export function localMayhemFile(',`type Release = Pick<MayhemSource,'patch' | 'kitDate' | 'resgDate' | 'trioDate' | 'pairDate' | 'linkVersion'>
const latest: Release = { ...reviewedEdition, pairDate: pairEdition.date, linkVersion: linkedEdition.linkVersion }
export function advances(current: Release | undefined, next: Release) {
  if (!current) return true
  if (current.patch !== next.patch) return false
  const dates=['kitDate','resgDate','trioDate','pairDate'] as const
  const before=current.linkVersion ?? 0, after=next.linkVersion ?? 0
  return after>=before && dates.every(k=>(next[k]??'') >= (current[k]??'')) &&
    (after>before || dates.some(k=>(next[k]??'') > (current[k]??'')))
}

export function localMayhemFile(`)
u=once(u,'  private async verified(',`  private bySize(size: number) {
    if (size===this.edition.bytes) return this.edition
    if (this.edition!==reviewedEdition) return
    if (size===pairEdition.bytes) return pairEdition
    if (size===linkedEdition.bytes) return linkedEdition
  }

  private async verified(`)
u=once(u,'    if (!info.isFile() || info.size !== this.edition.bytes) return',
  '    const expected = this.bySize(info.size)\n    if (!info.isFile() || !expected) return')
u=once(u,"hash.digest('hex') !== this.edition.sha256","hash.digest('hex') !== expected.sha256")
u=once(u,'input.size !== this.edition.bytes','!this.bySize(input.size)')
u=once(u,'    if (this.local?.compatible(base) && newerEdition(bundled?.info().version, this.edition))',
  `    if (this.local?.compatible(base) && (this.edition===reviewedEdition
      ? advances(bundled?.info().version, this.local.info().version)
      : newerEdition(bundled?.info().version, this.edition)))`)
u=once(u,'    const available = compatible && pack !== this.local && newerEdition(info?.version, this.edition)',
  `    const available = compatible && (this.edition===reviewedEdition ? advances(info?.version,latest)
      : pack !== this.local && newerEdition(info?.version, this.edition))`)
u=once(u,"              : '已启用扩展，未发现更新的已核验版本。'",
  "              : info?.version.linkVersion ? '装备联动已启用 · 双卡 12/25 · 三卡 12/24 · 装备共现 12/22 · 购买顺序 12/20。' : '已启用扩展，未发现更新的已核验版本。'")
u=once(u,'      await this.local?.close()',`      if (this.edition===reviewedEdition && !advances(this.active(base)?.info().version,pack.info().version))
        throw new Error('当前扩展已包含此版本或更新数据')
      await this.local?.close()`)
write(update,u)
const types='src/shared/mayhem.ts'
write(types,once(once(once(read(types),'export interface ResgObservations {','export interface ResgObservations {\n  /** Additional unordered equipment sets, indexed by one card or by a pair. */\n  kits?: Record<string, ComboObservation[]>'),'export interface MayhemSource {','export interface MayhemSource {\n  pairDate?: string\n  linkVersion?: number'),
  'interface CommonObservations {',
  'interface CommonObservations {\n  recentPairCount?: number\n  recentPairSingles?: Observation[]'))
const loader='src/main/data/mayhemPack.ts'
write(loader,once(read(loader),'      resgDate: header.resgDate','      linkVersion: header.linkVersion,\n      pairDate: header.pairDate,\n      resgDate: header.resgDate'))
const schema='src/main/data/mayhemSchema.ts'
write(schema,once(read(schema),'    combos(value.pairs, 2) &&',`    combos(value.pairs, 2) &&
    ((value.recentPairCount === undefined && value.recentPairSingles === undefined) ||
      (typeof value.recentPairCount === 'number' && Number.isSafeInteger(value.recentPairCount) &&
       value.recentPairCount>=0 && Array.isArray(value.pairs) &&
       value.recentPairCount<=value.pairs.length && singles(value.recentPairSingles))) &&`))


let check=read(schema)
check=once(check,'    for (const [key, samples] of Object.entries(extra.equipment)) {',`    if (extra.kits!==undefined) {
      if (!table(extra.kits) || !Array.isArray(extra.singles)) return false
      const singleTotals = new Map<string,number>()
      for (const [id,n] of extra.singles) singleTotals.set(id,n)
      for (const [key,samples] of Object.entries(extra.kits)) {
        const pair=key.includes('-')
        const limit=(pair ? totals : singleTotals).get(key)
        if (!limit || !rows(samples,32,([ids,n,r]) =>
          Array.isArray(ids) && (ids.length===2 || (pair && ids.length===3)) &&
          ids.every(item) && ids.every((v,i)=>i===0||ids[i-1]<v) && games(n) && n<=limit && rate(r))) return false
      }
    }
    for (const [key, samples] of Object.entries(extra.equipment)) {`)
write(schema,check)
let header=read(loader)
header=once(header,'    typeof value.trioVersion',`    (value.pairDate!==undefined && value.pairDate!=='2026-12-25') ||
    (value.linkVersion!==undefined && (value.linkVersion!==1 || !value.pairDate || value.resgDate!=='2026-12-22')) ||
    typeof value.trioVersion`)
header=once(header,'    if (!validChunk(chunk, heroId, base)) return base',`    if (!validChunk(chunk, heroId, base) ||
        Boolean(chunk.resg?.kits)!==Boolean(this.source.linkVersion)) return base`)
write(loader,header)
}

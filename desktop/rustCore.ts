import { recommendationSamples } from '@shared/observationLimits'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import type { ComboObservation, MayhemObservations, Observation } from '@shared/mayhem'
import type { SeedBundle, SituationalAugmentEval } from '@shared/types'

type Sample = NonNullable<SituationalAugmentEval['comboSample']>
type Candidate = { row: ComboObservation; source: Sample['source']; prior: number; key: string }
type Kernel = {
  reverse: (data: Uint32Array, size: number, cards: number, out: Uint32Array) => number
  guides: (buffer: Float64Array, length: number, base: number) => number
  joint: (input: Float64Array, length: number, output: Float64Array) => number
}
let core: Kernel | undefined

// Load from the packaged resources or the build checkout, never a PATH search.
// Both arrays in the native API are synchronous and owned by this JS call.
function kernel(): Kernel {
  if (core) return core
  const nodeRequire = createRequire(import.meta.url)
  const { app } = nodeRequire('electron') as typeof import('electron')
  const file = app?.isPackaged
    ? join(process.resourcesPath, 'native', 'rimedraft.dll')
    : resolve('resources', 'native', 'rimedraft.dll')
  const library = nodeRequire('koffi').load(file)
  if (library.func('uint32_t rd_abi(void)')() !== 2) throw Error('RimeDraft ABI mismatch')
  core = {
    reverse: library.func('int32_t rd_reverse(const uint32_t *data, uint32_t size, uint32_t cards, _Out_ uint32_t *out)'),
    guides: library.func('int32_t rd_guides(_Inout_ double *data, uint32_t count, double base)'),
    joint: library.func('int32_t rd_joint(const double *data, uint32_t count, _Out_ double *output)')
  }
  return core
}

export function guideScores(bundle: SeedBundle, heroId: string, base: number) {
  const rows = bundle.heroAugments[heroId] ?? []
  const buffer = new Float64Array(rows.length * 7)
  if (!rows.length) return buffer
  for (let i = 0; i < rows.length; ++i) {
    const [id, games, wins] = rows[i]
    const provisional = bundle.provisionalAugments?.[id]
    const offset = 7 * i
    buffer[offset] = wins
    buffer[offset + 1] = games
    buffer[offset + 2] = provisional?.wins ?? 0
    buffer[offset + 3] = provisional?.games ?? 0
    buffer[offset + 4] = bundle.cnCalibratedWinRates?.[`augment:${heroId}:${id}`] ?? NaN
  }
  if (kernel().guides(buffer, rows.length, base)) throw Error('Invalid guide input')
  return buffer
}

// Build a sparse index only for cards actually offered. Releasing the active
// champion also releases its lookup table. No JS object crosses the ABI.
const indices = new WeakMap<MayhemObservations, Map<string, Candidate[]>>()
function index(data: MayhemObservations) {
  // Snapshots read from a verified pack are immutable. Editors, test
  // fixtures and live refreshes can replace tables on a mutable object.
  // Such input is intentionally never retained across evaluations.
  const stable = Object.isFrozen(data)
  const cached = stable ? indices.get(data) : undefined
  if (cached) return cached
  const table = new Map<string, Candidate[]>()
  function append(rows: ComboObservation[], singles: Observation[], source: Sample['source']) {
    const byCard = new Map(singles.map(([id, count, rate]) => [id, count >= 300 ? rate : NaN]))
    // Discard weak cohorts before allocating index entries or ranking.
    // The guide retains the original tables for manual inspection.
    const minimum = source === 'ARAMGG' ? recommendationSamples.trio : recommendationSamples.pair
    for (const row of rows) {
      if (!Number.isSafeInteger(row[1]) || row[1] < minimum) continue
      const ids = row[0]
      let prior = 0
      for (const id of ids) prior = Math.max(prior, byCard.get(id) ?? NaN)
      const key = ids.length === 2 && ids[0] > ids[1] ? ids[1] + ',' + ids[0] : ids.join(',')
      const record = { row, prior, source, key }
      for (const id of ids) {
        const slot = table.get(id)
        if (slot) slot.push(record)
        else table.set(id, [record])
      }
    }
  }
  const prefix = data.recentPairCount ?? 0
  if (prefix && data.recentPairSingles) {
    append(data.pairs.slice(0,prefix), data.recentPairSingles, 'ARAMKit')
    append(data.pairs.slice(prefix), data.overall, 'ARAMKit')
  } else append(data.pairs, data.overall, 'ARAMKit')
  if (data.resg) append(data.resg.pairs, data.resg.singles, 'ResG')
  append(data.trios, data.trioSingles, 'ARAMGG')
  if (stable) {
    // The verified pack is never mutated in place. Seal only arrays that
    // back this lazy index, avoiding work for browse-only champions.
    for(const rows of [data.pairs,data.overall,data.recentPairSingles,
      data.resg?.pairs,data.resg?.singles,data.trios,data.trioSingles]){
      if(!rows || Object.isFrozen(rows)) continue
      for(const row of rows) {
        if(Array.isArray(row[0])) Object.freeze(row[0])
        Object.freeze(row)
      }
      Object.freeze(rows)
    }
    if(data.resg) Object.freeze(data.resg)
    indices.set(data,table)
  }
  return table
}
export function jointScores(data: MayhemObservations, id: string, partners: readonly { id:string }[]) {
  const pool = index(data).get(id)
  if (!pool) return
  const rows = pool.filter(({row:[ids]}) =>
    // Only a two-card hand plus this candidate is an exact triple.
    (ids.length === 2 || partners.length === 2) &&
    ids.every(k => k === id || partners.some(p => p.id === k)))
  if (!rows.length) return
  rows.sort((a,b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
  const values = new Float64Array(5 * rows.length)
  for(let i=0;i<rows.length;i++){
    const {row:[ids,games,rate],prior}=rows[i]
    const off=i*5
    values[off]=ids.length
    values[off+1]=games
    values[off+2]=rate
    values[off+3]=prior
    values[off+4]=i
  }
  const result = new Float64Array(5)
  if(kernel().joint(values, rows.length, result)) throw Error('Invalid combo input')
  function sample(i:number):Sample {
    const {row:[ids,games,winRate],source}=rows[i]
    return {ids,games,winRate,source,partial:ids.length<partners.length+1}
  }
  const secondary = result[1] < 0 ? undefined : sample(result[1])
  return {sample:sample(result[0]),secondary,points:result[2],calibrated:!!result[3],highlight:!!result[4]}
}

type Rows = SeedBundle['heroAugments']
type Directory = { heroes: string[], keys: Map<string,number>, spans: Uint32Array }
const reverseCache = new WeakMap<Rows,Directory>()

function transpose(rows: Rows): Directory {
  const heroes = Object.keys(rows)
  let capacity=0
  for (const id of heroes) capacity+=rows[id].length
  if (capacity>1048576 || heroes.length>65535) throw Error('Unexpected hero table size')
  const input=new Uint32Array(2*capacity)
  const keys=new Map<string,number>()
  let n=0
  for(let h=0; h<heroes.length; h++) {
    const list=rows[heroes[h]]
    if(list.length>65535) throw Error('Unexpected guide size')
    for(let i=0; i<list.length; i++) {
      const id=list[i][0]
      let key=keys.get(id)
      if(key===undefined){key=keys.size;keys.set(id,key)}
      input[n++]=key
      input[n++]=(h<<16)|i
    }
  }
  const spans=new Uint32Array(keys.size+1+capacity)
  if(capacity && kernel().reverse(input,capacity,keys.size,spans)) throw Error('Invalid reverse input')
  const table={heroes,keys,spans}
  reverseCache.set(rows,table)
  return table
}

export function* reverseHits(rows: Rows,id: string){
  const {heroes,keys,spans}=reverseCache.get(rows) ?? transpose(rows)
  const key=keys.get(id)
  if(key===undefined) return
  const base=keys.size+1
  let last=-1
  for(let i=spans[key]; i<spans[key+1]; i++) {
    const index=spans[base+i]
    const hero=index>>>16
    if(hero===last) continue // Same semantics as Array.find for duplicate rows.
    last=hero
    const heroId=heroes[hero]
    yield [heroId,rows[heroId][index&65535]] as const
  }
}

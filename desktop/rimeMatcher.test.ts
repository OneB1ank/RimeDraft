import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { matchAugmentsFromOcrText as match, levenshteinDistance as distance } from '../src/shared/pinyin'
import { matchAugmentsFromOcrText as reference, levenshteinDistance as original } from '../src/shared/pinyin.original'
import { DEFAULT_OCR_ALIASES, normalizeOcrAlias } from '../src/main/ocr/ocrSlotRecovery'
import { matchWordsAdaptiveColumns } from '../src/main/ocr/ocrColumnMatcher'
import type { SeedBundle } from '@shared/types'

const bundle:SeedBundle=JSON.parse(readFileSync('resources/seed-data/seed-bundle.json','utf8'))
const cards=bundle.augments
const names=Object.values(cards).map(v=>v.name)
const alias=(s:string)=>normalizeOcrAlias(s,DEFAULT_OCR_ALIASES)

it('recognizes every existing title before correcting lookalikes, including the two jeweled cards',()=>{
  expect(names).toHaveLength(260)
  for(const card of Object.values(cards)) {
    expect(alias(card.name)).toBe(card.name)
    expect(match([alias(card.name)],cards,1).matchedIds).toEqual([card.id])
  }
  expect(alias('大 氵 去 师')).toBe('大法师')
  expect(alias('珠 光 手 钅 蜀')).toBe('珠光手镯')
  expect(alias('珠光护乎')).toBe('珠光护手')
  expect(alias('一行大氵去师文字')).toBe('一行大氵去师文字')
  expect(alias('珠光手镯')).toBe('珠光手镯')
  const words=['珠光护手','大腕','珠光手镯'].map((t,col)=>({
    t,x0:560+369*col,x1:620+369*col,y0:24,y1:50
  }))
  const recovered=matchWordsAdaptiveColumns(words,1920,[],cards,
    {stripOriginX:0,stripScale:1,gameW:1920,gameH:1080})
  expect([...recovered.slotMap]).toEqual([[0,'1048'],[1,'3018'],[2,'3123']])
})

it('matches the original OCR ranking and confidence for noisy, exact, multiline and partial titles',()=>{
  const current=Object.fromEntries(Object.entries(cards).map(([id,card])=>[id,{...card}]))
  let calls=0
  function verify(segments:string[],n=1,recovery=false) {
    const options={singleSlotRecovery:recovery}
    expect(match(segments,current,n,options)).toEqual(reference(segments,current,n,options))
    calls++
  }
  for (let i=0;i<names.length;i++) {
    const name=names[i]
    verify([name])
    verify(['〇'+name.slice(1)],1,i%2===0)
    if(i%6===0) verify([name+'\n'+names[(i+41)%names.length],name.slice(0,-1)],3,true)
    expect(distance(name,names[(i+19)%names.length])).toBe(original(name,names[(i+19)%names.length]))
  }
  for (const text of ['',' ', '甲','邦!', '神圣千预','江西．风暴狂涌','词条描述比标准标题长很多，且包含数字 90%',
    '敌方英雄会进入短暂时间','倒计时 15 秒','？？？','大法师','🐉','小样本提示 99.6%']) {
    verify([text],3)
    verify([text],1,true)
  }
  current['3123'].name='换名回归判断'
  verify(['换名回归判断'])
  expect(match(['换名回归判断'],current,1).matchedIds).toEqual(['3123'])
  delete current['3123']
  verify(['换名回归判断'])
  console.log('RD_MATCHER_PARITY',calls)
},60000)

it('reports warm per-column latency on identical text, with and without distractions',()=>{
  for (const [key,segments] of Object.entries({
    exact:['缩小引擎','循环往复','大法师','珠光手镯','大腕','易损'],
    noisy:['神圣千预','敌方英雄会进入短暂时间','技能 急速','种引擎','回本功','过早伸者']
  })) {
    for(const fn of [reference,match]) for(const text of segments) fn([text],cards,1)
    const sample=(fn:typeof match)=>{
      const before=process.cpuUsage()
      const ms:number[]=[]
      let count=0
      for (let t=0;t<12;t++) for (const text of segments) {
        const start=performance.now()
        count+=fn([text],cards,1).matchedIds.length
        ms.push(performance.now()-start)
      }
      const cpu=process.cpuUsage(before)
      ms.sort((a,b)=>a-b)
      return {n:ms.length,count,median:ms[Math.floor(ms.length*.5)],p95:ms[Math.ceil(ms.length*.95)-1],
        cpuMs:(cpu.user+cpu.system)/1000}
    }
    const plus=sample(reference),rime=sample(match)
    expect(rime.count).toBe(plus.count)
    console.log('RD_MATCHER_TIMING',key,JSON.stringify({plus,rime}))
  }
},30000)

import { expect, it, vi } from 'vitest'
import { computeOcrCardBandCropRect,computeGameAugmentCardBoxesForCount } from '@shared/layoutGeometry'
import { buildSmallTitles, recoverSmallTitles, type SmallTitles } from '../src/main/ocr/smallTitles'
import type { ParsedOcrPass } from '../src/main/ocr/ocrColumnMatcher'
import { runBestAvailableOcrOnBgra } from '../src/main/ocr/ocrEngineRouter'

import { mergeIconAndOcrPasses,type IconBandMatchPass } from '../src/main/ocr/iconFusionPass'

vi.mock('../src/main/ocr/iconFingerprintStore',()=>({getCompiledIconTemplates:()=>[]}))
const mock=vi.hoisted(()=>({native:vi.fn(),fallback:vi.fn()}))
vi.mock('electron',()=>({nativeImage:{}}))
vi.mock('../src/main/ocr/winrtOcrAdapter',()=>({tryWindowsNativeOcrOnBgra:mock.native}))
vi.mock('../src/main/ocr/tesseractOcrAdapter',()=>({runTesseractPassOnBuffer:mock.fallback,touchTesseractIdleTimer:vi.fn()}))
vi.mock('../src/main/ocr/ocrTelemetry',()=>({recordOcrTelemetry:vi.fn()}))
vi.mock('../src/main/logger/perfTelemetry',()=>({perfTelemetry:{record:vi.fn()}}))

function make(totalSlots:3|4=3,gameW=1024,gameH=720):SmallTitles {
  const bandRect=computeOcrCardBandCropRect(gameW,gameH)
  const bandBgra=Buffer.alloc(bandRect.width*bandRect.height*4,38)
  return {gameW,gameH,totalSlots,bandRect,bandBgra,iconScore:.72}
}
const miss:ParsedOcrPass={matchedIds:[],slotMap:new Map(),rawLines:[],avgConf:0}
const good:ParsedOcrPass={totalSlots:3,matchedIds:['1011','1004'],slotMap:new Map([[1,'1011'],[2,'1004']]),
  avgConf:1,slotOffsetsByStep:{1:0,2:1},rawLines:['你摸不到','回归基本功']}

it('packs 3 and 4 small titles without changing the original capture or slot centers',()=>{
  for(const input of [make(),make(4),make(4,1280,800),make(3,1024,576),make(3,1280,800),make(3,800,480)]) {
    const before=Buffer.from(input.bandBgra)
    const packed=buildSmallTitles(input)!
    expect(packed.sheet.length).toBe(packed.width*packed.height*4)
    expect(packed.width).toBeLessThanOrEqual(2400)
    expect(packed.height).toBeLessThanOrEqual(160)
    const scale=packed.geometry.stripScale
    expect(scale).toBe(input.totalSlots===3 && input.gameH>=576 ? 2.75 : 2)
    expect(packed.geometry.stripOriginX+packed.width/(2*scale)).toBeCloseTo(input.gameW/2)
    expect(packed.sheet[0]).toBe(255)
    expect(input.bandBgra.equals(before)).toBe(true)
  }
  for(const input of [make(3,1920,1080),{...make(),iconScore:.69},{...make(),totalSlots:2 as const},
    {...make(),bandBgra:Buffer.alloc(1)}]) expect(buildSmallTitles(input)).toBeUndefined()
})

it('does not OCR state already recognized or identified as stat anvil, or retry a timeout',async()=>{
  const read=vi.fn()
  for(const first of [good,{...miss,rawLines:['属性锻造器']},{...miss,diagnosticReason:'timeout' as const}])
    expect(await recoverSmallTitles(make(),first,read)).toBeUndefined()
  expect(read).not.toHaveBeenCalled()
})

it('requires independent, well-aligned column hits and rejects weak or ambiguous partials',async()=>{
  const rejected:ParsedOcrPass[]=[
    {...good,totalSlots:4},{...good,avgConf:.84},{...good,slotOffsetsByStep:{1:.42,2:1}},
    {...good,slotOffsetsByStep:{}},{...good,rawLines:['+25 攻击力']},
    {...good,matchedIds:['1011'],slotMap:new Map([[1,'1011']])},
    {...good,slotMap:new Map([[1,'1011'],[2,'1011']])}
  ]
  for(const weak of rejected) expect(await recoverSmallTitles(make(),miss,async()=>weak)).toBeUndefined()
  expect(await recoverSmallTitles(make(),miss,async()=>good)).toEqual(good)
})

it('removes isolated small-title drift without recentering valid translated offers',async()=>{
  const input=make()
  const anchors=computeGameAugmentCardBoxesForCount(input.gameW,input.gameH,3)
    .map(b=>(b.cardFrame.x+b.cardFrame.width/2)/input.gameW)
  const sample=(dx:number[]):ParsedOcrPass=>({
    ...good,matchedIds:['2087','1011','1004'],slotMap:new Map([[0,'2087'],[1,'1011'],[2,'1004']]),
    slotOffsetsByStep:{0:-.98,1:0,2:1},
    slotCentersRatio:Object.fromEntries(anchors.map((x,i)=>[i,x+dx[i]/input.gameW]))
  })
  const drift=sample([5.47,-.3,-.13])
  const fixed=await recoverSmallTitles(input,miss,async()=>drift)
  expect(fixed?.slotCentersRatio?.[0]).toBe(anchors[0])
  expect(fixed?.slotCentersRatio?.[1]).toBe(drift.slotCentersRatio![1])
  expect(drift.slotCentersRatio![0]).not.toBe(anchors[0])
  for(const dx of [[6,6,6],[0,0,20],[.5,-.4,.2],[-4,0,4]]) {
    const valid=sample(dx)
    expect(await recoverSmallTitles(input,miss,async()=>valid)).toBe(valid)
  }
})

const allThree:ParsedOcrPass={
  ...good,matchedIds:['2087','1011','1004'],slotMap:new Map([[0,'2087'],[1,'1011'],[2,'1004']]),
  slotOffsetsByStep:{0:-1,1:0,2:1}
}

it('confirms a single partial in the same column and never replaces a conflict',async()=>{
  const single:ParsedOcrPass={...good,matchedIds:['1011'],slotMap:new Map([[1,'1011']])}
  const accepted=vi.fn(async()=>allThree)
  expect(await recoverSmallTitles(make(),single,accepted)).toBe(allThree)
  expect(accepted).toHaveBeenCalledTimes(1)
  for (const bad of [
    {...single,slotMap:new Map<0,'1011'>([[0,'1011']])},
    {...single,slotMap:new Map<1,string>([[1,'9999']]),matchedIds:['9999']},
    {...single,totalSlots:4 as const},{...single,diagnosticReason:'timeout' as const}
  ]) expect(await recoverSmallTitles(make(),bad,async()=>allThree)).toBeUndefined()
})

it('requires corroborated shapes and strong complete text when even the best icon is weak',async()=>{
  const input={...make(),iconScore:.68,iconSlots:2}
  const read=vi.fn(async()=>allThree)
  expect(await recoverSmallTitles({...input,iconSlots:1},miss,read)).toBeUndefined()
  expect(await recoverSmallTitles({...input,iconScore:.5},miss,read)).toBeUndefined()
  expect(read).not.toHaveBeenCalled()
  expect(await recoverSmallTitles(input,miss,async()=>good)).toBeUndefined()
  expect(await recoverSmallTitles(input,miss,async()=>({...allThree,avgConf:.9}))).toBeUndefined()
  expect(await recoverSmallTitles(input,miss,read)).toBe(allThree)
})

it('keeps a verified pair on a conflicting, incomplete or unsuccessful softer pass',async()=>{
  const pair={...good,avgConf:.87}
  const conflict:ParsedOcrPass={...allThree,matchedIds:['1011','2087','1004'],
    slotMap:new Map([[0,'1011'],[1,'2087'],[2,'1004']])}
  for (const second of [allThree,conflict,miss,pair,undefined]) {
    const read=vi.fn().mockResolvedValueOnce(pair).mockResolvedValueOnce(second)
    expect(await recoverSmallTitles(make(),miss,read)).toBe(second===allThree?allThree:pair)
    expect(read).toHaveBeenCalledTimes(2)
  }
  const offline=vi.fn().mockResolvedValueOnce(pair).mockRejectedValueOnce(new Error('unavailable'))
  expect(await recoverSmallTitles(make(),miss,offline)).toBe(pair)
})

it('protects blank small-title slots from weak icons even after exclusion reranking',()=>{
  const candidates=(score:number):IconBandMatchPass=>({
    totalSlots:3,confidentCount:1,matchedIds:['9999'],avgScore:score,bestScore:score,
    elapsedMs:0,hasCardEvidence:true,slotMatches:new Map([[0,{augmentId:'9999',score,margin:.006,confident:true}]])
  })
  const partial=mergeIconAndOcrPasses(candidates(.79),good,.84)
  expect(partial.matchedIds).toEqual(good.matchedIds)
  expect(mergeIconAndOcrPasses(candidates(.81),partial,.84).matchedIds).toEqual(good.matchedIds)
  expect(mergeIconAndOcrPasses(candidates(.9),partial,.84).iconFilledCount).toBe(1)
  expect(mergeIconAndOcrPasses(candidates(.79),good).iconFilledCount).toBe(1)
  expect(mergeIconAndOcrPasses(candidates(.99),allThree,.84).matchedIds).toEqual(allThree.matchedIds)
})

it('tries one Windows title sheet after a miss, before an expensive OCR fallback',async()=>{
  mock.native.mockResolvedValueOnce({status:'ok',pass:miss}).mockResolvedValueOnce({status:'ok',pass:good})
  const result=await runBestAvailableOcrOnBgra(Buffer.alloc(128*48*4),128,48,{},'auto',true,
    undefined,{allow:true},make())
  expect(result).toEqual(good)
  expect(mock.native).toHaveBeenCalledTimes(2)
  expect(mock.fallback).not.toHaveBeenCalled()
})

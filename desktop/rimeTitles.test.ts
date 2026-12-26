import { expect, it, vi } from 'vitest'
import { computeOcrCardBandCropRect } from '@shared/layoutGeometry'
import { buildSmallTitles, recoverSmallTitles, type SmallTitles } from '../src/main/ocr/smallTitles'
import type { ParsedOcrPass } from '../src/main/ocr/ocrColumnMatcher'
import { runBestAvailableOcrOnBgra } from '../src/main/ocr/ocrEngineRouter'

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

it('tries one Windows title sheet after a miss, before an expensive OCR fallback',async()=>{
  mock.native.mockResolvedValueOnce({status:'ok',pass:miss}).mockResolvedValueOnce({status:'ok',pass:good})
  const result=await runBestAvailableOcrOnBgra(Buffer.alloc(128*48*4),128,48,{},'auto',true,
    undefined,{allow:true},make())
  expect(result).toEqual(good)
  expect(mock.native).toHaveBeenCalledTimes(2)
  expect(mock.fallback).not.toHaveBeenCalled()
})

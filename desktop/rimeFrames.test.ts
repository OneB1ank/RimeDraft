import { it, expect, vi } from 'vitest'
import { preprocessInvertedDarkOnWhiteBgra, preprocessRecoveryBgra } from '../src/main/ocr/ocrSlotRecovery'
import * as original from '../src/main/ocr/ocrSlotRecovery.original'

const state=vi.hoisted(()=>({create:vi.fn(),stop:vi.fn(),recognize:vi.fn()}))
vi.mock('electron',()=>({app:{getPath:()=>process.env.TEMP!}}))
vi.mock('tesseract.js',()=>({createWorker:state.create}))
vi.mock('../src/main/ocr/tesseractLangData',()=>({ensureTesseractLangData:async()=>({gzip:false})}))
import { runTesseractPassOnBuffer, terminateTesseractWorker, touchTesseractIdleTimer } from '../src/main/ocr/tesseractOcrAdapter'

it('ends fallback retention 18 seconds after actual use even with native frames arriving',async()=>{
  vi.useFakeTimers()
  try {
    for(let i=0;i<25;i++) touchTesseractIdleTimer()
    expect(vi.getTimerCount()).toBe(0)
    expect(state.create).not.toHaveBeenCalled()
    state.create.mockResolvedValue({recognize:state.recognize,terminate:state.stop})
    state.recognize.mockResolvedValue({data:{text:'',blocks:[]}})
    await runTesseractPassOnBuffer(Buffer.alloc(1),1,{})
    await vi.advanceTimersByTimeAsync(12000)
    await runTesseractPassOnBuffer(Buffer.alloc(1),1,{})
    await vi.advanceTimersByTimeAsync(12000)
    expect(state.stop).not.toHaveBeenCalled()
    touchTesseractIdleTimer()
    await vi.advanceTimersByTimeAsync(6000)
    expect(state.stop).toHaveBeenCalledTimes(1)
    expect(state.create).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    await terminateTesseractWorker()
    vi.useRealTimers()
  }
})

it('preserves every byte on flat, low-contrast and textured recovery crops',()=>{
  let seed=42
  const sample=(w:number,h:number,range:number)=>{
    const bitmap=Buffer.alloc(w*h*4)
    for(let i=0;i<bitmap.length;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      bitmap[i]=Math.floor((seed/4294967296)*range)
    }
    return bitmap
  }
  for (const [w,h] of [[1,1],[2,5],[25,4],[50,9],[176,31],[211,65],[409,101]]) {
    for (const range of [1,2,18,254,256]) {
      const image=sample(w,h,range),copy=Buffer.from(image)
      for(const scale of [1,1.5,2]) {
        const pairs=[
          [original.preprocessRecoveryBgra,preprocessRecoveryBgra],
          [original.preprocessInvertedDarkOnWhiteBgra,preprocessInvertedDarkOnWhiteBgra]
        ] as const
        for(const [old,updated] of pairs) {
          const left=old(image,w,h,scale),right=updated(image,w,h,scale)
          expect(right.width).toBe(left.width)
          expect(right.height).toBe(left.height)
          expect(right.bgra.equals(left.bgra)).toBe(true)
        }
      }
      expect(image.equals(copy)).toBe(true)
    }
  }
  const frame=sample(268,70,256)
  for(const [name,fn] of [['previous',original],['current',{preprocessRecoveryBgra,preprocessInvertedDarkOnWhiteBgra}]] as const) {
    const times=[]
    for(let i=0;i<35;i++) {
      const start=performance.now()
      fn.preprocessRecoveryBgra(frame,268,70)
      fn.preprocessInvertedDarkOnWhiteBgra(frame,268,70)
      if(i>=5) times.push(performance.now()-start)
    }
    times.sort((a,b)=>a-b)
    console.log('RD_RECOVERY',name,times[15],times[28])
  }
},30000)

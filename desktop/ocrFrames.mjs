// Byte luminance has exactly 256 possible values. Compute the same ordered
// percentiles without expanding and sorting a JS array for each failed slot.
export function ocrFrames({read,write,once,between,asset}) {
  const path='src/main/ocr/ocrSlotRecovery.ts'
  let src=read(path)
  write('src/main/ocr/ocrSlotRecovery.original.ts',src)
  src=once(src,'export function preprocessRecoveryBgra(',`function bytePercentiles(values:Uint8Array) {
  const counts=new Uint32Array(256)
  for(let i=0;i<values.length;i++) counts[values[i]]++
  return (ratio:number)=>{
    let rank=Math.min(values.length-1,Math.floor(values.length*ratio))
    for(let value=0;value<counts.length;value++) {
      rank-=counts[value]
      if (rank<0) return value
    }
    return 255
  }
}

export function preprocessRecoveryBgra(`)
  src=between(src,'  const stats = computeRecoveryFrameStats([...gray])','  const scaledWidth =',`  const at=bytePercentiles(gray)
  const lowPercentile=at(.02), highPercentile=at(.98)
  const stats={lowPercentile,highPercentile,contrastSpan: highPercentile-lowPercentile}
  const stretched=gray
  for (let i=0;i<gray.length;i++) stretched[i]=stretchGrayValue(gray[i],stats)
`)
  src=between(src,'  const sorted = [...gray].sort(', '  const p2 = at(0.02)', '  const at=bytePercentiles(gray)\n')
  src=once(src,'  const inverted = new Uint8Array(count)','  const inverted = gray')
  // A packed, small-font title strip uses a higher cutoff to suppress
  // the scaled border. Existing recovery passes keep their exact cutoff.
  src=once(src,'  scale = 2,\n  pad = 24\n)', '  scale = 2,\n  pad = 24,\n  contrastRatio = 0.44\n)')
  src=once(src,'p2 + contrastSpan * 0.44','p2 + contrastSpan * contrastRatio')
  write(path,src)
  const worker='src/main/ocr/tesseractOcrAdapter.ts'
  let code=read(worker)
  code=once(code,"import { createWorker, type Worker } from 'tesseract.js'", "import type { Worker } from 'tesseract.js'")
  code=once(code,"      return createWorker('chi_sim'",`      const mod=await import('tesseract.js')
      const createWorker='createWorker' in mod ? mod.createWorker :
        (mod as {default:typeof import('tesseract.js')}).default.createWorker
      return createWorker('chi_sim'`)
  // A native frame is not a use of the fallback. A real job cancels its own
  // idle timer when starting, and creates a new one upon completion.
  code=once(code,'export function touchTesseractIdleTimer(onIdle?: () => void): void {',
    `export function touchTesseractIdleTimer(onIdle?: () => void): void {
  if (!onIdle && (!ocrWorkerPromise || ocrIdleTimer)) return`)
  write(worker,code)
  write('tests/rimeFrames.test.ts',asset('rimeFrames.test.ts'))
}

export function smallTitles({read,write,asset,once}) {
  const base='src/main/ocr/'
  write(base+'smallTitles.ts',asset('smallTitles.ts'))
  write('tests/rimeTitles.test.ts',asset('rimeTitles.test.ts'))
  const file=base+'cardBandRecognition.ts'
  // Only repeat a small title strip on an explicit recognition or a known
  // offer transition. Ordinary combat frames keep their original cost.
  let s=read(file)
  s=once(s,'        : undefined\n    )\n  }\n  if (\n    textRescueAttempted',
    `        : undefined,
      gameH<=800 && (!isAutoPoll || ((preOfferHotWindow || offerCurrentlyOpen) && visualChanged))
        ? {bandBgra,bandRect,gameW,gameH,totalSlots:iconPass.totalSlots,iconScore:iconPass.bestScore}
        : undefined
    )
  }
  if (
    textRescueAttempted`)
  write(file,s)
  const router=base+'ocrEngineRouter.ts'
  let code="import { recoverSmallTitles,type SmallTitles } from './smallTitles'\n"+read(router)
  code=once(code,'  autoTesseractRescue?: AutoTesseractRescueOptions\n): Promise<ParsedOcrPass> {\n  let bitmap',
    '  autoTesseractRescue?: AutoTesseractRescueOptions,\n  titles?: SmallTitles\n): Promise<ParsedOcrPass> {\n  let bitmap')
  code=once(code,'    () =>\n      tryWindowsNativeOcrOnBgra(\n        bitmap,',
    '    async () => {\n      const initial=await tryWindowsNativeOcrOnBgra(\n        bitmap,')
  code=once(code,'        geometry\n      ),\n    png,',`        geometry
      )
      if (!titles || initial.status!=='ok' || !initial.pass) return initial
      const recovered=await recoverSmallTitles(titles,initial.pass,async (pixels,w,h,hint)=>{
        recordOcrTelemetry('winrtAttempts')
        const retry=await tryWindowsNativeOcrOnBgra(pixels,w,h,augments,undefined,hint)
        recordOcrTelemetry(retry.status!=='ok'?'winrtErrors':retry.pass?.matchedIds.length?'winrtHits':'winrtEmpty')
        return retry.status==='ok'?retry.pass:undefined
      }).catch(()=>undefined)
      return recovered ? {...initial,pass:recovered} : initial
    },
    png,`)
  write(router,code)
}

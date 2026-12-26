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
        ? {bandBgra,bandRect,gameW,gameH,totalSlots:iconPass.totalSlots,iconScore:iconPass.bestScore,
            iconSlots:[...iconPass.slotMatches.values()].filter(h=>h.score>=.65).length}
        : undefined
    )
  }
  if (
    textRescueAttempted`)
  // For a small, partially readable three-card offer a lone noisy icon
  // must not fill another slot, including during the rarity-constrained
  // second pass. Exclusion alone can make a false match seem stronger.
  s=once(s,'  let fused = mergeIconAndOcrPasses(iconPass, ocrPass)',`  const minFillScore = gameH>=480 && gameH<=800 && iconPass.totalSlots===3 &&
    iconPass.confidentCount<2 && ocrPass?.totalSlots!==4 ? .84 : 0
  let fused = mergeIconAndOcrPasses(iconPass, ocrPass, minFillScore)`)
  for (const pass of ['fused','recovery']) {
    s=once(s,'mergeIconAndOcrPasses(recoveredIcons, '+pass+')',
      'mergeIconAndOcrPasses(recoveredIcons, '+pass+', minFillScore)')
  }
  write(file,s)
  const fusion=base+'iconFusionPass.ts'
  let merge=once(read(fusion),'  ocrPass: ParsedOcrPass | null\n): IconOcrMergedPass {',
    '  ocrPass: ParsedOcrPass | null,\n  minFillScore = 0\n): IconOcrMergedPass {')
  merge=once(merge,'!iconHit?.confident || usedIds.has(iconHit.augmentId)',
    '!iconHit?.confident || iconHit.score < minFillScore || usedIds.has(iconHit.augmentId)')
  write(fusion,merge)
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

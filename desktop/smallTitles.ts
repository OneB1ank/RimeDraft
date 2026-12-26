import { computeGameAugmentCardBoxesForCount, GAME_CARD_STEP_BY_H } from '@shared/layoutGeometry'
import type { WindowBoundsRect } from '@shared/types'
import type { ParsedOcrPass, StripGeometryHint } from './ocrColumnMatcher'
import { preprocessInvertedDarkOnWhiteBgra } from './ocrSlotRecovery'
import { isExplicitStatAnvilText } from './statAnvilTextGuard'

export type SmallTitles = {
  bandBgra: Buffer
  bandRect: WindowBoundsRect
  gameW: number
  gameH: number
  totalSlots: 2 | 3 | 4
  iconScore: number
}

type ReadStrip = (image:Buffer,width:number,height:number,geometry:StripGeometryHint)=>Promise<ParsedOcrPass|undefined>

// Isolate the inner 80% of each title, normalize each slot separately and
// keep all columns on one white sheet. Never OCR the tooltip or description.
export function buildSmallTitles({bandBgra,bandRect:band,gameW,gameH,totalSlots,iconScore}:SmallTitles) {
  if (gameH<480 || gameH>800 || totalSlots===2 || !(iconScore>=.70)) return
  if (bandBgra.length!==band.width*band.height*4) return
  const boxes=computeGameAugmentCardBoxesForCount(gameW,gameH,totalSlots)
  // A little extra resolution helps short names in the narrow three-slot
  // layout. Four slots keep the original image budget and geometry.
  const magnify=totalSlots===3 && boxes[0].titleBand.height>=26
  const scale=magnify ? 2.75 : 2
  const trim=magnify ? 2 : 0
  const pad=24
  const step=Math.round(gameH*GAME_CARD_STEP_BY_H*scale)
  const width=step*totalSlots
  const height=Math.round((boxes[0].titleBand.height-2*trim)*scale)+2*pad
  if (width>2400 || height>160) return
  const sheet=Buffer.alloc(width*height*4,255)
  for (const box of boxes) {
    const rect=box.titleBand
    const inset=Math.round(rect.width*.1)
    const x=rect.x+inset-band.x,y=rect.y-band.y+trim,w=rect.width-2*inset,h=rect.height-2*trim
    if (x<0 || y<0 || w<24 || x+w>band.width || y+h>band.height) return
    const tile=Buffer.allocUnsafe(w*h*4)
    for (let row=0;row<h;row++) {
      const src=((y+row)*band.width+x)*4
      bandBgra.copy(tile,row*w*4,src,src+w*4)
    }
    const inv=preprocessInvertedDarkOnWhiteBgra(tile,w,h,scale,pad,magnify ? .64 : undefined)
    if (inv.width>step || inv.height!==height) return
    const left=Math.round((box.slotIndex+.5)*step-inv.width/2)
    for (let row=0;row<height;row++) {
      inv.bgra.copy(sheet,(row*width+left)*4,row*inv.width*4,(row+1)*inv.width*4)
    }
  }
  return {sheet,width,height,geometry:{stripOriginX:(gameW-width/scale)/2,stripScale:scale,gameW,gameH}}
}

// Only a failed, otherwise healthy native pass can request this retry. A
// single fuzzy word or a mismatched column count can never introduce a pick.
export async function recoverSmallTitles(input:SmallTitles,first:ParsedOcrPass,read:ReadStrip) {
  if (first.matchedIds.length || first.diagnosticReason || isExplicitStatAnvilText(first.rawLines)) return
  const strip=buildSmallTitles(input)
  if (!strip) return
  const other=await read(strip.sheet,strip.width,strip.height,strip.geometry)
  if (!other || other.diagnosticReason || other.totalSlots!==input.totalSlots ||
      other.slotMap.size<2 || other.matchedIds.length!==other.slotMap.size ||
      new Set(other.slotMap.values()).size!==other.slotMap.size ||
      !(other.avgConf >= (other.slotMap.size===input.totalSlots ? .76 : .85)) ||
      isExplicitStatAnvilText(other.rawLines)) return
  for (const slot of other.slotMap.keys()) {
    const offset=other.slotOffsetsByStep?.[slot]
    if (offset===undefined || !Number.isFinite(offset) ||
        Math.abs(offset-(slot-(input.totalSlots-1)/2))>.16) return
  }
  // This sheet is assembled from fixed slot crops. A clipped glyph can
  // move one word's OCR centroid without moving the original card. Anchor
  // only the odd column if the two other words confirm the nominal grid.
  // Preserve the ordinary live OCR path and any common user offset.
  if (input.totalSlots===3 && other.slotMap.size===3 && other.slotCentersRatio) {
    const boxes=computeGameAugmentCardBoxesForCount(input.gameW,input.gameH,3)
    const shift=boxes.map(b=>{
      const center=other.slotCentersRatio?.[b.slotIndex]
      return center===undefined ? NaN : center*input.gameW-b.cardFrame.x-b.cardFrame.width/2
    })
    if (shift.filter(x=>Math.abs(x)<=1).length===2) {
      const odd=shift.findIndex(x=>Math.abs(x)>1 && Math.abs(x)<=input.gameH*.02)
      if (odd!==-1) {
        const {slotIndex,cardFrame}=boxes[odd]
        const center=(cardFrame.x+cardFrame.width/2)/input.gameW
        return {...other,slotCentersRatio:{...other.slotCentersRatio,[slotIndex]:center}}
      }
    }
  }
  return other
}

import React, { useLayoutEffect, useRef } from 'react'
import type { GameAugmentCardBox } from '@shared/layoutGeometry'
import type { GameLiveState } from '@shared/types'
import { cardBadgeCssWidth } from '../hudPresentation'

// The simulator creates slots at a default 1920 x 1080. Its wireframe is
// recomputed at the *current* aspect ratio. Live slots can carry real OCR
// centers, including a partially recognized four-card offer.
export function alignSlots(boxes: GameAugmentCardBox[], state: Pick<GameLiveState, 'cardSlots' | 'connectionMode'>,
  viewportWidth: number, offsetX: number) {
  return boxes.map(box => {
    const slot = state.cardSlots.find(s => s.slotIndex === box.slotIndex)
    const centerX = state.connectionMode !== 'simulator' && slot &&
      Number.isFinite(slot.xRatio) && slot.xRatio > 0 && slot.xRatio < 1
      ? (slot.xRatio + offsetX / 100) * viewportWidth
      : box.cardFrame.x + box.cardFrame.width / 2
    return { ...box, centerX }
  })
}

type Props = {
  boxes: GameAugmentCardBox[]
  bottom: boolean
  viewportW: number
  viewportH: number
  userScale: number
  children: React.ReactNode
}

// One intrinsic grid row equalizes the cards as soon as React commits.
// Keep their centers independent of zoom and never poll the DOM.
export function BadgeFrame({boxes, bottom, viewportW, viewportH, userScale, children}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const anchor = bottom ? boxes[0].badgeBottomModeTopY : boxes[0].badgeTopModeBottomY
  const requested = boxes[0].uiScale * userScale
  const roomX = Math.min(...boxes.map((_, i) => cardBadgeCssWidth(boxes, i, viewportW, userScale)))
  const target = boxes[0].cardFrame.width
  const width = Math.min(roomX, Math.max(248, Math.round(target / requested)))
  const zoom = Math.min(requested, target / width)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const dock = bottom ? document.querySelector<HTMLElement>('[data-rd-dock]') : null
    const fit = () => {
      let edge = viewportH
      if (dock && el.parentElement) {
        // An imported screenshot or a fixed simulator preset scales the
        // entire canvas. Convert the physical toolbar edge back to game px.
        const stage = el.parentElement.getBoundingClientRect()
        if (stage.height > 0) {
          const localTop = (dock.getBoundingClientRect().top - stage.top) * viewportH / stage.height
          edge = Math.min(edge, localTop)
        }
      }
      const room = (bottom ? edge - anchor : anchor) - 5
      if (room <= 0 || !el.offsetHeight) return
      const scale = Math.min(zoom, room / el.offsetHeight)
      const next = String(scale)
      if (el.style.getPropertyValue('--rd-zoom') !== next) el.style.setProperty('--rd-zoom', next)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    if (dock) observer.observe(dock)
    return () => observer.disconnect()
  }, [anchor, zoom, bottom, viewportH, viewportW])
  return <div ref={ref} data-rd-badge-row="" style={{
    display: 'grid', gridTemplateColumns: 'minmax(0,1fr)',
    position: 'absolute', top: anchor, left: 0, right: 0,
    transform: bottom ? undefined : 'translateY(-100%)',
    '--rd-width': width + 'px'
  } as React.CSSProperties}>{children}</div>
}

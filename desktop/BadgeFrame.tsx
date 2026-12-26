import React, { useLayoutEffect, useRef } from 'react'
import './BadgeFrame.css'
import type { GameAugmentCardBox } from '@shared/layoutGeometry'
import type { GameLiveState } from '@shared/types'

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

// Center OCR estimates can be closer than the standard card spacing.
export function rowFootprint(boxes: GameAugmentCardBox[], viewportWidth: number) {
  let width = boxes[0].cardFrame.width
  for (const a of boxes) {
    width = Math.min(width, 2 * Math.min(a.centerX, viewportWidth - a.centerX) - 8)
    for (const b of boxes) {
      if (a !== b) width = Math.min(width, Math.abs(b.centerX - a.centerX) - 8)
    }
  }
  return Math.max(1, width)
}

type Props = {
  boxes: GameAugmentCardBox[]
  bottom: boolean
  viewportW: number
  viewportH: number
  userScale: number
  children: React.ReactNode
}

// Only the edge next to the game card is shared. Short badges keep their own
// height. Measure the tallest one to keep the type scale safe without polling.
export function BadgeFrame({boxes, bottom, viewportW, viewportH, userScale, children}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const anchor = bottom ? boxes[0].badgeBottomModeTopY : boxes[0].badgeTopModeBottomY
  const requested = boxes[0].uiScale * userScale
  const target = rowFootprint(boxes, viewportW)
  const width = Math.max(248, target / requested)
  const zoom = target / width
  const rightEdge = Math.max(...boxes.map(b=>b.centerX)) + target / 2
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const dock = bottom ? document.querySelector<HTMLElement>('[data-rd-dock]') : null
    const corner = bottom ? null : document.querySelector<HTMLElement>('[data-hud-role="top-capsule"]')
    // When the three tool buttons would sit above the last badge on a
    // narrow screen, try the unused outer margin first. Keep the horizontal
    // layout if even a vertical strip would touch the card or its badge.
    const tools=corner?.parentElement
    if (tools && corner && el.parentElement) {
      const stage=el.parentElement.getBoundingClientRect()
      const left=()=> (corner.getBoundingClientRect().left-stage.left)*viewportW/stage.width
      if (stage.width>0 && left()<rightEdge+5 &&
          viewportW-rightEdge>=28 && tools.hasAttribute('data-rd-offer-tools')) {
        tools.setAttribute('data-rd-side-tools','')
        if (left()<rightEdge+5 || corner.getBoundingClientRect().bottom>stage.top+anchor*stage.height/viewportH)
          tools.removeAttribute('data-rd-side-tools')
      }
    }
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
      let top = 0
      if (corner && el.parentElement) {
        const stage = el.parentElement.getBoundingClientRect()
        const pill = corner.getBoundingClientRect()
        const limit = (pill.bottom - stage.top) * viewportH / stage.height
        // The tool capsule sits outside the cards on most screens. Only
        // reserve space when it actually reaches the rightmost column.
        if (stage.width>0 && limit>0 && limit<anchor*.5 &&
            (pill.left-stage.left)*viewportW/stage.width < rightEdge+5) top=limit
      }
      const room = (bottom ? edge - anchor : anchor - top) - 5
      if (room <= 0 || !el.offsetHeight) return
      const scale = Math.min(zoom, room / (el.offsetHeight + 0.5))
      // If text needs a smaller zoom, widen the panel and its padding by
      // exactly the same amount. The measured text width stays constant,
      // so a line wrap cannot cause a ResizeObserver feedback loop.
      const side = Math.max(0, (target / scale - width) / 2)
      const next = String(scale)
      const inset = side + 'px'
      if (el.style.getPropertyValue('--rd-zoom') !== next) el.style.setProperty('--rd-zoom', next)
      if (el.style.getPropertyValue('--rd-side') !== inset) el.style.setProperty('--rd-side', inset)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    if (dock) observer.observe(dock)
    if (corner) observer.observe(corner)
    return () => {
      observer.disconnect()
      tools?.removeAttribute('data-rd-side-tools')
    }
  }, [anchor, zoom, width, target, rightEdge, bottom, viewportH, viewportW])
  return <div ref={ref} data-rd-badge-row="" style={{
    display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gridTemplateRows: 'auto',
    alignItems: bottom ? 'start' : 'end',
    position: 'absolute', top: anchor, left: 0, right: 0,
    transform: bottom ? undefined : 'translateY(-100%)',
    '--rd-width': width + 'px'
  } as React.CSSProperties}>{children}</div>
}

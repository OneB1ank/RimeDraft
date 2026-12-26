import type { SyntheticEvent } from 'react'

// Only called if an original image fails. Preserve the accessible name,
// approximate size and frame without another request or a per-image cache.
export function missingIcon(event:SyntheticEvent<HTMLImageElement>) {
  const img=event.currentTarget
  if (img.src.startsWith('data:')) return
  const label=img.alt.match(/[\p{L}\p{N}]/gu)?.slice(0,2).join('') || '◇'
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56">'+
    '<rect width="56" height="56" rx="9" fill="#102839"/>'+
    '<text x="28" y="35" font-family="Microsoft YaHei, sans-serif" font-size="21" font-weight="600" fill="#a4e7e0" text-anchor="middle">'+
    label+'</text></svg>'
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}

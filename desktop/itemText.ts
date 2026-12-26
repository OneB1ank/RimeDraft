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

// A recipe can require two copies of the same component. Keep the gold
// and quantity visible without treating distinct components as duplicates.
export function componentText(parts:readonly {itemId?:string;name:string;cost:number}[]) {
  const groups=new Map<string,{name:string;cost:number;qty:number}>()
  for (const {itemId,name,cost} of parts) {
    const key=(itemId ?? name)+'\0'+cost
    const part=groups.get(key)
    if (part) part.qty++
    else groups.set(key,{name,cost,qty:1})
  }
  return Array.from(groups.values(),({name,cost,qty})=>
    name+(qty>1?' ×'+qty:'')+' '+(cost*qty)+' 金').join(' + ')
}

// The active partner is named immediately above. Never shorten a set
// associated with a different partner to make it appear to be the same.
export function kitText(text:string,partner:string|undefined) {
  if (!partner || !text.startsWith('配'+partner)) return text
  const rest=text.slice(1+partner.length)
  return /^(?:共现|补强) · /.test(rest) ? rest : text
}

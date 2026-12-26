import type { ItemMeta } from './types'

// Generated with the same dictionary as the main process, once per build.
const builtIn: Record<string, {full:string;initials:string}> = __ITEM_SPELLINGS__

export function knownItem(name:string):boolean {
  return Object.hasOwn(builtIn,name)
}

export type IndexedItem = Pick<ItemMeta,'name'> & {
  rdSpelling?: {name:string;full:string;initials:string}
}

const empty = {full:'',initials:''}
export function itemIndex(item:IndexedItem) {
  if (knownItem(item.name)) return builtIn[item.name]
  return item.rdSpelling?.name===item.name ? item.rdSpelling : empty
}

export function shopLabel(item:IndexedItem) {
  const {initials}=itemIndex(item)
  return initials ? item.name+' · '+initials : item.name
}

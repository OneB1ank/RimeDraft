import { knownItem, type IndexedItem } from '@shared/itemIndex'
import { toPinyinIndex } from '@shared/pinyin'
import type { ItemMeta } from '@shared/types'

// Handle names introduced by catalog refreshes using the already loaded
// main-process dictionary. No extra IPC, disk writes, or persistent copy.
const cache=new WeakMap<ItemMeta,NonNullable<IndexedItem['rdSpelling']>>()

export function withSpellings(items:Record<string,ItemMeta>):Record<string,ItemMeta & IndexedItem> {
  let result:Record<string,ItemMeta & IndexedItem>=items
  for (const [id,item] of Object.entries(items)) {
    if (knownItem(item.name)) continue
    let entry=cache.get(item)
    if (!entry || entry.name!==item.name) {
      entry={name:item.name,...toPinyinIndex(item.name)}
      cache.set(item,entry)
    }
    if (result===items) result={...items}
    result[id]={...item,rdSpelling:entry}
  }
  return result
}

import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { itemIndex, shopLabel, knownItem, matchesSearchQuery } from '../src/shared/itemIndex'
import { matchesSearchQuery as original, toPinyinIndex } from '../src/shared/pinyin'
import { withSpellings } from '../src/main/data/extraSpellings'
import type { SeedBundle } from '@shared/types'

const seed:SeedBundle=JSON.parse(readFileSync('resources/seed-data/seed-bundle.json','utf8'))

it('retains all shipped pinyin, shop hints, hero and augment searches',()=>{
  expect(withSpellings(seed.items)).toBe(seed.items)
  const names=new Set<string>()
  for (const item of Object.values(seed.items)) {
    names.add(item.name)
    const expected=toPinyinIndex(item.name)
    expect(knownItem(item.name)).toBe(true)
    expect(itemIndex(item)).toEqual(expected)
    expect(shopLabel(item)).toEqual(item.name+(expected.initials?' · '+expected.initials:''))
  }
  for (const entry of [...Object.values(seed.heroes),...Object.values(seed.augments)]) {
    for (const q of [entry.name,entry.pinyinFull,entry.pinyinInitials,'???','']) {
      expect(matchesSearchQuery(q,entry)).toBe(original(q,entry))
    }
  }
  console.log('RD_SEARCH_INDEX',names.size,Object.keys(seed.items).length)
})

it('carries additions and renames across IPC without modifying the catalog',()=>{
  const item={...Object.values(seed.items)[0],id:'50001',name:'霜策测试装备'}
  const source={[item.id]:item}
  const result=withSpellings(source)
  expect(item).not.toHaveProperty('rdSpelling')
  expect(result).not.toBe(source)
  const incoming=structuredClone(result)[item.id]
  const key=toPinyinIndex(item.name)
  expect(itemIndex(incoming)).toMatchObject(key)
  expect(shopLabel(incoming)).toBe(item.name+' · '+key.initials)
  expect(itemIndex(withSpellings(source)[item.id])).toBe(itemIndex(result[item.id]))
  item.name='测试变更'
  expect(itemIndex(withSpellings(source)[item.id])).toMatchObject(toPinyinIndex(item.name))
  expect(shopLabel({...incoming,name:'别的测试装备'})).toBe('别的测试装备')
  expect(knownItem('constructor')).toBe(false)
  expect(knownItem('__proto__')).toBe(false)
})

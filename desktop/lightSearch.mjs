// Load the full dictionary only on demand in the main process. The guide and HUD
// use a small index plus the original query matcher, without pinyin-pro.
export function lightSearch({read,write,once,between,asset,assert,pinyin}) {
  const index=Object.create(null)
  const items=JSON.parse(read('resources/seed-data/seed-bundle.json')).items
  for (const {name} of Object.values(items)) {
    if (index[name]) continue
    const clean=name.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g,'')
    const convert=options=>clean?pinyin(clean,{toneType:'none',type:'array',...options}).join('').toLowerCase():''
    index[name]={full:convert({}),initials:convert({pattern:'first'})}
  }
  assert.ok(Object.keys(index).length>100)
  // The two main entry points (app and native verification) are CommonJS.
  // Keep the exact dictionary and matching semantics for unfamiliar names
  // and noisy OCR. Exact matches and the built-in catalog never need it.
  const dict='src/shared/pinyin.ts'
  let matcher=once(read(dict),"import { pinyin } from 'pinyin-pro'",`declare const require:(id:'pinyin-pro')=>typeof import('pinyin-pro')
let dictionary:typeof import('pinyin-pro')|undefined
export function dictionaryLoaded(){ return dictionary!==undefined }`)
  matcher=once(matcher,'  const full = pinyin(cleaned,',`  const {pinyin}=(dictionary ??= require('pinyin-pro'))
  const full = pinyin(cleaned,`)
  write(dict,matcher)
  const start=matcher.indexOf('export function matchesSearchQuery(')
  assert.ok(start>=0)
  write('src/shared/itemIndex.ts',once(asset('itemIndex.ts'),'__ITEM_SPELLINGS__',JSON.stringify(index))+
    '\n'+matcher.slice(start))
  write('src/shared/extraSpellings.ts',asset('extraSpellings.ts'))
  // The component fixture supplies invented equipment. Pass it through
  // the same main-process enrichment as a real catalog notification.
  const test='tests/commandPalette.v106.test.tsx'
  write(test,"import { withSpellings } from '../src/shared/extraSpellings'\n"+
    once(read(test),'    ...overrides\n  }\n  const render =',
      '    ...overrides\n  }\n  if (props.items) props.items=structuredClone(withSpellings(props.items))\n  const render ='))
  write('tests/rimeIndex.test.ts',asset('rimeIndex.test.ts'))
  for (const file of ['state/runtimeStore','ipc/registerDataAndGameIpc','ipc/registerSystemAndPrefsIpc']) {
    const path='src/main/'+file+'.ts'
    let src="import { withSpellings } from '@shared/extraSpellings'\n"+read(path)
    if (!file.endsWith('SystemAndPrefsIpc')) src=once(src,'items: bundle.items,','items: withSpellings(bundle.items),')
    if (file.startsWith('state')) {
      src=once(src,'Object.entries(bundle.items)','Object.entries(withSpellings(bundle.items))')
    } else {
      src=once(src,'items: b.items,','items: withSpellings(b.items),')
    }
    write(path,src)
  }
  const ui='src/renderer/src/'
  for (const name of ['HeroGuide.tsx','MayhemExplorer.tsx','TierRadar.tsx','AugmentDex.tsx',
    'guideRows.ts','commandItemSearch.ts','CommandPalette.tsx','PurchaseTable.tsx']) {
    const path=ui+'components/'+name
    let src=once(read(path),"'@shared/pinyin'","'@shared/itemIndex'")
    if (name==='PurchaseTable.tsx') {
      src=between(src,'const spellings = new WeakMap','export function searchPurchases','\n')
      src=between(src,'    let index = spellings.get(item)','    return index.full.includes(term)',
        '    const index = itemIndex(item)\n')
    }
    if (name==='CommandPalette.tsx') {
      src=once(src,'...toPinyinIndex(item.name)','...itemIndex(item)')
      src=once(src,'  const indexedItems = useMemo(\n    () =>\n      Object.values(items).map',
        '  const indexedItems = useMemo(\n    () => !open ? [] :\n      Object.values(items).map')
      src=once(src,'    [items]\n  )','    [open,items]\n  )')
    }
    write(path,src.replaceAll('toPinyinIndex','itemIndex'))
  }
  for(const [file,item] of [['HudTopControlBar','nextItem'],['HudFountainItemStrip','item'],['CommandItemDetail','item']]) {
    const path=ui+(file==='CommandItemDetail'?'components/':'features/hud/components/')+file+'.tsx'
    let code=once(read(path),"import { shopItemSearchLabel } from '@shared/shopSearch'",
      "import { shopLabel } from '@shared/itemIndex'")
    write(path,once(code,'shopItemSearchLabel('+item+'.name)','shopLabel('+item+')'))
  }
}

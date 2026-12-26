// The actual OCR engine stays native. These changes are for comparing the
// returned words with the local catalog. Never retain text from the screen.
export function optimizeMatcher({read,write,asset,once,between}) {
  const file='src/shared/pinyin.ts'
  let s=read(file)
  write('src/shared/pinyin.original.ts',s)
  s=between(s,'  const dp: number[][]', '\n}\n\nexport function charBigramSimilarity',`
  // Retain a single row of the original UTF-16 edit distance matrix.
  if (b.length>a.length) [a,b]=[b,a]
  const row=new Array<number>(b.length+1)
  for (let j=0;j<=b.length;j++) row[j]=j
  for (let i=1;i<=a.length;i++) {
    let diagonal=row[0]
    row[0]=i
    const unit=a.charCodeAt(i-1)
    for (let j=1;j<=b.length;j++) {
      const above=row[j]
      row[j]=Math.min(above+1,row[j-1]+1,diagonal+Number(unit!==b.charCodeAt(j-1)))
      diagonal=above
    }
  }
  return row[b.length]`)
  const start='  const rawCatalog = Object.values(augments).map('
  const end='  const candidateScores ='
  const original=s.slice(s.indexOf(start),s.indexOf(end))
  const builder=once(original,start,'  const rawCatalog = values.map(')
  s=between(s,start,end,`  const catalog=lookupCatalog(augments)
  // The column matcher asks for exactly one match on one line. An exact
  // title scores 1.02, strictly above every fuzzy match. Preserve tie order.
  if (maxResults===1 && ocrSegments.length===1 && !/[\\r\\n]/.test(ocrSegments[0])) {
    const key=normalizeExactAugmentTitle(ocrSegments[0])
    const hit=key && catalog.find(card=>card.exact===key)
    if (hit) return {matchedIds:[hit.id],confidence:1}
  }
  const pinyinCache=new Map<string,string>()
  const linePinyin=(value:string)=>{
    const previous=pinyinCache.get(value)
    if(previous!==undefined) return previous
    const result=toPinyinIndex(value).full
    if (pinyinCache.size<64) pinyinCache.set(value,result)
    return result
  }
`)
  const prefix='export interface AugmentOcrMatchOptions {'
  s=once(s,prefix,`function createCatalog(values:AugmentMeta[]) {
`+builder+`  return catalog
}
const catalogs = new WeakMap<Record<string,AugmentMeta>,ReturnType<typeof createCatalog>>()
function lookupCatalog(source:Record<string,AugmentMeta>) {
  const cached=catalogs.get(source)
  const values=Object.values(source)
  // Check the fields consumed by this lookup, including order. Imported
  // editions may replace the contents of a dictionary without replacing it.
  if(cached && cached.length===values.length && values.every((v,i)=>
    v.id===cached[i].id && v.name===cached[i].name && v.pinyinFull===cached[i].py)) return cached
  const catalog=createCatalog(values)
  catalogs.set(source,catalog)
  return catalog
}

function sharesUnit(a:string,b:string) {
  for(let i=0;i<b.length;i++) if(a.includes(b[i])) return true
  return false
}

`+prefix)
  s=once(s,'          const windows: string[] = []',`          // A disjoint pair has zero edit and bigram similarity. It
          // cannot trigger transliteration or the one-character rescue.
          if (!sharesUnit(line,item.norm)) continue
          const windows: string[] = []`)
  s=once(s,'            const editSim = 1 - dist / maxLen',`            // Even with perfect pinyin and bigrams, this is at most
            // .48*.55+.30+.15=.714, below .72. A distance of one on
            // a four-character title never takes this early exit.
            if (dist*100>52*maxLen) continue
            const editSim = 1 - dist / maxLen`)
  s=once(s,'const wPy = toPinyinIndex(line).full','const wPy = linePinyin(line)')
  s=once(s,'const wPy = toPinyinIndex(w).full','const wPy = linePinyin(w)')
  write(file,s)
  // Aliases used to collapse the gold bracelet into the prismatic
  // gauntlet. Both cards exist and may be offered together.
  const aliasFile='resources/seed-data/augment-ocr-aliases.json'
  const aliases=JSON.parse(read(aliasFile))
  if (aliases['珠光手镯']!=='珠光护手') throw Error('Review updated augment aliases')
  delete aliases['珠光手镯']
  write(aliasFile,JSON.stringify(aliases,null,2)+'\n')
  const recovery='src/main/ocr/ocrSlotRecovery.ts'
  write(recovery,once(read(recovery),'  let normalized = text',`  // Observed WinRT segmentation errors. Limit substitutions to the
  // entire title. Never turn a partial description into a card.
  if (aliases===DEFAULT_OCR_ALIASES) {
    const key=text.replace(/\\s+/g,'')
    if (key==='大氵去师') return '大法师'
    if (key==='珠光手钅蜀') return '珠光手镯'
  }
  let normalized = text`))
  for (const name of ['winrtNativeHelper','winrtNativeProtocol']) {
    const test='tests/'+name+'.v110.test.ts'
    write(test,read(test).replaceAll('hexbuddy-ocr','rimedraft-ocr'))
  }
  write('tests/rimeMatcher.test.ts',asset('rimeMatcher.test.ts'))
}

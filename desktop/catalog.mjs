// The hero overview only needs the most common pair and triple. The
// clickable table below still exposes every published observation.
export function catalog({read,write,asset,once,between}) {
  const components='src/renderer/src/components/'
  const patch=(path,fn)=>write(components+path,fn(read(components+path)))
  write(components+'ChoiceWindow.tsx',asset('ChoiceWindow.tsx'))
  write(components+'BaseLinks.tsx',asset('BaseLinks.tsx'))
  patch('TierRadar.tsx',s=>{
    // Filtering changes the virtual row index, never the hero's win-rate rank.
    s=once(s,'  const filteredHeroes = useMemo(() => {\n    return Object.values(heroes)',
      '  const ordered=useMemo(()=>Object.values(heroes).sort((a,b)=>b.smoothedWinRate-a.smoothedWinRate),[heroes])\n'+
      '  const filteredHeroes = useMemo(() => {\n    return ordered')
    s=once(s,'      .sort((a, b) => b.smoothedWinRate - a.smoothedWinRate)\n  }, [heroes, query, role, favSet])',
      '  }, [ordered, query, role, favSet])')
    s=once(s,'data-top={index < 3}', 'data-top={hero.rank>0 && hero.rank<=3}')
    s=once(s,"index < 3 ? 'text-primary", "hero.rank>0 && hero.rank<=3 ? 'text-primary")
    s=once(s,'{index + 1}',"{hero.rank>0 ? hero.rank : '—'}")
    s=once(s,'<span>排名　英雄</span>','<span>总榜　英雄</span>')
    return once(s,'className={`w-4 text-[10px] font-mono','data-rd-rank-label="" className={`w-5 text-[10px] font-mono')
  })
  patch('HeroGuide.tsx',s=>{
    s="import { BaseLinks } from './BaseLinks'\n"+s
    s=once(s,"(activeTab === 'explore' && !guide.mayhem)","(activeTab === 'explore' && !enhanced)")
    s=once(s,'{guide.mayhem && <TabsTrigger value="explore">','{enhanced && <TabsTrigger value="explore">')
    return once(s,"      ) : resolvedTab === 'augments' ? (",`      ) : resolvedTab === 'explore' ? (
        <BaseLinks key={hero.id} guide={guide} augments={augments} onOpen={onOpenInAugmentDex} />
      ) : resolvedTab === 'augments' ? (`)
  })
  const bootstrap='src/renderer/src/hooks/useWorkspaceBootstrap.ts'
  let hook=once(read(bootstrap),'import { restoreGuide }','import { restoreGuide, captureBaseQuery }')
  hook=once(hook,'    setHeroGuide(null)','    const resume=captureBaseQuery(selectedHeroId,augments)\n    setHeroGuide(null)')
  hook=once(hook,'        if (guide?.hero.id === selectedHeroId) setHeroGuide(guide)',`        if (guide?.hero.id === selectedHeroId) {
          if (guide.mayhem) resume?.()
          setHeroGuide(guide)
        }`)
  write(bootstrap,hook)
  patch('GuideElements.tsx',s=>{
    s=once(s,"SampleLabel({ games, rate }: { games: number; rate: number })",
      "SampleLabel({ games, rate, minimum=500 }: { games: number; rate: number; minimum?: number })")
    s=once(s,'data-small={games < 500}','data-small={games < minimum}')
    return once(s,"{games < 500 && '小样本 · '}","{games < minimum && '小样本 · '}")
  })
  patch('GuideOverview.tsx',s=>{
    s=once(s,'      <div className="hb-notes">',`      {!data && guide.samples && <section className="hb-section hb-featured">
        <div className="hb-section-heading">
          <div><h2>下一张选什么</h2><small>按已选强化排除冲突，查看同英雄单卡表现</small></div>
          <button type="button" onClick={() => onExplore()} className="hb-link">
            联动查询 <ArrowRight size={15} />
          </button>
        </div>
      </section>}
      <div className="hb-notes">`)
    s=once(s,'  matchingCombos,','  featuredCombos,')
    s=between(s,'  const combos = data ? matchingCombos(data, [])','  return (',
      '  const featured = useMemo(()=>data ? featuredCombos(data) : [],[data])\n')
    s=once(s,'      {data && (\n        <section className="hb-section hb-featured">',
      '      {data && featured.length>0 && (\n        <section className="hb-section hb-featured">')
    s=between(s,'            {!combos.length && (','          </div>\n        </section>','')
    s=once(s,'              <small>按已收录组合场次排列</small>','              <small>按场次选取</small>')
    return once(s,'ARAMKit {data.source.kitDate}　/　ARAMGG · PEARLJAM {data.source.trioDate}',
      "ARAMKit {data.source.kitDate}"+
      "{data.source.pairDate && featured.some(c=>c.source==='ARAMKit' && data.pairs.some((v,i)=>i<(data.recentPairCount??0) && v[0]===c.ids)) && ' · 双卡 ' + data.source.pairDate}"+
      "{featured.some(c=>c.source==='ARAMGG') && '　/　ARAMGG 三卡 ' + data.source.trioDate}")
  })
  patch('guideRows.ts',s=>"import { recommendationSamples } from '@shared/observationLimits'\n"+once(s,'export function matchingCombos(',`
export function featuredCombos(data:MayhemGuide) {
  type Match = ReturnType<typeof matchingCombos>[number]
  let pair:Match|undefined, trio:Match|undefined
  for(const source of ['ARAMKit','ResG','ARAMGG'] as const) {
    const table=source==='ARAMKit' ? data.pairs : source==='ResG' ? data.resg?.pairs ?? [] : data.trios
    for(const [ids,games,rate] of table) {
      if (ids.length===2 && games>=recommendationSamples.pair && (!pair || games>pair.games))
        pair={ids,games,rate,source}
      if (ids.length===3 && games>=recommendationSamples.trio && (!trio || games>trio.games))
        trio={ids,games,rate,source}
    }
  }
  return [pair,trio].filter((v):v is Match=>!!v)
}

export function matchingCombos(`))
  patch('MayhemExplorer.tsx',s=>{
    s="import { ChoiceWindow } from './ChoiceWindow'\n"+s
    s=once(s,'            <div className="hb-choices">\n              {cards.map((id) => (',
      '            <ChoiceWindow cards={cards} filter={view+":"+query+":"+withCombos}>\n              {(id) => (')
    s=once(s,`              ))}
              {!cards.length && <p className="hb-blank">没有匹配的强化</p>}
            </div>`,`              )}
            </ChoiceWindow>`)
    s=once(s,'  const [visibleCount, setVisibleCount]',`  const [archive,setArchive] = useGuideField('archive:'+data.heroId,false)
  const [group,setGroup] = useGuideField<'all'|'three'|'large'>('group:'+data.heroId,'all')
  const [visibleCount, setVisibleCount]`)
    s=once(s,'  useEffect(() => setVisibleCount(24), [data, selected])',
      '  useEffect(() => setVisibleCount(24), [data, selected, group])')
    s=once(s,'    const rows = matchingCombos(data, selected)',"    const rows = view==='matches' ? matchingCombos(data, selected) : []")
    s=once(s,'initialCards && selected.length === 2 && selected.every(',
      'initialCards?.length === 3 && selected.length === 2 && selected.every(')
    s=once(s,'  }, [data, selected, initialCards])','  }, [data, selected, initialCards, view])')
    s=once(s,'  const byId = useMemo(',`  const triples=useMemo(()=>combos.filter(row=>row.ids.length===3),[combos])
  const activeGroup=group==='three' && !triples.length ? 'all' : group
  const listed=useMemo(()=>activeGroup==='three' ? triples
    : activeGroup==='large' ? combos.filter(row=>row.games>=500) : combos, [combos,triples,activeGroup])
  const expanded=!selected.length || !combos.length || archive || pinned
  const byId = useMemo(`)
    s=once(s,`                    <h2>实测组合</h2>
                    <small>{combos.length} 组</small>
                  </div>
                  <small>{pinned ? '概览组合置顶' : '按场次排序'} · 组合胜率</small>
                </div>
                {combos.slice(0, visibleCount).map`,`                    <h2>实测组合</h2>
                    <small>{combos.length} 条{expanded && triples.length>0 && ' · '+triples.length+' 组三卡'}</small>
                  </div>
                  {selected.length>0 && combos.length>0 && !pinned ? (
                    <button className="hb-link" type="button" aria-expanded={expanded}
                      onClick={()=>setArchive(!archive)}>{expanded?'收起明细':'查看全部记录'}</button>
                  ) : <small>{pinned ? '概览组合置顶' : '按场次排序'} · 组合胜率</small>}
                </div>
                {expanded && <>
                <div className="hb-rounds rd-groups" role="group" aria-label="筛选实测组合">
                  {(['all','three','large'] as const).filter(k=>k!=='three' || !!triples.length).map(k=><button key={k} type="button"
                    aria-pressed={activeGroup===k} onClick={()=>setGroup(k)}>
                    {k==='all'?'全部':k==='three'?'仅三卡':'至少 500 场'}
                  </button>)}
                  <small>{listed.length} 条</small>
                </div>
                {listed.slice(0, visibleCount).map`)
    s=once(s,'aria-current={pinned && i === 0 ? true : undefined}', 'aria-current={pinned && ids === combos[0]?.ids && i === 0 ? true : undefined}')
    s=once(s,'{visibleCount < combos.length && (','{visibleCount < listed.length && (')
    s=once(s,'Math.min(combos.length - visibleCount, 24)','Math.min(listed.length - visibleCount, 24)')
    s=once(s,'                {!combos.length && (',`                {!!combos.length && !listed.length && <p className="hb-blank">这个筛选条件下暂时没有记录。</p>}
                {!combos.length && (`)
    s=between(s,'                {!combos.length && (','              </section>\n              {data.source.patch ===',
      '                </>}\n')
    s=once(s,'<SampleLabel games={games} rate={rate} />\n                  </div>',
      '<SampleLabel games={games} rate={rate} minimum={ids.length===3?recommendationSamples.trio:recommendationSamples.pair} />\n                  </div>')
    s="import { recommendationSamples } from '@shared/observationLimits'\n"+s
    s=once(s,'<small>{listed.length} 条</small>',
      "{activeGroup!=='all' && <small>{listed.length} 条</small>}")
    s=once(s,'              <section className="hb-section">\n                <div className="hb-section-heading">\n                  <div>\n                    <h2>实测组合</h2>',
      '              {combos.length>0 && <section className="hb-section">\n                <div className="hb-section-heading">\n                  <div>\n                    <h2>实测组合</h2>')
    return once(s,'              </section>\n              {data.source.patch ===', '              </section>}\n              {data.source.patch ===')
  })
  const css='src/renderer/src/theme/explorer.css'
  write(css,read(css)+`
.rd-choices { padding-block:0; margin-block:.35rem; --row:round(up,2.4rem,1px); position:relative; overflow-anchor:none; align-content:start; scrollbar-gutter:stable; }
.rd-choices .rd-ruler { height:var(--row); position:absolute; inset:0 auto auto 0; width:1px; visibility:hidden; pointer-events:none; }
.rd-choice-track {
  grid-column:1/-1; box-sizing:border-box; overflow:clip;
  height:calc(var(--rows)*var(--row)); padding-block-start:calc(var(--before)*var(--row));
}
@container guide (max-width:640px) {
  .rd-choice-track {
    height:calc(var(--pairs)*var(--row)); display:grid;
    grid-template-columns:repeat(2,minmax(0,1fr)); grid-auto-rows:var(--row); align-content:start;
  }
}
.rd-choices [data-rd-choice] { height:var(--row); min-width:0; }
.rd-choices [data-rd-choice]>button { height:100%; }
.rd-choices [data-rd-choice]>button:focus-visible { outline:2px solid var(--hb-pop); outline-offset:-2px; }
.rd-choices .hb-blank { grid-column:1/-1; }
.rd-groups { gap:.32rem; flex-wrap:wrap; padding:0 0 .6rem; }
.rd-groups small { margin-left:auto; }
.rd-base .rd-origin { color:var(--hb-quiet); font-size:.76rem; }
.rd-base .hb-selected p { font-size:.76rem; line-height:1.55; color:var(--hb-quiet); }
.rd-base .hb-lab-results { display:flex; flex-direction:column; gap:.8rem; }
.rd-base .hb-section { flex-shrink:0; }
.rd-base .rd-import .hb-link { color:var(--hb-pop); background:#18333e; }
.rd-base .rd-import .hb-link:disabled { color:var(--hb-quiet); }
@container guide (max-width:640px) { .rd-base .rd-origin { display:none; } }
`)
}

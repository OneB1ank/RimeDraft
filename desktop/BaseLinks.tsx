import React, { useMemo, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { validGuideCount } from '@shared/guideSamples'
import { hardAugmentConflict } from '@shared/augmentCompatibility'
import { matchesSearchQuery } from '@shared/itemIndex'
import type { AugmentMeta, AugmentRarity, HeroDetailGuide } from '@shared/types'
import { useGuideField } from '../hooks/sleepState'
import { ChoiceWindow } from './ChoiceWindow'
import { CatalogIcon, SampleLabel } from './GuideElements'
import { RARITY_LABEL } from './heroGuideStyles'

type Catalog = Record<string, AugmentMeta>
type BaseGuide = Pick<HeroDetailGuide,'hero'|'samples'|'augments'>
type Props = {guide: BaseGuide; augments: Catalog; onOpen: (id:string)=>void}

const themes: Record<string,string> = {
  haste:'技能急速',crit:'暴击',onhit:'攻击特效',heal:'治疗',shield:'护盾',
  mobility:'机动性',burn:'灼烧',tank:'坦度'
}

// Only use unmodified counts from the national sample panel. Without a
// verified extension we have no joint distribution or stage-specific rate.
export function baseChoices(guide:BaseGuide, catalog:Catalog, selected:string[], tier?:AugmentRarity) {
  const samples=guide.samples
  const dataset=samples?.modeLabel==='常规' ? {patch:samples.patch,mode:'normal'} : undefined
  const held=selected.map(id=>catalog[id])
  const conflict=held.length===2 && held.every(Boolean)
    ? hardAugmentConflict([held[0]],held[1],dataset) : undefined
  const rows:{card:AugmentMeta;games:number;rate:number;theme?:string}[]=[]
  if (conflict || held.some(c=>!c) || held.length>2 || selected.length!==new Set(selected).size)
    return {conflict,rows}
  const eligible=new Set(guide.augments.filter(row=>!row.lowSample && row.verdict!=='TRAP').map(row=>row.augmentId))
  const seen=new Set<string>()
  for (const observation of samples?.augments ?? []) {
    if (!validGuideCount(observation)) continue
    const [id,games,wins]=observation
    const card=catalog[id]
    if (!card || selected.includes(id) || !eligible.has(id) || (tier && tier!==card.rarity) ||
        games<3000 || seen.has(id) || hardAugmentConflict(held,card,dataset)) continue
    seen.add(id)
    const common=card.tags.find(t=>Object.hasOwn(themes,t) && held.some(p=>p.tags.includes(t)))
    rows.push({card,games,rate:wins/games,theme:common ? themes[common] : undefined})
  }
  rows.sort((a,b)=>b.rate-a.rate || b.games-a.games || a.card.id.localeCompare(b.card.id))
  return {conflict,rows:rows.slice(0,3)}
}

export function BaseLinks({guide,augments,onOpen}:Props) {
  const hero=guide.hero
  const [selected,setSelected]=useGuideField<string[]>('selected:'+hero.id,[])
  const [query,setQuery]=useGuideField('filter:'+hero.id,'')
  const [tier,setTier]=useGuideField<AugmentRarity|undefined>('tier:'+hero.id,undefined)
  const [open,setOpen]=useState(false)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const roster=useMemo(()=>Array.from(new Set(guide.augments.map(row=>row.augmentId)
    .concat((guide.samples?.augments ?? []).map(row=>row[0])))).filter(id=>augments[id]),[guide,augments])
  const cards=useMemo(()=>roster.filter(id=>matchesSearchQuery(query,{
    name:augments[id].name,pinyinFull:augments[id].pinyinFull,
    pinyinInitials:augments[id].pinyinInitials,extraKeywords:augments[id].desc
  })),[roster,augments,query])
  const {rows,conflict}=useMemo(()=>baseChoices(guide,augments,selected,tier),[guide,augments,selected,tier])
  const toggle=(id:string)=>{
    setSelected(now=>now.includes(id) ? now.filter(k=>k!==id) : [...now.slice(-1),id])
    setQuery('')
    setOpen(false)
  }
  const load=async()=>{
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const api=window.hexbuddy
      const status=await api.mayhemExtension('status')
      const result=status.available ? await api.mayhemExtension('import') : status
      setMessage(result.message)
    } catch {
      setMessage('导入未完成。请在对局外选择与当前版本和模式相符的已核验 .hbm 文件。')
    } finally { setBusy(false) }
  }
  return <div className="hb-explorer rd-base" data-has-picker="true" data-view="explorer"
      aria-busy={busy} onKeyDown={e=>{if(e.key==='Escape')setOpen(false)}}>
    <div className="hb-lab-nav">
      <small className="rd-origin">国服 · {guide.samples?.patch} {guide.samples?.modeLabel} · {guide.samples?.snapshotAt?.slice(0,10)}</small>
      <button type="button" className="hb-toggle-picker" aria-expanded={open} onClick={()=>setOpen(!open)}>
        <span>{selected.map(id=>augments[id]?.name).join(' + ') || '选择强化'}</span><ChevronDown size={15}/>
      </button>
      <label className="hb-search">
        <Search size={15}/>
        <input type="search" value={query} aria-label="筛选联动强化" placeholder="强化名、拼音或效果"
          onFocus={()=>setOpen(true)} onChange={e=>{setOpen(true);setQuery(e.currentTarget.value)}}/>
      </label>
    </div>
    <div className="hb-lab-grid">
      <div className="hb-source-list" data-open={open}>
        <div className="hb-source-header">
          <b>已选强化 · {selected.length}/2</b>
          <button className="hb-link" type="button" disabled={!selected.length} onClick={()=>setSelected([])}>重置</button>
        </div>
        <div className="hb-selected">
          {selected.map(id=><button type="button" key={id} title={'移除'+augments[id]?.name} onClick={()=>toggle(id)}>
            <CatalogIcon label={augments[id]?.name ?? ''} src={augments[id]?.iconUrl}/><b>{augments[id]?.name}</b><X size={13}/>
          </button>)}
          {!selected.length && <p>选择一至两张，查看兼容的单卡</p>}
        </div>
        <ChoiceWindow cards={cards} filter={query}>
          {id=><button type="button" title={augments[id].name+' · '+augments[id].desc}
            aria-pressed={selected.includes(id)} onClick={()=>toggle(id)}>
            <CatalogIcon label={augments[id].name} src={augments[id].iconUrl}/><b>{augments[id].name}</b>
          </button>}
        </ChoiceWindow>
      </div>
      <div className="hb-lab-results">
        <section className="hb-section hb-next-panel">
          <div className="hb-section-heading">
            <h2>{selected.length===2?'第三张':selected.length?'第二张':hero.name} · 单卡参考</h2>
            <div className="hb-rounds" role="group" aria-label="备选品阶">
              {([undefined,'prismatic','gold','silver'] as const).map(k=>
                <button type="button" key={k??'all'} aria-pressed={tier===k} onClick={()=>setTier(k)}>
                  {k?RARITY_LABEL[k]:'全部'}</button>)}
            </div>
          </div>
          <div className="hb-next-source"><small>国服 · {hero.name}单卡胜率</small>
            <small>至少 3,000 场 · 已排除明确冲突</small></div>
          {rows.map(({card,rate,games,theme})=>
            <div className={'hb-row hb-next-row hb-'+card.rarity} key={card.id}>
              <div className="hb-next-card" title={card.desc}>
                <CatalogIcon label={card.name} src={card.iconUrl}/>
                <div><b>{card.name}</b><small><span>{RARITY_LABEL[card.rarity]}</span>
                  {theme?' · 共同侧重'+theme:' · 单卡观测'}</small></div>
              </div>
              <SampleLabel games={games} rate={rate}/>
              <button type="button" className="hb-link" onClick={()=>selected.length<2?toggle(card.id):onOpen(card.id)}>
                {selected.length<2?'选入':'看效果'}</button>
            </div>)}
          {!rows.length && <p role="status" className="hb-blank">
            {conflict==='ultimate'?'回归基本功会禁用终极技能，与另一张强化冲突。请移除其中一张。':
              conflict==='conversion'?'两张强化的属性转换方向相反。请移除其中一张。':
              '当前条件下暂无满足场次和兼容性要求的单卡。'}
          </p>}
          <p className="hb-hint">按同英雄的单卡胜率排序。共同标签仅说明效果相近，无法推算同时持有的胜率。</p>
        </section>
        <section className="hb-section rd-import">
          <div className="hb-section-heading">
            <h2>双卡、三卡与出装样本</h2>
            <button type="button" className="hb-link" disabled={busy} onClick={()=>void load()}>
              {busy?'正在校验…':'导入本地扩展'}</button>
          </div>
          <p className="hb-hint" role="status">{message ||
            '当前使用基础数据。已有匹配版本的 .hbm 文件时，可在对局外导入，查看组合场次、胜率与装备路线。'}</p>
        </section>
      </div>
    </div>
  </div>
}

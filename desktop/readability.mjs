// Keep the same three anchored badges. Protect decision-critical text on narrow
// screens and replace broken remote art only when a request actually fails.
export function readability({read,write,asset,once}) {
  const root='src/renderer/src/'
  const hud=root+'features/hud/components/'
  write('src/shared/itemText.ts',asset('itemText.ts'))
  write(hud+'missingIcon.ts',asset('missingIcon.ts'))
  const modify=(component,imports,fn)=>{
    const file=hud+component+'.tsx'
    const source=imports==='missingIcon'?'./missingIcon':'@shared/itemText'
    write(file,"import { "+imports+" } from '"+source+"'\n"+fn(read(file)))
  }
  modify('HudFountainItemStrip','missingIcon',s=>s.replaceAll('<img src={','<img onError={missingIcon} src={'))
  modify('HudTopControlBar','missingIcon',s=>once(s,'<img src={nextItem.iconUrl} alt=""',
    '<img onError={missingIcon} src={nextItem.iconUrl} alt={nextItem.name}'))
  modify('HudSimulatorUnderlay','missingIcon',s=>{
    // The simulator uses scaled-down boxes at 720p. Keep the example
    // title readable, including longer names and narrower four-card layouts.
    s=once(s,'Math.max(11, Math.round(17 * box.uiScale))',
      'Math.max(11,Math.min(Math.max(18,Math.round(22*box.uiScale)),Math.floor((box.titleBand.width-24)/Math.max(1,meta.name.length))))')
    s=once(s,'className="font-bold text-[#F0E6D2] truncate"',
      'data-rd-sim-title="" title={meta.name} className="font-semibold leading-tight text-[#F0E6D2] truncate"')
    s=once(s,'src={meta.iconUrl}\n                              alt=""','src={meta.iconUrl} onError={missingIcon}\n                              alt={meta.name}')
    return s.replaceAll(/src=\{(ah|hero)\.avatarUrl\}/g,'src={$1.avatarUrl} onError={missingIcon}')
  })
  modify('HudFountainRoadmap','componentText',s=>{
    s=once(s,"plan.recommendedComponents.map((v) => v.name + ' ' + v.cost).join(' + ')",
      "componentText(plan.recommendedComponents)")
    s=once(s,'<span className="truncate">{advice.formation.label}</span>',
      '<span className="min-w-0 whitespace-normal">{advice.formation.label}</span>')
    s=once(s,'min-w-0 truncate font-bold text-[#5CF2E5]', 'min-w-0 whitespace-normal font-bold text-[#5CF2E5]')
    s=once(s,'      <div\n        data-hud-role="fountain-key-tags"',
      '      {(uniqueTags.length>0 || advice.fountainRationale) && <div\n        data-hud-role="fountain-key-tags"')
    return once(s,'      </div>\n      {(routes.length > 0', '      </div>}\n      {(routes.length > 0')
  })
  modify('SpatialCardBadge','kitText',s=>{
    s=once(s,'  const sampleBadge =',`  const equipmentText=formation && kitText(formation.text,partner)
  const showKit=!!(formation && (detailed || (isBest && formation.games)))
  const conciseReason=ev.situationReasons[0]?.startsWith('基于同英雄单卡平滑统计排序') && statistics
    ? '单卡 '+(statistics.smoothedWinRate*100).toFixed(1)+'% · 英雄 '+
      ((statistics.smoothedWinRate-statistics.deltaFromHero)*100).toFixed(1)+'%'
    : ev.situationReasons[0]
  const sampleBadge =`)
    s=once(s,'ev.secondaryCombo && ev.bandSample && detailed ?', 'detailed && (ev.secondaryCombo || ev.bandSample || showKit) ?')
    // A low standalone rate and a poor relative rank are different things.
    s=once(s,'{ev.comparison && !isTrap && !ev.excluded && (','{ev.comparison && !ev.hasConflict && !ev.excluded && (')
    s=once(s,'{ev.actionDirective}\n            </span>',`{ev.actionDirective === '平稳过渡卡，优先看首选或留刷新'
                ? (isTrap ? ev.isRecommendedPick ? '同屏较优，单卡仍偏弱' : '单卡偏弱，优先考虑首选' : '过渡备选，优先看首选')
                : ev.actionDirective}
            </span>`)
    s=once(s,'              : ev.situationReasons[0]}','              : conciseReason}')
    s=s.replaceAll('>{ev.routePreview.title}</div>',">{ev.routePreview.title.replace(/^若选【.*?】：/, '路线 · ')}</div>")
    s=once(s,'{formation && (detailed || (isBest && !!formation.games)) && (','{showKit && formation && (')
    s=once(s,'<span className="min-w-0 truncate">{formation.text}</span>',
      '<span className="min-w-0 whitespace-normal text-balance leading-[14px]" data-rd-kit="">{equipmentText}</span>')
    s=once(s,'    ? (combo.partial ? \'仅\' : \'\') + size + (ev.comboName && !small ? \'联动\' : \'\')',
      "    ? (combo.partial ? '仅'+size : size + (ev.comboName && !small ? '联动' : ''))")
    s=once(s,'data-hud-role="observed-sample"',`data-hud-role="observed-sample" title={combo?.source ?? 'ARAMKit'}`)
    s=once(s,'{detailed && <span className="text-[11px] text-slate-300">{combo?.source',
      '{detailed && !small && <span className="text-[11px] text-slate-300">{combo?.source')
    s=once(s,'title="补充样本供参考，未叠加到推荐分"',
      'data-hud-role="secondary-sample" title={ev.secondaryCombo.source+" · 补充样本供参考，未叠加到推荐分"}')
    s=once(s,`{ev.secondaryCombo.ids.length === 3 ? '三卡' : '双卡'}参考{' '}
                    {ev.secondaryCombo.source}`,
      `{ev.secondaryCombo.ids.length === 3 ? '三卡' : '双卡'}
                    {ev.secondaryCombo.games < 500 ? ' · 小样本' : '参考 · '+ev.secondaryCombo.source}`)
    s=once(s,"                    {ev.secondaryCombo.games < 500 ? ' 小样本' : ''}\n",'')
    return s
  })
}

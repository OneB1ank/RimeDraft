// Keep the same three anchored badges. Protect decision-critical text on narrow
// screens and replace broken remote art only when a request actually fails.
export function readability({read,write,asset,once,between}) {
  const root='src/renderer/src/'
  const hud=root+'features/hud/components/'
  write('src/shared/itemText.ts',asset('itemText.ts'))
  write(hud+'missingIcon.ts',asset('missingIcon.ts'))
  const modify=(component,imports,fn)=>{
    const file=hud+component+'.tsx'
    const source=imports==='missingIcon'?'./missingIcon':'@shared/itemText'
    write(file,"import { "+imports+" } from '"+source+"'\n"+fn(read(file)))
  }
  write(hud+'BadgeFrame.tsx',asset('BadgeFrame.tsx'))
  const layer=hud+'HudSpatialBadgesLayer.tsx'
  let positioned="import { BadgeFrame, alignSlots } from './BadgeFrame'\n"+read(layer)
  positioned=once(positioned,'import { cardBadgeCssWidth, unrecognizedCardBadgeTop }','import { unrecognizedCardBadgeTop }')
  positioned=between(positioned,'  const badgeBoxes = cardBoxes.map(', '  return (\n    <>',
    '  const badgeBoxes = alignSlots(cardBoxes, gameState, viewportW, offsetX)\n\n')
  positioned=once(positioned,'          {gameState.cardSlots.map((slot) => {',`          {badgeBoxes.length > 0 && <BadgeFrame boxes={badgeBoxes} bottom={badgeAtBottom} userScale={userHudScale}
            viewportW={viewportW} viewportH={viewportH}>
          {gameState.cardSlots.map((slot) => {`)
  positioned=between(positioned,'            const anchorY = badgeAtBottom', '            return (\n              <div\n                key={`aug-badge-', '')
  positioned=between(positioned,'                  top: `\${anchorY}px`','                <SpatialCardBadge',`                  gridArea: '1 / 1 / -1 / 2', width: 'calc(var(--rd-width) + 2 * var(--rd-side, 0px))',
                  position: 'relative', display: 'grid', gridTemplateRows: 'subgrid', gridTemplateColumns: 'minmax(0,1fr)', minWidth: 0,
                  transform: 'translateX(-50%) scale(var(--rd-zoom, 1))',
                  transformOrigin: badgeAtBottom ? 'top center' : 'bottom center'
                }}
              >
`)
  positioned=once(positioned,'          {(gameState.unrecognizedCardSlots || []).map', '          </BadgeFrame>}\n\n          {(gameState.unrecognizedCardSlots || []).map')
  write(layer,positioned)
  const preview=root+'features/settings/components/HudAppearancePreview.tsx'
  let p=between(read(preview),'export const PREVIEW_AUGMENT:', 'export function HudAppearancePreview',
    asset('preview.inc')+'\n')
  p=once(p,'className="w-64 h-10 rounded','data-rd-placeholder="" className="w-full h-10 rounded')
  p=once(p,'实时外观预览（所见即所得）','选卡预览 · 艾希')
  p=once(p,'游戏内海克斯卡片区域','16.24 国服样本 · 大法师')
  p=once(p,"'精简推荐档' : '新手详尽解说档'", "'精简' : '详细'")
  p=once(p,'className="w-[304px] shrink-0','className="w-[304px] max-w-full shrink-0')
  write(preview,p)
  const section=root+'features/settings/sections/HudAppearanceSection.tsx'
  let h=once(read(section),'两档都显示联动搭档、样本和行动建议。详细档还显示来源、分轮、分段和出装路线。',
    '两档都显示单卡平滑胜率、样本量和相对英雄胜率的差值。详细档还可查看分轮、分段和装备建议。')
  h=once(h,'3/7/11/15 级原位胜率差、首选与避坑','在对应卡位显示首选、备选、单卡胜率和组合依据')
  h=once(h,'新手详尽解说','详细')
  h=once(h,'精简推荐档','精简')
  h=once(h,'上下两档均严格避开卡片中央标题识屏区，杜绝自我遮挡',
    '提示框沿卡牌中心排列。上下空间不足时，整行会一起缩小。')
  h=once(h,'保持团战满帧无遮挡，并按个人习惯独立开关选人、三选一与泉水出装模块。',
    '分别设置选人、选卡和泉水出装提示。')
  h=once(h,'对线团战自动隐藏 HUD（高刷满帧模式，推荐开启）','战斗时自动隐藏 HUD')
  write(section,h)
  // MainWorkspace and the transparent HUD are separate lazy roots. The
  // badge styles must work in the settings preview as well as the HUD.
  write(hud+'BadgeFrame.css',`
[data-rd-side-tools] {
  right:4px !important;
}
[data-rd-side-tools] > [data-hud-role="top-capsule"] {
  padding:7px 4px;
}
[data-rd-side-tools] > [data-hud-role="top-capsule"] > div {
  flex-direction:column;
}
/* Status icons and the reroll action must not push a card name sideways. */
[data-rd-state] {
  display:flex;
  flex:0 0 60px;
  flex-direction:column;
  gap:2px;
}
[data-rd-state] > span {
  display:flex;
  justify-content:center;
  align-items:center;
  padding-inline:1px;
  gap:2px;
  white-space:nowrap;
}
[data-rd-state] > span > svg {
  flex:none;
}
[data-rd-name][data-rd-long] {
  font-size:13px;
  line-height:14px;
}
[data-rd-badge-row] [data-hud-density] {
  display:grid;
  grid-template-rows:subgrid;
  grid-template-columns:minmax(0,1fr);
  grid-row:1 / -1;
}
[data-rd-heading] [data-rd-name] {
  overflow-wrap:anywhere;
  word-break:keep-all;
  text-wrap:balance;
}
`)
  const dock=hud+'HudSimulatorDock.tsx'
  let d=once(read(dock),'      data-hud-interactive="1"','      data-hud-interactive="1" data-rd-dock=""')
  d=once(d,'flex flex-col gap-2 max-w-[96vw]','flex flex-col gap-2 w-max max-w-[96vw]')
  d=once(d,'flex items-center gap-2 whitespace-nowrap overflow-x-auto',
    'flex items-center justify-center gap-2 flex-wrap whitespace-nowrap max-[1100px]:gap-1')
  d=once(d,'shrink-0 px-2 py-1 rounded-full','shrink-0 px-2 max-[1100px]:px-1.5 py-1 rounded-full')
  d=once(d,'className="text-[11px] text-[#E2C992] shrink-0">HUD 位置校准',
    'className="text-[11px] text-[#E2C992] shrink-0 max-[1100px]:sr-only">HUD 位置校准')
  write(dock,d)
  modify('HudFountainItemStrip','missingIcon',s=>s.replaceAll('<img src={','<img onError={missingIcon} src={'))
  modify('HudTopControlBar','missingIcon',s=>once(once(s,'style={containerStyle}', 'style={containerStyle} data-rd-offer-tools={blocked ? "" : undefined}'),'<img src={nextItem.iconUrl} alt=""',
    '<img onError={missingIcon} src={nextItem.iconUrl} alt={nextItem.name}'))
  modify('HudSimulatorUnderlay','missingIcon',s=>{
    s=once(s,'                    data-hud-interactive="1"\n                    onMouseEnter={enterInteractive}\n                    onMouseLeave={leaveInteractive}\n                    style={{\n                      left: `${box.cardFrame.x}px`',
      '                    data-hud-interactive="1" data-rd-sim-card={slot.slotIndex}\n                    onMouseEnter={enterInteractive}\n                    onMouseLeave={leaveInteractive}\n                    style={{\n                      left: `${box.cardFrame.x}px`')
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
    s="import './BadgeFrame.css'\n"+s
    s=once(s,'          {!spent && ev.rerollAction', '          <div data-rd-state="">\n          {!spent && ev.rerollAction')
    s=once(s,'ev.statistics && ev.statistics.games > 0 && Number.isFinite(ev.statistics.deltaFromHero)',`ev.statistics && Number.isSafeInteger(ev.statistics.games) && ev.statistics.games > 0 &&
      Number.isFinite(ev.statistics.smoothedWinRate) && ev.statistics.smoothedWinRate >= 0 &&
      ev.statistics.smoothedWinRate <= 1 && Number.isFinite(ev.statistics.deltaFromHero)`)
    s=once(s,'const sample = ev.comboBasis && !detailed ? null', 'const sample = !statistics || (ev.comboBasis && !ev.comboSample && !detailed) ? null')
    s=once(s,'  const sampleBadge = formatSampleTag(statistics)',`  const equipmentText=formation && kitText(formation.text,partner)
  const showKit=!!(formation && (detailed || (isBest && formation.games)))
  const heroBase = statistics ? ((statistics.smoothedWinRate - statistics.deltaFromHero) * 100).toFixed(1) + '%' : ''
  const rateLabel = statistics ? (statistics.smoothedWinRate * 100).toFixed(1) + '%' : ''
  const conciseReason=ev.situationReasons[0]?.startsWith('基于同英雄单卡平滑统计排序') && statistics
    ? '英雄胜率 ' + heroBase + ' · 单卡为平滑估计'
    : ev.situationReasons[0]
  const sampleBadge = formatSampleTag(statistics && ev.lowSampleRelative ? {...statistics, lowSample:true} : statistics)`)
    s=between(s,'        <div className="flex gap-1 items-baseline shrink-0">','          <span\n            data-hud-role="win-rate-delta"',asset('SingleRate.inc'))
    s=between(s,'        {!sample && statistics && (','        {sample && !partner && ev.routeFitTag && (','')
    s=once(s,'text-right tabular-nums font-bold text-[14px]', 'text-right tabular-nums font-bold text-[12px]')
    // A single intrinsic row and identical padding keep the name and rate baselines aligned.
    s=between(s,'w-full rounded-[10px] px-2 ', '\${surfaceClass}', 'w-full min-w-0 flex flex-col rounded-[10px] px-2 py-1 ')
    s=s.replaceAll(' border-2 border-[#0AC8B9]', ' border border-[#0AC8B9] ring-1 ring-inset ring-[#0AC8B9]')
    s=once(s,'<div className="flex items-center justify-between gap-1">','<div data-rd-heading="" className="flex min-h-[23px] items-center justify-between gap-1">')
    s=once(s,'className="truncate text-[12px] leading-4 text-slate-200 border-t border-white/15 pt-0.5"',
      'className="min-w-0 truncate text-[12px] leading-4 text-slate-200 border-t border-white/15 pt-0.5"')
    s=once(s,'      data-hud-density={densityMode}', `      data-hud-density={densityMode}
      style={{paddingInline: 'calc(0.5rem + var(--rd-side, 0px))'}}`)
    s=once(s,'      {detailed && (sample || ev.situationReasons[0] || ev.routePreview) && (',
      '      </div>\n      {detailed && (sample || ev.situationReasons[0] || ev.routePreview) && (')
    // Long names can use two lines. Grow the entire heading row together.
    s=once(s,'            className={`leading-5 font-bold text-[#F8FAFC] truncate ${meta.name.length >= 9 ? \'text-[14px]\' : \'text-[15px]\'}`}',
      `            data-rd-name=""
            data-rd-long={meta.name.length >= 6 || ev.referenceOnly || ev.rerollAction === 'reroll' ? '' : undefined}
            className="min-w-0 font-bold text-[#F8FAFC] text-[15px] leading-5"`)
    s=once(s,'          <span\n            data-rd-name=""','          </div>\n          <span\n            data-rd-name=""')
    // A low standalone rate and a poor relative rank are different things.
    s=once(s,'{ev.comparison && !isTrap && !ev.excluded && (','{ev.comparison && !ev.hasConflict && !ev.excluded && (')
    s=once(s,'{ev.actionDirective}\n            </span>',`{ev.actionDirective === '平稳过渡卡，优先看首选或留刷新'
                ? (isTrap ? ev.isRecommendedPick ? '同屏较优，单卡仍偏弱' : '单卡偏弱，优先考虑首选' : '过渡备选，优先看首选')
                : ev.actionDirective}
            </span>`)
    s=once(s,'              : ev.situationReasons[0]}','              : conciseReason}')
    s=s.replaceAll('>{ev.routePreview.title}</div>',">{ev.routePreview.title.length > 18 ? ev.routePreview.title.replace(/^若选【.*?】：/, '路线 · ') : ev.routePreview.title}</div>")
    s=once(s,'{formation && (detailed || (isBest && !!formation.games)) && (','{showKit && formation && (')
    s=once(s,'<span className="min-w-0 truncate">{formation.text}</span>',
      '<span className="min-w-0 whitespace-normal text-balance leading-[14px]" data-rd-kit="">{equipmentText}</span>')
    s=once(s,'    ? (combo.partial ? \'仅\' : \'\') + size + (ev.comboName && !small ? \'联动\' : \'\')',
      "    ? (combo.partial ? (ev.secondaryCombo?.ids.length===3?'主看双卡':'仅'+size) : size + (ev.comboName && !small ? '联动' : ''))")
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
    s=once(s,'{(feature || ev.actionDirective) && (',`{(feature || (ev.actionDirective &&
          !(detailed && ev.comparison && ev.actionDirective==='平稳过渡卡，优先看首选或留刷新'))) && (`)
    s=between(s,'              <div className="flex gap-2 justify-between tabular-nums">','                {ev.comboSample && ev.roundSample && (',`              <div data-rd-split="" className="flex flex-wrap gap-x-1 justify-between tabular-nums">
                <span>英雄胜率 {heroBase}</span>
`)
    s=once(s,'高分 {signed(ev.bandSample.highLift)} / 娱乐 {signed(ev.bandSample.casualLift)} 点',
      '高分 {signed(ev.bandSample.highLift)} · 娱乐 {signed(ev.bandSample.casualLift)} 点')
    return s
  })
}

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
  positioned=between(positioned,'                  top: `\${anchorY}px`','                <SpatialCardBadge',`                  gridArea: '1 / 1', width: 'calc(var(--rd-width) + 2 * var(--rd-side, 0px))',
                  position: 'relative', minWidth: 0,
                  transform: 'translateX(-50%) scale(var(--rd-zoom, 1))',
                  transformOrigin: badgeAtBottom ? 'top center' : 'bottom center'
                }}
              >
`)
  positioned=once(positioned,'          {(gameState.unrecognizedCardSlots || []).map', '          </BadgeFrame>}\n\n          {(gameState.unrecognizedCardSlots || []).map')
  positioned=once(positioned,'                  ev={ev}',`                  ev={ev}
                  pickedIds={gameState.pendingAugmentConfirmation ? [] : gameState.pickedAugmentIds}
                  augments={augments}`)
  write(layer,positioned)
  const counter=hud+'RerollCounter.tsx'
  const readout=between(read(counter),'  const estimate = advice.estimate','interface Props {',`  // Choices already show their own actions. Keep the shared control to
  // one round label, never a second verdict or a projected score.
  return advice.round ? <span className="shrink-0">第 {advice.round} 轮</span> : null
}

`)
  write(counter,once(readout,
    '<span className="opacity-80">{failed ? \'校正失败\' : `已刷 ${rerolls?.observed ?? 0}`}</span>',
    '{(failed || !!rerolls?.observed) && <span className="opacity-80">{failed ? \'校正失败\' : `已刷 ${rerolls?.observed}`}</span>}'))
  const preview=root+'features/settings/components/HudAppearancePreview.tsx'
  let p=between(read(preview),'export const PREVIEW_AUGMENT:', 'export function HudAppearancePreview',
    asset('preview.inc')+'\n')
  p=once(p,'className="w-64 h-10 rounded','data-rd-placeholder="" className="w-full h-10 rounded')
  p=once(p,'实时外观预览（所见即所得）','选卡预览 · 艾希')
  p=once(p,'游戏内海克斯卡片区域','16.24 国服样本')
  p=once(p,"'精简推荐档' : '新手详尽解说档'", "'精简' : '详细'")
  p=once(p,'className="w-[304px] shrink-0','className="w-[304px] max-w-full shrink-0')
  write(preview,p)
  const section=root+'features/settings/sections/HudAppearanceSection.tsx'
  let h=once(read(section),'两档都显示联动搭档、样本和行动建议。详细档还显示来源、分轮、分段和出装路线。',
    '显示单卡胜率和场次。有可靠搭配时显示一组实测结果，详细模式还会提示相关装备。')
  h=once(h,'3/7/11/15 级原位胜率差、首选与避坑','在对应卡位显示首选、备选、单卡胜率和组合依据')
  h=once(h,'新手详尽解说','详细')
  h=once(h,'精简推荐档','精简')
  h=once(h,'上下两档均严格避开卡片中央标题识屏区，杜绝自我遮挡',
    '提示框贴近各自卡牌，高度随内容变化。')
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
  flex:0 0 48px;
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
  line-height:16px;
}
[data-rd-heading] [data-rd-name] {
  overflow-wrap:anywhere;
  word-break:normal;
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
  modify('HudTopControlBar','missingIcon',s=>{
    s=once(s,'style={containerStyle}', 'style={containerStyle} data-rd-offer-tools={blocked ? "" : undefined}')
    s=once(s,'nextItem && nextStep && showShoppingControls && (',
      'nextItem && nextStep && showShoppingControls && !showShoppingDrawer && (')
    return once(s,'<img src={nextItem.iconUrl} alt=""',
      '<img onError={missingIcon} src={nextItem.iconUrl} alt={nextItem.name}')
  })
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
  modify('HudFountainRoadmap','componentText, goldSummary',s=>{
    s=once(s,'  const credit = plan ?', '  const balance = plan && !advice.goldUnavailable ? goldSummary(plan) : undefined\n  const credit = plan ?')
    s=once(s,"target && advice.goldUnavailable && (",
      "target && (advice.goldUnavailable || (plan && balance === undefined)) && (")
    s=once(s,"plan && !advice.goldUnavailable && plan.targetEffectiveCost > 0",
      "plan && balance && plan.targetEffectiveCost > 0")
    s=once(s,"plan.recommendedComponents.map((v) => v.name + ' ' + v.cost).join(' + ')",
      "componentText(plan.recommendedComponents)")
    s=once(s,"{credit > 0 && '已抵 ' + credit + ' · '}持有 {plan.currentGold} 金",
      "{balance}")
    s=once(s,'min-w-0 truncate font-bold text-[#5CF2E5]', 'min-w-0 whitespace-normal font-bold text-[#5CF2E5]')
    s=once(s,'      <div\n        data-hud-role="fountain-key-tags"',
      '      {(uniqueTags.length>0 || advice.fountainRationale) && <div\n        data-hud-role="fountain-key-tags"')
    return once(s,'      </div>\n      {(routes.length > 0', '      </div>}\n      {(routes.length > 0')
  })
  write(hud+'SpatialCardBadge.tsx',asset('SpatialCardBadge.tsx'))

  // Keep the pinned fixtures. Test the single visible decision, the current
  // hand and the absence of the old score / secondary-sample rows.
  const badges='tests/hudCardBadges.regression.test.tsx'
  const cases=read(badges)
  const start="describe('Tier 1 compact spatial card badges', () => {"
  if (cases.split(start).length !== 2) throw Error('Expected card test fixture')
  write(badges,cases.slice(0,cases.indexOf(start))+asset('badgeCases.inc'))
  const workspace='tests/mayhemWorkspace.test.tsx'
  let tests=once(read(workspace),'        ev={ev}',"        ev={ev} pickedIds={['1373','1068']} augments={seed.augments}")
  tests=between(tests,"  it('fits one primary observation", "  it('keeps reroll gain",asset('mayhemBadgeCases.inc'))
  tests=once(tests,'keeps reroll gain in points and distinguishes in-round support from the all-round fallback',
    'shows the round once without a second pick or a speculative score')
  tests=between(tests,'    const text = flatText(<RerollReadout', "  it('never promotes a waiting hero",`    const text = flatText(<RerollReadout advice={{ ...roll, round:'2' }} />)
    expect(text).toContain('第 2 轮')
    expect(text).not.toMatch(/先刷|大法师|2.35|推荐分|13|%|胜率/)
    expect(flatText(<RerollReadout advice={roll} />)).toBe('')
  })
`)
  tests=once(tests,"    expect(third).toContain('小样本')",
    "    expect(third).not.toMatch(/小样本|87[.]44%|另有三卡|三卡 223/)")
  tests=once(tests,"    expect(flat(render(['1373', '2018'], { ...data, trios: [] }))).toContain('仅有双卡')",`    const pairOnly = flat(render(['1373','2018'],{ ...data,trios:[] }))
    expect(pairOnly).toContain('双卡')
    expect(pairOnly).not.toMatch(/三卡|仅三卡|同时匹配两张|另有/)`)
  tests=between(tests,'    expect(third).toEqual([',"    expect(advise(['2087', '1373']",
    `    expect(third).toEqual([])
    expect(matchingCombos(data,['1373','2087']).some(v=>v.games===223)).toBe(true)
    const enough:typeof data.trios = [[['1373','2018','2087'],1000,.64]]
    expect(advise(['1373','2087'],{...data,trios:enough})).toEqual([
      expect.objectContaining({id:'2018',kind:'trio',games:1000,rate:.64})
    ])
`)
  tests=once(tests,"      kind: 'partial',\n      trioContext: { games: 223 }","      kind: 'partial'")
  tests=once(tests,'prefers established records and keeps small samples in order of support',
    'prefers established records and leaves weak observations in the archive')
  tests=once(tests,"      ['2087', 53036],\n      ['1030', 405],\n      ['2018', 223]",
    "      ['2087', 53036]")
  tests=once(tests,`      '53,036',
      '223',
      '64.25%',
      '87.44%',
      'ARAMKit',
      'ARAMGG',`,`      '53,036',
      '64.25%',
      '查看全部记录',
      'ARAMKit',`)
  tests=once(tests,"    const text = flat(html)\n    for (const term of [\n      '53,036',",`    const text = flat(html)
    expect(text).not.toMatch(/三卡|87[.]44%|223|ARAMGG/)
    expect(text.match(/53,036/g)).toHaveLength(1)
    for (const term of [
      '53,036',`)
  tests=once(tests,"    expect(text).toContain('强化优选')",`    expect(text).not.toMatch(/三卡|87[.]44%|ARAMGG/)
    expect(text).toContain('强化优选')`)
  tests=once(tests,"    expect(route).toContain('残疫')\n    expect(route).toContain('三件')",`    expect(route).not.toContain('残疫')
    expect(route).toContain('第 2 件')
    expect(route).toContain('41.47%')
    const evidence=renderToStaticMarkup(<PurchaseReference choice={data} items={seed.items} />)
    expect(evidence).toContain('三件顺序 · 帝国指令 → 残疫 → 视界专注')`)
  write(workspace,tests)

  const scoring='tests/mayhemScoring.test.ts'
  let evidence=once(read(scoring),
    "    expect(trio.secondaryCombo).toMatchObject({ games: 223, winRate: 0.8744, source: 'ARAMGG' })",
    "    expect(trio.secondaryCombo).toBeUndefined()")
  evidence=between(evidence,'    expect(alone.comboSample?.games).toBe(223)',
    "    expect(evaluate(bundle, ['1373']).comboSample)",`    expect(alone.comboSample).toBeUndefined()
    bundle.mayhem.trios=[]
    const absent=evaluate(bundle,['1373','2018'])
    expect(alone.adjustmentBuckets?.combo).toBe(absent.adjustmentBuckets?.combo)
    expect(alone.rankingScore).toBe(absent.rankingScore)
`)
  evidence=between(evidence,"    expect(evaluate(bundle, ['1373', '2018', '1030']).secondaryCombo)",
    "    bundle.mayhem.pairs[0][2] = 0.31",`    bundle.mayhem.trios[0]=[['1373','2018','2087'],1000,.65]
    expect(evaluate(bundle,['1373','2018']).secondaryCombo).toMatchObject({games:1000,partial:false})
    expect(evaluate(bundle,['1373','2018','1030']).secondaryCombo).toBeUndefined()
`)
  write(scoring,evidence)

  // The DOM now uses one inherited width and zoom. Verify the same live
  // four-slot gap with the actual row footprint rather than parsing a
  // per-card numeric transform that is no longer emitted by the renderer.
  const positionTest='tests/hudSpatialPosition.render.regression.test.tsx'
  let pos="import { alignSlots, rowFootprint } from '../src/renderer/src/features/hud/components/BadgeFrame'\n"+read(positionTest)
  pos=between(pos,'      const edges = badges.map(', '      for (let i = 1; i < edges.length; i++)',`      const live=alignSlots(cardBoxes,gameState,viewportW,offsetX)
      const target=rowFootprint(live,viewportW)
      const width=Math.max(248,target/(cardBoxes[0].uiScale * userHudScale))
      expect(markup).toContain('--rd-width:'+width+'px')
      expect(markup).toContain('align-items:end')
      expect(markup).not.toContain('subgrid')
      const edges=badges.map(([,index,style])=>{
        const left=Number(style.match(/left:([\\d.]+)px/)?.[1])
        expect(left).toBeCloseTo(cardSlots[Number(index)].xRatio*viewportW+offsetX*viewportW/100,5)
        expect(style).toContain('var(--rd-width)')
        expect(style).toContain('scale(var(--rd-zoom, 1))')
        expect(target).toBeGreaterThan(0)
        return {left:left-target/2,right:left+target/2}
      })
`)
  write(positionTest,once(pos,'edges[i - 1].right + 8).toBeLessThanOrEqual(edges[i].left)',
    'edges[i - 1].right + 8).toBeLessThanOrEqual(edges[i].left + 1e-6)'))
}

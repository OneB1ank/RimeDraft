describe('Card decisions in compact and detailed overlays', () => {
  it.each([0.048, -0.012, 0])('keeps one rate across hero deltas of %s', deltaFromHero => {
    const tree = badge({ statistics: { ...PREVIEW_CANDIDATE.statistics!, deltaFromHero } })
    const metric = findTreeElement(tree, node => node.props['data-hud-role'] === 'single-win-rate')
    expect(treeText(metric)).toBe('54.4%')
    expect(metric.props['aria-label']).toBe('国服单卡平滑胜率 54.4%')
    expect(treeText(tree).match(/54\.4%/g)).toHaveLength(1)
    expect(treeText(tree)).not.toMatch(/较英雄|百分点|推荐分|基准|规则|5[26]\.\d分|[+-]\d/)
  })

  it.each([
    { statistics: null },
    { statistics: { ...PREVIEW_CANDIDATE.statistics!, games: 0 } },
    { statistics: { ...PREVIEW_CANDIDATE.statistics!, deltaFromHero: Number.NaN } }
  ])('never fabricates statistics, a second warning, or a leader', overrides => {
    const tree = badge(overrides)
    expect(treeText(tree).match(/无统计/g)).toHaveLength(1)
    expect(treeText(tree)).not.toMatch(/%|NaN|推荐分|首选|参考|场/)
    expect(treeElements(tree).some(node => node.props['data-hud-role'] === 'single-context')).toBe(false)
  })

  it('excludes without placeholders or mutating the model', () => {
    const ev = { ...PREVIEW_CANDIDATE, excluded: true }
    const original = structuredClone(ev)
    const tree = badge(ev)
    expect(treeText(tree)).toContain('已排除')
    expect(treeText(tree)).not.toMatch(/首选|%|—|场|评分/)
    expect(ev).toEqual(original)
  })

  it('gives one action for a reroll instead of recommending equipment for it', () => {
    const tree = badge({
      referenceOnly: true, comboName: '技能暴击联动', rerollAction: 'reroll',
      actionDirective: '拿后补暗影焰',
      statistics: { ...PREVIEW_CANDIDATE.statistics!, games: 180, lowSample: true }
    })
    expect(treeText(tree)).toContain('180场')
    expect(treeText(tree).match(/重随/g)).toHaveLength(1)
    expect(treeText(tree)).not.toMatch(/%|参考|首选|爽局质变|暗影焰|联动/)
    expect(treeElements(tree).filter(node => node.props.title !== undefined)).toHaveLength(0)
  })

  it('does not present a rule as a measured interaction', () => {
    const rule = {comboName: '技能暴击', comboPartnerName: '灵魂虹吸', comboBasis: 'mechanism' as const}
    for (const density of ['compact','detailed'] as const) {
      const compact = treeText(badge(rule, density))
      expect(compact).toContain('单卡 5,200场')
      expect(compact).not.toMatch(/技能暴击|灵魂虹吸|双卡|三卡|推断/)
      const missing = treeText(badge({ ...rule, statistics:null, referenceOnly:true }, density))
      expect(missing.match(/无统计/g)).toHaveLength(1)
      expect(missing).not.toMatch(/小样本参考|仅供机制参考|%/)
    }
    const avoid = SpatialCardBadge({
      meta: PREVIEW_AUGMENT, ev: { ...PREVIEW_CANDIDATE, isRecommendedPick: false },
      isBest: false, isTrap: true, opacityMode: 'glass', densityMode: 'compact'
    }) as React.ReactElement
    expect(treeText(avoid)).toContain('避坑')
    expect(treeText(avoid)).not.toContain('爽局质变')
  })

  it('keeps specific purchases and conflicts without score or filler rows', () => {
    const tree = badge({actionDirective:'拿后补暗影焰', comparison:'领先次选 20.0 分',
      situationReasons:['技能暴击与当前输出路线契合','第二条理由应省略']},'detailed')
    const action = findTreeElement(tree, node => node.props['data-hud-role'] === 'card-feature')
    expect(treeText(action)).toBe('拿后补暗影焰')
    expect(treeText(tree)).not.toMatch(/第二条理由|领先|规则|技能暴击|若选|路线/)
    expect(renderToStaticMarkup(tree)).not.toContain(' title=')
    const conflict = treeText(badge({hasConflict:true,actionDirective:'冲突别选：终极技能互斥'}))
    expect(conflict.match(/互斥/g)).toHaveLength(1)
    expect(conflict).toContain('终极技能')
    expect(conflict).not.toMatch(/首选|冲突别选|避坑/)
  })

  it.each(['平稳过渡卡，优先看首选或留刷新','路线 · AP 技能输出','本英雄高胜率单卡，顺现有出装拿',
    '样本偏少，按英雄机制酌情决定','单卡基础占优 · 领先次选 20.0 分'])('omits boilerplate %s', actionDirective => {
    const tree=badge({actionDirective},'detailed')
    expect(treeText(tree)).not.toContain(actionDirective)
    expect(treeElements(tree).some(node => ['card-feature','card-detail','pick-comparison'].includes(String(node.props['data-hud-role'])))).toBe(false)
  })
})

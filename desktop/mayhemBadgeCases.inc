  it('shows the matched cohort once and leaves split statistics in the guide', () => {
    for (const detailed of [false, true]) {
      const text = badge(card, detailed)
      for (const t of ['大法师', '缩小引擎', '双卡', '64.25%', '53,036场', '61.3%']) expect(text).toContain(t)
      expect(text).not.toMatch(/第 2 轮|高分|娱乐|ARAMKit|单卡观测|较英雄|17\.4|51\.6%|与当前路线/)
      expect(text.match(/缩小引擎/g)).toHaveLength(1)
      expect(text.includes('选后补【魔宗+冰霜之心】')).toBe(detailed)
      const round = badge({...card, comboSample: undefined, comboPartnerName: undefined, comboName: undefined},detailed)
      expect(round).not.toMatch(/第 2 轮|51\.6%|15,000场|搭配|三卡|双卡/)
      expect(badge({...card,hasConflict:true,isRecommendedPick:false},detailed)).not.toContain('64.25%')
      expect(badge({...card,excluded:true},detailed)).not.toContain('64.25%')
    }
  })

  it('rejects small or stale trios and unmeasured claims even in detailed mode', () => {
    for (const [games,winRate] of [[223,.8744],[405,.7753],[999,.78]]) {
      const comboSample = {ids:['1068','1373','2087'],games,winRate,source:'ARAMGG' as const}
      expect(badge({...card,comboSample},true)).not.toMatch(/三卡|小样本|87\.44%|77\.53%|78\.00%/)
      const pair = badge({...card,secondaryCombo:comboSample,comboSample:{...card.comboSample!,partial:true}},true)
      expect(pair).toContain('双卡 · 缩小引擎')
      expect(pair).not.toMatch(/三卡|小样本|87\.44%|77\.53%|78\.00%/)
    }
    const mechanism = badge({...card,comboName:'炼狱无限火链',comboBasis:'mechanism',comboSample:undefined,
      comboPartnerName:'炼狱导管'},true)
    expect(mechanism).toContain('单卡')
    expect(mechanism).not.toMatch(/机制推断|炼狱导管|51.6%|64.25%|三卡|双卡/)
    expect(badge({...card,rerollAction:'reroll'})).not.toContain('首选')
  })

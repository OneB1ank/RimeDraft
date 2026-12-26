// Frozen national, all-ranks sample. These numbers only render the
// appearance preview. They are never used by the live scorer.
export const PREVIEW_AUGMENT: AugmentMeta = {
  id: '2087', name: '大法师', rarity: 'prismatic',
  desc: '施放一个技能会返还另一个随机技能的花费，数额相当于原技能冷却时间。',
  iconUrl: '', tags: ['技能急速'], pinyinFull: 'dafashi', pinyinInitials: 'dfs'
}

const wins = 545675
const games = 889094
const heroRate = 0.43987
const rate = (wins + 300 * heroRate) / (games + 300)
export const PREVIEW_CANDIDATE: SituationalAugmentEval = {
  augmentId: PREVIEW_AUGMENT.id,
  isRecommendedPick: true, hasConflict: false,
  rankingScore: rate * 100, baselineScore: rate * 100, ruleAdjustment: 0,
  verdict: 'S', verdictLabel: '优先考虑', primaryTag: '技能急速',
  statistics: {
    games, wins, observedWinRate: wins / games, smoothedWinRate: rate,
    deltaFromHero: rate - heroRate, lowSample: false
  },
  comparison: '单卡胜率高于艾希平均水平',
  situationReasons: ['艾希胜率 44.0% · 单卡为平滑估计'],
  actionDirective: '路线 · 技能输出与控制'
}

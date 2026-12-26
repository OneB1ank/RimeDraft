// Shared by the isolated build and the read-only local replay tool.
export function connectKernel({read,write,once,between}) {
  const synergy='src/main/data/synergyEngine.ts'
  let guide=read(synergy)
  guide=once(guide,'  const tempStats = rawRows','  const scores = guideScores(bundle, heroId, hero.smoothedWinRate)\n  const tempStats = rawRows')
  guide=once(guide,'.map(([augId, games, wins, lowSampleNum]) => {','.map(([augId, games, wins, lowSampleNum], index) => {')
  guide=between(guide,'      const provisional = bundle.provisionalAugments','      const boundRaw =',
    '      const swr = scores[index * 7 + 5]\n      const delta = scores[index * 7 + 6]\n')
  guide=between(guide,'  for (const [heroId, rows] of Object.entries(bundle.heroAugments)) {','    const [, games, wins] = hit',
    '  for (const [heroId, hit] of reverseHits(bundle.heroAugments, augmentId)) {\n    const hero=bundle.heroes[heroId]\n    if (!hero) continue\n')
  write(synergy,"import { guideScores, reverseHits } from './rustCore'\n"+guide)

  const evidence='src/main/ai/mayhemEvidence.ts'
  let joint=read(evidence)
  joint=between(joint,'// A hero can have','const singleTables','')
  joint=joint.replace('ComboObservation, ','').replace('SeedBundle, SituationalAugmentEval','SeedBundle')
  joint=between(joint,'  type Match = {','  const { ids, source, games, winRate } = sample',
    '  const primary = jointScores(data,id,partners)\n  if (!primary) return\n  const {sample,points,secondary,highlight}=primary\n')
  joint=between(joint,'  const opposed = other','  const warning =',
    "  const extra = secondary ? '；另有' + (secondary.ids.length === 3 ? '三卡' : '双卡') + secondary.games + '场，仅展示' : ''\n")
  joint=once(joint,'secondary: other?.sample,','secondary,')
  write(evidence,"import { jointScores } from '../data/rustCore'\n"+joint)
  return [synergy,evidence]
}

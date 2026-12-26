// Wire new logic into the fixed Plus sources. Fail loudly if a named seam changes.
export function routes({read,write,once,between,asset}) {
  const components='src/renderer/src/components/'
  const hud='src/renderer/src/features/hud/components/'
  write('src/shared/formations.ts',asset('formations.ts'))
  write('src/shared/observationLimits.ts',asset('observationLimits.ts'))
  write('src/main/ai/formationPlan.ts',asset('formationPlan.ts'))
  write(components+'FormationPanel.tsx',asset('FormationPanel.tsx'))
  function edit(file,...changes) {
    let s=read(file)
    for(const change of changes) s=Array.isArray(change)?once(s,...change):change(s)
    write(file,s)
  }
  edit('src/shared/mayhem.ts',
    ['export interface PurchaseChoice {', 'export interface PurchaseChoice {\n  augmentName?: string'])
  edit('src/shared/tacticalTypes.ts',
    ['export interface FountainShoppingPlan {',`export interface FountainShoppingPlan {
  shortfallAfterComponents?: number`],
    ['export interface TacticalAdvice {',`export interface TacticalAdvice {
  formation?: import('./formations').Formation`],
    ['export interface SituationalAugmentEval {',`export interface SituationalAugmentEval {
  formation?: { text:string; detail:string; games?:number; cards?:string[] }`])
  edit('src/shared/hudAdviceProjection.ts',['          purchases: advice.purchaseOptions,',
    '          purchases: advice.purchaseOptions,\n          formation: advice.formation,'])
  edit('src/main/ai/playstyleEngine.ts',
    s=>"import { matchesSpellCore } from './formationPlan'\n"+s,
    ["    skill &&\n    (AD_CASTER_HERO_IDS.has(hero.id)",`    skill && !ultimateSealed && !adConversion && defaultStyle === 'AP' &&
    matchesSpellCore(bundle,state,hero.id)
  ) {
    proposed = 'AP'
    evidence.push('两张已选强化都有同英雄法术路线，也有双卡装备共现记录')
  } else if (
    skill &&
    (AD_CASTER_HERO_IDS.has(hero.id)`])
  // The pinned catalog describes cooldown refunds for 2087, not a bonus
  // proportional to maximum mana. Avoid generating a tank/mana shopping list.
  for (const file of ['augmentItemSynergy','augmentMechanicsIndex'])
    edit('src/main/ai/'+file+'.ts',["'溢流', '大法师', '由心及物'", "'溢流', '由心及物'"])
  edit('src/main/ai/augmentActionDirective.ts',
    ['      ...augmentItemSynergy(bundle, { ...afterState, pickedAugmentIds: [ev.augmentId] }, style)',
     '      ...(ev.formation?.games ? [] : augmentItemSynergy(bundle, { ...afterState, pickedAugmentIds: [ev.augmentId] }, style))'],
    ["  const afterBoundState = state",`  if (ev.formation?.games && ev.routePreview)
    return '路线 · ' + ev.routePreview.title.replace(/^若选【.*?】：/, '')
  const afterBoundState = state`])
  edit('src/main/ai/augmentPairEvidence.ts',
    s=>"import { recommendationSamples } from '@shared/observationLimits'\n"+s,
    ['!(row.games >= 100 && row.wins >= 0 && row.wins <= row.games)',
     '!(row.games >= recommendationSamples.pair && row.wins >= 0 && row.wins <= row.games)'])
  edit('src/main/ai/augmentScoring.ts',
    s=>"import { previewFormation } from './formationPlan'\n"+s,
    ['      comboSample: result.comboSample,',`      formation: preview && !result.hasConflict && !state.selectedArchetypeId &&
          !excluded && candidateIds.length <= 3 && state.pickedAugmentIds.length > 0
        ? previewFormation(bundle,previewState,heroId,preview.style,preview.itemIds,id,eligible)
        : undefined,
      comboSample: result.comboSample,`])
  // A sparse path cannot displace a supported slot for the same item.
  // Apply the display floor BEFORE the per-item deduplication and top three.
  edit('src/main/ai/purchaseEvidence.ts',
    ['!styles[style].includes(kind) || games < 300', '!styles[style].includes(kind) || games < 500'])
  edit('src/main/ai/subItemPlanner.ts',
    ['    gold -= candidate.cost.effectiveCost\n  }\n  return plan',
    `    gold -= candidate.cost.effectiveCost
  }
  if (plan.recommendedComponents.length) {
    // An urgent anti-heal component may consume gold without contributing
    // to the target recipe. Reprice the actual projected inventory.
    const remaining = computeEffectiveItemCost(bundle, targetItemId, inventory)
    plan.shortfallAfterComponents = Math.max(0, remaining.effectiveCost - gold)
  }
  return plan`])
  edit('src/main/ai/dynamicItemPlanner.ts',
    s=>"import { formationPlan } from './formationPlan'\n"+s,
    ['  const previousPlan = new Map(planMap)',`  // A joint set can break a tie among legal cores. It never overrides a
  // locked build, a required item, an urgent counter, or an ordered route.
  const formation = shopping.status !== 'blocked' && !activeArchetype && route.source !== 'manual'
    ? formationPlan(bundle,state,heroId,route.style,eligible) : undefined
  const boost = !urgentCounterIds.length && !requiredIds.length && !observedCore && formation?.supported ? formation : undefined
  const previousPlan = new Map(planMap)`],
    ['...legalPool, ...(observedCore?.order ?? [])','...legalPool, ...(observedCore?.order ?? []), ...(boost?.missing ?? [])'],
    ['    purchase: observedCore,','    purchase: observedCore,\n    formation: boost,'],
    ['      purchaseOptions: undefined,','      purchaseOptions: undefined,\n      formation: undefined,'],
    ['    purchaseOptions: purchaseOptions.length ?',`    formation: formation?.missing.every(id=>dynamicBuildPlan.some(row=>!row.owned && row.itemId===id))
      ? immediateNextItem && !formation.missing.includes(immediateNextItem.itemId)
        ? {...formation,label:formation.label.replace(/补强|共现/,'后续参考')} : formation
      : undefined,
    purchaseOptions: purchaseOptions.length ?`],
    ['    purchaseOptions: purchaseOptions.length ? purchaseOptions : undefined,',
      `    purchaseOptions: purchaseOptions.length ? purchaseOptions.map(row=>
      row.augmentId ? {...row,augmentName:bundle.augments[row.augmentId]?.name} : row) : undefined,`])
  edit('src/main/ai/dynamicItemScorer.ts',
    s=>"import { kitWeight } from './formationPlan'\n"+s,
    ["  purchase?: import('@shared/mayhem').PurchaseChoice",`  purchase?: import('@shared/mayhem').PurchaseChoice
  formation?: import('@shared/formations').Formation`],
    ['            : 0)\n      }\n      const score = weights.hero',
     '            : kitWeight(input.formation,id,planned))\n      }\n      const score = weights.hero'])
  edit('src/main/ai/tacticalEngine.ts',
    ['    purchaseOptions,\n    recommendedShoe,','    formation,\n    purchaseOptions,\n    recommendedShoe,'],
    ['        purchaseOptions: undefined,','        formation: undefined,\n        purchaseOptions: undefined,'],
    ['    purchaseOptions,\n    enemyPurchaseNote:', '    formation,\n    purchaseOptions,\n    enemyPurchaseNote:'])
  write(hud+'FountainEvidence.tsx',asset('FountainEvidence.tsx'))
  edit(hud+'HudFountainRoadmap.tsx',
    ["import type { PurchaseChoice } from '@shared/mayhem'",
      "import { FormationReference, PurchaseReference } from './FountainEvidence'"],
    s=>between(s,'export function PurchaseReference(', 'interface HudFountainRoadmapProps',
      "export { PurchaseReference } from './FountainEvidence'\n\n"),
    ['      {reference && <PurchaseReference choice={reference} items={items} />}',`      {advice.formation && <FormationReference formation={advice.formation} target={target?.itemId} items={items} />}
      {reference && (!advice.formation || !reference.pairIds) && <PurchaseReference choice={reference} items={items} />}`])
  edit(components+'MayhemExplorer.tsx',
    s=>"import { FormationPanel } from './FormationPanel'\n"+s,
    ['              <section className="hb-section">\n                <div className="hb-section-heading">\n                  <div>\n                    <h2>实测组合</h2>',`              <FormationPanel data={data} selected={selected} augments={augments} items={items} />
              <section className="hb-section">
                <div className="hb-section-heading">
                  <div>
                    <h2>实测组合</h2>`],
    s=>between(s,'                {selected.length === 2 &&\n                  data.resg?.equipment','                {!combos.length && (',''))
  edit('src/renderer/src/theme/explorer.css',s=>s+`
.rd-formation summary,.rd-evidence summary { width:fit-content; font-size:.78rem; padding:.44rem 0; color:var(--hb-pop); cursor:pointer; }
`)
  edit('src/renderer/src/features/settings/sections/MayhemPackageCard.tsx',
    ['ARAMKit {source.kitDate} · ARAMGG {source.trioDate}',`ARAMKit 基础 {source.kitDate}
            {source.pairDate && ' · 双卡更新 ' + source.pairDate}
            {' · ARAMGG 三卡 ' + source.trioDate}`],
    ["' · ResG ' + source.resgDate","' · ResG ' + (source.linkVersion?'装备联动 ':'') + source.resgDate"])
  write(components+'nextAugments.ts',asset('nextAugments.ts'))
  write(components+'CardEvidence.tsx',asset('CardEvidence.tsx'))
  write(components+'NextAugmentPanel.tsx',asset('NextAugmentPanel.tsx'))
  edit('src/renderer/src/theme/explorer.css',s=>s+`
.rd-evidence { padding:.4rem .85rem .62rem; margin:.1rem 0 .4rem; background:#0b1622; border-inline-start:2px solid #4bc9bc; }
.rd-evidence p { font-size:.74rem; color:#a3bbcd; line-height:1.55; padding-top:.35rem; }
.rd-evidence-row { display:grid; grid-template-columns:minmax(5rem,1fr) minmax(5rem,auto) auto; align-items:center; gap:.72rem; padding:.28rem 0; color:#dae8f1; font-size:.79rem; }
.rd-evidence-row>b { color:#8ce9dd; }
.rd-evidence-row[data-rd-primary] { border-bottom:1px solid #203344; }
.rd-evidence-row:not([data-rd-primary]) .hb-ratio strong { color:#dae8f1; }
.rd-evidence-row>small { color:#a3bbcd; }
.rd-evidence-row .hb-ratio strong { font-size:.88rem; }
@media (max-width:1080px) {
  .rd-evidence-row { grid-template-columns:1fr auto; gap:0 .4rem; }
  .rd-evidence-row>small { grid-column:1; }
  .rd-evidence-row .hb-ratio { grid-column:2; grid-row:1/3; }
}
`)
}

// Wire new logic into the fixed Plus sources. Fail loudly if a named seam changes.
export function routes({read,write,once,between,asset}) {
  const components='src/renderer/src/components/'
  const hud='src/renderer/src/features/hud/components/'
  write('src/shared/formations.ts',asset('formations.ts'))
  write('src/main/ai/formationPlan.ts',asset('formationPlan.ts'))
  write(components+'FormationPanel.tsx',asset('FormationPanel.tsx'))
  function edit(file,...changes) {
    let s=read(file)
    for(const change of changes) s=Array.isArray(change)?once(s,...change):change(s)
    write(file,s)
  }
  edit('src/shared/tacticalTypes.ts',
    ['export interface TacticalAdvice {',`export interface TacticalAdvice {
  formation?: import('./formations').Formation`],
    ['export interface SituationalAugmentEval {',`export interface SituationalAugmentEval {
  formation?: { text:string; detail:string; games?:number }`])
  edit('src/shared/hudAdviceProjection.ts',['          purchases: advice.purchaseOptions,',
    '          purchases: advice.purchaseOptions,\n          formation: advice.formation,'])
  edit('src/main/ai/augmentScoring.ts',
    s=>"import { previewFormation } from './formationPlan'\n"+s,
    ['      comboSample: result.comboSample,',`      formation: preview && !result.hasConflict && !state.selectedArchetypeId &&
          !excluded && candidateIds.length <= 3 && state.pickedAugmentIds.length > 0
        ? previewFormation(bundle,previewState,heroId,preview.style,preview.itemIds,id,eligible)
        : undefined,
      comboSample: result.comboSample,`])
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
      ? formation : undefined,
    purchaseOptions: purchaseOptions.length ?`])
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
  edit(hud+'SpatialCardBadge.tsx',
    ['  const sampleBadge = formatSampleTag(statistics)',`  const formation = !ev.hasConflict && !ev.excluded && !isTrap && !ev.referenceOnly ? ev.formation : undefined
  const sampleBadge = formatSampleTag(statistics)`],
    ['      {detailed && (sample || ev.situationReasons[0] || ev.routePreview) && (',`      {formation && (detailed || (isBest && !!formation.games)) && (
        <div data-hud-role="formation" title={formation.detail}
          className="flex min-w-0 items-center justify-between gap-1 text-[11px] leading-4 text-sky-200">
          <span className="min-w-0 truncate">{formation.text}</span>
          {formation.games && <span className="shrink-0 tabular-nums">{measuredGames(formation.games)}</span>}
        </div>
      )}
      {detailed && (sample || ev.situationReasons[0] || ev.routePreview) && (`],
    ['{ev.routePreview && !ev.actionDirective', '{!formation && ev.routePreview && !ev.actionDirective'],
    ['{ev.routePreview && !ev.hasConflict && (','{!formation && ev.routePreview && !ev.hasConflict && ('])
  edit(hud+'HudFountainRoadmap.tsx',
    ['      {reference && <PurchaseReference choice={reference} items={items} />}',`      {advice.formation && (
        <div data-hud-role="equipment-formation" title={advice.formation.detail}
          className="flex min-w-0 items-center justify-between gap-2 text-xs leading-4 text-sky-200">
          <span className="truncate">{advice.formation.label}</span>
          <span className="shrink-0 text-[11px] text-slate-300 tabular-nums">ResG · {advice.formation.games.toLocaleString('zh-CN')} 场</span>
        </div>
      )}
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
.rd-formation .rd-kit-label { color:#b6d1dd; font-size:.79rem; margin:.75rem 0 .15rem; }
.rd-formation summary { width:fit-content; font-size:.78rem; padding:.44rem 0; color:var(--hb-pop); cursor:pointer; }
.rd-formation .hb-hint { font-size:.76rem; padding-top:.35rem; }
.rd-formation [data-rd-trio] small:first-child { color:#e2c992; }
`)
  edit(components+'nextAugments.ts',
    ['  resg?: boolean','  recent?: boolean\n  resg?: boolean'],
    ['data.resg?.singles ?? []].map(', 'data.resg?.singles ?? [], data.recentPairSingles ?? []].map('],
    ['supported[trio ? 1 : row.resg ? 2 : 0]','supported[trio ? 1 : row.resg ? 2 : row.recent ? 3 : 0]'],
    ['for (const [ids, games, rate] of rows) {','for (const [index,[ids, games, rate]] of rows.entries()) {'],
    ['consider({ id: missing[0], kind, games, rate, partner, resg })',`consider({ id: missing[0], kind, games, rate, partner, resg,
        ...(rows===data.pairs && index<(data.recentPairCount ?? 0) ? {recent:true}: {}) })`])
  edit(components+'NextAugmentPanel.tsx',
    ["'优先可靠三卡，再看场次'","'不同来源按场次排序'"])
}

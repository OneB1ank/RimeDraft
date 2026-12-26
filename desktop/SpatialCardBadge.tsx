import React from 'react'
import { Crown } from 'lucide-react'
import type { AugmentMeta, HudDensityMode, OverlayOpacityMode, SituationalAugmentEval } from '@shared/types'
import { kitText } from '@shared/itemText'
import { recommendationSamples } from '@shared/observationLimits'
import './BadgeFrame.css'

interface SpatialCardBadgeProps {
  meta: AugmentMeta
  ev: SituationalAugmentEval
  isBest: boolean
  isTrap: boolean
  opacityMode: OverlayOpacityMode
  densityMode: HudDensityMode
  pickedIds?: readonly string[]
  augments?: Record<string, AugmentMeta>
  spent?: boolean
  budgetUnknown?: boolean
}

type Sample = NonNullable<SituationalAugmentEval['comboSample']>

const { pair: observedMin, trio: trioMin } = recommendationSamples
const validRate = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1
const gameCount = (n: number) => n.toLocaleString('zh-CN') + '场'

// Look up names from the current hand. A stale display label, the offer size
// or a round number cannot turn an unrelated pair into a measured triple.
function matchingSample(ev: SituationalAugmentEval, picked: readonly string[], detailed: boolean) {
  function matches(row: Sample | undefined): row is Sample {
    if (!row || !Number.isSafeInteger(row.games) || row.games < observedMin || !validRate(row.winRate)) return false
    const { ids, source } = row
    if (!ids.includes(ev.augmentId) || new Set(ids).size !== ids.length ||
        !ids.every(id => id === ev.augmentId || picked.includes(id))) return false
    if (ids.length === 3) return source === 'ARAMGG' && picked.length === 2 && !row.partial && row.games >= trioMin
    return ids.length === 2 && (source === 'ARAMKit' || source === 'ResG')
  }
  // A high-volume exact match is useful in detailed mode, even when the
  // more common pair drove ranking. Display at most one cohort, never sum.
  const extra = ev.secondaryCombo
  if (detailed && extra?.ids.length === 3 && matches(extra)) return extra
  if (matches(ev.comboSample)) return ev.comboSample
  if (extra?.ids.length === 2 && matches(extra)) return extra
}

function decisionText(ev: SituationalAugmentEval, detailed: boolean) {
  const action = ev.actionDirective?.trim()
  if (!action) return
  if (ev.hasConflict) {
    if (action === '冲突别选：终极技能互斥') return '封印终极技能，无法触发'
    if (action === '冲突别选：属性互逆转换') return '物理与魔法转换方向相反'
    return
  }
  if (action.startsWith('慎选：')) return action.slice(3)
  if (/^(?:配已有【|拿后(?:合成|凑齐|必出|直奔))/.test(action)) return action
  if (detailed && /^(?:选后补【|拿后(?:首件优先【|补|转【)|针对敌方|防敌方|补足团队开团能力|补全队伍前排)/.test(action))
    return action
}

export const SpatialCardBadge: React.FC<SpatialCardBadgeProps> = ({
  meta, ev, isBest, isTrap, opacityMode, densityMode, pickedIds = [], augments,
  spent = false, budgetUnknown = false
}) => {
  const single = ev.statistics
  const stats = !ev.excluded && single && Number.isSafeInteger(single.games) && single.games > 0 &&
    validRate(single.smoothedWinRate) && Number.isFinite(single.deltaFromHero) ? single : null
  const limited = !!stats && (ev.referenceOnly || stats.games < 200)
  // A spent slot contains the new choice. It is still selectable, but
  // cannot be rerolled again. Never suppress a replacement's evidence.
  const reroll = !ev.excluded && !spent && ev.rerollAction === 'reroll'
  isBest = !!(isBest && ev.isRecommendedPick && stats && !limited && !ev.hasConflict && !reroll)
  isTrap = !isBest && !ev.excluded && (ev.hasConflict || (isTrap && !reroll))
  const surfaceClass =
    opacityMode === 'clear'
      ? isBest
        ? 'bg-[#05151E]/72 border border-[#0AC8B9] ring-1 ring-inset ring-[#0AC8B9]'
        : isTrap
          ? 'bg-[#1D0810]/72 border border-rose-500/80'
          : 'bg-[#080E18]/68 border border-[#C8AA6E]/55'
      : opacityMode === 'glass'
        ? isBest
          ? 'bg-[#072230]/86 border border-[#0AC8B9] ring-1 ring-inset ring-[#0AC8B9] shadow-[0_0_16px_rgba(10,200,185,0.28)]'
          : isTrap
            ? 'bg-[#240B15]/88 border border-rose-500/75'
            : 'bg-[#0A111E]/86 border border-[#C8AA6E]/50'
        : isBest
          ? 'bg-[#072230]/96 border border-[#0AC8B9] ring-1 ring-inset ring-[#0AC8B9] shadow-[0_0_20px_rgba(10,200,185,0.34)]'
          : isTrap
            ? 'bg-[#240B15]/96 border border-rose-500/75'
            : 'bg-[#0A111E]/96 border border-[#C8AA6E]/50'

  const detailed = densityMode === 'detailed'
  const eligible = !!stats && !limited && !ev.hasConflict && !ev.excluded
  const validHand = eligible && meta.id === ev.augmentId && augments && pickedIds.length > 0 &&
    !pickedIds.includes(ev.augmentId) && new Set(pickedIds).size === pickedIds.length &&
    pickedIds.every(id => augments[id]?.id === id && !!augments[id].name.trim())
  const sample = validHand ? matchingSample(ev, pickedIds, detailed) : undefined
  const partnerId = sample?.ids.length === 2 ? sample.ids.find(id => id !== ev.augmentId) : undefined
  const partner = partnerId && augments?.[partnerId].name
  const warning = ev.hasConflict || ev.actionDirective?.startsWith('慎选：')
  const act = !ev.excluded && (warning || (eligible && !isTrap && !reroll))
    ? decisionText(ev, detailed) : undefined
  const kit = ev.formation
  const kitPartner = kit?.cards?.find(id => id !== ev.augmentId)
  const equipment = validHand && !isTrap && !reroll && !act && (detailed || isBest) &&
    kit?.games && Number.isSafeInteger(kit.games) && kit.games >= observedMin &&
    kit.cards?.length === 2 && kit.cards.includes(ev.augmentId) && kitPartner && pickedIds.includes(kitPartner)
    ? kitText(kit.text, partnerId === kitPartner ? partner : undefined)
    : undefined

  const label = ev.excluded ? '已排除' : ev.hasConflict ? '互斥'
    : reroll ? (budgetUnknown ? '有余再刷' : '重随') : !stats ? '无统计'
    : limited ? '样本少' : isBest ? '首选' : isTrap ? '避坑' : '备选'
  const chip = isBest ? 'bg-[#0AC8B9] text-[#041317] [text-shadow:none]'
    : isTrap ? 'bg-rose-500 text-white'
    : reroll || limited ? 'bg-amber-300/15 text-amber-200' : 'bg-white/15 text-slate-100'
  const rate = stats && !limited ? (stats.smoothedWinRate * 100).toFixed(1) + '%' : undefined
  const warnCount = stats && !limited && (stats.lowSample || ev.lowSampleRelative)
  return (
    <div data-hud-density={densityMode}
      style={{ paddingInline: 'calc(0.625rem + var(--rd-side, 0px))' }}
      className={'w-full min-w-0 flex flex-col gap-1 rounded-[10px] py-2 tabular-nums ' + surfaceClass}>
      <div data-rd-heading="" className="flex items-center gap-1.5 min-w-0">
        <div data-rd-state="">
          <span className={'rounded py-0.5 font-bold text-[12px] leading-[18px] ' + chip}>
            {isBest && <Crown aria-hidden className="size-3.5" />}{label}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div data-rd-name="" data-rd-long={meta.name.length >= 7 ? '' : undefined}
            className="text-[16px] font-bold text-slate-50 leading-5">{meta.name}</div>
          {stats && <div data-hud-role="single-context"
            className={'text-[12px] leading-4 ' + (limited || warnCount ? 'text-amber-200' : 'text-slate-300')}>
            {limited ? '' : warnCount ? '单卡仅 ' : '单卡 '}
            <span data-hud-role="single-games">{gameCount(stats.games)}</span>
          </div>}
        </div>
        {rate && <b data-rd-rate="" data-hud-role="single-win-rate"
          aria-label={'国服单卡平滑胜率 ' + rate}
          className={'shrink-0 text-[20px] leading-6 font-extrabold ' + (isBest ? 'text-[#68F1E2]' : 'text-slate-50')}>
          {rate}
        </b>}
      </div>
      {sample && (
        <div data-hud-role="observed-sample" title={sample.source}
          className="flex items-center gap-1.5 min-w-0 border-t border-white/15 pt-1 text-[13px] leading-[18px]">
          <span data-hud-role="combo-partners" className="min-w-0 text-slate-100 font-semibold [overflow-wrap:anywhere]">
            {sample.ids.length === 3 ? '选后三卡' : '双卡 · ' + partner}
          </span>
          <span className="shrink-0 ml-auto text-[12px] text-slate-300">{gameCount(sample.games)}</span>
          <b className="shrink-0 text-slate-50 text-[14px]">{(sample.winRate * 100).toFixed(2)}%</b>
        </div>
      )}
      {act && (
        <div data-hud-role="card-feature" className={'text-[13px] leading-[18px] [overflow-wrap:anywhere] ' +
          (warning ? 'text-rose-200' : 'text-sky-200')}>{act}</div>
      )}
      {equipment && kit?.games && (
        <div data-hud-role="formation" title={kit.detail}
          className="flex items-center gap-1.5 min-w-0 text-[12px] leading-[17px]">
          <span data-rd-kit="" className="min-w-0 text-sky-200 [overflow-wrap:anywhere]">{equipment}</span>
          <span className="ml-auto shrink-0 text-slate-300">{gameCount(kit.games)}</span>
        </div>
      )}
    </div>
  )
}

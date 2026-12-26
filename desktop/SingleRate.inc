        {statistics && !ev.excluded && (
          <div data-rd-rate="" className="flex items-baseline shrink-0 gap-1 tabular-nums">
            <span className="text-[11px] text-slate-300">单卡</span>
            <b data-hud-role="single-win-rate" aria-label={'国服单卡平滑胜率 ' + rateLabel}
              className="text-[16px] leading-5 font-extrabold text-slate-50">{rateLabel}</b>
          </div>
        )}
      </div>
      <div className="min-w-0">
      <div data-hud-role="single-context" className="flex h-[18px] justify-between items-center gap-1 text-[11px] tabular-nums leading-4">
        {statistics && !ev.excluded && (
          <span data-hud-role="single-games" className={statistics.lowSample || ev.lowSampleRelative ? 'text-amber-200' : 'text-slate-300'}>
            {ev.comboBasis==='mechanism' ? '单卡 ' : '国服 '}{sampleBadge.text}
          </span>
        )}
        <div className="flex gap-1 items-baseline shrink-0 ml-auto">
          {statistics && !ev.excluded && <span className="text-slate-300">较英雄</span>}

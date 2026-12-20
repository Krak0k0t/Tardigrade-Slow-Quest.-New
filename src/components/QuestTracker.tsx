import React, { useMemo } from 'react';
import { ArrowRight, Check, Circle, Compass, Navigation2 } from 'lucide-react';
import {
  buildObjectiveChecklist,
  formatRelativeDirection,
  getGuideStepAdvice,
} from '../game/gameLogic';
import { GameSaveState, GuideMode } from '../game/types';
import { TranslationKeys } from '../i18n/translations';

interface QuestTrackerProps {
  t: TranslationKeys;
  saveState: GameSaveState;
  guideMode: GuideMode;
  fallbackSummary: string;
  compact?: boolean;
  targetDistance?: number | null;
  targetBearingRad?: number | null;
  isRu?: boolean;
  onToggleGuideMode?: () => void;
}

const QuestTrackerInner: React.FC<QuestTrackerProps> = ({
  t,
  saveState,
  guideMode,
  fallbackSummary,
  compact = false,
  targetDistance,
  targetBearingRad,
  isRu = false,
  onToggleGuideMode,
}) => {
  const items = useMemo(
    () => buildObjectiveChecklist(saveState),
    [saveState.chapter, saveState.puzzles]
  );

  let firstPendingIdx = -1;
  for (let i = 0; i < items.length; i++) {
    if (!items[i].done) {
      firstPendingIdx = i;
      break;
    }
  }
  const activeIdx = firstPendingIdx === -1 ? items.length - 1 : firstPendingIdx;
  const activeItem = items[activeIdx];
  const isGuideEnabled = guideMode !== 'off';

  const advice = useMemo(
    () =>
      isGuideEnabled && activeItem
        ? getGuideStepAdvice(saveState.chapter, activeItem.id, isRu)
        : null,
    [isGuideEnabled, activeItem, saveState.chapter, isRu]
  );

  const directionLabel = formatRelativeDirection(targetBearingRad, isRu);
  const bearingDeg =
    typeof targetBearingRad === 'number' && Number.isFinite(targetBearingRad)
      ? Math.round((targetBearingRad * 180) / Math.PI)
      : null;
  const navArrowStyle = useMemo<React.CSSProperties | undefined>(
    () => (bearingDeg !== null ? { transform: `rotate(${bearingDeg}deg)` } : undefined),
    [bearingDeg]
  );

  return (
    <div className={compact ? 'space-y-1.5' : 'mt-2 space-y-1.5'}>
      {onToggleGuideMode && (
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#c2a35a]/20">
          <span className="text-[10px] font-medium text-emerald-200/75 truncate">
            {isGuideEnabled ? t.guideOnBadge : t.guideOffBadge}
          </span>
          <button
            type="button"
            data-testid="quest-guide-toggle"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleGuideMode();
            }}
            aria-pressed={isGuideEnabled}
            aria-label={isGuideEnabled ? t.guideOnBadge : t.guideOffBadge}
            title={isGuideEnabled ? t.guideOnBadge : t.guideOffBadge}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer shrink-0 ${
              isGuideEnabled
                ? 'bg-cyan-400/20 border border-cyan-300/45 text-cyan-100 hover:bg-cyan-400/30'
                : 'bg-black/45 border border-[#c2a35a]/30 text-emerald-100/70 hover:text-white'
            }`}
          >
            <Compass className="w-3 h-3 shrink-0" />
            <span>{isGuideEnabled ? t.guideOff : t.guideFull}</span>
          </button>
        </div>
      )}

      {!isGuideEnabled ? (
        <p
          data-testid="quest-objective-text"
          className="text-[11px] text-emerald-100/90 leading-snug drop-shadow-md world-text-shadow"
        >
          {fallbackSummary}
        </p>
      ) : (
        <>
          <ul data-testid="quest-tracker" className="space-y-1">
            {items.map((item, idx) => {
              const isActive = idx === activeIdx;
              const isExitStep = item.kind === 'exit';
              const isExitLit = isExitStep && item.current > 0;
              const label = t[item.labelKey as keyof TranslationKeys] ?? item.labelKey;

              return (
                <li
                  key={item.id}
                  data-testid={`quest-step-${item.id}`}
                  data-step-state={item.done ? 'done' : isActive ? 'active' : 'pending'}
                  className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] leading-snug transition-colors ${
                    item.done
                      ? 'text-emerald-200/60 line-through'
                      : isActive
                        ? isExitLit
                          ? 'border border-amber-300/50 bg-amber-400/12 text-amber-100 font-semibold'
                          : 'border border-cyan-300/45 bg-cyan-400/12 text-white font-semibold'
                        : 'text-emerald-100/60'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {item.done ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    ) : isActive ? (
                      isExitLit ? (
                        <ArrowRight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      ) : (
                        <Compass className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      )
                    ) : (
                      <Circle className="w-2.5 h-2.5 text-emerald-200/35 mx-0.5 shrink-0" />
                    )}
                    <span className="truncate">{label}</span>
                  </span>

                  <span className="font-mono-num text-[10px] shrink-0 text-right">
                    {item.total > 1 ? (
                      <span className={item.done ? 'text-emerald-300/75' : 'text-cyan-200'}>
                        {item.current}/{item.total}
                      </span>
                    ) : isActive && typeof targetDistance === 'number' && targetDistance > 2 ? (
                      <span className={isExitLit ? 'text-amber-200' : 'text-cyan-200/90'}>
                        {targetDistance}m
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>

          {advice && (
            <div
              data-testid="quest-guide-advice"
              className="rounded-lg border border-cyan-300/25 bg-[#051815]/75 px-2.5 py-1.5 text-[10.5px] leading-snug space-y-1"
            >
              <div className="text-emerald-50/95">
                <span className="font-semibold text-cyan-200">{t.guideWhatLabel}: </span>
                <span>{advice.whatToDo}</span>
              </div>
              <div className="text-emerald-100/85 flex items-start gap-1">
                {navArrowStyle && (
                  <Navigation2
                    className="w-3 h-3 text-cyan-300 shrink-0 mt-0.5 transition-transform duration-150"
                    style={navArrowStyle}
                  />
                )}
                <span>
                  <span className="font-semibold text-amber-200/95">{t.guideWhereLabel}: </span>
                  {directionLabel && typeof targetDistance === 'number' && targetDistance > 1 ? (
                    <span className="font-mono-num text-cyan-200 font-semibold">
                      {directionLabel} · {targetDistance}m —{' '}
                    </span>
                  ) : null}
                  <span>{advice.whereToGo}</span>
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const QuestTracker = React.memo(QuestTrackerInner, (prev, next) => {
  return (
    prev.t === next.t &&
    prev.guideMode === next.guideMode &&
    prev.compact === next.compact &&
    prev.targetDistance === next.targetDistance &&
    prev.targetBearingRad === next.targetBearingRad &&
    prev.isRu === next.isRu &&
    prev.onToggleGuideMode === next.onToggleGuideMode &&
    prev.fallbackSummary === next.fallbackSummary &&
    prev.saveState.chapter === next.saveState.chapter &&
    prev.saveState.puzzles === next.saveState.puzzles
  );
});

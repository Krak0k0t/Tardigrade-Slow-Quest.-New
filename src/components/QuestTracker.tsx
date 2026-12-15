import React, { useMemo } from 'react';
import { ArrowRight, Check, Circle } from 'lucide-react';
import { buildObjectiveChecklist } from '../game/gameLogic';
import { GameSaveState, GuideMode } from '../game/types';
import { TranslationKeys } from '../i18n/translations';

interface QuestTrackerProps {
  t: TranslationKeys;
  saveState: GameSaveState;
  guideMode: GuideMode;
  fallbackSummary: string;
  compact?: boolean;
  targetDistance?: number | null;
}

const QuestTrackerInner: React.FC<QuestTrackerProps> = ({
  t,
  saveState,
  guideMode,
  fallbackSummary,
  compact = false,
  targetDistance,
}) => {
  const items = useMemo(
    () => buildObjectiveChecklist(saveState),
    [saveState.chapter, saveState.puzzles]
  );

  if (guideMode === 'off') {
    return (
      <p
        data-testid="quest-objective-text"
        className="text-[11px] mt-2 text-emerald-100/90 leading-snug drop-shadow-md world-text-shadow"
      >
        {fallbackSummary}
      </p>
    );
  }

  let firstPendingIdx = -1;
  for (let i = 0; i < items.length; i++) {
    if (!items[i].done) {
      firstPendingIdx = i;
      break;
    }
  }
  const activeIdx = firstPendingIdx === -1 ? items.length - 1 : firstPendingIdx;

  return (
    <ul
      data-testid="quest-tracker"
      className={compact ? 'space-y-1' : 'mt-2.5 space-y-1'}
    >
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
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.9)] mx-0.5 shrink-0"
                  />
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
  );
};

export const QuestTracker = React.memo(QuestTrackerInner, (prev, next) => {
  return (
    prev.t === next.t &&
    prev.guideMode === next.guideMode &&
    prev.compact === next.compact &&
    prev.targetDistance === next.targetDistance &&
    prev.fallbackSummary === next.fallbackSummary &&
    prev.saveState.chapter === next.saveState.chapter &&
    prev.saveState.puzzles === next.saveState.puzzles
  );
});

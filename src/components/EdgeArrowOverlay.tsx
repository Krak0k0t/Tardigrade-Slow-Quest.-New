import React from 'react';
import { Navigation2 } from 'lucide-react';
import { EdgeArrow, InteractableKind } from '../game/types';

interface EdgeArrowOverlayProps {
  edgeArrow?: EdgeArrow | null;
  targetDistance?: number | null;
  targetKind?: InteractableKind | null;
}

const EdgeArrowOverlayInner: React.FC<EdgeArrowOverlayProps> = ({
  edgeArrow,
  targetDistance,
  targetKind,
}) => {
  if (!edgeArrow || !edgeArrow.visible) return null;

  const isExit = targetKind === 'exit';
  const leftPct = (edgeArrow.x * 0.5 + 0.5) * 100;
  const topPct = (-edgeArrow.y * 0.5 + 0.5) * 100;

  return (
    <div
      data-testid="guide-edge-arrow"
      aria-hidden="true"
      style={{
        transform: `translate3d(clamp(2.5rem, ${leftPct.toFixed(1)}vw, calc(100vw - 2.5rem)), clamp(4.5rem, ${topPct.toFixed(1)}vh, calc(100vh - 5.5rem)), 0) translate(-50%, -50%)`,
      }}
      className="fixed left-0 top-0 z-30 pointer-events-none flex flex-col items-center gap-0.5 transition-transform duration-100 will-change-transform"
    >
      <div
        className={`w-9 h-9 rounded-full flex items-center justify-center border shadow-lg backdrop-blur-sm ${
          isExit
            ? 'bg-amber-950/80 border-amber-300/75 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
            : 'bg-[#06181c]/80 border-cyan-300/70 text-cyan-200 shadow-[0_0_14px_rgba(103,232,249,0.4)]'
        }`}
      >
        <Navigation2
          className="w-4 h-4 fill-current"
          style={{
            transform: `rotate(${(edgeArrow.angleRad + Math.PI / 2).toFixed(3)}rad)`,
          }}
        />
      </div>
      {typeof targetDistance === 'number' && targetDistance > 0 && (
        <span
          className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/75 border ${
            isExit
              ? 'border-amber-300/50 text-amber-200'
              : 'border-cyan-300/45 text-cyan-100'
          }`}
        >
          {targetDistance}m
        </span>
      )}
    </div>
  );
};

export const EdgeArrowOverlay = React.memo(EdgeArrowOverlayInner, (prev, next) => {
  const a = prev.edgeArrow;
  const b = next.edgeArrow;
  if ((!a || !a.visible) && (!b || !b.visible)) return true;
  if (!a || !b || a.visible !== b.visible) return false;
  return (
    prev.targetDistance === next.targetDistance &&
    prev.targetKind === next.targetKind &&
    a.x === b.x &&
    a.y === b.y &&
    a.angleRad === b.angleRad
  );
});

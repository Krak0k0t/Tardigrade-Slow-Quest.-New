import React from 'react';
import { HudSnapshot, InteractableKind } from '../game/types';

interface MinimapProps {
  hud: HudSnapshot;
  isCompactUi?: boolean;
}

function getBlipColorClass(kind: InteractableKind): string {
  if (kind === 'droplet' || kind === 'webnode') return 'bg-sky-300 shadow-[0_0_6px_rgba(125,211,252,0.85)]';
  if (kind === 'algae') return 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]';
  if (kind === 'npc' || kind === 'shop') return 'bg-violet-300 shadow-[0_0_6px_rgba(196,181,253,0.8)]';
  if (kind === 'lore') return 'bg-teal-200 shadow-[0_0_6px_rgba(153,246,228,0.85)]';
  if (kind === 'exit') return 'bg-lime-300 shadow-[0_0_8px_rgba(190,242,100,0.9)]';
  return 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.85)]';
}

const MinimapInner: React.FC<MinimapProps> = ({ hud, isCompactUi = false }) => {
  if (isCompactUi) return null;

  return (
    <div
      data-testid="hud-minimap"
      aria-label="Biome Dew Minimap"
      className="pointer-events-none fixed bottom-20 left-5 z-20 w-20 h-20 rounded-full world-panel-dew overflow-hidden flex items-center justify-center"
    >
      {/* Subtle biological concentric rings */}
      <div className="absolute inset-2.5 rounded-full border border-cyan-200/15" />
      <div className="absolute inset-5 rounded-full border border-cyan-200/10" />

      {/* Live nearby object blips from SceneEngine */}
      {hud.minimapBlips.map((blip, idx) => {
        const clampedX = Math.max(-0.88, Math.min(0.88, blip.dx));
        const clampedZ = Math.max(-0.88, Math.min(0.88, blip.dz));
        return (
          <span
            key={`${idx}-${blip.kind}`}
            style={{
              left: `${50 + clampedX * 42}%`,
              top: `${50 + clampedZ * 42}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`absolute w-1.5 h-1.5 rounded-full ${getBlipColorClass(blip.kind)}`}
          />
        );
      })}

      {/* Tikhon Hero Marker at center */}
      <span
        className={`relative w-2.5 h-2.5 rounded-full border border-white/80 ${
          hud.isTun
            ? 'bg-amber-400'
            : hud.isJelly
              ? 'bg-teal-300'
              : 'bg-emerald-300'
        } shadow-[0_0_8px_rgba(110,231,183,0.9)]`}
      />
    </div>
  );
};

export const Minimap = React.memo(MinimapInner, (prev, next) => {
  if ((prev.isCompactUi ?? false) !== (next.isCompactUi ?? false)) return false;
  if (prev.isCompactUi && next.isCompactUi) return true;
  if (prev.hud.isTun !== next.hud.isTun || prev.hud.isJelly !== next.hud.isJelly) return false;
  const a = prev.hud.minimapBlips;
  const b = next.hud.minimapBlips;
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].kind !== b[i].kind || a[i].dx !== b[i].dx || a[i].dz !== b[i].dz) return false;
  }
  return true;
});

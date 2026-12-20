import React, { useEffect, useRef, useState } from 'react';
import { Droplets, Shield, Sparkles, Wind } from 'lucide-react';
import { audioEngine } from '../game/audioEngine';
import { HudSnapshot } from '../game/types';
import { TranslationKeys } from '../i18n/translations';

export type RadialActionId = 'jump' | 'tun' | 'jelly' | 'sense';

interface RadialMenuProps {
  t: TranslationKeys;
  hud: HudSnapshot;
  disabled?: boolean;
  onJump: () => void;
  onTun: () => void;
  onJelly: () => void;
  onSense: () => void;
}

interface SectorSpec {
  id: RadialActionId;
  label: string;
  startDeg: number;
  endDeg: number;
  midDeg: number;
  active: boolean;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildRingSectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToCartesian(cx, cy, outerR, startDeg);
  const p2 = polarToCartesian(cx, cy, outerR, endDeg);
  const p3 = polarToCartesian(cx, cy, innerR, endDeg);
  const p4 = polarToCartesian(cx, cy, innerR, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return [
    `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    `L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

const RadialMenuInner: React.FC<RadialMenuProps> = ({
  t,
  hud,
  disabled = false,
  onJump,
  onTun,
  onJelly,
  onSense,
}) => {
  const [open, setOpen] = useState(false);
  const [center, setCenter] = useState({ x: 400, y: 300 });
  const [hoveredId, setHoveredId] = useState<RadialActionId | null>(null);
  const cursorRef = useRef({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 400,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 300,
  });
  const hoveredRef = useRef<RadialActionId | null>(null);
  const centerRef = useRef(center);
  const openRef = useRef(open);
  openRef.current = open;

  const actionsRef = useRef({ onJump, onTun, onJelly, onSense });
  actionsRef.current = { onJump, onTun, onJelly, onSense };

  const invokeAction = (id: RadialActionId) => {
    if (id === 'jump') {
      audioEngine.playMenuClick('chitin');
      actionsRef.current.onJump();
    } else if (id === 'tun') {
      audioEngine.playMenuClick('chitin');
      actionsRef.current.onTun();
    } else if (id === 'jelly') {
      audioEngine.playMenuClick('droplet');
      actionsRef.current.onJelly();
    } else if (id === 'sense') {
      audioEngine.playMenuClick('droplet');
      actionsRef.current.onSense();
    }
  };

  useEffect(() => {
    if (disabled) {
      setOpen(false);
      return;
    }

    const pickSectorFromPointer = (px: number, py: number, cx: number, cy: number): RadialActionId | null => {
      const dx = px - cx;
      const dy = py - cy;
      if (dx * dx + dy * dy < 484) return null;
      // Angle 0 at top (-Y), clockwise 0..360
      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      if (deg >= 315 || deg < 45) return 'jump';
      if (deg >= 45 && deg < 135) return 'tun';
      if (deg >= 135 && deg < 225) return 'jelly';
      return 'sense';
    };

    const onPointerMove = (e: PointerEvent) => {
      cursorRef.current.x = e.clientX;
      cursorRef.current.y = e.clientY;
      if (openRef.current) {
        const next = pickSectorFromPointer(
          e.clientX,
          e.clientY,
          centerRef.current.x,
          centerRef.current.y
        );
        if (hoveredRef.current !== next) {
          hoveredRef.current = next;
          setHoveredId(next);
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Tab') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      if (e.repeat) return;
      const pad = 128;
      const cx = Math.max(pad, Math.min(window.innerWidth - pad, cursorRef.current.x));
      const cy = Math.max(pad, Math.min(window.innerHeight - pad, cursorRef.current.y));
      centerRef.current = { x: cx, y: cy };
      setCenter({ x: cx, y: cy });
      hoveredRef.current = null;
      setHoveredId(null);
      setOpen(true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Tab') return;
      if (!openRef.current) return;
      e.preventDefault();
      const chosen = hoveredRef.current;
      setOpen(false);
      hoveredRef.current = null;
      setHoveredId(null);
      if (chosen) {
        invokeAction(chosen);
      }
    };

    const onBlur = () => {
      setOpen(false);
      hoveredRef.current = null;
      setHoveredId(null);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [disabled]);

  if (!open || disabled) return null;

  const size = 232;
  const half = size / 2;
  const sectors: SectorSpec[] = [
    {
      id: 'jump',
      label: t.abilityJump,
      startDeg: -42,
      endDeg: 42,
      midDeg: 0,
      active: false,
      color: '#34d399',
      icon: Wind,
    },
    {
      id: 'tun',
      label: t.abilityTun,
      startDeg: 48,
      endDeg: 132,
      midDeg: 90,
      active: hud.isTun,
      color: '#fbbf24',
      icon: Shield,
    },
    {
      id: 'jelly',
      label: t.abilityJelly,
      startDeg: 138,
      endDeg: 222,
      midDeg: 180,
      active: hud.isJelly,
      color: '#2dd4bf',
      icon: Sparkles,
    },
    {
      id: 'sense',
      label: t.abilitySense,
      startDeg: 228,
      endDeg: 312,
      midDeg: 270,
      active: hud.waterSenseActive,
      color: '#38bdf8',
      icon: Droplets,
    },
  ];

  return (
    <div
      data-testid="desktop-radial-menu"
      style={{
        left: `${center.x}px`,
        top: `${center.y}px`,
        width: `${size}px`,
        height: `${size}px`,
        transform: 'translate(-50%, -50%)',
      }}
      className="fixed z-50 pointer-events-auto select-none"
    >
      <div className="relative w-full h-full">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        <circle
          cx={half}
          cy={half}
          r={24}
          fill="rgba(8, 22, 18, 0.9)"
          stroke="rgba(167, 243, 208, 0.35)"
          strokeWidth={1.5}
        />
        {sectors.map((sec) => {
          const isHover = hoveredId === sec.id;
          const path = buildRingSectorPath(half, half, 32, isHover ? 108 : 100, sec.startDeg, sec.endDeg);
          return (
            <path
              key={sec.id}
              d={path}
              onMouseEnter={() => {
                hoveredRef.current = sec.id;
                setHoveredId(sec.id);
              }}
              onClick={() => {
                setOpen(false);
                invokeAction(sec.id);
              }}
              fill={
                isHover || sec.active
                  ? 'rgba(18, 52, 42, 0.94)'
                  : 'rgba(8, 22, 18, 0.85)'
              }
              stroke={isHover || sec.active ? sec.color : 'rgba(167, 243, 208, 0.25)'}
              strokeWidth={isHover ? 2.5 : 1.5}
              className="cursor-pointer transition-all duration-150"
            />
          );
        })}
      </svg>

      {sectors.map((sec) => {
        const pos = polarToCartesian(half, half, 68, sec.midDeg);
        const Icon = sec.icon;
        const isHover = hoveredId === sec.id;
        return (
          <div
            key={sec.id}
            style={{
              left: `${pos.x}px`,
              top: `${pos.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute flex flex-col items-center gap-0.5 text-center"
          >
            <Icon className={`w-4 h-4 ${isHover || sec.active ? 'text-white' : 'text-emerald-200'}`} />
            <span className="text-[10px] font-semibold text-emerald-50 whitespace-nowrap drop-shadow-md">
              {sec.label}
            </span>
          </div>
        );
      })}
      </div>
    </div>
  );
};

export const RadialMenu = React.memo(RadialMenuInner, (prev, next) => {
  return (
    prev.t === next.t &&
    prev.disabled === next.disabled &&
    prev.hud.isTun === next.hud.isTun &&
    prev.hud.isJelly === next.hud.isJelly &&
    prev.hud.waterSenseActive === next.hud.waterSenseActive &&
    prev.onJump === next.onJump &&
    prev.onTun === next.onTun &&
    prev.onJelly === next.onJelly &&
    prev.onSense === next.onSense
  );
});

import React, { useCallback, useRef, useState } from 'react';
import { Droplets, Shield, Sparkles, Wind } from 'lucide-react';
import { audioEngine } from '../game/audioEngine';
import { GameSettings, HudSnapshot } from '../game/types';
import { TranslationKeys } from '../i18n/translations';

export interface MobileEngineBridge {
  setJoystick?: (x: number, y: number) => void;
  triggerJump?: () => void;
  triggerBarrel?: () => void;
  triggerHydroJelly?: () => void;
  triggerWaterSense?: () => void;
}

interface MobileControlsProps {
  engineRef?: React.RefObject<MobileEngineBridge | null>;
  t: TranslationKeys;
  settings: GameSettings;
  hud: HudSnapshot;
  isLandscapePhone: boolean;
  onStickMove: (x: number, y: number) => void;
  onJump: () => void;
  onInteract: () => void;
  onTun: () => void;
  onJelly: () => void;
  onSense: () => void;
}

const MobileControlsInner: React.FC<MobileControlsProps> = ({
  engineRef,
  t,
  settings,
  hud,
  isLandscapePhone,
  onStickMove,
  onJump,
  onInteract,
  onTun,
  onJelly,
  onSense,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const padBoundsRef = useRef<{ cx: number; cy: number; maxR: number } | null>(null);
  const [isStickActive, setIsStickActive] = useState(false);
  const activePointer = useRef<number | null>(null);
  const activeTouchId = useRef<number | null>(null);

  const actionsRef = useRef({
    engineRef,
    onStickMove,
    onJump,
    onInteract,
    onTun,
    onJelly,
    onSense,
    hasNearbyPrompt: Boolean(hud.nearbyPrompt),
  });
  actionsRef.current = {
    engineRef,
    onStickMove,
    onJump,
    onInteract,
    onTun,
    onJelly,
    onSense,
    hasNearbyPrompt: Boolean(hud.nearbyPrompt),
  };

  const showShapeBadge = settings.colorblindMode !== 'none';

  const emitStick = (nx: number, ny: number) => {
    actionsRef.current.onStickMove(nx, ny);
    actionsRef.current.engineRef?.current?.setJoystick?.(nx, ny);
  };

  const refreshPadBounds = () => {
    const pad = padRef.current;
    if (!pad) return null;
    const rect = pad.getBoundingClientRect();
    const bounds = {
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.5,
      maxR: rect.width * 0.36,
    };
    padBoundsRef.current = bounds;
    return bounds;
  };

  const updateStick = (clientX: number, clientY: number) => {
    const bounds = padBoundsRef.current ?? refreshPadBounds();
    if (!bounds || bounds.maxR <= 0) return;
    let dx = clientX - bounds.cx;
    let dy = clientY - bounds.cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > bounds.maxR) {
      dx = (dx / dist) * bounds.maxR;
      dy = (dy / dist) * bounds.maxR;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
    if (!isStickActive) {
      setIsStickActive(true);
    }
    emitStick(dx / bounds.maxR, dy / bounds.maxR);
  };

  const resetStick = () => {
    activePointer.current = null;
    activeTouchId.current = null;
    padBoundsRef.current = null;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    setIsStickActive(false);
    emitStick(0, 0);
  };

  const handleTunClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audioEngine.playMenuClick('chitin');
    const a = actionsRef.current;
    if (a.engineRef?.current?.triggerBarrel) a.engineRef.current.triggerBarrel();
    else a.onTun();
  }, []);

  const handleJellyClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audioEngine.playMenuClick('droplet');
    const a = actionsRef.current;
    if (a.engineRef?.current?.triggerHydroJelly) a.engineRef.current.triggerHydroJelly();
    else a.onJelly();
  }, []);

  const handleSenseClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audioEngine.playMenuClick('droplet');
    const a = actionsRef.current;
    if (a.engineRef?.current?.triggerWaterSense) a.engineRef.current.triggerWaterSense();
    else a.onSense();
  }, []);

  const handlePrimaryClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audioEngine.playMenuClick('chitin');
    const a = actionsRef.current;
    if (a.hasNearbyPrompt) {
      a.onInteract();
    } else if (a.engineRef?.current?.triggerJump) {
      a.engineRef.current.triggerJump();
    } else {
      a.onJump();
    }
  }, []);

  return (
    <div
      data-testid="touch-controls"
      className="absolute inset-0 pointer-events-none z-50 pb-[env(safe-area-inset-bottom)]"
    >
      {/* Bottom-Left: Translucent Virtual Joystick (dims subtly when released, brightens on touch) */}
      <div
        ref={padRef}
        data-testid="mobile-joystick"
        onTouchStart={(e) => {
          const touch = e.changedTouches[0];
          if (!touch) return;
          activeTouchId.current = touch.identifier;
          refreshPadBounds();
          updateStick(touch.clientX, touch.clientY);
        }}
        onTouchMove={(e) => {
          const touches = e.changedTouches;
          for (let i = 0; i < touches.length; i++) {
            if (touches[i].identifier === activeTouchId.current) {
              updateStick(touches[i].clientX, touches[i].clientY);
              break;
            }
          }
        }}
        onTouchEnd={resetStick}
        onTouchCancel={resetStick}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') return;
          activePointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          refreshPadBounds();
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') return;
          if (activePointer.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerType !== 'touch') resetStick();
        }}
        onPointerCancel={(e) => {
          if (e.pointerType !== 'touch') resetStick();
        }}
        aria-label="Movement stick"
        className={`pointer-events-auto absolute ${
          isLandscapePhone
            ? 'bottom-[calc(0.85rem+env(safe-area-inset-bottom))] left-[calc(0.9rem+env(safe-area-inset-left))] w-24 h-24'
            : 'bottom-[calc(1.35rem+env(safe-area-inset-bottom))] left-[calc(1rem+env(safe-area-inset-left))] w-28 h-28'
        } rounded-full bg-[#06120e]/65 border touch-none select-none flex items-center justify-center transition-all duration-200 ${
          isStickActive
            ? 'opacity-100 scale-105 border-[#c2a35a]/90 shadow-[0_0_20px_rgba(194,163,90,0.28)]'
            : 'opacity-80 border-[#c2a35a]/55 shadow-[0_4px_14px_rgba(0,0,0,0.4)]'
        }`}
      >
        <div
          ref={knobRef}
          className={`${
            isLandscapePhone ? 'w-9 h-9' : 'w-11 h-11'
          } rounded-full absolute pointer-events-none shadow-md border border-[#c2a35a]/75 will-change-transform ${
            isStickActive ? 'bg-[#c2a35a]/85' : 'bg-[#e7dec6]/65'
          }`}
          style={{ transform: 'translate3d(0px, 0px, 0)' }}
        />
      </div>

      {/* Bottom-Center: Intentionally 100% Empty Dead Zone for unobstructed dialogue/world taps */}

      {/* Bottom-Right: 2x2 Touch Action Grid (Zero PC key hints, >= 44x44px hit targets) */}
      <div
        data-testid="mobile-action-grid"
        className={`pointer-events-auto absolute ${
          isLandscapePhone
            ? 'bottom-[calc(0.85rem+env(safe-area-inset-bottom))] right-[calc(0.9rem+env(safe-area-inset-right))] gap-2'
            : 'bottom-[calc(1.35rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] gap-2.5'
        } grid grid-cols-2`}
      >
        <button
          type="button"
          data-testid="mobile-action-tun"
          onClick={handleTunClick}
          aria-label={t.abilityTun}
          className={`${
            isLandscapePhone ? 'w-14 h-14' : 'w-16 h-16'
          } rounded-full border flex flex-col items-center justify-center active:scale-95 touch-manipulation transition-transform cursor-pointer ${
            hud.isTun
              ? 'bg-amber-400 text-[#1d1404] border-amber-200'
              : 'bg-[#06120e]/80 border-[#c2a35a]/50 text-white'
          }`}
        >
          <Shield className={`w-4 h-4 shrink-0 ${hud.isTun ? 'text-[#1d1404]' : 'text-[#c2a35a]'}`} />
          <span className="text-[10px] mt-1 leading-[1.08] text-center max-w-[54px] whitespace-normal">
            {t.abilityTun}
            {showShapeBadge ? ' ◆' : ''}
          </span>
        </button>

        <button
          type="button"
          data-testid="mobile-action-jelly"
          onClick={handleJellyClick}
          aria-label={t.abilityJelly}
          className={`${
            isLandscapePhone ? 'w-14 h-14' : 'w-16 h-16'
          } rounded-full border flex flex-col items-center justify-center active:scale-95 touch-manipulation transition-transform cursor-pointer ${
            hud.isJelly
              ? 'bg-teal-400 text-[#051a16] border-teal-200'
              : 'bg-[#06120e]/80 border-[#c2a35a]/50 text-white'
          }`}
        >
          <Sparkles className={`w-4 h-4 shrink-0 ${hud.isJelly ? 'text-[#051a16]' : 'text-teal-300'}`} />
          <span className="text-[10px] mt-1 leading-[1.08] text-center max-w-[54px] whitespace-normal">
            {t.abilityJelly}
            {showShapeBadge ? ' ●' : ''}
          </span>
        </button>

        <button
          type="button"
          data-testid="mobile-action-sense"
          onClick={handleSenseClick}
          aria-label={t.abilitySense}
          className={`${
            isLandscapePhone ? 'w-14 h-14' : 'w-16 h-16'
          } rounded-full border flex flex-col items-center justify-center active:scale-95 touch-manipulation transition-transform cursor-pointer ${
            hud.waterSenseActive
              ? 'bg-sky-400 text-[#041820] border-sky-200'
              : 'bg-[#06120e]/80 border-[#c2a35a]/50 text-white'
          }`}
        >
          <Droplets className={`w-4 h-4 shrink-0 ${hud.waterSenseActive ? 'text-[#041820]' : 'text-sky-300'}`} />
          <span className="text-[10px] mt-1 leading-[1.08] text-center max-w-[54px] whitespace-normal">
            {t.abilitySense}
            {showShapeBadge ? ' ▲' : ''}
          </span>
        </button>

        <button
          type="button"
          data-testid="mobile-primary-action"
          onClick={handlePrimaryClick}
          aria-label={hud.nearbyPrompt ? t.abilityInteract : t.abilityJump}
          className={`${
            isLandscapePhone ? 'w-14 h-14' : 'w-16 h-16'
          } rounded-full border flex flex-col items-center justify-center active:scale-95 touch-manipulation transition-transform cursor-pointer ${
            hud.nearbyPrompt
              ? 'bg-emerald-400 text-[#051810] border-emerald-200 ui-breathe font-bold'
              : 'bg-[#06120e]/80 border-[#c2a35a]/50 text-white'
          }`}
        >
          <Wind className={`w-4 h-4 shrink-0 ${hud.nearbyPrompt ? 'text-[#051810]' : 'text-emerald-300'}`} />
          <span className="text-[10px] mt-1 leading-[1.08] text-center max-w-[54px] whitespace-normal">
            {hud.nearbyPrompt ? t.abilityInteract : t.abilityJump}
          </span>
        </button>
      </div>
    </div>
  );
};

export const MobileControls = React.memo(MobileControlsInner, (prev, next) => {
  return (
    prev.t === next.t &&
    prev.isLandscapePhone === next.isLandscapePhone &&
    prev.settings.colorblindMode === next.settings.colorblindMode &&
    prev.hud.isTun === next.hud.isTun &&
    prev.hud.isJelly === next.hud.isJelly &&
    prev.hud.waterSenseActive === next.hud.waterSenseActive &&
    Boolean(prev.hud.nearbyPrompt) === Boolean(next.hud.nearbyPrompt) &&
    prev.onStickMove === next.onStickMove &&
    prev.onJump === next.onJump &&
    prev.onInteract === next.onInteract &&
    prev.onTun === next.onTun &&
    prev.onJelly === next.onJelly &&
    prev.onSense === next.onSense
  );
});

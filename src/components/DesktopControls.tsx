import React, { useCallback, useEffect, useRef } from 'react';
import { Compass, Droplets, Shield, Sparkles, Wind } from 'lucide-react';
import { formatBindingCode } from '../game/inputConfig';
import { GameSettings, HudSnapshot, InputMode } from '../game/types';
import { TranslationKeys } from '../i18n/translations';
import { audioEngine } from '../game/audioEngine';
import { useAutoHide } from '../hooks/useAutoHide';

const handleHover = () => audioEngine.playMenuHover();

interface DesktopControlsProps {
  t: TranslationKeys;
  settings: GameSettings;
  hud: HudSnapshot;
  inputMode?: InputMode;
  onJump: () => void;
  onTun: () => void;
  onJelly: () => void;
  onSense: () => void;
  onResetCamera?: () => void;
}

const DesktopControlsInner: React.FC<DesktopControlsProps> = ({
  t,
  settings,
  hud,
  inputMode = 'desktop',
  onJump,
  onTun,
  onJelly,
  onSense,
}) => {
  const showShapeBadge = settings.colorblindMode !== 'none';
  const { isVisible, reveal } = useAutoHide(settings.autoHideDock, 1500);
  const isGamepad = inputMode === 'gamepad';

  const actionsRef = useRef({ onJump, onTun, onJelly, onSense });
  actionsRef.current = { onJump, onTun, onJelly, onSense };

  // Keys 1-4 reveal auto-hiding dock (if enabled) & trigger quick abilities
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Digit1') {
        reveal();
        audioEngine.playMenuClick('chitin');
        actionsRef.current.onJump();
      } else if (e.code === 'Digit2') {
        reveal();
        audioEngine.playMenuClick('chitin');
        actionsRef.current.onTun();
      } else if (e.code === 'Digit3') {
        reveal();
        audioEngine.playMenuClick('droplet');
        actionsRef.current.onJelly();
      } else if (e.code === 'Digit4') {
        reveal();
        audioEngine.playMenuClick('droplet');
        actionsRef.current.onSense();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reveal]);

  const handleJumpClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      reveal();
      audioEngine.playMenuClick('chitin');
      actionsRef.current.onJump();
    },
    [reveal]
  );

  const handleTunClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      reveal();
      audioEngine.playMenuClick('chitin');
      actionsRef.current.onTun();
    },
    [reveal]
  );

  const handleJellyClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      reveal();
      audioEngine.playMenuClick('droplet');
      actionsRef.current.onJelly();
    },
    [reveal]
  );

  const handleSenseClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      reveal();
      audioEngine.playMenuClick('droplet');
      actionsRef.current.onSense();
    },
    [reveal]
  );

  const renderGlyph = (desktopKey: string, gamepadLabel: string, active: boolean) => {
    if (isGamepad) {
      return (
        <span
          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold border ${
            active
              ? 'bg-black/25 border-black/40 text-inherit'
              : 'bg-[#c2a35a]/20 border-[#c2a35a]/70 text-[#e9d295]'
          }`}
        >
          {gamepadLabel}
        </span>
      );
    }
    return (
      <span className={`font-mono-num ${active ? 'opacity-85' : 'text-[#c2a35a]'}`}>
        {desktopKey}
      </span>
    );
  };

  return (
    <div
      data-testid="desktop-ability-dock"
      data-input-mode={inputMode}
      onMouseEnter={reveal}
      className={`ui-scaled origin-bottom flex justify-center items-center gap-2 w-fit max-w-3xl mx-auto world-panel px-4 py-2 transition-opacity duration-500 ${
        isVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <button
        type="button"
        data-interactive="true"
        onMouseEnter={handleHover}
        onClick={handleJumpClick}
        className="world-jelly-btn h-12 min-w-[96px] px-3.5 rounded-[14px_8px_14px_8px] bg-black/55 hover:bg-[#192821] border border-[#c2a35a]/35 text-emerald-50 text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer world-text-shadow"
      >
        <Wind className="w-4 h-4 shrink-0 text-emerald-300" />
        {renderGlyph(formatBindingCode(settings.bindings.jump), 'A', false)}
        <span>{t.abilityJump}</span>
      </button>

      <button
        type="button"
        data-interactive="true"
        onMouseEnter={handleHover}
        onClick={handleTunClick}
        className={`world-jelly-btn h-12 min-w-[96px] px-3.5 rounded-[14px_8px_14px_8px] text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer border ${
          hud.isTun
            ? 'bg-amber-400/92 border-amber-200 text-[#1d1404] font-bold ui-breathe'
            : 'bg-black/55 hover:bg-[#192821] border-[#c2a35a]/35 text-emerald-50 world-text-shadow'
        }`}
      >
        <Shield className={`w-4 h-4 shrink-0 ${hud.isTun ? 'text-[#1d1404]' : 'text-[#c2a35a]'}`} />
        {renderGlyph(formatBindingCode(settings.bindings.tun), 'B', hud.isTun)}
        <span>{t.abilityTun}</span>
        {showShapeBadge && <span aria-hidden="true" className="text-[10px]">◆</span>}
      </button>

      <button
        type="button"
        data-interactive="true"
        onMouseEnter={handleHover}
        onClick={handleJellyClick}
        className={`world-jelly-btn h-12 min-w-[96px] px-3.5 rounded-[14px_8px_14px_8px] text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer border ${
          hud.isJelly
            ? 'bg-teal-400/92 border-teal-200 text-[#051a16] font-bold ui-breathe'
            : 'bg-black/55 hover:bg-[#192821] border-[#c2a35a]/35 text-emerald-50 world-text-shadow'
        }`}
      >
        <Sparkles className={`w-4 h-4 shrink-0 ${hud.isJelly ? 'text-[#051a16]' : 'text-teal-300'}`} />
        {renderGlyph(formatBindingCode(settings.bindings.jelly), 'X', hud.isJelly)}
        <span>{t.abilityJelly}</span>
        {showShapeBadge && <span aria-hidden="true" className="text-[10px]">●</span>}
      </button>

      <button
        type="button"
        data-interactive="true"
        onMouseEnter={handleHover}
        onClick={handleSenseClick}
        className={`world-jelly-btn h-12 min-w-[96px] px-3.5 rounded-[14px_8px_14px_8px] text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer border ${
          hud.waterSenseActive
            ? 'bg-sky-400/92 border-sky-200 text-[#041820] font-bold ui-breathe'
            : 'bg-black/55 hover:bg-[#192821] border-[#c2a35a]/35 text-emerald-50 world-text-shadow'
        }`}
      >
        <Droplets className={`w-4 h-4 shrink-0 ${hud.waterSenseActive ? 'text-[#041820]' : 'text-sky-300'}`} />
        {renderGlyph(formatBindingCode(settings.bindings.waterSense), 'Y', hud.waterSenseActive)}
        <span>{t.abilitySense}</span>
        {showShapeBadge && <span aria-hidden="true" className="text-[10px]">▲</span>}
      </button>

      {/* Thematic Spiderweb Dew-Radar directional pill when Water Sense finds dew */}
      {hud.waterSenseActive && hud.nearestWaterAngle !== null && (
        <div
          data-testid="spiderweb-dew-radar"
          title={t.dewRadarLabel}
          className="pl-2.5 pr-3 h-12 rounded-full bg-black/60 border border-[#c2a35a]/50 flex items-center gap-1.5 text-[11px] text-sky-100 font-mono-num whitespace-nowrap"
        >
          <Compass
            className="w-4 h-4 text-sky-300 transition-transform duration-150"
            style={{ transform: `rotate(${Math.round((hud.nearestWaterAngle * 180) / Math.PI)}deg)` }}
          />
          <span>{hud.nearestWaterDist !== null ? `${hud.nearestWaterDist.toFixed(1)}m` : 'Dew'}</span>
        </div>
      )}
    </div>
  );
};

export const DesktopControls = React.memo(DesktopControlsInner, (prev, next) => {
  return (
    prev.t === next.t &&
    prev.inputMode === next.inputMode &&
    prev.hud.isTun === next.hud.isTun &&
    prev.hud.isJelly === next.hud.isJelly &&
    prev.hud.waterSenseActive === next.hud.waterSenseActive &&
    prev.hud.nearestWaterAngle === next.hud.nearestWaterAngle &&
    prev.hud.nearestWaterDist === next.hud.nearestWaterDist &&
    prev.settings.colorblindMode === next.settings.colorblindMode &&
    prev.settings.autoHideDock === next.settings.autoHideDock &&
    prev.settings.bindings.jump === next.settings.bindings.jump &&
    prev.settings.bindings.tun === next.settings.bindings.tun &&
    prev.settings.bindings.jelly === next.settings.bindings.jelly &&
    prev.settings.bindings.waterSense === next.settings.bindings.waterSense &&
    prev.onJump === next.onJump &&
    prev.onTun === next.onTun &&
    prev.onJelly === next.onJelly &&
    prev.onSense === next.onSense
  );
});

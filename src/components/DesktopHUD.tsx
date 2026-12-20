import React, { useCallback, useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  ChevronRight,
  Compass,
  Droplets,
  GripHorizontal,
  LocateFixed,
  Pause,
  Sparkles,
  Sprout,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { audioEngine } from '../game/audioEngine';
import { formatBindingCode } from '../game/inputConfig';
import { GameHUDProps, useHudController } from '../hooks/useHudController';
import { getChapterTitle, pickText } from '../i18n/translations';
import { DesktopControls } from './DesktopControls';
import { EdgeArrowOverlay } from './EdgeArrowOverlay';
import { FullscreenButton } from './FullscreenButton';
import { Minimap } from './Minimap';
import { MusicControls } from './MusicControls';
import { QuestTracker } from './QuestTracker';
import { RadialMenu } from './RadialMenu';

const COMPOSURE_PIP_INDICES = [0, 1, 2] as const;
const TUN_VEIL_STYLE_CHALLENGE: React.CSSProperties = {
  background:
    'radial-gradient(circle at center, rgba(12, 9, 5, 0.16) 28%, rgba(8, 6, 3, 0.72) 100%)',
};
const TUN_VEIL_STYLE_STANDARD: React.CSSProperties = {
  background:
    'radial-gradient(circle at center, rgba(10, 8, 4, 0.42) 18%, rgba(5, 4, 2, 0.88) 78%)',
};
const MOISTURE_BAR_BG = 'linear-gradient(90deg, #0284c7 0%, #38bdf8 55%, #bae6fd 100%)';
const ENERGY_BAR_BG = 'linear-gradient(90deg, #059669 0%, #34d399 55%, #a7f3d0 100%)';
const DESKTOP_BTN_CLASS_BASE =
  'world-jelly-btn inline-flex items-center justify-center h-10 rounded-[14px_7px_14px_7px] bg-black/55 border border-[#c2a35a]/40 text-emerald-100 hover:bg-[#18382c]/85 hover:scale-105 active:scale-95 transition-transform cursor-pointer shrink-0 world-text-shadow';
const DESKTOP_BTN_CLASS_FX = `${DESKTOP_BTN_CLASS_BASE} backdrop-blur-md`;
const DESKTOP_BTN_CLASS_FLAT = `${DESKTOP_BTN_CLASS_BASE} bg-black/80`;
const handleHover = () => audioEngine.playMenuHover();

const DesktopHUDInner: React.FC<GameHUDProps> = (props) => {
  const {
    t,
    settings,
    saveState,
    hud,
    dialogue,
    toastText,
    chapterReadyBanner,
    exitUnlockBanner,
    inputMode,
    isPhotoMode,
    onTogglePhotoMode,
    onJump,
    onTun,
    onJelly,
    onSense,
    onInteract,
    onResetCamera,
    onOpenDiary,
    onToggleMute,
    onOpenPause,
    onDialogueChoice,
    onNameDroplet,
    onCloseDialogue,
    onCapturePhoto,
    onProceedNextChapter,
    onToggleGuideMode,
  } = props;

  const ctrl = useHudController(props, { maxCharsPerPage: 135, dragMargin: 8 });
  const isGamepad = inputMode === 'gamepad';

  const moistureBarStyle = useMemo<React.CSSProperties>(
    () => ({
      transform: `scaleX(${Math.max(0, Math.min(1, hud.moisture / 100))})`,
      background: MOISTURE_BAR_BG,
    }),
    [hud.moisture]
  );

  const energyBarStyle = useMemo<React.CSSProperties>(
    () => ({
      transform: `scaleX(${Math.max(0, Math.min(1, hud.chewingEnergy / 100))})`,
      background: ENERGY_BAR_BG,
    }),
    [hud.chewingEnergy]
  );

  const patienceBarStyle = useMemo<React.CSSProperties>(
    () => ({
      transform: `scaleX(${Math.min(1, hud.patienceProgress)})`,
    }),
    [hud.patienceProgress]
  );

  const promptX = hud.worldPromptPos ? Math.round(hud.worldPromptPos.x) : 0;
  const promptY = hud.worldPromptPos ? Math.round(hud.worldPromptPos.y) : 0;
  const promptVisible = Boolean(hud.worldPromptPos?.visible);
  const worldPromptStyle = useMemo<React.CSSProperties | undefined>(
    () =>
      promptVisible
        ? {
            transform: `translate3d(${promptX}px, ${promptY}px, 0) translate(-50%, -100%)`,
          }
        : undefined,
    [promptVisible, promptX, promptY]
  );

  const handleCaptureClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      audioEngine.playMenuClick('droplet');
      onCapturePhoto?.();
    },
    [onCapturePhoto]
  );

  const handleExitPhotoClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      onTogglePhotoMode();
    },
    [onTogglePhotoMode]
  );

  const handleResetViewClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      audioEngine.playMenuClick('moss');
      onResetCamera();
    },
    [onResetCamera]
  );

  const handleDiaryClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      audioEngine.playMenuClick('moss');
      onOpenDiary();
    },
    [onOpenDiary]
  );

  const handleMuteClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      audioEngine.playMenuClick('moss');
      onToggleMute();
    },
    [onToggleMute]
  );

  const handlePhotoClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      audioEngine.playMenuClick('droplet');
      onTogglePhotoMode();
    },
    [onTogglePhotoMode]
  );

  const handlePauseClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      audioEngine.playMenuClick('chitin');
      onOpenPause();
    },
    [onOpenPause]
  );

  const handleInteractClick = useCallback(() => {
    audioEngine.playMenuClick('droplet');
    onInteract();
  }, [onInteract]);

  const handleCloseDialogueClick = useCallback(() => {
    audioEngine.playMenuClick('moss');
    onCloseDialogue();
  }, [onCloseDialogue]);

  const handleProceedClick = useCallback(() => {
    audioEngine.playMenuClick('droplet');
    onProceedNextChapter();
  }, [onProceedNextChapter]);

  const handleGuideToggleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      audioEngine.playMenuClick('moss');
      onToggleGuideMode?.();
    },
    [onToggleGuideMode]
  );

  if (isPhotoMode) {
    const doneIds = saveState.puzzles.photoDoneIds ?? [];
    return (
      <div
        data-testid="photo-mode-overlay"
        data-hud-variant="desktop"
        className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="pointer-events-auto world-panel !bg-black/70 border-[#c2a35a]/40 px-3 py-2 max-w-xs space-y-1">
            <div className="text-[11px] font-semibold text-[#e8d5a3] uppercase tracking-wider">
              {t.photoAlbumTitle}
            </div>
            {ctrl.photoChallenges.map((c) => {
              const done = doneIds.includes(c.id);
              return (
                <div
                  key={c.id}
                  className={`text-[11px] flex items-center gap-1.5 ${
                    done ? 'text-emerald-300 line-through opacity-75' : 'text-emerald-50/90'
                  }`}
                >
                  <span>{done ? '✓' : '○'}</span>
                  <span className="truncate">{pickText(settings.language, c.title)}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            {onCapturePhoto && (
              <button
                type="button"
                data-testid="photo-capture-btn"
                onClick={handleCaptureClick}
                className="pointer-events-auto inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] text-xs font-bold cursor-pointer shadow-lg"
              >
                <Camera className="w-4 h-4" />
                <span>{t.takePhoto}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExitPhotoClick}
              className={`pointer-events-auto inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-black/75 border border-[#c2a35a]/45 text-emerald-100 hover:bg-[#172b22] text-xs font-semibold cursor-pointer shadow-lg ${
                settings.reducedEffects ? '' : 'backdrop-blur-md'
              }`}
            >
              <X className="w-4 h-4" />
              <span>{t.exitPhotoMode}</span>
            </button>
          </div>
        </div>
        <div className="flex justify-center">
          <span
            className={`text-xs text-emerald-100/85 bg-black/70 border border-[#c2a35a]/35 px-3.5 py-1.5 rounded-lg ${
              settings.reducedEffects ? '' : 'backdrop-blur-md'
            }`}
          >
            {t.photoModeHint}
          </span>
        </div>
      </div>
    );
  }

  const desktopBtnClass = settings.reducedEffects ? DESKTOP_BTN_CLASS_FLAT : DESKTOP_BTN_CLASS_FX;
  const canUseWorldFloating =
    !dialogue && Boolean(ctrl.activePromptLabel) && Boolean(hud.worldPromptPos?.visible);

  return (
    <div
      data-testid="desktop-hud"
      data-hud-variant="desktop"
      data-input-mode={inputMode}
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5"
    >
      {/* Tun barrel sensory blindness veil (subtle dark-amber shell cocoon; lighter in barrelChallenge) */}
      {hud.isTun && (
        <div
          aria-hidden="true"
          data-testid="tun-sensory-veil"
          className={`fixed inset-0 pointer-events-none transition-opacity duration-500 ${
            settings.reducedEffects ? '' : 'backdrop-blur-[2.5px]'
          }`}
          style={saveState.barrelChallenge ? TUN_VEIL_STYLE_CHALLENGE : TUN_VEIL_STYLE_STANDARD}
        />
      )}

      {/* Peripheral biological danger / dew vignette */}
      {ctrl.showVignette && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-500"
          style={ctrl.vignetteStyle}
        />
      )}

      {/* TOP PERIMETER BAR */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Full Biome Vitals Card + Animated Quest Objective + Status Stack */}
        <div className="flex flex-col items-start gap-2 min-w-0 flex-1">
          <div
            data-testid="top-left-resources"
            className={`pointer-events-auto ui-scaled origin-top-left min-w-0 w-full max-w-sm px-4 py-3 world-panel world-text-shadow ${
              ctrl.isStressed
                ? 'ui-tremor border-amber-300/60'
                : !settings.reducedEffects
                  ? 'ui-breathe'
                  : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs text-emerald-200/85 tabular-nums mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display font-semibold text-[#f3ead8] truncate drop-shadow-md">
                  {getChapterTitle(t, saveState.chapter)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num whitespace-nowrap shrink-0">
                  {t.dayLabel} {saveState.dayCount}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num whitespace-nowrap shrink-0">{hud.legsCount}/8</span>
                <span
                  data-testid="composure-dewdrops"
                  className="inline-flex items-center gap-0.5 ml-0.5 shrink-0"
                  aria-label="Composure vitality"
                >
                  {COMPOSURE_PIP_INDICES.map((idx) => (
                    <Droplets
                      key={idx}
                      className={`w-3 h-3 transition-colors ${
                        idx < ctrl.composurePips
                          ? 'text-sky-300 fill-sky-300/40 drop-shadow-[0_0_4px_rgba(56,189,248,0.65)]'
                          : 'text-sky-200/25'
                      }`}
                    />
                  ))}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 pr-2">
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-white drop-shadow-md mb-1">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Droplets className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <span className="truncate">
                      {ctrl.showShapeBadge ? '◆ ' : ''}
                      {t.moisture}
                    </span>
                  </span>
                  <span className="font-mono-num font-bold text-sm text-white drop-shadow-md shrink-0">
                    {hud.moisture}%
                  </span>
                </div>
                <div
                  className={`h-3 rounded-full bg-black/50 ${
                    !settings.reducedEffects ? 'backdrop-blur-sm' : ''
                  } border border-[#c2a35a]/35 overflow-hidden p-[1px]`}
                >
                  <div
                    className="h-full rounded-full transition-transform duration-150 origin-left"
                    style={moistureBarStyle}
                  />
                </div>
              </div>

              <div className="min-w-0 pr-2">
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-white drop-shadow-md mb-1">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Sprout className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="truncate">
                      {ctrl.showShapeBadge ? '● ' : ''}
                      {t.chewingEnergy}
                    </span>
                  </span>
                  <span className="font-mono-num font-bold text-sm text-white drop-shadow-md shrink-0">
                    {hud.chewingEnergy}%
                  </span>
                </div>
                <div
                  className={`h-3 rounded-full bg-black/50 ${
                    !settings.reducedEffects ? 'backdrop-blur-sm' : ''
                  } border border-[#c2a35a]/35 overflow-hidden p-[1px]`}
                >
                  <div
                    className="h-full rounded-full transition-transform duration-150 origin-left"
                    style={energyBarStyle}
                  />
                </div>
              </div>
            </div>

            <QuestTracker
              t={t}
              saveState={saveState}
              guideMode={ctrl.guideMode}
              fallbackSummary={ctrl.typedObjective}
              targetDistance={ctrl.targetDistance}
              targetBearingRad={ctrl.targetBearingRad}
              isRu={ctrl.isRu}
              onToggleGuideMode={onToggleGuideMode}
            />
          </div>

          <div
            data-testid="top-left-status-badges"
            className="flex flex-col items-start gap-1 pointer-events-none max-w-sm"
          >
            {hud.isTun && (
              <div className="world-panel border-amber-300/50 text-amber-100 font-semibold dew-reveal text-[11px] px-2.5 py-1">
                {t.tunActiveBadge}
              </div>
            )}
            {hud.isJelly && (
              <div className="world-panel-dew border-teal-300/50 text-teal-100 font-semibold dew-reveal text-[11px] px-2.5 py-1">
                {t.jellyActiveBadge}
              </div>
            )}
            {hud.calmBuffSeconds > 0 && (
              <div className="world-panel border-emerald-300/50 text-emerald-100 font-semibold font-mono-num dew-reveal text-[11px] px-2.5 py-1">
                {t.innerCalmBadge} · {hud.calmBuffSeconds}s
              </div>
            )}
            {hud.baronGustWarning && (
              <div className="world-panel border-amber-400/70 text-amber-100 font-semibold animate-pulse text-[11px] px-2.5 py-1">
                {saveState.chapter === 11 ? t.dustGaleWarningBadge : t.baronGustWarningBadge}
              </div>
            )}
            {hud.inThermalUpdraft && (
              <div
                data-testid="thermal-updraft-badge"
                className="world-panel-dew border-cyan-300/60 text-cyan-100 font-semibold dew-reveal text-[11px] px-2.5 py-1"
              >
                {t.thermalUpdraftBadge}
              </div>
            )}
            {hud.frostChillActive && (
              <div
                data-testid="frost-chill-badge"
                className="world-panel border-sky-300/70 text-sky-100 font-semibold animate-pulse text-[11px] px-2.5 py-1"
              >
                {t.frostChillBadge} ({isGamepad ? 'X' : formatBindingCode(settings.bindings.jelly)})
              </div>
            )}
            {hud.microClimate !== 'neutral' && (
              <div
                data-testid="microclimate-badge"
                className={`world-panel-dew font-medium text-[11px] px-2.5 py-1 ${
                  hud.microClimate === 'dew_oasis'
                    ? 'border-sky-300/45 text-sky-100'
                    : 'border-orange-300/45 text-orange-100'
                }`}
              >
                {hud.microClimate === 'dew_oasis'
                  ? ctrl.isRu
                    ? 'Увлажнённый мох · −35%'
                    : 'Dew Oasis · −35% drain'
                  : ctrl.isRu
                    ? 'Тёплый сквозняк · +25%'
                    : 'Warm Draft · +25% drain'}
              </div>
            )}
            {saveState.chapter === 3 && hud.ch3EvaporationRatio > 0.05 && (
              <div className="world-panel border-amber-300/40 text-amber-100 font-medium text-[11px] px-2.5 py-1">
                {t.noonWarmthBadge} · {Math.round(hud.ch3EvaporationRatio * 100)}%
              </div>
            )}
            {hud.weatherFront && (
              <div
                data-testid="weather-front-badge"
                className="world-panel border-[#c2a35a]/35 text-emerald-100/90 font-medium text-[11px] px-2.5 py-1"
              >
                {t[`weather_${hud.weatherFront}`]}
              </div>
            )}
            {(hud.quietHourProgress ?? 0) > 0.04 && (
              <div
                data-testid="quiet-hour-badge"
                className="world-panel-dew border-teal-300/50 text-teal-100 font-medium font-mono-num text-[11px] px-2.5 py-1"
              >
                {t.quietHourBadge} · {Math.round((hud.quietHourProgress ?? 0) * 100)}%
              </div>
            )}
            {(saveState.chapter === 5 || saveState.chapter === 14) && hud.chaoticEraActive && (
              <div
                data-testid="chaotic-era-badge"
                className="world-panel border-amber-400/65 text-amber-200 font-semibold text-[11px] px-2.5 py-1"
              >
                {t.chaoticEraBanner} · {hud.sunRisesSoFar ?? 0}
              </div>
            )}
            {saveState.chapter === 5 &&
              (hud.susyaDropsCount ?? 0) > 0 &&
              !saveState.puzzles.ch5SusyaRehydrated && (
                <div className="world-panel border-sky-300/55 text-sky-100 font-mono-num text-[11px] px-2.5 py-1">
                  💧 {hud.susyaDropsCount}/3
                </div>
              )}
            {saveState.chapter === 5 && (
              <div
                data-testid="fridge-lamp-badge"
                className={`world-panel font-medium text-[11px] px-2.5 py-1 ${
                  hud.fridgeLampOn !== false
                    ? 'border-amber-200/45 text-amber-100'
                    : 'border-slate-400/40 text-slate-200'
                }`}
              >
                {hud.fridgeLampOn !== false
                  ? ctrl.isRu
                    ? 'Лампа холодильника · Свет'
                    : 'Fridge Lamp · Lit'
                  : ctrl.isRu
                    ? 'Лампа выключена · Тишь'
                    : 'Fridge Lamp · Dark'}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right: Full Desktop Utility Toolbar */}
        <div className="pointer-events-auto relative flex items-center shrink-0 gap-2">
          {onToggleGuideMode && (
            <button
              type="button"
              data-testid="desktop-guide-toggle"
              data-interactive="true"
              onMouseEnter={handleHover}
              onClick={handleGuideToggleClick}
              aria-pressed={ctrl.guideMode !== 'off'}
              aria-label={ctrl.guideMode !== 'off' ? t.guideOnBadge : t.guideOffBadge}
              title={ctrl.guideMode !== 'off' ? t.guideOnBadge : t.guideOffBadge}
              tabIndex={-1}
              className={`${desktopBtnClass} gap-1.5 px-2.5 text-xs font-semibold ${
                ctrl.guideMode !== 'off'
                  ? '!border-cyan-300/60 text-cyan-100'
                  : 'text-emerald-100/65'
              }`}
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">
                {ctrl.guideMode !== 'off' ? t.guideOnBadge : t.guideOffBadge}
              </span>
            </button>
          )}

          <button
            type="button"
            data-testid="desktop-reset-view"
            data-interactive="true"
            onMouseEnter={handleHover}
            onClick={handleResetViewClick}
            aria-label={t.resetCamera}
            title={t.resetCamera}
            tabIndex={-1}
            className={`${desktopBtnClass} w-10`}
          >
            <LocateFixed className="w-4 h-4 text-sky-200" />
          </button>

          <button
            type="button"
            data-interactive="true"
            onMouseEnter={handleHover}
            onClick={handleDiaryClick}
            aria-label={t.abilityDiary}
            title={t.abilityDiary}
            tabIndex={-1}
            className={`${desktopBtnClass} gap-1.5 px-3 text-xs font-semibold`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.abilityDiary}</span>
          </button>

          <button
            type="button"
            data-interactive="true"
            onMouseEnter={handleHover}
            onClick={handleMuteClick}
            aria-label={settings.muted ? t.unmuteAudio : t.muteAudio}
            title={settings.muted ? t.unmuteAudio : t.muteAudio}
            tabIndex={-1}
            className={`${desktopBtnClass} w-10`}
          >
            {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            data-interactive="true"
            onMouseEnter={handleHover}
            onClick={handlePhotoClick}
            aria-label={t.photoMode}
            title={t.photoMode}
            tabIndex={-1}
            className={`${desktopBtnClass} w-10`}
          >
            <Camera className="w-4 h-4 text-sky-200" />
          </button>

          <FullscreenButton
            t={t}
            className="!h-10 !w-10 !rounded-[14px_7px_14px_7px]"
          />

          <button
            type="button"
            data-interactive="true"
            onMouseEnter={handleHover}
            onClick={handlePauseClick}
            aria-label={t.pausedTitle}
            title={t.pausedTitle}
            tabIndex={-1}
            className={`${desktopBtnClass} w-10`}
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* TOP-CENTER TRANSIENT ALERTS */}
      <div
        data-testid="top-center-toasts"
        className="fixed inset-x-0 top-20 z-20 flex flex-col items-center gap-1.5 pointer-events-none px-4"
      >
        {hud.patienceActive && (
          <div className="world-panel px-3.5 py-2 w-72 text-center dew-reveal">
            <div className="text-[11px] font-semibold text-stone-200 mb-1.5">
              {t.patienceHoldPrompt}
            </div>
            <div className="h-1.5 rounded-full bg-stone-800/90 overflow-hidden">
              <div
                className="h-full bg-amber-300 transition-transform duration-100 origin-left"
                style={patienceBarStyle}
              />
            </div>
          </div>
        )}
        {toastText && (
          <div
            data-testid="hud-toast"
            className="world-panel-dew text-emerald-100 font-medium max-w-md text-center dew-reveal world-text-shadow text-sm px-4 py-2"
          >
            {toastText}
          </div>
        )}
        {exitUnlockBanner && (
          <div
            data-testid="exit-unlock-banner"
            className="world-panel border-[#fbbf24]/75 bg-gradient-to-b from-[#172c1e]/95 to-[#091612]/95 px-5 py-2.5 text-center exit-banner-enter shadow-[0_0_28px_rgba(251,191,36,0.28)]"
          >
            <div className="font-display text-sm font-bold tracking-wide text-[#fde68a]">
              ✦ {t.pathOpenTitle} ✦
            </div>
            <div className="text-[11px] text-emerald-100/90 mt-0.5">
              {ctrl.exitDestSubtitle}
            </div>
          </div>
        )}
      </div>

      {/* OFF-SCREEN WAYPOINT ARROW OVERLAY */}
      <EdgeArrowOverlay
        edgeArrow={ctrl.guideMode !== 'off' && !dialogue ? hud.edgeArrow : null}
        targetDistance={ctrl.targetDistance}
        targetKind={hud.targetKind}
      />

      {/* WORLD-SPACE PROJECTED SPATIAL PROMPT */}
      {canUseWorldFloating && hud.worldPromptPos && ctrl.activePromptLabel && (
        <div
          data-testid="world-prompt"
          style={worldPromptStyle}
          className="fixed left-0 top-0 z-30 pointer-events-none dew-reveal transition-transform duration-75 will-change-transform"
        >
          {hud.nearbyPrompt ? (
            <button
              type="button"
              data-testid="nearby-interact-btn"
              onClick={handleInteractClick}
              className="pointer-events-auto world-jelly-btn h-9 px-3.5 rounded-[16px_8px_16px_8px] bg-emerald-400/95 hover:bg-emerald-300 border border-[#c2a35a]/70 text-[#051810] font-bold text-xs shadow-xl flex items-center gap-2 cursor-pointer"
            >
              <span className="font-mono-num px-1.5 py-0.5 rounded bg-[#051810]/15 text-[11px]">
                {isGamepad ? 'A' : formatBindingCode(settings.bindings.interact)}
              </span>
              <span className="whitespace-nowrap">{ctrl.activePromptLabel}</span>
            </button>
          ) : (
            <div className="world-panel-dew px-3 py-1 text-[11px] font-medium text-sky-100 world-text-shadow whitespace-nowrap">
              {ctrl.activePromptLabel}
            </div>
          )}
        </div>
      )}

      {/* LOWER-THIRD DRAGGABLE & PAGINATED DIALOGUE BOX */}
      {dialogue && (
        <aside
          ref={ctrl.dialogueCardRef}
          data-testid="dialogue-card"
          aria-live="polite"
          style={ctrl.dialogueDragStyle}
          className={`pointer-events-auto fixed z-40 overflow-hidden world-panel !bg-black/75 border-[#c2a35a]/50 dew-reveal space-y-1.5 w-[min(500px,calc(100vw-2rem))] p-3 ${
            ctrl.dragPos ? '' : 'bottom-[5.25rem] left-1/2 -translate-x-1/2'
          }`}
        >
          <div
            data-testid="dialogue-drag-handle"
            onPointerDown={ctrl.startDialogueDrag}
            title={ctrl.isRu ? 'Перетащите окно' : 'Drag window'}
            className="flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing touch-none select-none pb-1 border-b border-[#c2a35a]/25"
          >
            <div className="min-w-0 flex items-center gap-1.5">
              <GripHorizontal className="w-3.5 h-3.5 text-[#c2a35a]/70 shrink-0" />
              <span
                className="font-display font-bold leading-tight truncate text-sm sm:text-base"
                style={ctrl.speakerColorStyle}
              >
                {dialogue.speakerKey}
              </span>
              <span className="hidden sm:inline text-[10px] text-[#d6ccb4]/55 truncate">
                · {ctrl.isRu ? 'отойдите, чтобы закрыть' : 'walk away to close'}
              </span>
            </div>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleCloseDialogueClick}
              aria-label={t.close}
              title={t.close}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-black/50 hover:bg-[#c2a35a]/20 border border-[#c2a35a]/30 text-[#f3ead8] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[16px] text-[#f5f0e6] leading-snug world-text-shadow">
            {ctrl.dialoguePages[ctrl.safeDialoguePage] ?? ''}
          </p>

          {ctrl.isLastDialoguePage && dialogue.canNameEntity && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ctrl.dropletNameInput.trim()) return;
                audioEngine.playMenuClick('droplet');
                onNameDroplet(
                  dialogue.canNameEntity!.id,
                  dialogue.canNameEntity!.type,
                  ctrl.dropletNameInput.trim()
                );
                ctrl.setDropletNameInput('');
              }}
              className="flex items-center gap-1.5 pt-0.5"
            >
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  data-testid="droplet-name-input"
                  value={ctrl.dropletNameInput}
                  onChange={(e) => {
                    audioEngine.playTypeScratch();
                    ctrl.setDropletNameInput(e.target.value);
                  }}
                  placeholder={t.nameDropletPrompt}
                  maxLength={24}
                  className="w-full h-9 text-xs sm:text-sm pl-2.5 pr-7 rounded-lg bg-black/65 border border-[#c2a35a]/40 text-emerald-50 focus:outline-none focus:border-[#c2a35a]"
                />
                {ctrl.dropletNameInput.length > 0 && (
                  <button
                    type="button"
                    aria-label="Clear name"
                    onClick={() => ctrl.setDropletNameInput('')}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 rounded flex items-center justify-center text-emerald-200/65 hover:text-emerald-50 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="world-jelly-btn h-9 px-3.5 text-xs rounded-lg bg-sky-400 hover:bg-sky-300 text-[#041418] font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.saveName}
              </button>
            </form>
          )}

          {ctrl.isLastDialoguePage && dialogue.choices && dialogue.choices.length > 0 && (
            <div className="flex flex-col gap-1.5 pt-0.5">
              {dialogue.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onMouseEnter={handleHover}
                  onClick={() => {
                    audioEngine.playMenuClick('droplet');
                    onDialogueChoice(c.id);
                  }}
                  className="world-jelly-btn min-h-[38px] px-3 py-1.5 text-xs sm:text-sm rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07130e] font-bold text-left leading-snug cursor-pointer"
                >
                  {c.labelKey}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#c2a35a]/20">
            <div className="flex items-center gap-1.5 text-[11px] text-[#d6ccb4]/80">
              <span>{ctrl.advanceHint}</span>
              {ctrl.totalDialoguePages > 1 && (
                <span
                  data-testid="dialogue-page-indicator"
                  className="font-mono-num px-1.5 py-0.5 rounded bg-black/50 border border-[#c2a35a]/35 text-[#e8d5a3]"
                >
                  {ctrl.safeDialoguePage + 1}/{ctrl.totalDialoguePages}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {ctrl.hasPrevDialoguePage && (
                <button
                  type="button"
                  data-testid="dialogue-prev-btn"
                  onClick={ctrl.handlePrevDialogue}
                  className="world-jelly-btn min-h-[38px] px-3 rounded-lg bg-black/55 hover:bg-[#c2a35a]/15 border border-[#c2a35a]/35 text-[#f3ead8] font-medium text-xs cursor-pointer"
                >
                  {ctrl.isRu ? 'Назад' : 'Back'}
                </button>
              )}
              {(!ctrl.isLastDialoguePage || !ctrl.hasBlockingChoices) && (
                <button
                  type="button"
                  data-testid="dialogue-next-btn"
                  onClick={ctrl.handleAdvanceDialogue}
                  className="world-jelly-btn min-h-[38px] px-4 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{ctrl.nextLabel}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* DESKTOP BOTTOM-LEFT: CIRCULAR DEW MINIMAP + SNAIL-SHELL MUSIC BOX */}
      <Minimap hud={hud} isCompactUi={false} />
      <MusicControls variant="hud-desktop" t={t} lang={settings.language} />

      {/* DESKTOP RADIAL WHEEL (TAB) */}
      <RadialMenu
        t={t}
        hud={hud}
        disabled={Boolean(dialogue)}
        onJump={onJump}
        onTun={onTun}
        onJelly={onJelly}
        onSense={onSense}
      />

      {/* DESKTOP BOTTOM-CENTER ABILITY DOCK (Adapts Keyboard vs Gamepad A/B/X/Y) */}
      <div className="fixed inset-x-0 bottom-4 px-4 flex justify-center pointer-events-none">
        <DesktopControls
          t={t}
          settings={settings}
          hud={hud}
          inputMode={inputMode}
          onJump={onJump}
          onTun={onTun}
          onJelly={onJelly}
          onSense={onSense}
          onResetCamera={onResetCamera}
        />
      </div>

      {/* DESKTOP BOTTOM-RIGHT PERSISTENT JUICY EXIT CTA */}
      {chapterReadyBanner && !dialogue && (
        <button
          type="button"
          data-testid="cta-next-level"
          data-interactive="true"
          onClick={handleProceedClick}
          className="fixed bottom-[5.75rem] xl:bottom-4 right-5 z-30 pointer-events-auto cta-juicy min-h-[56px] px-5 py-2.5 rounded-full border border-[#fef3c7]/80 font-display font-bold text-sm sm:text-base flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{saveState.chapter === 14 ? t.ctaNextLevelFinale : t.ctaNextLevel}</span>
          <ArrowRight className="w-4 h-4 cta-arrow-nudge shrink-0" />
        </button>
      )}
    </div>
  );
};

export const DesktopHUD = React.memo(DesktopHUDInner);

import React, { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronRight,
  Compass,
  Droplets,
  GripHorizontal,
  LocateFixed,
  MoreHorizontal,
  Pause,
  Sparkles,
  Sprout,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { audioEngine } from '../game/audioEngine';
import { GameHUDProps, useHudController } from '../hooks/useHudController';
import { getChapterTitle, pickText, TranslationKeys } from '../i18n/translations';
import { EdgeArrowOverlay } from './EdgeArrowOverlay';
import { MobileControls } from './MobileControls';
import { MusicControls } from './MusicControls';
import { QuestTracker } from './QuestTracker';

const COMPOSURE_PIP_INDICES = [0, 1, 2] as const;
const TUN_VEIL_STYLE_CHALLENGE: React.CSSProperties = {
  background:
    'radial-gradient(circle at center, rgba(12, 9, 5, 0.16) 28%, rgba(8, 6, 3, 0.72) 100%)',
};
const TUN_VEIL_STYLE_STANDARD: React.CSSProperties = {
  background:
    'radial-gradient(circle at center, rgba(10, 8, 4, 0.42) 18%, rgba(5, 4, 2, 0.88) 78%)',
};

const MobileHUDInner: React.FC<GameHUDProps> = (props) => {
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
    isLandscapePhone,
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
    onStickMove,
    onDialogueChoice,
    onNameDroplet,
    onCloseDialogue,
    onCapturePhoto,
    onProceedNextChapter,
    onToggleGuideMode,
  } = props;

  const [questSheetOpen, setQuestSheetOpen] = useState(false);
  const [utilityDrawerOpen, setUtilityDrawerOpen] = useState(false);

  const ctrl = useHudController(props, {
    maxCharsPerPage: isLandscapePhone ? 58 : 82,
    dragMargin: 6,
    includeMobileStep: true,
  });

  const moistureScaleStyle = useMemo<React.CSSProperties>(
    () => ({ transform: `scaleX(${Math.max(0, Math.min(1, hud.moisture / 100))})` }),
    [hud.moisture]
  );

  const energyScaleStyle = useMemo<React.CSSProperties>(
    () => ({ transform: `scaleX(${Math.max(0, Math.min(1, hud.chewingEnergy / 100))})` }),
    [hud.chewingEnergy]
  );

  const patienceScaleStyle = useMemo<React.CSSProperties>(
    () => ({ transform: `scaleX(${Math.min(1, hud.patienceProgress)})` }),
    [hud.patienceProgress]
  );

  const waterAngleDeg =
    hud.waterSenseActive && hud.nearestWaterAngle !== null
      ? Math.round((hud.nearestWaterAngle * 180) / Math.PI)
      : null;
  const radarCompassStyle = useMemo<React.CSSProperties | undefined>(
    () => (waterAngleDeg !== null ? { transform: `rotate(${waterAngleDeg}deg)` } : undefined),
    [waterAngleDeg]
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

  const handleToggleQuestSheet = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audioEngine.playMenuClick('moss');
    setUtilityDrawerOpen(false);
    setQuestSheetOpen((v) => !v);
  }, []);

  const handleResetViewClick = useCallback(() => {
    audioEngine.playMenuClick('moss');
    onResetCamera();
  }, [onResetCamera]);

  const handleToggleUtilityDrawer = useCallback(() => {
    audioEngine.playMenuClick('moss');
    setQuestSheetOpen(false);
    setUtilityDrawerOpen((v) => !v);
  }, []);

  const handlePauseBtnClick = useCallback(() => {
    audioEngine.playMenuClick('chitin');
    onOpenPause();
  }, [onOpenPause]);

  const handleCloseUtilityDrawer = useCallback(() => setUtilityDrawerOpen(false), []);

  const handleDrawerDiaryClick = useCallback(() => {
    setUtilityDrawerOpen(false);
    onOpenDiary();
  }, [onOpenDiary]);

  const handleDrawerPhotoClick = useCallback(() => {
    setUtilityDrawerOpen(false);
    onTogglePhotoMode();
  }, [onTogglePhotoMode]);

  const handleDrawerMuteClick = useCallback(() => {
    audioEngine.playMenuClick('moss');
    onToggleMute();
  }, [onToggleMute]);

  const handleDrawerPauseClick = useCallback(() => {
    setUtilityDrawerOpen(false);
    onOpenPause();
  }, [onOpenPause]);

  const handleOpenQuestFromStepPill = useCallback(() => {
    audioEngine.playMenuClick('moss');
    setUtilityDrawerOpen(false);
    setQuestSheetOpen(true);
  }, []);

  const handleInteractClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      audioEngine.playMenuClick('droplet');
      onInteract();
    },
    [onInteract]
  );

  const handleCloseDialogueClick = useCallback(() => {
    audioEngine.playMenuClick('moss');
    onCloseDialogue();
  }, [onCloseDialogue]);

  const handleProceedClick = useCallback(() => {
    audioEngine.playMenuClick('droplet');
    onProceedNextChapter();
  }, [onProceedNextChapter]);

  const handleDrawerGuideClick = useCallback(() => {
    audioEngine.playMenuClick('moss');
    onToggleGuideMode?.();
  }, [onToggleGuideMode]);

  if (isPhotoMode) {
    const doneIds = saveState.puzzles.photoDoneIds ?? [];
    return (
      <div
        data-testid="photo-mode-overlay"
        data-hud-variant="mobile"
        className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] px-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto world-panel !bg-[#06120e]/85 border-[#c2a35a]/45 px-2.5 py-1.5 max-w-[54vw] space-y-0.5">
            {ctrl.photoChallenges.map((c) => {
              const done = doneIds.includes(c.id);
              return (
                <div
                  key={c.id}
                  className={`text-[10px] truncate ${
                    done ? 'text-emerald-300 line-through opacity-75' : 'text-emerald-50'
                  }`}
                >
                  {done ? '✓ ' : '○ '}
                  {pickText(settings.language, c.title)}
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            {onCapturePhoto && (
              <button
                type="button"
                data-testid="photo-capture-btn"
                onClick={handleCaptureClick}
                className="pointer-events-auto inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-full bg-[#c2a35a] text-[#120e05] text-xs font-bold cursor-pointer shadow-lg touch-manipulation"
              >
                <Camera className="w-4 h-4" />
                <span>{t.takePhoto}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExitPhotoClick}
              className="pointer-events-auto inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-full bg-[#06120e]/85 border border-[#c2a35a]/50 text-emerald-100 text-xs font-semibold cursor-pointer shadow-lg touch-manipulation"
            >
              <X className="w-4 h-4" />
              <span>{t.exitPhotoMode}</span>
            </button>
          </div>
        </div>
        <div className="flex justify-center">
          <span className="text-[11px] text-emerald-100/90 bg-[#06120e]/80 border border-[#c2a35a]/35 px-3 py-1 rounded-full">
            {ctrl.isRu
              ? 'Касание — поворот · Щипок — масштаб'
              : 'Drag to Orbit · Pinch to Zoom'}
          </span>
        </div>
      </div>
    );
  }

  const topActionBtnClass = isLandscapePhone
    ? 'world-jelly-btn inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#06120e]/80 border border-[#c2a35a]/45 text-emerald-100 active:scale-95 transition-transform cursor-pointer shrink-0 touch-manipulation'
    : 'world-jelly-btn inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#06120e]/80 border border-[#c2a35a]/45 text-emerald-100 active:scale-95 transition-transform cursor-pointer shrink-0 touch-manipulation';

  const showVirtualTouchPad =
    settings.touchControlsMode === 'always' ||
    (settings.touchControlsMode !== 'off' && inputMode !== 'gamepad');

  return (
    <div
      data-testid="mobile-hud"
      data-hud-variant="mobile"
      data-input-mode={inputMode}
      className="fixed inset-0 z-20 pointer-events-none"
    >
      {/* Tun barrel sensory blindness veil */}
      {hud.isTun && (
        <div
          aria-hidden="true"
          data-testid="tun-sensory-veil"
          className={`fixed inset-0 pointer-events-none transition-opacity duration-500 ${
            settings.reducedEffects ? '' : 'backdrop-blur-[2px]'
          }`}
          style={saveState.barrelChallenge ? TUN_VEIL_STYLE_CHALLENGE : TUN_VEIL_STYLE_STANDARD}
        />
      )}

      {/* Peripheral vignette */}
      {ctrl.showVignette && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-500"
          style={ctrl.vignetteStyle}
        />
      )}

      {/* 1) SINGLE SLIM TOP TELEMETRY RAIL — keeps center 40% & bottom thumb zones untouched */}
      <header
        data-testid="mobile-top-rail"
        className={`fixed top-0 inset-x-0 z-30 ${
          isLandscapePhone
            ? 'pt-[max(0.25rem,env(safe-area-inset-top))] px-2.5'
            : 'pt-[max(0.375rem,env(safe-area-inset-top))] px-2.5'
        } flex items-center justify-between gap-2`}
      >
        {/* Top-Left Compact Vitals Capsule (1-line horizontal pill, tap to reveal objective drawer) */}
        <div className="relative min-w-0 flex-1 max-w-[calc(100vw-142px)]">
          <button
            type="button"
            data-testid="top-left-resources"
            aria-expanded={questSheetOpen}
            onClick={handleToggleQuestSheet}
            className={`pointer-events-auto w-full ${
              isLandscapePhone ? 'h-9 px-2' : 'h-11 px-2.5'
            } rounded-full bg-[#06120e]/80 border flex items-center gap-2 text-left touch-manipulation cursor-pointer ${
              ctrl.isStressed ? 'border-amber-300/70 ui-tremor' : 'border-[#c2a35a]/45'
            }`}
          >
            {/* Moisture Mini-Bar */}
            <div className="flex items-center gap-1 min-w-0 flex-1">
              <Droplets className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <div className="flex-1 min-w-[26px]">
                <div className="text-[10px] font-mono-num font-bold text-white leading-none mb-0.5">
                  {ctrl.showShapeBadge ? '◆ ' : ''}
                  {hud.moisture}%
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-400 origin-left transition-transform duration-150"
                    style={moistureScaleStyle}
                  />
                </div>
              </div>
            </div>

            {/* Algae Mini-Bar */}
            <div className="flex items-center gap-1 min-w-0 flex-1">
              <Sprout className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <div className="flex-1 min-w-[26px]">
                <div className="text-[10px] font-mono-num font-bold text-white leading-none mb-0.5">
                  {ctrl.showShapeBadge ? '● ' : ''}
                  {hud.chewingEnergy}%
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-400 origin-left transition-transform duration-150"
                    style={energyScaleStyle}
                  />
                </div>
              </div>
            </div>

            {/* Chapter & Legs Pill + Expand Chevron */}
            <div className="flex items-center gap-1 pl-1.5 border-l border-[#c2a35a]/30 shrink-0">
              <span className="text-[10px] font-mono-num font-semibold text-[#f3ead8]">
                {saveState.chapter}·{hud.legsCount}/8
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#c2a35a] transition-transform ${
                  questSheetOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {/* Expandable Quest Sheet (only opens on tap, tucked right under top-left rail) */}
          {questSheetOpen && (
            <div
              data-testid="mobile-quest-drawer"
              className="pointer-events-auto absolute top-12 left-0 w-[min(290px,calc(100vw-1.5rem))] world-panel !bg-black/75 border-[#c2a35a]/50 p-3 space-y-2 dew-reveal z-50"
            >
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#c2a35a]/25">
                <span className="font-display text-xs font-semibold text-[#f3ead8] truncate">
                  {getChapterTitle(t, saveState.chapter)} · {t.dayLabel} {saveState.dayCount}
                </span>
                <span
                  data-testid="composure-dewdrops"
                  className="inline-flex items-center gap-0.5 shrink-0"
                  aria-label="Composure vitality"
                >
                  {COMPOSURE_PIP_INDICES.map((idx) => (
                    <Droplets
                      key={idx}
                      className={`w-3 h-3 ${
                        idx < ctrl.composurePips
                          ? 'text-sky-300 fill-sky-300/40'
                          : 'text-sky-200/25'
                      }`}
                    />
                  ))}
                </span>
              </div>
              <QuestTracker
                t={t}
                saveState={saveState}
                guideMode={ctrl.guideMode}
                fallbackSummary={ctrl.typedObjective}
                compact
                targetDistance={ctrl.targetDistance}
                targetBearingRad={ctrl.targetBearingRad}
                isRu={ctrl.isRu}
                onToggleGuideMode={onToggleGuideMode}
              />
            </div>
          )}
        </div>

        {/* Top-Right Compact Utility Circle Trio (>=44x44px) */}
        <div className="pointer-events-auto relative flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="mobile-reset-view"
            onClick={handleResetViewClick}
            aria-label={t.resetCamera}
            title={t.resetCamera}
            className={topActionBtnClass}
          >
            <LocateFixed className="w-4 h-4 text-sky-200" />
          </button>

          <button
            type="button"
            data-testid="mobile-drawer-toggle"
            onClick={handleToggleUtilityDrawer}
            aria-label={t.moreMenu}
            title={t.moreMenu}
            aria-expanded={utilityDrawerOpen}
            className={topActionBtnClass}
          >
            <MoreHorizontal className="w-4 h-4 text-[#c2a35a]" />
          </button>

          <button
            type="button"
            onClick={handlePauseBtnClick}
            aria-label={t.pausedTitle}
            title={t.pausedTitle}
            className={topActionBtnClass}
          >
            <Pause className="w-4 h-4" />
          </button>

          {/* Top-Right Utility & Music Drawer */}
          {utilityDrawerOpen && (
            <div
              data-testid="mobile-utility-drawer"
              className="absolute top-12 right-0 w-[min(276px,calc(100vw-1.5rem))] world-panel !bg-black/80 border-[#c2a35a]/50 p-2.5 space-y-2 dew-reveal z-50"
            >
              <div className="flex items-center justify-between pb-1 border-b border-[#c2a35a]/25">
                <span className="text-[11px] font-semibold text-[#efe6d2]">{t.moreMenu}</span>
                <button
                  type="button"
                  onClick={handleCloseUtilityDrawer}
                  aria-label={t.close}
                  className="w-9 h-9 rounded-lg bg-black/55 border border-[#c2a35a]/30 flex items-center justify-center text-emerald-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={handleDrawerDiaryClick}
                  aria-label={t.abilityDiary}
                  className="world-jelly-btn h-11 rounded-xl bg-black/55 border border-[#c2a35a]/35 flex items-center justify-center text-emerald-100 cursor-pointer active:scale-95 touch-manipulation"
                >
                  <BookOpen className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDrawerPhotoClick}
                  aria-label={t.photoMode}
                  className="world-jelly-btn h-11 rounded-xl bg-black/55 border border-[#c2a35a]/35 flex items-center justify-center text-sky-200 cursor-pointer active:scale-95 touch-manipulation"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDrawerMuteClick}
                  aria-label={settings.muted ? t.unmuteAudio : t.muteAudio}
                  className="world-jelly-btn h-11 rounded-xl bg-black/55 border border-[#c2a35a]/35 flex items-center justify-center text-emerald-100 cursor-pointer active:scale-95 touch-manipulation"
                >
                  {settings.muted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDrawerPauseClick}
                  aria-label={t.pausedTitle}
                  className="world-jelly-btn h-11 rounded-xl bg-black/55 border border-[#c2a35a]/35 flex items-center justify-center text-[#c2a35a] cursor-pointer active:scale-95 touch-manipulation"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
              {onToggleGuideMode && (
                <button
                  type="button"
                  data-testid="mobile-guide-toggle"
                  onClick={handleDrawerGuideClick}
                  aria-pressed={ctrl.guideMode !== 'off'}
                  className={`w-full h-10 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer active:scale-95 touch-manipulation ${
                    ctrl.guideMode !== 'off'
                      ? 'bg-cyan-400/20 border-cyan-300/55 text-cyan-100'
                      : 'bg-black/55 border-[#c2a35a]/35 text-emerald-100/75'
                  }`}
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>{ctrl.guideMode !== 'off' ? t.guideOnBadge : t.guideOffBadge}</span>
                </button>
              )}
              <MusicControls
                variant="title"
                t={t}
                lang={settings.language}
                isCompactUi={true}
                isLandscapePhone={isLandscapePhone}
              />
            </div>
          )}
        </div>
      </header>

      {/* 2) SUB-TOP PERIPHERAL BAND (Top 8%..24% ONLY — leaves center 40% completely unobstructed) */}
      <div
        data-testid="mobile-upper-band"
        className={`fixed inset-x-2.5 z-20 flex items-center justify-center gap-1.5 pointer-events-none ${
          isLandscapePhone
            ? 'top-[calc(2.65rem+env(safe-area-inset-top))] flex-row flex-wrap'
            : 'top-[calc(3.45rem+env(safe-area-inset-top))] flex-col'
        }`}
      >
        {/* Slim horizontal micro-status chips */}
        {(hud.isTun ||
          hud.isJelly ||
          hud.waterSenseActive ||
          hud.calmBuffSeconds > 0 ||
          hud.baronGustWarning ||
          hud.inThermalUpdraft ||
          hud.frostChillActive ||
          hud.weatherFront ||
          (hud.quietHourProgress ?? 0) > 0.04 ||
          hud.chaoticEraActive ||
          hud.microClimate !== 'neutral' ||
          (saveState.chapter === 3 && hud.ch3EvaporationRatio > 0.05) ||
          saveState.chapter === 5) && (
          <div
            data-testid="top-left-status-badges"
            className="flex flex-wrap items-center justify-center gap-1 max-w-full"
          >
            {hud.isTun && (
              <span className="world-panel border-amber-300/50 text-amber-100 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                {t.tunActiveBadge}
              </span>
            )}
            {hud.isJelly && (
              <span className="world-panel-dew border-teal-300/50 text-teal-100 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                {t.jellyActiveBadge}
              </span>
            )}
            {hud.waterSenseActive && hud.nearestWaterAngle !== null && (
              <span
                data-testid="spiderweb-dew-radar"
                className="world-panel-dew border-sky-300/45 text-sky-100 text-[10px] font-mono-num px-2 py-0.5 rounded-full inline-flex items-center gap-1"
              >
                <Compass
                  className="w-3 h-3 text-sky-300 transition-transform duration-150"
                  style={radarCompassStyle}
                />
                {hud.nearestWaterDist !== null ? `${hud.nearestWaterDist.toFixed(1)}m` : t.dewRadarLabel}
              </span>
            )}
            {hud.calmBuffSeconds > 0 && (
              <span className="world-panel border-emerald-300/50 text-emerald-100 text-[10px] font-mono-num px-2 py-0.5 rounded-full">
                {t.innerCalmBadge} · {hud.calmBuffSeconds}s
              </span>
            )}
            {hud.baronGustWarning && (
              <span className="world-panel border-amber-400/70 text-amber-100 text-[10px] font-semibold animate-pulse px-2 py-0.5 rounded-full">
                {saveState.chapter === 11 ? t.dustGaleWarningBadge : t.baronGustWarningBadge}
              </span>
            )}
            {hud.inThermalUpdraft && (
              <span
                data-testid="thermal-updraft-badge"
                className="world-panel-dew border-cyan-300/60 text-cyan-100 text-[10px] font-semibold px-2 py-0.5 rounded-full"
              >
                {t.thermalUpdraftBadge}
              </span>
            )}
            {hud.frostChillActive && (
              <span
                data-testid="frost-chill-badge"
                className="world-panel border-sky-300/70 text-sky-100 text-[10px] font-semibold animate-pulse px-2 py-0.5 rounded-full"
              >
                {t.frostChillBadge}
              </span>
            )}
            {hud.weatherFront && (
              <span
                data-testid="weather-front-badge"
                className="world-panel border-[#c2a35a]/35 text-emerald-100/90 text-[10px] font-medium px-2 py-0.5 rounded-full"
              >
                {t[`weather_${hud.weatherFront}`]}
              </span>
            )}
            {(hud.quietHourProgress ?? 0) > 0.04 && (
              <span
                data-testid="quiet-hour-badge"
                className="world-panel-dew border-teal-300/50 text-teal-100 text-[10px] font-mono-num px-2 py-0.5 rounded-full"
              >
                {t.quietHourBadge} · {Math.round((hud.quietHourProgress ?? 0) * 100)}%
              </span>
            )}
            {(saveState.chapter === 5 || saveState.chapter === 14) && hud.chaoticEraActive && (
              <span
                data-testid="chaotic-era-badge"
                className="world-panel border-amber-400/65 text-amber-200 text-[10px] font-semibold px-2 py-0.5 rounded-full"
              >
                {t.chaoticEraBanner} · {hud.sunRisesSoFar ?? 0}
              </span>
            )}
            {hud.microClimate !== 'neutral' && (
              <span
                data-testid="microclimate-badge"
                className={`world-panel-dew text-[10px] font-medium px-2 py-0.5 rounded-full ${
                  hud.microClimate === 'dew_oasis'
                    ? 'border-sky-300/45 text-sky-100'
                    : 'border-orange-300/45 text-orange-100'
                }`}
              >
                {hud.microClimate === 'dew_oasis'
                  ? ctrl.isRu
                    ? 'Росяной оазис −35%'
                    : 'Dew Oasis −35%'
                  : ctrl.isRu
                    ? 'Тёплый сквозняк +25%'
                    : 'Warm Draft +25%'}
              </span>
            )}
            {saveState.chapter === 3 && hud.ch3EvaporationRatio > 0.05 && (
              <span className="world-panel border-amber-300/40 text-amber-100 text-[10px] px-2 py-0.5 rounded-full">
                {t.noonWarmthBadge} · {Math.round(hud.ch3EvaporationRatio * 100)}%
              </span>
            )}
            {saveState.chapter === 5 && (
              <span
                data-testid="fridge-lamp-badge"
                className={`world-panel text-[10px] px-2 py-0.5 rounded-full ${
                  hud.fridgeLampOn !== false
                    ? 'border-amber-200/45 text-amber-100'
                    : 'border-slate-400/40 text-slate-200'
                }`}
              >
                {hud.fridgeLampOn !== false
                  ? ctrl.isRu
                    ? 'Лампа · Свет'
                    : 'Lamp · Lit'
                  : ctrl.isRu
                    ? 'Лампа · Тишь'
                    : 'Lamp · Dark'}
              </span>
            )}
          </div>
        )}

        {/* Patience Meter / Toast / Chapter Exit CTA in upper band */}
        {hud.patienceActive && (
          <div className="world-panel px-3 py-1.5 w-56 text-center dew-reveal">
            <div className="text-[10px] font-semibold text-stone-200 mb-1">
              {t.patienceHoldPrompt}
            </div>
            <div className="h-1.5 rounded-full bg-stone-800/90 overflow-hidden">
              <div
                className="h-full bg-amber-300 transition-transform duration-100 origin-left"
                style={patienceScaleStyle}
              />
            </div>
          </div>
        )}

        {toastText && (
          <div
            data-testid="hud-toast"
            className="world-panel-dew text-emerald-100 font-medium max-w-xs text-center dew-reveal world-text-shadow text-[11px] px-3 py-1.5"
          >
            {toastText}
          </div>
        )}

        {exitUnlockBanner && (
          <div
            data-testid="exit-unlock-banner"
            className="world-panel border-[#fbbf24]/75 bg-gradient-to-b from-[#172c1e]/95 to-[#091612]/95 px-4 py-2 text-center exit-banner-enter shadow-[0_0_24px_rgba(251,191,36,0.28)]"
          >
            <div className="font-display text-xs font-bold tracking-wide text-[#fde68a]">
              ✦ {t.pathOpenTitle} ✦
            </div>
            <div className="text-[10px] text-emerald-100/90 mt-0.5">
              {ctrl.exitDestSubtitle}
            </div>
          </div>
        )}

        {ctrl.guideMode !== 'off' &&
          !dialogue &&
          !questSheetOpen &&
          !toastText &&
          !hud.nearbyPrompt &&
          !exitUnlockBanner &&
          ctrl.activeMobileStep && (
            <button
              type="button"
              data-testid="mobile-active-step-pill"
              onClick={handleOpenQuestFromStepPill}
              className={`pointer-events-auto max-w-[92vw] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium ${
                settings.reducedEffects ? '' : 'backdrop-blur-md'
              } shadow-md touch-manipulation cursor-pointer ${
                ctrl.activeMobileStep.kind === 'exit' && ctrl.activeMobileStep.current > 0
                  ? 'bg-amber-950/88 border-amber-300/65 text-amber-100'
                  : settings.reducedEffects
                    ? 'bg-[#061414]/92 border-cyan-300/45 text-emerald-50'
                    : 'bg-[#061414]/78 border-cyan-300/45 text-emerald-50'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  ctrl.activeMobileStep.kind === 'exit' && ctrl.activeMobileStep.current > 0
                    ? 'bg-amber-300'
                    : 'bg-cyan-300'
                }`}
              />
              <span className="truncate max-w-[58vw]">
                {t[ctrl.activeMobileStep.labelKey as keyof TranslationKeys] ??
                  ctrl.activeMobileStep.labelKey}
              </span>
              {ctrl.activeMobileStep.total > 1 ? (
                <span className="font-mono-num text-[10px] text-cyan-200 shrink-0">
                  {ctrl.activeMobileStep.current}/{ctrl.activeMobileStep.total}
                </span>
              ) : typeof ctrl.targetDistance === 'number' && ctrl.targetDistance > 2 ? (
                <span className="font-mono-num text-[10px] text-cyan-200 shrink-0">
                  {ctrl.targetDistance}m
                </span>
              ) : null}
              <ChevronDown className="w-3 h-3 text-[#c2a35a] shrink-0" />
            </button>
          )}

        {/* Nearby Prompt Chip in upper band — never in center 40% or behind thumb controls */}
        {!dialogue && ctrl.activePromptLabel && (
          <div>
            {hud.nearbyPrompt ? (
              <button
                type="button"
                data-testid="nearby-interact-btn"
                onClick={handleInteractClick}
                className={`pointer-events-auto world-jelly-btn ${
                  isLandscapePhone ? 'min-h-[34px] px-3 text-[11px]' : 'min-h-[42px] px-4 text-xs'
                } rounded-full bg-emerald-400/95 border border-[#c2a35a]/75 text-[#051810] font-bold shadow-lg cursor-pointer active:scale-95 touch-manipulation`}
              >
                {ctrl.activePromptLabel}
              </button>
            ) : (
              <div className="world-panel-dew px-3 py-1 rounded-full text-[11px] font-medium text-sky-100 world-text-shadow">
                {ctrl.activePromptLabel}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3) UPPER-ANCHORED COMPACT MOBILE DIALOGUE SHEET (never behind thumbs or center 40%) */}
      {dialogue && (
        <aside
          ref={ctrl.dialogueCardRef}
          data-testid="dialogue-card"
          data-hud-variant="mobile"
          aria-live="polite"
          style={ctrl.dialogueDragStyle}
          className={`pointer-events-auto fixed z-40 overflow-hidden world-panel !bg-[#06120e]/90 border-[#c2a35a]/55 dew-reveal ${
            isLandscapePhone ? 'space-y-1 p-2' : 'space-y-1.5 p-2.5'
          } ${
            ctrl.dragPos
              ? ''
              : isLandscapePhone
                ? 'top-[calc(2.65rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2'
                : 'top-[calc(3.45rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2'
          } ${
            isLandscapePhone
              ? 'w-[min(440px,74vw)]'
              : 'w-[min(400px,calc(100vw-1rem))]'
          }`}
        >
          <div
            data-testid="dialogue-drag-handle"
            onPointerDown={ctrl.startDialogueDrag}
            className="flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing touch-none select-none pb-1 border-b border-[#c2a35a]/25"
          >
            <div className="min-w-0 flex items-center gap-1.5">
              <GripHorizontal className="w-3.5 h-3.5 text-[#c2a35a]/75 shrink-0" />
              <span
                className="font-display font-bold leading-tight truncate text-sm"
                style={ctrl.speakerColorStyle}
              >
                {dialogue.speakerKey}
              </span>
            </div>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleCloseDialogueClick}
              aria-label={t.close}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-black/50 border border-[#c2a35a]/30 text-[#f3ead8] cursor-pointer shrink-0 touch-manipulation"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p
            onClick={() => {
              if (!ctrl.isLastDialoguePage || !ctrl.hasBlockingChoices) {
                ctrl.handleAdvanceDialogue();
              }
            }}
            className="text-[15px] text-[#f5f0e6] leading-snug world-text-shadow cursor-pointer"
          >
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
              className="flex items-center gap-1.5"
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
                  className="w-full h-9 text-xs pl-2.5 pr-7 rounded-lg bg-black/65 border border-[#c2a35a]/40 text-emerald-50 focus:outline-none focus:border-[#c2a35a]"
                />
                {ctrl.dropletNameInput.length > 0 && (
                  <button
                    type="button"
                    aria-label="Clear name"
                    onClick={() => ctrl.setDropletNameInput('')}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 rounded flex items-center justify-center text-emerald-200/65 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="world-jelly-btn h-9 px-3 text-xs rounded-lg bg-sky-400 text-[#041418] font-bold cursor-pointer whitespace-nowrap shrink-0 touch-manipulation"
              >
                {t.saveName}
              </button>
            </form>
          )}

          {ctrl.isLastDialoguePage && dialogue.choices && dialogue.choices.length > 0 && (
            <div className="flex flex-col gap-1">
              {dialogue.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playMenuClick('droplet');
                    onDialogueChoice(c.id);
                  }}
                  className="world-jelly-btn min-h-[38px] px-2.5 py-1.5 text-xs rounded-lg bg-emerald-500 text-[#07130e] font-bold text-left leading-snug cursor-pointer touch-manipulation"
                >
                  {c.labelKey}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#c2a35a]/20">
            <div className="flex items-center gap-1.5 text-[10px] text-[#d6ccb4]/85">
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
            <div className="flex items-center gap-1 shrink-0">
              {ctrl.hasPrevDialoguePage && (
                <button
                  type="button"
                  data-testid="dialogue-prev-btn"
                  onClick={ctrl.handlePrevDialogue}
                  className="world-jelly-btn min-h-[38px] px-2.5 rounded-lg bg-black/55 border border-[#c2a35a]/35 text-[#f3ead8] font-medium text-xs cursor-pointer touch-manipulation"
                >
                  {ctrl.isRu ? 'Назад' : 'Back'}
                </button>
              )}
              {(!ctrl.isLastDialoguePage || !ctrl.hasBlockingChoices) && (
                <button
                  type="button"
                  data-testid="dialogue-next-btn"
                  onClick={ctrl.handleAdvanceDialogue}
                  className="world-jelly-btn min-h-[38px] px-3.5 rounded-lg bg-[#c2a35a] text-[#120e05] font-bold text-xs inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                >
                  <span>{ctrl.nextLabel}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* 4) THUMB-SAFE BOTTOM CORNERS (20-25% corner thumb ergonomics, 100% empty center dead zone) */}
      {showVirtualTouchPad ? (
        <MobileControls
          t={t}
          settings={settings}
          hud={hud}
          isLandscapePhone={isLandscapePhone}
          onStickMove={onStickMove}
          onJump={onJump}
          onInteract={onInteract}
          onTun={onTun}
          onJelly={onJelly}
          onSense={onSense}
        />
      ) : (
        <div
          data-testid="mobile-gamepad-pill"
          className="fixed bottom-4 inset-x-0 flex justify-center pointer-events-none"
        >
          <div className="pointer-events-auto world-panel !bg-black/60 border-[#c2a35a]/45 px-3 py-1.5 rounded-full flex items-center gap-3 text-[11px] text-[#f3ead8]">
            <span>A · {t.abilityJump}</span>
            <span>B · {t.abilityTun}</span>
            <span>X · {t.abilityJelly}</span>
            <span>Y · {t.abilitySense}</span>
          </div>
        </div>
      )}

      {/* OFF-SCREEN WAYPOINT ARROW OVERLAY */}
      <EdgeArrowOverlay
        edgeArrow={ctrl.guideMode !== 'off' && !dialogue && !questSheetOpen ? hud.edgeArrow : null}
        targetDistance={ctrl.targetDistance}
        targetKind={hud.targetKind}
      />

      {/* MOBILE BOTTOM-RIGHT PERSISTENT JUICY EXIT CTA (above 2x2 action grid) */}
      {chapterReadyBanner && !dialogue && (
        <button
          type="button"
          data-testid="cta-next-level"
          onClick={handleProceedClick}
          className={`fixed z-40 pointer-events-auto cta-juicy min-h-[46px] px-4 py-2 rounded-full border border-[#fef3c7]/80 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation ${
            isLandscapePhone
              ? 'bottom-[calc(9.1rem+env(safe-area-inset-bottom))] right-[calc(0.9rem+env(safe-area-inset-right))]'
              : 'bottom-[calc(10.75rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{saveState.chapter === 14 ? t.ctaNextLevelFinale : t.ctaNextLevel}</span>
          <ArrowRight className="w-3.5 h-3.5 cta-arrow-nudge shrink-0" />
        </button>
      )}
    </div>
  );
};

export const MobileHUD = React.memo(MobileHUDInner);

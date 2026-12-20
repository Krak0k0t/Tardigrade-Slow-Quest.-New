import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Globe,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LANGUAGES, TranslationKeys } from '../i18n/translations';
import { GameSaveState, GameSettings, LanguageCode } from '../game/types';
import { audioEngine } from '../game/audioEngine';

interface TitleScreenProps {
  t: TranslationKeys;
  settings: GameSettings;
  saveState: GameSaveState;
  hasExistingSave: boolean;
  isTransitioning: boolean;
  isCompactUi: boolean;
  isLandscapePhone: boolean;
  onStartNew: (mode?: 'normal' | 'bubble' | 'barrel') => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleMute: () => void;
  onToggleGuideMode?: () => void;
}

interface TooltipWrapperProps {
  label: string;
  hidden?: boolean;
  children: React.ReactNode;
}

const IconTooltipWrapper: React.FC<TooltipWrapperProps> = ({ label, hidden = false, children }) => (
  <div className="relative group inline-flex items-center justify-center">
    {children}
    {!hidden && (
      <span
        role="tooltip"
        className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-[#071510]/95 border border-emerald-200/35 text-[11px] font-semibold text-emerald-50 whitespace-nowrap shadow-xl opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100 transition-all duration-150 z-50"
      >
        {label}
      </span>
    )}
  </div>
);

/**
 * Translucent bioluminescent Rotifer ("Коловратка") Play button figure:
 * twin spinning ciliary corona wheels, glowing mastax core, segmented telescoping foot with two toes.
 * When activated, crawls off the right edge of the viewport before launching the game.
 */
const RotiferFigure: React.FC<{ isLandscapePhone: boolean }> = React.memo(({ isLandscapePhone }) => (
  <svg
    viewBox="0 0 112 68"
    className={`${
      isLandscapePhone ? 'w-20 h-12' : 'w-24 h-14'
    } drop-shadow-[0_4px_16px_rgba(34,211,238,0.5)] overflow-visible`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="rotiferBodyGrad" x1="0%" y1="20%" x2="100%" y2="80%">
        <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0.92" />
        <stop offset="55%" stopColor="#22d3ee" stopOpacity="0.88" />
        <stop offset="100%" stopColor="#a5f3fc" stopOpacity="0.95" />
      </linearGradient>
      <radialGradient id="rotiferCoreGlow" cx="55%" cy="50%" r="45%">
        <stop offset="0%" stopColor="#ecfeff" stopOpacity="0.95" />
        <stop offset="60%" stopColor="#34d399" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#0891b2" stopOpacity="0" />
      </radialGradient>
    </defs>

    <g className="rotifer-body">
      {/* Segmented telescoping tail-foot & twin toes */}
      <path
        d="M28 34 C20 35, 14 37, 8 40 C12 42, 19 42, 27 39 Z"
        fill="#5eead4"
        fillOpacity="0.8"
        stroke="#ecfeff"
        strokeWidth="1.2"
        strokeOpacity="0.65"
      />
      <path
        d="M11 39 L4 35 M10 41 L3 44"
        stroke="#a7f3d0"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <line x1="22" y1="35" x2="21" y2="40" stroke="#ecfeff" strokeOpacity="0.5" strokeWidth="1" />
      <line x1="16" y1="36.5" x2="15.5" y2="41" stroke="#ecfeff" strokeOpacity="0.5" strokeWidth="1" />

      {/* Main pear-shaped lorica / torso */}
      <path
        d="M25 34 C26 20, 44 13, 66 16 C79 18, 86 24, 88 34 C86 44, 79 50, 66 52 C44 55, 26 48, 25 34 Z"
        fill="url(#rotiferBodyGrad)"
        stroke="#cffafe"
        strokeWidth="1.6"
      />

      {/* Translucent internal mastax & digestive glow */}
      <ellipse cx="56" cy="34" rx="18" ry="11" fill="url(#rotiferCoreGlow)" />
      <ellipse cx="52" cy="34" rx="6" ry="4.5" fill="#d1fae5" fillOpacity="0.6" />
      <circle cx="62" cy="31" r="3" fill="#fde68a" fillOpacity="0.72" />

      {/* Subtle forward play chevron integrated inside body silhouette */}
      <path
        d="M52 27.5 L64 34 L52 40.5 Z"
        fill="#052e26"
        fillOpacity="0.55"
        stroke="#ecfeff"
        strokeOpacity="0.5"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* Red-amber dorsal eyespot */}
      <circle cx="77" cy="28" r="2.2" fill="#0f172a" />
      <circle cx="77.6" cy="27.3" r="0.8" fill="#ffffff" />

      {/* Twin spinning ciliary corona discs at the head */}
      <g transform="translate(89, 23)">
        <g className="rotifer-corona">
          <circle cx="0" cy="0" r="8.5" fill="#cffafe" fillOpacity="0.32" stroke="#a5f3fc" strokeWidth="1.4" />
          <path
            d="M0 -10.5 L0 -7 M7.4 -7.4 L5 -5 M10.5 0 L7 0 M7.4 7.4 L5 5 M0 10.5 L0 7 M-7.4 7.4 L-5 5 M-10.5 0 L-7 0 M-7.4 -7.4 L-5 -5"
            stroke="#ecfeff"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g transform="translate(89, 45)">
        <g className="rotifer-corona">
          <circle cx="0" cy="0" r="8.5" fill="#cffafe" fillOpacity="0.32" stroke="#a5f3fc" strokeWidth="1.4" />
          <path
            d="M0 -10.5 L0 -7 M7.4 -7.4 L5 -5 M10.5 0 L7 0 M7.4 7.4 L5 5 M0 10.5 L0 7 M-7.4 7.4 L-5 5 M-10.5 0 L-7 0 M-7.4 -7.4 L-5 -5"
            stroke="#ecfeff"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      </g>
    </g>
  </svg>
));

export const TitleScreen: React.FC<TitleScreenProps> = React.memo(({
  t,
  settings,
  saveState,
  hasExistingSave,
  isTransitioning,
  isCompactUi,
  isLandscapePhone,
  onStartNew,
  onContinue,
  onOpenSettings,
  onChangeLanguage,
  onToggleMute,
  onToggleGuideMode,
}) => {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [rotiferCrawling, setRotiferCrawling] = useState(false);
  const launchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
    };
  }, []);

  const handleHover = () => audioEngine.playMenuHover();
  const currentLang = LANGUAGES.find((l) => l.code === settings.language) ?? LANGUAGES[0];
  const isBusy = rotiferCrawling || isTransitioning;

  const triggerRotiferPlay = () => {
    if (isBusy) return;
    setLangMenuOpen(false);
    audioEngine.unlock();
    audioEngine.playMenuClick('droplet');
    setRotiferCrawling(true);
    const delayMs = settings.reducedEffects ? 180 : 720;
    launchTimerRef.current = window.setTimeout(() => {
      launchTimerRef.current = null;
      if (hasExistingSave) onContinue();
      else onStartNew('normal');
    }, delayMs);
  };

  const outerPad = isLandscapePhone
    ? 'pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] px-5'
    : isCompactUi
      ? 'pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] px-5'
      : 'px-10 py-10 lg:px-16 lg:py-14';

  const iconBtnSize = isLandscapePhone ? 'w-11 h-11' : isCompactUi ? 'w-12 h-12' : 'w-13 h-13';
  const baseIconBtn =
    'world-jelly-btn inline-flex items-center justify-center rounded-full bg-[#0d241c]/80 hover:bg-[#173b2e] border border-emerald-200/35 hover:border-cyan-300/65 text-emerald-50 shadow-[0_8px_22px_rgba(4,14,11,0.5)] hover:shadow-[0_0_20px_rgba(56,189,248,0.3)] active:scale-95 touch-manipulation transition-all duration-200 cursor-pointer';

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none flex flex-col justify-between ${outerPad} transition-opacity duration-500 ease-out ${
        isTransitioning ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Top spacer so framing stays open and free of extra blocks/players */}
      <div aria-hidden="true" className="h-1" />

      {/* Frameless, Blockless Serif Title + Icon-Only Action Dock with Rotifer Play Figure */}
      <div
        className={`w-full transition-transform duration-700 ${
          isLandscapePhone
            ? 'max-w-[380px] my-auto'
            : isCompactUi
              ? 'max-w-md mt-auto mb-2'
              : 'max-w-xl my-auto'
        } ${
          isTransitioning
            ? 'pointer-events-none translate-y-4 sm:translate-y-0 sm:-translate-x-4'
            : 'pointer-events-auto translate-y-0 sm:translate-x-0'
        }`}
      >
        <h1
          data-testid="title-heading"
          className={`font-display font-bold tracking-tight leading-[1.06] text-[#f3fbf7] [text-shadow:0_4px_28px_rgba(3,12,9,0.96),0_1px_8px_rgba(3,12,9,0.9)] transition-opacity duration-500 ${
            rotiferCrawling ? 'opacity-40' : 'opacity-100'
          } ${
            isLandscapePhone
              ? 'text-3xl sm:text-4xl mb-5'
              : isCompactUi
                ? 'text-4xl sm:text-5xl mb-6'
                : 'text-5xl md:text-6xl lg:text-7xl mb-8'
          }`}
          style={{ textWrap: 'balance' }}
        >
          {t.gameTitle}
        </h1>

        {/* Icon-Only Controls (Rotifer Play Figure, Language, Sound Toggle, Settings — tooltips on hover) */}
        <div
          data-testid="title-icon-dock"
          className="relative flex flex-wrap items-center gap-3.5 sm:gap-4"
        >
          {/* 1. Rotifer ("Коловратка") Play Figure — crawls off-screen when activated */}
          <IconTooltipWrapper
            label={hasExistingSave ? t.continueJourney : t.startJourney}
            hidden={rotiferCrawling}
          >
            <button
              type="button"
              data-start="true"
              data-testid="title-btn-start"
              data-crawling={rotiferCrawling ? 'true' : 'false'}
              disabled={isBusy}
              onMouseEnter={handleHover}
              onClick={triggerRotiferPlay}
              aria-label={hasExistingSave ? t.continueJourney : t.startJourney}
              title={hasExistingSave ? t.continueJourney : t.startJourney}
              className={`relative z-30 inline-flex items-center justify-center p-1 bg-transparent border-0 rounded-full hover:scale-105 active:scale-95 touch-manipulation transition-transform duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300 ${
                rotiferCrawling ? 'rotifer-crawling pointer-events-none' : ''
              }`}
            >
              <RotiferFigure isLandscapePhone={isLandscapePhone} />
            </button>
          </IconTooltipWrapper>

          {/* Secondary buttons fade gently while the rotifer crawls away */}
          <div
            className={`flex flex-wrap items-center gap-3 sm:gap-3.5 transition-opacity duration-300 ${
              rotiferCrawling ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            {hasExistingSave && (
              <IconTooltipWrapper label={t.newGame}>
                <button
                  type="button"
                  data-testid="title-btn-new"
                  disabled={isBusy}
                  onMouseEnter={handleHover}
                  onClick={() => {
                    audioEngine.playMenuClick('moss');
                    onStartNew('normal');
                  }}
                  aria-label={t.newGame}
                  title={t.newGame}
                  className={`${baseIconBtn} ${iconBtnSize}`}
                >
                  <RotateCcw className="w-5 h-5 text-emerald-300" />
                </button>
              </IconTooltipWrapper>
            )}

            {saveState.ngPlusUnlocked && (
              <>
                <IconTooltipWrapper label={t.newGameBubble}>
                  <button
                    type="button"
                    data-testid="title-btn-ng-bubble"
                    disabled={isBusy}
                    onMouseEnter={handleHover}
                    onClick={() => {
                      audioEngine.playMenuClick('droplet');
                      onStartNew('bubble');
                    }}
                    aria-label={t.newGameBubble}
                    title={t.newGameBubble}
                    className={`${baseIconBtn} ${iconBtnSize} !border-cyan-300/50 text-cyan-200`}
                  >
                    <Sparkles className="w-5 h-5" />
                  </button>
                </IconTooltipWrapper>
                <IconTooltipWrapper label={t.newGameBarrel}>
                  <button
                    type="button"
                    data-testid="title-btn-ng-barrel"
                    disabled={isBusy}
                    onMouseEnter={handleHover}
                    onClick={() => {
                      audioEngine.playMenuClick('moss');
                      onStartNew('barrel');
                    }}
                    aria-label={t.newGameBarrel}
                    title={t.newGameBarrel}
                    className={`${baseIconBtn} ${iconBtnSize} !border-amber-300/50 text-amber-200`}
                  >
                    <Shield className="w-5 h-5" />
                  </button>
                </IconTooltipWrapper>
              </>
            )}

            {/* 2. Language Selector (Icon-Only Trigger + Popover) */}
            <div className="relative">
              <IconTooltipWrapper label={`${t.language}: ${currentLang.nativeName}`}>
                <button
                  type="button"
                  data-testid="title-btn-lang"
                  disabled={isBusy}
                  onMouseEnter={handleHover}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    audioEngine.playMenuClick('moss');
                    setLangMenuOpen((v) => !v);
                  }}
                  aria-label={`${t.language}: ${currentLang.nativeName}`}
                  title={`${t.language}: ${currentLang.nativeName}`}
                  aria-expanded={langMenuOpen}
                  className={`${baseIconBtn} ${iconBtnSize} ${
                    langMenuOpen ? '!border-cyan-300/75 text-cyan-200' : ''
                  }`}
                >
                  <Globe className="w-5 h-5" />
                </button>
              </IconTooltipWrapper>

              {langMenuOpen && (
                <div
                  data-testid="title-lang-menu"
                  className={`absolute left-0 z-50 w-64 grid grid-cols-2 gap-0.5 world-panel !bg-black/85 border-[#c2a35a]/45 p-1.5 dew-reveal ${
                    isCompactUi && !isLandscapePhone ? 'bottom-15' : 'top-15'
                  }`}
                >
                  {LANGUAGES.map((l) => {
                    const active = l.code === settings.language;
                    return (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => {
                          audioEngine.playMenuClick('moss');
                          onChangeLanguage(l.code);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-2 py-1 rounded-md text-left text-[11px] font-medium transition-colors cursor-pointer truncate ${
                          active
                            ? 'bg-[#c2a35a]/25 border border-[#c2a35a]/55 text-[#f5f0e6]'
                            : 'hover:bg-white/10 text-emerald-100/85 border border-transparent'
                        }`}
                      >
                        {l.nativeName}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Sound Toggle (Pure Mute/Unmute, Not Music Player) */}
            <IconTooltipWrapper label={settings.muted ? t.unmuteAudio : t.muteAudio}>
              <button
                type="button"
                data-testid="title-btn-sound"
                disabled={isBusy}
                onMouseEnter={handleHover}
                onClick={(e) => {
                  e.currentTarget.blur();
                  audioEngine.playMenuClick('moss');
                  onToggleMute();
                }}
                aria-label={settings.muted ? t.unmuteAudio : t.muteAudio}
                title={settings.muted ? t.unmuteAudio : t.muteAudio}
                className={`${baseIconBtn} ${iconBtnSize} ${
                  settings.muted ? '!border-amber-300/50 text-amber-200' : ''
                }`}
              >
                {settings.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </IconTooltipWrapper>

            {/* 3b. Guide Mode Quick Toggle */}
            {onToggleGuideMode && (
              <IconTooltipWrapper
                label={(saveState.guideMode ?? 'full') !== 'off' ? t.guideOnBadge : t.guideOffBadge}
              >
                <button
                  type="button"
                  data-testid="title-btn-guide"
                  disabled={isBusy}
                  onMouseEnter={handleHover}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    audioEngine.playMenuClick('moss');
                    onToggleGuideMode();
                  }}
                  aria-pressed={(saveState.guideMode ?? 'full') !== 'off'}
                  aria-label={(saveState.guideMode ?? 'full') !== 'off' ? t.guideOnBadge : t.guideOffBadge}
                  title={(saveState.guideMode ?? 'full') !== 'off' ? t.guideOnBadge : t.guideOffBadge}
                  className={`${baseIconBtn} ${iconBtnSize} ${
                    (saveState.guideMode ?? 'full') !== 'off'
                      ? '!border-cyan-300/65 text-cyan-200'
                      : 'text-emerald-100/60'
                  }`}
                >
                  <Compass className="w-5 h-5" />
                </button>
              </IconTooltipWrapper>
            )}

            {/* 4. Settings */}
            <IconTooltipWrapper label={t.settings}>
              <button
                type="button"
                data-testid="title-btn-settings"
                disabled={isBusy}
                onMouseEnter={handleHover}
                onClick={() => {
                  audioEngine.playMenuClick('moss');
                  setLangMenuOpen(false);
                  onOpenSettings();
                }}
                aria-label={t.settings}
                title={t.settings}
                className={`${baseIconBtn} ${iconBtnSize}`}
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            </IconTooltipWrapper>
          </div>
        </div>
      </div>

      <div aria-hidden="true" className="h-1" />
    </div>
  );
});

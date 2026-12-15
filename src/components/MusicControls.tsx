import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Disc3, Music, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { audioEngine, MusicPlayerSnapshot } from '../game/audioEngine';
import { paginateList } from '../game/gameLogic';
import {
  getTrackDisplayTitle,
  getTrackMoodLabel,
  MUSIC_TRACKS,
} from '../game/musicCatalog';
import { LanguageCode } from '../game/types';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { TranslationKeys } from '../i18n/translations';

const TRACKS_WITH_INDEX = MUSIC_TRACKS.map((tr, idx) => ({ tr, idx }));

interface MusicControlsProps {
  variant: 'title' | 'settings' | 'hud-desktop' | 'hud-mobile';
  t: TranslationKeys;
  lang: LanguageCode;
  isCompactUi?: boolean;
  isLandscapePhone?: boolean;
  compactBtnClass?: string;
}

const MusicControlsInner: React.FC<MusicControlsProps> = ({
  variant,
  t,
  lang,
  isCompactUi = false,
  isLandscapePhone = false,
  compactBtnClass = '',
}) => {
  const [snap, setSnap] = useState<MusicPlayerSnapshot>(() => audioEngine.getMusicState());
  const [expanded, setExpanded] = useState(false);
  const [listPage, setListPage] = useState(0);
  const isTightHeight = useMediaQuery('(max-height: 700px), (max-width: 640px)');
  const isRu = lang === 'ru' || lang === 'uk';

  useEffect(() => {
    return audioEngine.subscribeMusicState(setSnap);
  }, []);

  const currentTitle = getTrackDisplayTitle(snap.track, lang);
  const currentMood = getTrackMoodLabel(snap.track, lang);
  const trackCounter = `${snap.trackIndex + 1}/${MUSIC_TRACKS.length}`;

  const handlePlayToggle = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audioEngine.playMusicBoxLatch();
    audioEngine.toggleMusicPlay();
  }, []);

  const handlePrev = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audioEngine.playMusicBoxLatch();
    audioEngine.prevTrack();
  }, []);

  const handleNext = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audioEngine.playMusicBoxLatch();
    audioEngine.nextTrack();
  }, []);

  const handleSelectTrack = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, idx: number) => {
      e.currentTarget.blur();
      audioEngine.playMusicBoxLatch();
      audioEngine.playTrack(idx);
      if (variant === 'hud-mobile') {
        setExpanded(false);
      }
    },
    [variant]
  );

  const handlePrevPage = useCallback(() => setListPage((p) => Math.max(0, p - 1)), []);
  const handleNextPage = useCallback(
    (totalPages: number) => setListPage((p) => Math.min(totalPages - 1, p + 1)),
    []
  );

  const paged = useMemo(() => {
    if (variant === 'settings' && !isTightHeight) {
      return { items: TRACKS_WITH_INDEX, page: 0, totalPages: 1 };
    }
    return paginateList(TRACKS_WITH_INDEX, 4, listPage);
  }, [variant, isTightHeight, listPage]);

  const renderTrackPager = (page: number, totalPages: number) => {
    if (totalPages <= 1) return null;
    return (
      <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#c2a35a]/20">
        <button
          type="button"
          tabIndex={-1}
          disabled={page <= 0}
          onClick={handlePrevPage}
          className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-black/50 disabled:opacity-35 text-[10px] text-[#f3ead8] border border-[#c2a35a]/25 cursor-pointer"
        >
          <ChevronLeft className="w-3 h-3" />
          <span>{isRu ? 'Назад' : 'Back'}</span>
        </button>
        <span className="font-mono-num text-[10px] text-[#e8d5a3]">
          {page + 1}/{totalPages}
        </span>
        <button
          type="button"
          tabIndex={-1}
          disabled={page >= totalPages - 1}
          onClick={() => handleNextPage(totalPages)}
          className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#c2a35a] disabled:opacity-35 text-[10px] font-bold text-[#120e05] cursor-pointer"
        >
          <span>{isRu ? 'Далее' : 'Next'}</span>
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>
    );
  };

  if (variant === 'title') {
    const btnCls = isLandscapePhone
      ? 'world-jelly-btn inline-flex items-center justify-center w-7 h-7 rounded-lg bg-black/60 hover:bg-[#1b3a30] text-emerald-100 border border-[#c2a35a]/30 cursor-pointer shrink-0'
      : 'world-jelly-btn inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/60 hover:bg-[#1b3a30] text-emerald-100 border border-[#c2a35a]/30 cursor-pointer shrink-0';

    return (
      <div
        data-testid="menu-music-bar"
        className={`rounded-xl bg-black/70 border border-[#c2a35a]/40 ${
          isLandscapePhone ? 'mt-1 p-1.5' : isCompactUi ? 'mt-1.5 p-1.5' : 'mt-2.5 p-2'
        }`}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrev}
            aria-label={t.prevTrack}
            title={t.prevTrack}
            className={btnCls}
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            data-testid="menu-music-toggle"
            onClick={handlePlayToggle}
            aria-label={snap.isPlaying ? t.pauseMusic : t.playMusic}
            title={snap.isPlaying ? t.pauseMusic : t.playMusic}
            className={`${btnCls} ${
              snap.isPlaying ? '!bg-emerald-500/25 !border-emerald-300/60 text-emerald-200' : ''
            }`}
          >
            {snap.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label={t.nextTrack}
            title={t.nextTrack}
            className={btnCls}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            data-testid="menu-music-expand"
            onClick={(e) => {
              e.currentTarget.blur();
              setExpanded((v) => !v);
            }}
            aria-expanded={expanded}
            className="flex-1 min-w-0 flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-black/55 hover:bg-[#193d34]/70 border border-[#c2a35a]/25 text-left transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div
                data-testid="menu-music-title"
                className="text-[11px] font-medium text-emerald-50 truncate"
              >
                {currentTitle}
              </div>
              {!isLandscapePhone && (
                <div className="text-[9px] text-[#e8d5a3]/80 truncate">
                  {currentMood} · {trackCounter}
                </div>
              )}
            </div>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-[#c2a35a] shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[#c2a35a] shrink-0" />
            )}
          </button>
        </div>

        {expanded && (
          <div
            data-testid="menu-music-list"
            className="mt-1.5 pt-1.5 border-t border-[#c2a35a]/20 space-y-1"
          >
            {paged.items.map(({ tr, idx }) => {
              const active = idx === snap.trackIndex;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={(e) => handleSelectTrack(e, idx)}
                  className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#c2a35a]/25 border border-[#c2a35a]/50 text-[#f5f0e6]'
                      : 'hover:bg-white/5 text-emerald-100/85 border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium truncate">
                      {idx + 1}. {getTrackDisplayTitle(tr, lang)}
                    </div>
                  </div>
                  {active && snap.isPlaying && (
                    <Disc3 className="w-3 h-3 text-[#c2a35a] animate-spin shrink-0" />
                  )}
                </button>
              );
            })}
            {renderTrackPager(paged.page, paged.totalPages)}
          </div>
        )}
      </div>
    );
  }

  // 2) SETTINGS MODAL COMPACT CAROUSEL VARIANT (zero scroll: fits all 7 on tall desktop or 4/page on compact)
  if (variant === 'settings') {

    return (
      <div
        data-testid="settings-music-carousel"
        className="world-panel-dew p-2.5 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-[#f3ead8] truncate">{t.musicPlayerTitle}</div>
            <div className="text-[10px] text-[#d6ccb4]/70 truncate">
              {currentTitle} · {trackCounter}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={t.prevTrack}
              title={t.prevTrack}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/55 hover:bg-[#c2a35a]/20 border border-[#c2a35a]/30 text-[#f3ead8] cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handlePlayToggle}
              aria-label={snap.isPlaying ? t.pauseMusic : t.playMusic}
              title={snap.isPlaying ? t.pauseMusic : t.playMusic}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] cursor-pointer"
            >
              {snap.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={t.nextTrack}
              title={t.nextTrack}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/55 hover:bg-[#c2a35a]/20 border border-[#c2a35a]/30 text-[#f3ead8] cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
          {paged.items.map(({ tr, idx }) => {
            const active = idx === snap.trackIndex;
            return (
              <button
                key={tr.id}
                type="button"
                onClick={(e) => handleSelectTrack(e, idx)}
                className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#c2a35a]/25 border-[#c2a35a]/65 text-[#f5f0e6]'
                    : 'bg-black/45 border-[#c2a35a]/20 text-emerald-100/85 hover:bg-[#c2a35a]/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium truncate">
                    {idx + 1}. {getTrackDisplayTitle(tr, lang)}
                  </div>
                  <div className="text-[9px] text-[#d6ccb4]/65 truncate">
                    {getTrackMoodLabel(tr, lang)}
                  </div>
                </div>
                {active && snap.isPlaying && (
                  <Disc3 className="w-3 h-3 text-[#c2a35a] animate-spin shrink-0" />
                )}
              </button>
            );
          })}
        </div>
        {renderTrackPager(paged.page, paged.totalPages)}
      </div>
    );
  }

  // 3) IN-GAME DESKTOP MINI-PLAYER (bottom-left corner)
  if (variant === 'hud-desktop') {
    return (
      <div
        data-testid="hud-desktop-miniplayer"
        className="pointer-events-auto fixed bottom-4 left-5 z-20 w-[232px] xl:w-[248px]"
      >
        {expanded && (
          <div
            data-testid="hud-music-list"
            className="mb-1.5 world-panel-dew p-2 space-y-1 dew-reveal"
          >
            <div className="flex items-center justify-between px-1 pb-1 border-b border-[#c2a35a]/25">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#e8d5a3]">
                {t.musicPlayerTitle}
              </span>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setExpanded(false);
                }}
                aria-label={t.close}
                className="w-5 h-5 rounded flex items-center justify-center text-[#d6ccb4] hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            {paged.items.map(({ tr, idx }) => {
              const active = idx === snap.trackIndex;
              return (
                <button
                  key={tr.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => handleSelectTrack(e, idx)}
                  className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#c2a35a]/25 border border-[#c2a35a]/50 text-[#f5f0e6]'
                      : 'hover:bg-white/5 text-emerald-100/85 border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium truncate">
                      {idx + 1}. {getTrackDisplayTitle(tr, lang)}
                    </div>
                  </div>
                  {active && snap.isPlaying && (
                    <Disc3 className="w-3 h-3 text-[#c2a35a] animate-spin shrink-0" />
                  )}
                </button>
              );
            })}
            {renderTrackPager(paged.page, paged.totalPages)}
          </div>
        )}

        <div className="flex items-center gap-1 world-panel-dew px-2 py-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={handlePrev}
            aria-label={t.prevTrack}
            title={t.prevTrack}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-black/55 hover:bg-[#1e372d] text-emerald-100 cursor-pointer shrink-0"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-music-toggle"
            onClick={handlePlayToggle}
            aria-label={snap.isPlaying ? t.pauseMusic : t.playMusic}
            title={snap.isPlaying ? t.pauseMusic : t.playMusic}
            className={`inline-flex items-center justify-center w-7 h-7 rounded-lg cursor-pointer shrink-0 ${
              snap.isPlaying
                ? 'bg-[#c2a35a]/30 text-[#f5f0e6] border border-[#c2a35a]/60'
                : 'bg-black/55 hover:bg-[#1e372d] text-emerald-100'
            }`}
          >
            {snap.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={handleNext}
            aria-label={t.nextTrack}
            title={t.nextTrack}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-black/55 hover:bg-[#1e372d] text-emerald-100 cursor-pointer shrink-0"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-music-expand"
            onClick={(e) => {
              e.currentTarget.blur();
              setExpanded((v) => !v);
            }}
            aria-expanded={expanded}
            className="flex-1 min-w-0 flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-lg hover:bg-white/5 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <div data-testid="hud-music-title" className="text-[11px] font-medium text-emerald-50 truncate">
                {currentTitle}
              </div>
              <div className="text-[9px] text-[#d6ccb4]/70 truncate">
                {trackCounter} · {currentMood}
              </div>
            </div>
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#c2a35a] shrink-0" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-[#c2a35a] shrink-0" />
            )}
          </button>
        </div>
      </div>
    );
  }

  // 4) IN-GAME MOBILE COMPACT POPOVER
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        data-testid="hud-mobile-music-btn"
        onClick={(e) => {
          e.currentTarget.blur();
          setExpanded((v) => !v);
        }}
        aria-label={t.musicPlayerTitle}
        aria-expanded={expanded}
        title={currentTitle}
        tabIndex={-1}
        className={`${compactBtnClass} ${
          expanded || snap.isPlaying ? '!border-[#c2a35a]/70 text-[#e8d5a3]' : ''
        }`}
      >
        <Music className="w-4 h-4" />
      </button>

      {expanded && (
        <div
          data-testid="hud-mobile-music-popover"
          className="fixed right-2.5 top-[calc(3.1rem+env(safe-area-inset-top))] z-50 w-[min(264px,calc(100vw-1.25rem))] world-panel !bg-black/85 border-[#c2a35a]/45 p-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1.5 pb-1 border-b border-[#c2a35a]/25">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#f3ead8] truncate">{currentTitle}</div>
              <div className="text-[9px] text-[#d6ccb4]/70 truncate">
                {currentMood} · {trackCounter}
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setExpanded(false);
              }}
              aria-label={t.close}
              className="w-6 h-6 rounded-md bg-black/60 flex items-center justify-center text-[#f3ead8] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={handlePrev}
              aria-label={t.prevTrack}
              className="flex-1 h-8 rounded-lg bg-black/55 border border-[#c2a35a]/25 flex items-center justify-center text-emerald-100 cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-mobile-music-toggle"
              onClick={handlePlayToggle}
              aria-label={snap.isPlaying ? t.pauseMusic : t.playMusic}
              className="flex-1 h-8 rounded-lg bg-[#c2a35a] flex items-center justify-center text-[#120e05] cursor-pointer"
            >
              {snap.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={handleNext}
              aria-label={t.nextTrack}
              className="flex-1 h-8 rounded-lg bg-black/55 border border-[#c2a35a]/25 flex items-center justify-center text-emerald-100 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1 pt-1 border-t border-[#c2a35a]/20">
            {paged.items.map(({ tr, idx }) => {
              const active = idx === snap.trackIndex;
              return (
                <button
                  key={tr.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => handleSelectTrack(e, idx)}
                  className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-left cursor-pointer ${
                    active
                      ? 'bg-[#c2a35a]/25 border border-[#c2a35a]/45 text-[#f5f0e6]'
                      : 'hover:bg-white/5 text-emerald-100/85 border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium truncate">
                      {idx + 1}. {getTrackDisplayTitle(tr, lang)}
                    </div>
                  </div>
                  {active && snap.isPlaying && (
                    <Disc3 className="w-3 h-3 text-[#c2a35a] animate-spin shrink-0" />
                  )}
                </button>
              );
            })}
            {renderTrackPager(paged.page, paged.totalPages)}
          </div>
        </div>
      )}
    </div>
  );
};

export const MusicControls = React.memo(MusicControlsInner);

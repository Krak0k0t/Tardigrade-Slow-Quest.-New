import React, { useState } from 'react';
import { ChevronRight, CloudRain, Sparkles } from 'lucide-react';
import { CHAPTER_INTERLUDES, InterludeDef } from '../data/chaptersData';
import { audioEngine } from '../game/audioEngine';
import { LanguageCode } from '../game/types';
import { pickText } from '../i18n/translations';
import { ModalPager } from './ModalPager';

interface InterludeModalProps {
  interludeId: InterludeDef['id'];
  lang: LanguageCode;
  onContinue: () => void;
}

export const InterludeModal: React.FC<InterludeModalProps> = React.memo(({
  interludeId,
  lang,
  onContinue,
}) => {
  const def = CHAPTER_INTERLUDES[interludeId];
  const isRu = lang === 'ru' || lang === 'uk';
  const [page, setPage] = useState(0);

  const safePage = Math.max(0, Math.min(def.pages.length - 1, page));
  const isLast = safePage >= def.pages.length - 1;

  const isSilence = def.mood === 'silence';
  const isCaretaker = def.mood === 'caretaker';
  const isUnderground = def.mood === 'underground';
  const isRoof = def.mood === 'roof';
  const isSeasons = def.mood === 'seasons';

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="interlude-modal"
      aria-label={pickText(lang, def.title)}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md"
    >
      <div className="w-full max-w-md max-h-[94dvh] flex flex-col world-panel !bg-[#0a120f]/95 border-[#c2a35a]/50 p-3.5 sm:p-5 space-y-3 overflow-hidden dew-reveal shadow-2xl">
        {/* Compact Atmospheric Vignette Banner */}
        <div
          aria-hidden="true"
          className={`relative h-24 sm:h-28 rounded-lg border border-[#c2a35a]/25 overflow-hidden flex items-center justify-center ${
            isSilence
              ? 'bg-gradient-to-b from-[#07080d] via-[#11121a] to-[#0a0b10]'
              : isCaretaker
                ? 'bg-gradient-to-b from-[#17362e] via-[#102624] to-[#081515]'
                : isUnderground
                  ? 'bg-gradient-to-b from-[#071f24] via-[#0a2d2c] to-[#051214]'
                  : isRoof
                    ? 'bg-gradient-to-b from-[#172844] via-[#122038] to-[#0b1322]'
                    : isSeasons
                      ? 'bg-gradient-to-b from-[#3b2110] via-[#1e2636] to-[#0e1722]'
                      : 'bg-gradient-to-b from-[#0e202c] via-[#0c1b1d] to-[#081210]'
          }`}
        >
          {isCaretaker ? (
            <>
              {/* Soft blurred silhouette of the recovered caretaker like a gentle mountain */}
              <div className="w-28 h-28 rounded-full bg-amber-200/20 blur-xl translate-y-4" />
              <div className="absolute bottom-0 w-40 h-20 rounded-t-full bg-emerald-100/15 blur-md" />
              <Sparkles className="relative z-10 w-6 h-6 text-emerald-200/80 animate-pulse" />
            </>
          ) : isUnderground ? (
            <div className="flex flex-col items-center gap-1.5">
              <Sparkles className="w-6 h-6 text-teal-300/85 animate-pulse" />
              <span className="text-[10px] tracking-[0.2em] uppercase text-teal-200/75">
                {pickText(lang, def.dayBadge)}
              </span>
            </div>
          ) : isRoof ? (
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-10 h-6 rounded-t-full border-t-2 border-sky-300/65 bg-sky-200/15" />
              <span className="text-[10px] tracking-[0.2em] uppercase text-sky-200/80">
                {pickText(lang, def.dayBadge)}
              </span>
            </div>
          ) : isSeasons ? (
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400/50 to-sky-300/45 border border-amber-200/45" />
              <span className="text-[10px] tracking-[0.2em] uppercase text-amber-100/80">
                {pickText(lang, def.dayBadge)}
              </span>
            </div>
          ) : isSilence ? (
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-8 h-6 rounded-full bg-amber-300/25 border border-amber-200/45 shadow-[0_0_24px_rgba(251,191,36,0.35)]" />
              <span className="text-[10px] tracking-[0.22em] uppercase text-amber-200/65">
                {isRu ? 'Спокойная бочка' : 'Still Tun'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sky-200/75">
              <CloudRain className="w-6 h-6" />
              <span className="text-xs tracking-[0.18em] uppercase text-[#e8d5a3]/80">
                {pickText(lang, def.dayBadge)}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#c2a35a]">
            {pickText(lang, def.dayBadge)}
          </div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#f3ead8] leading-snug">
            {pickText(lang, def.title)}
          </h2>
        </div>

        <p
          data-testid="interlude-text"
          className="text-sm sm:text-[15px] text-emerald-50/95 leading-relaxed bg-black/40 border border-[#c2a35a]/20 rounded-lg px-3 py-2.5"
        >
          {pickText(lang, def.pages[safePage])}
        </p>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#c2a35a]/20">
          {def.pages.length > 1 ? (
            <ModalPager
              page={safePage}
              totalPages={def.pages.length}
              lang={lang}
              onPageChange={setPage}
              testIdPrefix="interlude"
            />
          ) : (
            <span className="text-[11px] text-[#d6ccb4]/70">
              {isRu ? 'Глава пройдена' : 'Chapter complete'}
            </span>
          )}

          {isLast ? (
            <button
              type="button"
              data-testid="interlude-continue-btn"
              onClick={() => {
                audioEngine.playMenuClick('droplet');
                onContinue();
              }}
              className="world-jelly-btn min-h-[40px] px-4 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] font-bold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>
                {isRu
                  ? isCaretaker
                    ? 'К эпилогу'
                    : 'Дальше'
                  : isCaretaker
                    ? 'To Epilogue'
                    : 'Continue'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              data-testid="interlude-skip-btn"
              onClick={() => {
                audioEngine.playMenuClick('droplet');
                onContinue();
              }}
              className="min-h-[36px] px-3 rounded-lg border border-[#c2a35a]/25 text-[#e8d5a3]/75 hover:text-[#f3ead8] hover:border-[#c2a35a]/50 text-xs inline-flex items-center cursor-pointer shrink-0"
            >
              {isRu ? 'Пропустить' : 'Skip'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

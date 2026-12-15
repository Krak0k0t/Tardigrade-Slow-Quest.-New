import React, { useState } from 'react';
import { getChapterTitle, pickText, TranslationKeys } from '../i18n/translations';
import { DIARY_TEXTS } from '../data/chaptersData';
import { paginateList } from '../game/gameLogic';
import { ChapterId, GameSaveState, LanguageCode } from '../game/types';
import { FullscreenButton } from './FullscreenButton';
import { ModalPager } from './ModalPager';

interface PauseVictoryModalProps {
  mode: 'paused' | 'gameover';
  t: TranslationKeys;
  lang: LanguageCode;
  saveState: GameSaveState;
  onResume: () => void;
  onEnterPhotoMode: () => void;
  onOpenSettings: () => void;
  onSelectChapter: (ch: ChapterId) => void;
  onReturnToMenu: () => void;
  onStartNgPlus: (mode: 'bubble' | 'barrel') => void;
  onOpenDen?: () => void;
}

export const PauseVictoryModal: React.FC<PauseVictoryModalProps> = React.memo(({
  mode,
  t,
  lang,
  saveState,
  onResume,
  onEnterPhotoMode,
  onOpenSettings,
  onSelectChapter,
  onReturnToMenu,
  onStartNgPlus,
  onOpenDen,
}) => {
  const [diaryPage, setDiaryPage] = useState(0);

  const isRu = lang === 'ru' || lang === 'uk';

  if (mode === 'gameover') {
    const pagedDiary = paginateList(saveState.diary, 2, diaryPage);
    const isGrandFinale = saveState.chapter >= 14 || saveState.dayCount >= 742;
    const victoryHeading = isGrandFinale
      ? isRu
        ? 'Подоконник трёх солнц: Большой финал'
        : 'Three-Sun Sill: Grand Finale'
      : t.finaleTitle;
    const victorySubtitle = isGrandFinale
      ? isRu
        ? 'День 742. От крышного мха до корней, купола, зимы и Трёх Солнц — все восемь лапок дома.'
        : 'Day 742. From roof moss to deep roots, sky glass, winter frost, and Three Brass Suns—all eight legs home.'
      : t.finaleSubtitle;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={victoryHeading}
        className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-3 bg-black/75 backdrop-blur-sm"
      >
        <div className="w-full max-w-lg max-h-[96dvh] flex flex-col world-panel !bg-black/82 border-[#c2a35a]/45 p-3 sm:p-4 space-y-2.5 overflow-hidden dew-reveal">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#f3ead8] leading-tight">
                {victoryHeading}
              </h2>
              <p className="text-xs text-emerald-200/80">{victorySubtitle}</p>
            </div>
            <FullscreenButton t={t} className="!w-9 !h-9 shrink-0" />
          </div>

          <div className="grid grid-cols-3 gap-2 py-2 border-y border-[#c2a35a]/25 text-center">
            <div>
              <div className="text-base font-bold font-mono-num text-emerald-300">
                {saveState.dayCount}
              </div>
              <div className="text-[11px] text-emerald-200/70">{t.dayLabel}</div>
            </div>
            <div>
              <div className="text-base font-bold font-mono-num text-sky-300">
                {saveState.namedDroplets.length}
              </div>
              <div className="text-[11px] text-emerald-200/70">{t.dropletsTitle}</div>
            </div>
            <div>
              <div className="text-base font-bold font-mono-num text-[#e8d5a3]">
                {saveState.diary.length}
              </div>
              <div className="text-[11px] text-emerald-200/70">{t.abilityDiary}</div>
            </div>
          </div>

          {/* Paginated Diary Highlights (Back/Next, zero scrolling) */}
          <div className="space-y-1.5">
            {pagedDiary.items.map((d) => {
              const def = DIARY_TEXTS[d.titleKey];
              return (
                <div key={d.id} className="text-xs text-emerald-100/85 bg-black/50 border border-[#c2a35a]/20 px-2.5 py-2 rounded-lg leading-snug">
                  <span className="font-semibold text-[#e8d5a3]">{t.dayLabel} {d.day}: </span>
                  <span>{def ? pickText(lang, def.text) : d.customDetail}</span>
                </div>
              );
            })}
            <div className="flex justify-end">
              <ModalPager
                page={pagedDiary.page}
                totalPages={pagedDiary.totalPages}
                lang={lang}
                onPageChange={setDiaryPage}
                testIdPrefix="victory-diary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-[#c2a35a]/20">
            <button
              type="button"
              data-start="true"
              onClick={() => onStartNgPlus('bubble')}
              className="w-full h-10 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#041418] font-semibold text-xs cursor-pointer"
            >
              {t.playAsBubble}
            </button>
            <button
              type="button"
              onClick={() => onStartNgPlus('barrel')}
              className="w-full h-10 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] font-semibold text-xs cursor-pointer"
            >
              {t.playBarrelMode}
            </button>
            <button
              type="button"
              onClick={onReturnToMenu}
              className="sm:col-span-2 w-full h-10 rounded-lg bg-black/55 hover:bg-[#c2a35a]/15 border border-[#c2a35a]/30 text-[#f3ead8] font-medium text-xs cursor-pointer"
            >
              {t.returnToMenu}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const chapterActs: { label: string; chapters: ChapterId[] }[] = [
    { label: isRu ? 'Акт I · К оранжерее (1–6)' : 'Act I · Greenhouse Odyssey (1–6)', chapters: [1, 2, 3, 4, 5, 6] },
    { label: isRu ? 'Акт II · Подпочва и мицелий (7–8)' : 'Act II · Root Cavern & Mycelium (7–8)', chapters: [7, 8] },
    { label: isRu ? 'Акт III · Стеклянный купол (9–10)' : 'Act III · Conservatory Roof (9–10)', chapters: [9, 10] },
    { label: isRu ? 'Акт IV · Четыре сезона сада (11–12)' : 'Act IV · Four Seasons (11–12)', chapters: [11, 12] },
    { label: isRu ? 'Акт V · Кухня II и Три Солнца (13–14)' : 'Act V · Kitchen II & Three Suns (13–14)', chapters: [13, 14] },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.pausedTitle}
      className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-3 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md max-h-[96dvh] world-panel !bg-black/82 border-[#c2a35a]/45 p-3 sm:p-4 space-y-2.5 overflow-hidden dew-reveal">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#f3ead8]">{t.pausedTitle}</h2>
          <FullscreenButton t={t} className="!w-9 !h-9" />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onResume}
            className="col-span-2 h-10 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] font-bold text-xs sm:text-sm cursor-pointer"
          >
            {t.resume}
          </button>
          <button
            type="button"
            onClick={onEnterPhotoMode}
            className="h-10 rounded-lg bg-black/55 hover:bg-[#c2a35a]/15 border border-[#c2a35a]/30 text-sky-100 font-medium text-xs cursor-pointer"
          >
            {t.photoMode}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="h-10 rounded-lg bg-black/55 hover:bg-[#c2a35a]/15 border border-[#c2a35a]/30 text-[#f3ead8] font-medium text-xs cursor-pointer"
          >
            {t.settings}
          </button>
          {onOpenDen && (
            <button
              type="button"
              onClick={onOpenDen}
              className="col-span-2 h-10 rounded-lg bg-black/55 hover:bg-emerald-950/40 border border-emerald-400/30 text-emerald-100 font-medium text-xs cursor-pointer"
            >
              {t.personalDenTitle}
            </button>
          )}
          <button
            type="button"
            onClick={onReturnToMenu}
            className="col-span-2 h-10 rounded-lg bg-black/55 hover:bg-amber-950/40 border border-[#c2a35a]/25 text-amber-100 font-medium text-xs cursor-pointer"
          >
            {t.returnToMenu}
          </button>
        </div>

        <div className="pt-2 border-t border-[#c2a35a]/20 flex items-center justify-between gap-2">
          <label htmlFor="pause-chapter-select" className="text-xs font-semibold text-[#e8d5a3] shrink-0">
            {t.chapterSelect}
          </label>
          <select
            id="pause-chapter-select"
            value={saveState.chapter}
            onChange={(e) => onSelectChapter(Number(e.target.value) as ChapterId)}
            className="flex-1 min-w-0 h-9 px-2 rounded-lg bg-black/60 border border-[#c2a35a]/30 text-xs text-emerald-50 cursor-pointer"
          >
            {chapterActs.map((act) => (
              <optgroup key={act.label} label={act.label} className="bg-[#09130f] text-[#e8d5a3]">
                {act.chapters.map((ch) => (
                  <option key={ch} value={ch} className="bg-[#0d1914] text-emerald-50">
                    {getChapterTitle(t, ch)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
});

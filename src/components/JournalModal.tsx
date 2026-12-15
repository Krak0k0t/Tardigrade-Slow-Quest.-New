import React, { useEffect, useMemo, useState } from 'react';
import { Award, Camera, Check, Home, Sparkles, X } from 'lucide-react';
import {
  BESTIARY_DATA,
  DEN_DECOR_ITEMS,
  DIARY_TEXTS,
  MICRO_RELICS,
  NPC_QUIET_WHISPERS,
  SHOP_PATTERNS,
} from '../data/chaptersData';
import { ACHIEVEMENTS } from '../game/achievements';
import {
  computeDenCozinessScore,
  denCozinessLevel,
  paginateList,
  scheduleDenVisitor,
  selectAmbientWhisper,
} from '../game/gameLogic';
import { activePhotoChallenges } from '../game/photoChallenges';
import { pickText, TranslationKeys, getChapterTitle } from '../i18n/translations';
import { ChapterId, DorsalPattern, GameSaveState, LanguageCode, NpcKind } from '../game/types';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { ModalPager } from './ModalPager';

export type JournalTabId =
  | 'diary'
  | 'bestiary'
  | 'shop'
  | 'droplets'
  | 'legs'
  | 'achievements'
  | 'photos'
  | 'den';

interface JournalModalProps {
  t: TranslationKeys;
  lang: LanguageCode;
  saveState: GameSaveState;
  initialTab?: JournalTabId;
  onBuyPattern: (pattern: DorsalPattern, cost: number) => void;
  onBuyStickyFeet: (cost: number) => void;
  onActivateCalmBuff: () => void;
  onSelectDenBiome?: (biome: ChapterId) => void;
  onToggleDenDecor?: (decorId: string) => void;
  onCollectMorningDew?: () => void;
  onEnterPhotoMode?: () => void;
  onClose: () => void;
}

export const JournalModal: React.FC<JournalModalProps> = React.memo(({
  t,
  lang,
  saveState,
  initialTab = 'diary',
  onBuyPattern,
  onBuyStickyFeet,
  onActivateCalmBuff,
  onSelectDenBiome,
  onToggleDenDecor,
  onCollectMorningDew,
  onEnterPhotoMode,
  onClose,
}) => {
  const [tab, setTab] = useState<JournalTabId>(initialTab);
  const [page, setPage] = useState(0);
  const [countedLegs, setCountedLegs] = useState<number[]>([]);
  const isCompactModal = useMediaQuery('(max-width: 640px), (max-height: 700px)');
  const isRu = lang === 'ru' || lang === 'uk';

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setPage(0);
  }, [tab, isCompactModal]);

  const toggleLeg = (idx: number) => {
    setCountedLegs((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const allLegsCounted = countedLegs.length >= saveState.legsCount;

  const tabs: { id: JournalTabId; label: string }[] = [
    { id: 'diary', label: t.diaryTitle },
    { id: 'bestiary', label: t.bestiaryTitle },
    { id: 'shop', label: t.dustShopTitle },
    { id: 'droplets', label: t.dropletsTitle },
    { id: 'legs', label: t.countLegsTitle },
    { id: 'achievements', label: t.achievementsTitle },
    { id: 'photos', label: t.photoAlbumTitle },
    { id: 'den', label: t.personalDenTitle },
  ];

  // Combine Bestiary + Relics into clean single-screen pages
  const encyclopediaItems = useMemo(
    () => [
      ...BESTIARY_DATA.map((data) => ({ kind: 'creature' as const, data })),
      ...MICRO_RELICS.map((data) => ({ kind: 'relic' as const, data })),
    ],
    []
  );

  const diarySlice = paginateList(saveState.diary, isCompactModal ? 2 : 3, page);
  const encyclopediaSlice = paginateList(encyclopediaItems, isCompactModal ? 2 : 4, page);
  const shopSlice = paginateList(SHOP_PATTERNS, isCompactModal ? 3 : 6, page);
  const dropletsSlice = paginateList(saveState.namedDroplets, isCompactModal ? 4 : 8, page);
  const achievementSlice = paginateList(ACHIEVEMENTS, isCompactModal ? 4 : 6, page);

  const activeTotalPages =
    tab === 'diary'
      ? diarySlice.totalPages
      : tab === 'bestiary'
        ? encyclopediaSlice.totalPages
        : tab === 'shop'
          ? shopSlice.totalPages
          : tab === 'droplets'
            ? dropletsSlice.totalPages
            : tab === 'achievements'
              ? achievementSlice.totalPages
              : 1;

  const activeSafePage = Math.min(page, activeTotalPages - 1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.diaryTitle}
      className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-3 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl max-h-[96dvh] flex flex-col world-panel !bg-black/82 border-[#c2a35a]/45 overflow-hidden dew-reveal">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 border-b border-[#c2a35a]/25">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#f3ead8] truncate">
              {t.abilityDiary}
            </h2>
            <span className="text-[11px] text-[#e8d5a3] font-mono-num whitespace-nowrap">
              {t.dayLabel} {saveState.dayCount} · {t.dustLabel}: {saveState.dustCount}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-lg bg-black/55 hover:bg-[#c2a35a]/20 border border-[#c2a35a]/35 text-[#f3ead8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Compact 2-Row 8-Tab Bar */}
        <div className="grid grid-cols-4 gap-1 px-3 py-1.5 sm:px-4 border-b border-[#c2a35a]/20 bg-black/35">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              type="button"
              data-testid={`journal-tab-${tb.id}`}
              onClick={() => setTab(tb.id)}
              className={`min-h-[32px] px-1.5 rounded-lg text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer truncate ${
                tab === tb.id
                  ? 'bg-[#c2a35a] text-[#120e05]'
                  : 'bg-black/45 text-[#e6decb] border border-[#c2a35a]/20 hover:bg-[#c2a35a]/15'
              }`}
              title={tb.label}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {/* Single-Screen Body (paginated via Back/Next — no cramped scroll walls) */}
        <div className="p-3 sm:p-4 overflow-y-auto overflow-x-hidden quest-scroll space-y-2.5">
          {tab === 'diary' && (
            <div className="space-y-2">
              {diarySlice.items.map((entry) => {
                const def = DIARY_TEXTS[entry.titleKey];
                const title = def ? pickText(lang, def.title) : `${t.dayLabel} ${entry.day}`;
                const body = def ? pickText(lang, def.text) : entry.customDetail ?? '';
                return (
                  <article
                    key={entry.id}
                    className="p-2.5 rounded-xl bg-black/50 border border-[#c2a35a]/20"
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <h3 className="font-display text-sm font-semibold text-[#f3ead8] truncate">
                        {title}
                      </h3>
                      <span className="text-[11px] font-mono-num text-[#e8d5a3]/85 whitespace-nowrap shrink-0">
                        {t.dayLabel} {entry.day}
                      </span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-emerald-100/85 leading-snug">{body}</p>
                    {entry.customDetail && def && (
                      <p className="text-[11px] text-sky-300/90 mt-1">{entry.customDetail}</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'bestiary' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#e8d5a3]/90">
                <span>
                  {isRu ? 'Существа и микро-реликвии' : 'Creatures & Micro-Relics'}
                </span>
                <span className="font-mono-num">
                  {t.relicsTitle}: {saveState.collectedRelicIds.length}/{MICRO_RELICS.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {encyclopediaSlice.items.map((item) => {
                  if (item.kind === 'creature') {
                    const b = item.data;
                    const unlocked = saveState.unlockedBestiary.includes(b.id);
                    return (
                      <div
                        key={b.id}
                        className={`p-2.5 rounded-xl border ${
                          unlocked
                            ? 'bg-black/50 border-[#c2a35a]/25'
                            : 'bg-black/30 border-[#c2a35a]/10 opacity-60'
                        }`}
                      >
                        <h3 className="font-display text-sm font-semibold text-[#f3ead8] mb-1">
                          {unlocked ? pickText(lang, b.name) : '???'}
                        </h3>
                        {unlocked ? (
                          <>
                            <p className="text-xs text-emerald-100/80 leading-snug mb-1">
                              {pickText(lang, b.fact)}
                            </p>
                            <p className="text-[11px] text-amber-200/85 italic leading-snug">
                              {pickText(lang, b.joke)}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-emerald-200/55">
                            {isRu ? 'Встретьте существо в путешествии.' : 'Meet this creature along the journey.'}
                          </p>
                        )}
                      </div>
                    );
                  }
                  const r = item.data;
                  const found = saveState.collectedRelicIds.includes(r.id);
                  const def = DIARY_TEXTS[r.diaryKey];
                  return (
                    <div
                      key={r.id}
                      className={`p-2.5 rounded-xl border ${
                        found
                          ? 'bg-black/55 border-[#c2a35a]/40'
                          : 'bg-black/30 border-[#c2a35a]/10 opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-[#f3ead8]">
                          {found ? pickText(lang, r.title) : '???'}
                        </span>
                        <span className="text-[10px] font-mono-num text-[#e8d5a3]">Ch. {r.chapter}</span>
                      </div>
                      <p className="text-[11px] text-emerald-100/75 leading-snug">
                        {found && def
                          ? pickText(lang, def.text)
                          : isRu
                            ? 'Микро-реликвия ещё не найдена.'
                            : 'Micro-relic undiscovered.'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'shop' && (
            <div className="space-y-2">
              <div className="p-2.5 rounded-xl bg-black/55 border border-[#c2a35a]/30 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-[#f3ead8] text-xs sm:text-sm truncate">
                    {isRu ? 'Клейкие коготки (+12% скорость)' : 'Sticky Claws (+12% Grip Speed)'}
                  </h3>
                  <p className="text-[11px] text-emerald-200/70 truncate">
                    {isRu ? 'Обмен у Улитки Умо за пылинки.' : 'Traded from Snail Umo for World Dust.'}
                  </p>
                </div>
                {saveState.stickyFeetUpgrade ? (
                  <span className="text-xs font-semibold text-emerald-300 shrink-0">{t.owned}</span>
                ) : (
                  <button
                    type="button"
                    disabled={saveState.dustCount < 2}
                    onClick={() => onBuyStickyFeet(2)}
                    className="h-8 px-3 rounded-lg bg-[#c2a35a] disabled:bg-black/50 disabled:text-emerald-200/40 text-[#120e05] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t.buy} (2)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {shopSlice.items.map((pat) => {
                  const owned = saveState.unlockedPatterns.includes(pat.id);
                  const active = saveState.activePattern === pat.id;
                  const isRelicLocked = pat.id === 'mother_of_pearl' && !owned;
                  const isFinaleRelicLocked = pat.id === 'solar_astrolabe' && !owned;
                  const isQuestLocked = pat.id === 'chaotic_era' && !owned;
                  const locked = isRelicLocked || isFinaleRelicLocked || isQuestLocked;
                  return (
                    <div
                      key={pat.id}
                      className="p-2.5 rounded-xl bg-black/50 border border-[#c2a35a]/20 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-5 h-5 rounded-full shrink-0 border border-white/25"
                          style={{ backgroundColor: pat.swatch }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#f3ead8] truncate">
                            {pickText(lang, pat.name)}
                          </div>
                          <div className="text-[10px] text-emerald-200/70 truncate">
                            {pickText(lang, pat.desc)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={locked || (!owned && saveState.dustCount < pat.cost)}
                        onClick={() => onBuyPattern(pat.id, pat.cost)}
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-emerald-500 text-[#07130e]'
                            : owned
                              ? 'bg-[#1a3328] text-emerald-100'
                              : locked
                                ? 'bg-black/45 text-amber-200/60 cursor-not-allowed'
                                : 'bg-[#c2a35a] disabled:bg-black/45 disabled:text-emerald-200/40 text-[#120e05]'
                        }`}
                      >
                        {active
                          ? t.equipped
                          : owned
                            ? t.equip
                            : isRelicLocked
                              ? `${Math.min(6, saveState.collectedRelicIds.length)}/6`
                              : isFinaleRelicLocked
                                ? `${saveState.collectedRelicIds.length}/14`
                                : isQuestLocked
                                  ? 'Ch. 5'
                                  : `${pat.cost}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'droplets' && (
            <div>
              {saveState.namedDroplets.length === 0 ? (
                <p className="text-xs sm:text-sm text-emerald-200/75 py-2">
                  {isRu
                    ? 'Вы ещё не давали имён каплям. Подберите каплю в мире, чтобы назвать её.'
                    : 'No droplets named yet. Approach a water drop in the world to name it.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {dropletsSlice.items.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/50 border border-[#c2a35a]/20"
                    >
                      <span className="text-xs font-semibold text-sky-200 truncate">{d.name}</span>
                      <span className="text-[11px] font-mono-num text-[#e8d5a3] shrink-0">
                        Ch. {d.chapter}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'legs' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm text-emerald-100/85">{t.countLegsPrompt}</p>
                <button
                  type="button"
                  onClick={() => setCountedLegs([])}
                  className="text-[11px] text-[#e8d5a3] hover:underline cursor-pointer shrink-0"
                >
                  {t.resetDefaults}
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((legNum) => {
                  const missing = legNum === 3 && saveState.legsCount < 8;
                  const checked = countedLegs.includes(legNum);
                  return (
                    <button
                      key={legNum}
                      type="button"
                      disabled={missing}
                      onClick={() => toggleLeg(legNum)}
                      className={`h-12 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                        missing
                          ? 'bg-black/40 border-amber-500/30 text-amber-300/60 cursor-not-allowed'
                          : checked
                            ? 'bg-emerald-500 border-emerald-300 text-[#07130e] font-bold'
                            : 'bg-black/50 border-[#c2a35a]/25 text-emerald-100 hover:bg-[#c2a35a]/15'
                      }`}
                    >
                      <span className="font-mono-num text-sm font-bold leading-none">
                        {missing ? '—' : legNum}
                      </span>
                      <span className="text-[10px] leading-none mt-0.5">
                        {missing ? (isRu ? 'Растёт' : 'Growing') : checked ? <Check className="w-3.5 h-3.5" /> : '🐾'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {allLegsCounted && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-semibold text-emerald-300">
                    {t.countLegsDone} ({saveState.legsCount}/8)
                  </span>
                  <button
                    type="button"
                    disabled={saveState.calmChaptersUsed.includes(saveState.chapter)}
                    onClick={onActivateCalmBuff}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] disabled:bg-black/50 disabled:text-emerald-200/45 text-[#120e05] text-xs font-bold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {saveState.calmChaptersUsed.includes(saveState.chapter)
                        ? t.calmBuffAlreadyUsed
                        : t.activateCalmBuff}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-2" data-testid="journal-achievements-view">
              <div className="flex items-center justify-between text-[11px] text-[#e8d5a3]/90">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Award className="w-3.5 h-3.5" />
                  {t.achievementsTitle}
                </span>
                <span className="font-mono-num">
                  {(saveState.achievementIds ?? []).length}/{ACHIEVEMENTS.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {achievementSlice.items.map((ach) => {
                  const unlocked = (saveState.achievementIds ?? []).includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`p-2.5 rounded-xl border ${
                        unlocked
                          ? 'bg-black/55 border-amber-300/45'
                          : 'bg-black/30 border-[#c2a35a]/15 opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-xs font-semibold text-[#f3ead8] truncate">
                          {pickText(lang, ach.title)}
                        </span>
                        <span className="text-xs shrink-0 text-emerald-300">
                          {unlocked ? <Check className="w-3.5 h-3.5" /> : '—'}
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-100/75 leading-snug">
                        {pickText(lang, ach.hint)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'photos' && (
            <div className="space-y-2.5" data-testid="journal-photos-view">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#e8d5a3] inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{t.photoAlbumTitle}</span>
                </div>
                <span className="text-[11px] font-mono-num text-emerald-200/80">
                  {saveState.puzzles.photoCardsDone ?? 0} {isRu ? 'вып.' : 'done'}
                </span>
              </div>
              <div className="space-y-2">
                {activePhotoChallenges(saveState.dayCount).map((ch) => {
                  const done = (saveState.puzzles.photoDoneIds ?? []).includes(ch.id);
                  return (
                    <div
                      key={ch.id}
                      className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                        done
                          ? 'bg-emerald-950/35 border-emerald-400/45'
                          : 'bg-black/50 border-[#c2a35a]/25'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f3ead8]">
                          {pickText(lang, ch.title)}
                        </div>
                        <div className="text-[11px] text-emerald-100/75 leading-snug mt-0.5">
                          {pickText(lang, ch.hint)}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 ${
                          done ? 'text-emerald-300' : 'text-amber-200/50'
                        }`}
                      >
                        {done ? '✓' : '○'}
                      </span>
                    </div>
                  );
                })}
              </div>
              {onEnterPhotoMode && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEnterPhotoMode();
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] text-xs font-bold cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{t.photoMode}</span>
                </button>
              )}
            </div>
          )}

          {tab === 'den' && (
            <div className="space-y-2.5" data-testid="journal-den-view">
              {(() => {
                const score = computeDenCozinessScore(saveState);
                const lvl = denCozinessLevel(score);
                const visitorPool: NpcKind[] = saveState.puzzles.ch5SusyaRehydrated
                  ? ['bubble', 'umo', 'dunya', 'gosha', 'semyon', 'sushen']
                  : ['bubble', 'umo', 'dunya', 'gosha', 'semyon'];
                const guestNpc = scheduleDenVisitor(saveState.dayCount, visitorPool);
                const guestLine =
                  selectAmbientWhisper(saveState, guestNpc, saveState.dayCount)?.text ??
                  NPC_QUIET_WHISPERS[guestNpc];
                const dewClaimedToday = saveState.denLastVisitDay === saveState.dayCount;
                return (
                  <>
                    <div className="p-2.5 rounded-xl bg-black/55 border border-[#c2a35a]/30 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f3ead8] inline-flex items-center gap-1.5">
                          <Home className="w-3.5 h-3.5 text-[#c2a35a]" />
                          <span>{t[`denLevel_${lvl}`]}</span>
                          <span className="font-mono-num text-[#e8d5a3]">({score})</span>
                        </div>
                        <div className="text-[11px] text-emerald-200/75">
                          {isRu
                            ? `Серия визитов: ${saveState.denStreak ?? 0} дн.`
                            : `Streak: ${saveState.denStreak ?? 0}d`}
                        </div>
                      </div>
                      {onCollectMorningDew && (
                        <button
                          type="button"
                          disabled={dewClaimedToday}
                          onClick={onCollectMorningDew}
                          className="h-9 px-3 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:bg-black/45 disabled:text-emerald-200/45 text-[#041418] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {dewClaimedToday
                            ? isRu
                              ? 'Собрано сегодня'
                              : 'Collected today'
                            : t.collectDewBtn}
                        </button>
                      )}
                    </div>

                    {guestLine && (
                      <div className="p-2 rounded-xl bg-emerald-950/30 border border-emerald-400/30 text-[11px] text-emerald-100 leading-snug">
                        <span className="font-semibold text-amber-200">
                          {isRu ? 'Гость норки:' : 'Den Visitor:'}{' '}
                        </span>
                        {pickText(lang, guestLine)}
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-[#e8d5a3]">
                        {isRu ? 'Биом норки:' : 'Den Biome:'}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as ChapterId[]).map((ch) => {
                          const selected = (saveState.denBiome ?? saveState.chapter) === ch;
                          return (
                            <button
                              key={ch}
                              type="button"
                              title={getChapterTitle(t, ch)}
                              onClick={() => onSelectDenBiome?.(ch)}
                              className={`h-8 rounded-lg text-xs font-mono-num font-bold cursor-pointer ${
                                selected
                                  ? 'bg-[#c2a35a] text-[#120e05]'
                                  : 'bg-black/45 text-emerald-100 border border-[#c2a35a]/25'
                              }`}
                            >
                              {ch}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {DEN_DECOR_ITEMS.map((dec) => {
                        const unlocked =
                          !dec.requiredRelicId ||
                          saveState.collectedRelicIds.includes(dec.requiredRelicId);
                        const placed = (saveState.denDecorIds ?? []).includes(dec.id);
                        return (
                          <button
                            key={dec.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => onToggleDenDecor?.(dec.id)}
                            className={`p-2 rounded-lg border text-left transition-colors ${
                              !unlocked
                                ? 'bg-black/25 border-[#c2a35a]/10 opacity-50 cursor-not-allowed'
                                : placed
                                  ? 'bg-emerald-900/40 border-emerald-400/50 cursor-pointer'
                                  : 'bg-black/45 border-[#c2a35a]/25 hover:bg-[#c2a35a]/15 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-semibold text-[#f3ead8] truncate">
                                {pickText(lang, dec.title)}
                              </span>
                              <span className="text-[11px] text-emerald-300 shrink-0">
                                {placed ? '✓' : unlocked ? '+' : '🔒'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>

        {/* Compact Footer with Back/Next Pagination + Close */}
        <div className="px-3 py-2 sm:px-4 border-t border-[#c2a35a]/25 flex items-center justify-between gap-2">
          <ModalPager
            page={activeSafePage}
            totalPages={activeTotalPages}
            lang={lang}
            onPageChange={setPage}
            testIdPrefix="journal"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-4 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] font-semibold text-xs cursor-pointer ml-auto"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
});

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sliders, Volume2, Gamepad2, RotateCcw, X } from 'lucide-react';
import {
  getActionLabel,
  getDifficultyLabel,
  getGraphicsLabel,
  LANGUAGES,
  TranslationKeys,
} from '../i18n/translations';
import {
  ACTION_ORDER,
  DEFAULT_KEY_BINDINGS,
  eventToBindingCode,
  formatBindingCode,
  rebindAction,
} from '../game/inputConfig';
import {
  ActionId,
  ColorblindMode,
  DifficultyLevel,
  GameSettings,
  GraphicsQuality,
  GuideMode,
  InputMode,
  LanguageCode,
} from '../game/types';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { ModalPager } from './ModalPager';
import { MusicControls } from './MusicControls';

type SettingsTab = 'graphics' | 'audio' | 'controls';

const GRAPHICS_LEVELS: readonly GraphicsQuality[] = ['low', 'balanced', 'high', 'cinematic'];
const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = ['zen', 'standard', 'barrel'];
const TOUCH_MODES = ['auto', 'always', 'off'] as const;
const GUIDE_MODE_KEYS = [
  { id: 'off', labelKey: 'guideOff' },
  { id: 'subtle', labelKey: 'guideSubtle' },
  { id: 'full', labelKey: 'guideFull' },
] as const;

interface SettingsModalProps {
  t: TranslationKeys;
  settings: GameSettings;
  guideMode?: GuideMode;
  inputMode?: InputMode;
  onUpdateSettings: (next: GameSettings) => void;
  onChangeGuideMode?: (mode: GuideMode) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = React.memo(({
  t,
  settings,
  guideMode = 'full',
  inputMode = 'desktop',
  onUpdateSettings,
  onChangeGuideMode,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('graphics');
  const [tabPage, setTabPage] = useState(0);
  const [listeningAction, setListeningAction] = useState<ActionId | null>(null);
  const isCompactModal = useMediaQuery('(max-width: 640px), (max-height: 700px)');
  const isRu = settings.language === 'ru' || settings.language === 'uk';
  const showDesktopBindings = inputMode !== 'touch';
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const updateSettingsRef = useRef(onUpdateSettings);
  updateSettingsRef.current = onUpdateSettings;

  useEffect(() => {
    setTabPage(0);
  }, [activeTab, isCompactModal]);

  useEffect(() => {
    if (!listeningAction) return;

    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const code = eventToBindingCode(e);
      if (code) {
        const cur = settingsRef.current;
        updateSettingsRef.current({
          ...cur,
          bindings: rebindAction(cur.bindings, listeningAction, code),
        });
        setListeningAction(null);
      }
    };

    const handleMouse = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const code = `Mouse${e.button}`;
      const cur = settingsRef.current;
      updateSettingsRef.current({
        ...cur,
        bindings: rebindAction(cur.bindings, listeningAction, code),
      });
      setListeningAction(null);
    };

    const handleCtx = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('mousedown', handleMouse, true);
    window.addEventListener('contextmenu', handleCtx, true);
    return () => {
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('mousedown', handleMouse, true);
      window.removeEventListener('contextmenu', handleCtx, true);
    };
  }, [listeningAction]);

  const totalPagesForTab =
    activeTab === 'graphics'
      ? isCompactModal
        ? 2
        : 1
      : activeTab === 'audio'
        ? isCompactModal
          ? 2
          : 1
        : isCompactModal && showDesktopBindings
          ? 2
          : 1;

  const safePage = Math.min(tabPage, totalPagesForTab - 1);

  const tabs = useMemo<{ id: SettingsTab; label: string; icon: React.ReactNode }[]>(
    () => [
      {
        id: 'graphics',
        label: isRu ? 'Графика' : 'Graphics',
        icon: <Sliders className="w-3.5 h-3.5 shrink-0" />,
      },
      {
        id: 'audio',
        label: isRu ? 'Звук' : 'Audio',
        icon: <Volume2 className="w-3.5 h-3.5 shrink-0" />,
      },
      {
        id: 'controls',
        label: isRu ? 'Управление' : 'Controls',
        icon: <Gamepad2 className="w-3.5 h-3.5 shrink-0" />,
      },
    ],
    [isRu]
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
      className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-3 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl max-h-[96dvh] flex flex-col world-panel !bg-black/82 border-[#c2a35a]/45 overflow-hidden dew-reveal">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 border-b border-[#c2a35a]/25">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#f3ead8]">{t.settings}</h2>
          <button
            type="button"
            data-testid="settings-close-top"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-black/55 hover:bg-[#c2a35a]/20 border border-[#c2a35a]/40 text-[#f3ead8] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Single-screen Category Tabs */}
        <div
          role="tablist"
          aria-label={t.settings}
          className="grid grid-cols-3 gap-1.5 px-3 py-1.5 sm:px-4 border-b border-[#c2a35a]/20 bg-black/35"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`settings-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer truncate ${
                  active
                    ? 'bg-[#c2a35a] text-[#120e05] border-[#dfbe74]'
                    : 'bg-black/45 text-[#e6decb] border-[#c2a35a]/25 hover:bg-[#c2a35a]/15'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Dense Single-Viewport Body */}
        <div className="p-3 sm:p-4 space-y-2.5 overflow-x-hidden overflow-y-auto quest-scroll">
          {activeTab === 'graphics' && (
            <>
              {(!isCompactModal || safePage === 0) && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-center">
                    <label htmlFor="settings-lang" className="text-xs font-semibold text-[#f3ead8]">
                      {t.language}
                    </label>
                    <select
                      id="settings-lang"
                      value={settings.language}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, language: e.target.value as LanguageCode })
                      }
                      className="w-full sm:w-60 h-9 px-2.5 rounded-lg bg-black/60 border border-[#c2a35a]/35 text-xs text-emerald-50 cursor-pointer"
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code} className="bg-[#0d1914] text-emerald-50">
                          {l.nativeName} ({l.englishName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#f3ead8] mb-1">
                      {t.graphicsQuality}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {GRAPHICS_LEVELS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, graphics: q })}
                          className={`min-h-[38px] px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            settings.graphics === q
                              ? 'bg-[#c2a35a] text-[#120e05] border-[#dfbe74] font-semibold'
                              : 'bg-black/50 text-emerald-100 border-[#c2a35a]/25 hover:bg-[#c2a35a]/15'
                          }`}
                        >
                          {getGraphicsLabel(t, q)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#f3ead8] mb-1">
                      {t.difficulty}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      {DIFFICULTY_LEVELS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, difficulty: d })}
                          className={`min-h-[38px] px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            settings.difficulty === d
                              ? 'bg-[#c2a35a] text-[#120e05] border-[#dfbe74] font-semibold'
                              : 'bg-black/50 text-emerald-100 border-[#c2a35a]/25 hover:bg-[#c2a35a]/15'
                          }`}
                        >
                          {getDifficultyLabel(t, d)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#f3ead8] mb-1">
                      {t.guideModeLabel}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t.guideModeLabel}>
                      {GUIDE_MODE_KEYS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={guideMode === opt.id}
                          data-testid={`guide-mode-${opt.id}`}
                          onClick={() => onChangeGuideMode?.(opt.id)}
                          className={`min-h-[36px] px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            guideMode === opt.id
                              ? 'bg-[#c2a35a] text-[#120e05] border-[#dfbe74] font-semibold'
                              : 'bg-black/50 text-emerald-100 border-[#c2a35a]/25 hover:bg-[#c2a35a]/15'
                          }`}
                        >
                          {t[opt.labelKey]}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-emerald-100/75 mt-1 leading-snug">
                      {t.guideModeHint}
                    </p>
                  </div>
                </div>
              )}

              {(!isCompactModal || safePage === 1) && (
                <div
                  data-testid="settings-accessibility"
                  className="world-panel-dew p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#f3ead8]">{t.accessibilityTitle}</span>
                    <span className="font-mono-num text-[11px] text-[#e8d5a3]">
                      {t.uiScaleLabel}: {Math.round(settings.uiScale * 100)}%
                    </span>
                  </div>

                  <input
                    id="ui-scale-slider"
                    aria-label={t.uiScaleLabel}
                    type="range"
                    min={0.8}
                    max={1.5}
                    step={0.05}
                    value={settings.uiScale}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, uiScale: Number(e.target.value) })
                    }
                    className="w-full accent-[#c2a35a] cursor-pointer"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 items-center">
                    <select
                      id="colorblind-select"
                      aria-label={t.colorblindModeLabel}
                      value={settings.colorblindMode}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          colorblindMode: e.target.value as ColorblindMode,
                        })
                      }
                      className="w-full h-9 px-2 rounded-lg bg-black/60 border border-[#c2a35a]/30 text-xs text-emerald-50 cursor-pointer"
                    >
                      <option value="none">{t.cbNone}</option>
                      <option value="deuteranopia">{t.cbDeuteranopia}</option>
                      <option value="protanopia">{t.cbProtanopia}</option>
                      <option value="tritanopia">{t.cbTritanopia}</option>
                    </select>

                    <button
                      type="button"
                      data-testid="reduced-effects-toggle"
                      onClick={() =>
                        onUpdateSettings({ ...settings, reducedEffects: !settings.reducedEffects })
                      }
                      className={`world-jelly-btn h-9 px-2.5 rounded-lg text-xs font-medium border flex items-center justify-between gap-1.5 cursor-pointer ${
                        settings.reducedEffects
                          ? 'bg-[#c2a35a] text-[#120e05] border-[#dfbe74] font-semibold'
                          : 'bg-black/50 text-emerald-100 border-[#c2a35a]/25 hover:bg-[#c2a35a]/15'
                      }`}
                    >
                      <span className="truncate">{t.reducedEffectsLabel}</span>
                      <span className="font-mono-num text-[10px]">
                        {settings.reducedEffects ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="high-contrast-toggle"
                      onClick={() =>
                        onUpdateSettings({ ...settings, isHighContrast: !settings.isHighContrast })
                      }
                      className={`world-jelly-btn h-9 px-2.5 rounded-lg text-xs font-medium border flex items-center justify-between gap-1.5 cursor-pointer ${
                        settings.isHighContrast
                          ? 'bg-[#c2a35a] text-[#120e05] border-[#dfbe74] font-semibold'
                          : 'bg-black/50 text-emerald-100 border-[#c2a35a]/25 hover:bg-[#c2a35a]/15'
                      }`}
                    >
                      <span className="truncate">{t.highContrastLabel}</span>
                      <span className="font-mono-num text-[10px]">
                        {settings.isHighContrast ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    {showDesktopBindings && (
                      <button
                        type="button"
                        data-testid="autohide-dock-toggle"
                        onClick={() =>
                          onUpdateSettings({ ...settings, autoHideDock: !settings.autoHideDock })
                        }
                        className={`world-jelly-btn h-9 px-2.5 rounded-lg text-xs font-medium border flex items-center justify-between gap-1.5 cursor-pointer ${
                          settings.autoHideDock
                            ? 'bg-[#c2a35a] text-[#120e05] border-[#dfbe74] font-semibold'
                            : 'bg-black/50 text-emerald-100 border-[#c2a35a]/25 hover:bg-[#c2a35a]/15'
                        }`}
                      >
                        <span className="truncate">{t.autoHideDockLabel}</span>
                        <span className="font-mono-num text-[10px]">
                          {settings.autoHideDock ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'audio' && (
            <>
              {(!isCompactModal || safePage === 0) && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="music-vol" className="flex justify-between text-xs font-medium text-[#f3ead8] mb-1">
                        <span>{t.musicVolume}</span>
                        <span className="font-mono-num text-[#e8d5a3]">{Math.round(settings.musicVolume * 100)}%</span>
                      </label>
                      <input
                        id="music-vol"
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings.musicVolume}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })
                        }
                        className="w-full accent-[#c2a35a] cursor-pointer"
                      />
                    </div>
                    <div>
                      <label htmlFor="sfx-vol" className="flex justify-between text-xs font-medium text-[#f3ead8] mb-1">
                        <span>{t.sfxVolume}</span>
                        <span className="font-mono-num text-[#e8d5a3]">{Math.round(settings.sfxVolume * 100)}%</span>
                      </label>
                      <input
                        id="sfx-vol"
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings.sfxVolume}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                        }
                        className="w-full accent-[#c2a35a] cursor-pointer"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, muted: !settings.muted })}
                    className={`w-full h-10 px-3 rounded-lg text-xs font-semibold border flex items-center justify-between cursor-pointer ${
                      settings.muted
                        ? 'bg-amber-400/90 text-[#140e04] border-amber-200'
                        : 'bg-black/50 text-[#f3ead8] border-[#c2a35a]/35 hover:bg-[#c2a35a]/15'
                    }`}
                  >
                    <span>{settings.muted ? t.unmuteAudio : t.muteAudio}</span>
                    <span className="font-mono-num text-[11px]">{settings.muted ? 'MUTED' : 'ACTIVE'}</span>
                  </button>
                </div>
              )}

              {(!isCompactModal || safePage === 1) && (
                <MusicControls variant="settings" t={t} lang={settings.language} />
              )}
            </>
          )}

          {activeTab === 'controls' && (
            <>
              {(!isCompactModal || safePage === 0) && (
                <div className="space-y-2">
                  <div>
                    <span className="block text-xs font-semibold text-[#f3ead8] mb-1">
                      {t.touchControls}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TOUCH_MODES.map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, touchControlsMode: mode })}
                          className={`min-h-[38px] px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            settings.touchControlsMode === mode
                              ? 'bg-[#c2a35a] text-[#120e05] border-[#dfbe74] font-semibold'
                              : 'bg-black/50 text-emerald-100 border-[#c2a35a]/25 hover:bg-[#c2a35a]/15'
                          }`}
                        >
                          {mode === 'auto' ? t.touchAuto : mode === 'always' ? t.touchAlways : t.touchOff}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="world-panel-dew p-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-emerald-100/85">
                    <span className="font-semibold text-[#f3ead8]">
                      {isRu ? 'Геймпад:' : 'Gamepad:'}
                    </span>
                    <span><span className="font-mono-num text-[#e8d5a3]">LS/RS</span> {isRu ? 'Ходьба/Камера' : 'Move/Cam'}</span>
                    <span><span className="font-mono-num text-[#e8d5a3]">A/B/X/Y</span> {isRu ? 'Прыжок/Бочка/Студень/Чутьё' : 'Jump/Tun/Jelly/Sense'}</span>
                  </div>

                  {!showDesktopBindings && (
                    <div className="world-panel-dew p-2 text-[11px] text-emerald-100/80">
                      {isRu
                        ? 'Сенсорный режим активен. Подключите клавиатуру, мышь или геймпад — управление переключится мгновенно.'
                        : 'Touch mode active. Connect a keyboard, mouse, or gamepad to switch controls dynamically.'}
                    </div>
                  )}
                </div>
              )}

              {showDesktopBindings && (!isCompactModal || safePage === 1) && (
                <div data-testid="settings-pc-bindings">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-[#f3ead8]">{t.keybindings}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ ...settings, bindings: { ...DEFAULT_KEY_BINDINGS } })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#e8d5a3] hover:text-[#f5e7be] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.resetDefaults}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {ACTION_ORDER.map((act) => {
                      const isListening = listeningAction === act;
                      return (
                        <div
                          key={act}
                          className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-black/50 border border-[#c2a35a]/20"
                        >
                          <span className="text-xs text-emerald-100 truncate">
                            {getActionLabel(t, act)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setListeningAction(act)}
                            className={`min-w-[84px] h-8 px-2 rounded-md font-mono-num text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              isListening
                                ? 'bg-amber-400 text-[#121008] border-amber-300'
                                : 'bg-black/65 text-[#e8d5a3] border-[#c2a35a]/35 hover:border-[#c2a35a]'
                            }`}
                          >
                            {isListening ? t.pressAnyKeyOrMouse : formatBindingCode(settings.bindings[act])}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Compact Footer with Back/Next Pager when needed + Close */}
        <div className="px-3 py-2 sm:px-4 border-t border-[#c2a35a]/25 flex items-center justify-between gap-2">
          <div>
            <ModalPager
              page={safePage}
              totalPages={totalPagesForTab}
              lang={settings.language}
              onPageChange={setTabPage}
              testIdPrefix="settings"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-5 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] font-semibold text-xs sm:text-sm cursor-pointer ml-auto"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
});

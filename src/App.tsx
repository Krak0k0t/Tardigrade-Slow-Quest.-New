import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SceneEngine } from './game/SceneEngine';
import { DEFAULT_KEY_BINDINGS } from './game/inputConfig';
import {
  advanceToNextChapter,
  applyBadDayRecovery,
  applyLegCalmBuff,
  buildObjectiveChecklist,
  collectMicroRelic,
  collectMorningDew,
  computeDialogueDismissRadius,
  countFarEdgeDiscoveries,
  createInitialSaveState,
  evaluateThreeDropLayout,
  hydrateSaveState,
  InterludeId,
  isChapterExitReady,
  purchasePattern,
  purchaseStickyFeet,
  recordChaoticEraSurvived,
  recordInteractableDone,
  recordWeatherFrontSeen,
  resolveInterludeId,
  selectAmbientWhisper,
  SUSYA_SILL_POS,
} from './game/gameLogic';
import { ACHIEVEMENTS, evaluateAchievements } from './game/achievements';
import {
  advanceDialogue,
  resolveSusyaDialogueEntry,
  SUSYA_DIALOGUE,
} from './game/dialogue';
import { PHOTO_CHALLENGES, submitPhoto } from './game/photoChallenges';
import {
  BUBBLE_FLOOD_STORIES,
  DIARY_TEXTS,
  LORE_PLAQUES,
  MICRO_RELICS,
  NPC_QUIET_WHISPERS,
} from './data/chaptersData';
import { audioEngine } from './game/audioEngine';
import { WorldInteractable } from './game/biomes';
import { getT, isRtlLanguage, pickText } from './i18n/translations';
import {
  ActiveDialogue,
  ChapterId,
  DorsalPattern,
  GameSaveState,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  InputMode,
  LanguageCode,
  NpcKind,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { SettingsModal } from './components/SettingsModal';
import { GameHUD } from './components/GameHUD';
import { JournalModal, JournalTabId } from './components/JournalModal';
import { PauseVictoryModal } from './components/PauseVictoryModal';
import { InterludeModal } from './components/InterludeModal';
import { FireflyCursor } from './components/FireflyCursor';
import { useDeviceType } from './hooks/useDeviceType';
import { useInputMode } from './hooks/useInputMode';

import { getViewportLayoutMode } from './game/cameraMath';

const SETTINGS_KEY = 'tardigrade_settings_v1';
const SAVE_KEY = 'tardigrade_save_v1';
const ACTIVE_PLAY_SESSION_KEY = 'tardigrade_active_play_v1';

const LOAD_STAGE_LABELS: Record<string, [string, string]> = {
  webgl_renderer: ['Инициализация WebGL…', 'Initializing WebGL…'],
  env_probe: ['Подготовка отражений света…', 'Baking environment lighting…'],
  ktx2_init: ['Инициализация KTX2 и кеша…', 'Initializing KTX2 & texture cache…'],
  skin_cuticle: ['Синтез кутикулы и радужки…', 'Synthesizing cuticle & iris maps…'],
  moss_flora: ['Генерация мха и флоры…', 'Generating moss & flora maps…'],
  stone_bark: ['Текстуры камня, коры и стекла…', 'Generating stone, bark & glass…'],
  metal_brick: ['Текстуры плитки и металла…', 'Generating brick, wood & metal…'],
  pbr_shaders: ['Сборка PBR-материалов…', 'Building PBR materials…'],
  hero_rig: ['Сборка 3D-рига Тихона и ткани…', 'Rigging Tikhon & Verlet cape…'],
  biome_world: ['Построение биома и флоры…', 'Building biome & foliage…'],
  shader_compile: ['Компиляция WebGL-шейдеров…', 'Pre-warming WebGL shaders…'],
  ready: ['Микромир готов', 'Microworld ready'],
};

function getLoadStageLabel(lang: LanguageCode, stage: string): string {
  const isRu = lang === 'ru' || lang === 'uk';
  const entry = LOAD_STAGE_LABELS[stage];
  return entry ? (isRu ? entry[0] : entry[1]) : isRu ? 'Загрузка мира…' : 'Loading world…';
}

function appendUniqueDiaryEntry(
  diary: GameSaveState['diary'],
  entryId: string,
  diaryKey: string,
  chapter: ChapterId,
  day: number
): GameSaveState['diary'] {
  if (diary.some((d) => d.id === entryId || d.titleKey === diaryKey)) {
    return diary;
  }
  return [
    {
      id: entryId,
      day,
      chapter,
      titleKey: diaryKey,
      textKey: diaryKey,
      timestamp: Date.now(),
    },
    ...diary,
  ];
}

const DEFAULT_SETTINGS: GameSettings = {
  language: 'en', // Initial interface MUST be English
  graphics: 'high',
  difficulty: 'standard',
  musicVolume: 0.28,
  sfxVolume: 0.65,
  muted: false,
  touchControlsMode: 'auto',
  uiScale: 1.0,
  colorblindMode: 'none',
  reducedEffects: false,
  isHighContrast: false,
  autoHideDock: false,
  bindings: { ...DEFAULT_KEY_BINDINGS },
};

function isLikelyMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hoverNone = window.matchMedia?.('(hover: none)').matches ?? false;
  const narrow = window.matchMedia?.('(max-width: 768px)').matches ?? false;
  return coarse || hoverNone || narrow || Math.min(window.innerWidth, window.innerHeight) < 600;
}

function loadInitialSettings(): GameSettings {
  const defaultGraphics = isLikelyMobileViewport() ? 'balanced' : 'high';
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, graphics: defaultGraphics };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      graphics: defaultGraphics,
      ...parsed,
      bindings: { ...DEFAULT_KEY_BINDINGS, ...(parsed.bindings ?? {}) },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, graphics: defaultGraphics };
  }
}

function loadInitialSave(): { save: GameSaveState; exists: boolean } {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { save: createInitialSaveState(), exists: false };
    const parsed = JSON.parse(raw) as Partial<GameSaveState>;
    if (!parsed || typeof parsed.chapter !== 'number') {
      return { save: createInitialSaveState(), exists: false };
    }
    return { save: hydrateSaveState(parsed), exists: true };
  } catch {
    return { save: createInitialSaveState(), exists: false };
  }
}

export default function App() {
  const [initialSaveBundle] = useState(loadInitialSave);
  const [settings, setSettings] = useState<GameSettings>(loadInitialSettings);
  const [saveState, setSaveState] = useState<GameSaveState>(initialSaveBundle.save);
  const [hasExistingSave, setHasExistingSave] = useState<boolean>(initialSaveBundle.exists);

  const initialAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const shouldResumeActiveSession =
    typeof window !== 'undefined' &&
    !initialAutostart &&
    (() => {
      try {
        return sessionStorage.getItem(ACTIVE_PLAY_SESSION_KEY) === '1' && initialSaveBundle.exists;
      } catch {
        return false;
      }
    })();

  const [screenState, setScreenState] = useState<GameScreenState>(
    initialAutostart || shouldResumeActiveSession ? 'playing' : 'title'
  );
  const [showSettings, setShowSettings] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [journalTab, setJournalTab] = useState<JournalTabId>('diary');
  const [pendingInterlude, setPendingInterlude] = useState<InterludeId | null>(null);
  const [isPhotoMode, setIsPhotoMode] = useState(false);
  const [isMenuTransitioning, setIsMenuTransitioning] = useState(false);
  const [dialogue, setDialogue] = useState<ActiveDialogue | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [exitUnlockBanner, setExitUnlockBanner] = useState(false);
  const [goldenFlash, setGoldenFlash] = useState(false);
  const [webglError, setWebglError] = useState<boolean>(false);
  const [webglContextLost, setWebglContextLost] = useState<boolean>(false);
  const [loadProgress, setLoadProgress] = useState<{
    percent: number;
    stage: string;
    ready: boolean;
  }>({ percent: 0, stage: 'webgl_renderer', ready: false });
  const [showLoadBar, setShowLoadBar] = useState<boolean>(true);
  const { isMobile: isMobileViewportDevice, isPrimaryTouch, viewportWidth, viewportHeight } =
    useDeviceType();
  const isPhoneOrTabletTouch = isMobileViewportDevice || isPrimaryTouch;
  const rawInputMode = useInputMode();
  const effectiveInputMode: InputMode =
    settings.touchControlsMode === 'always'
      ? 'touch'
      : settings.touchControlsMode === 'off'
        ? rawInputMode === 'touch'
          ? 'desktop'
          : rawInputMode
        : rawInputMode === 'desktop' && isPrimaryTouch
          ? 'touch'
          : rawInputMode;

  const [hud, setHud] = useState<HudSnapshot>({
    moisture: saveState.moisture,
    chewingEnergy: saveState.chewingEnergy,
    isTun: false,
    isJelly: false,
    waterSenseActive: false,
    nearestWaterAngle: null,
    nearestWaterDist: null,
    weather: 'calm',
    weatherFront: 'dew',
    chaoticEraActive: false,
    sunRisesSoFar: 0,
    quietHourProgress: 0,
    susyaDropsCount: saveState.puzzles.ch5ThreeDropsPlaced
      ? 3
      : (saveState.puzzles.ch5DroppedCoords?.length ?? 0),
    legsCount: saveState.legsCount,
    calmBuffSeconds: saveState.calmBuffSeconds,
    baronGustWarning: false,
    baronGustActive: false,
    ch3EvaporationRatio: 0,
    nearbyPrompt: null,
    hoveredLabel: null,
    worldPromptPos: null,
    deviceInputMode: effectiveInputMode,
    patienceActive: false,
    patienceProgress: 0,
    isMoving: false,
    chapterProgress: 0,
    inThermalUpdraft: false,
    frostChillActive: false,
    microClimate: 'neutral',
    minimapBlips: [],
    guideMode: saveState.guideMode ?? 'full',
    edgeArrow: null,
    targetDistance: null,
    targetBearingRad: null,
    targetKind: null,
  });

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SceneEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const exitBannerTimerRef = useRef<number | null>(null);
  const goldenFlashTimerRef = useRef<number | null>(null);
  const prevExitReadyRef = useRef<{ chapter: ChapterId; ready: boolean }>({
    chapter: saveState.chapter,
    ready: isChapterExitReady(saveState),
  });
  const prevChecklistSigRef = useRef<string>('');
  const shownHintsRef = useRef<Set<string>>(new Set());
  const susyaNodeRef = useRef<{ nodeId: string; pos: { x: number; y: number; z: number } } | null>(
    null
  );
  const prevAchIdsRef = useRef<string[]>(initialSaveBundle.save.achievementIds ?? []);

  // Refs so SceneEngine callbacks stay stable without tearing down WebGL
  const saveRef = useRef(saveState);
  saveRef.current = saveState;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const screenRef = useRef(screenState);
  screenRef.current = screenState;
  const showJournalRef = useRef(showJournal);
  showJournalRef.current = showJournal;
  const showSettingsRef = useRef(showSettings);
  showSettingsRef.current = showSettings;
  const dialogueRef = useRef(dialogue);
  dialogueRef.current = dialogue;

  const engineHandlersRef = useRef<{
    onInteract: (item: WorldInteractable) => void;
    onBadDay: () => void;
    onResourceSync: (m: number, e: number) => void;
    onPatienceComplete: () => void;
    onPushToast: (msg: string) => void;
    onCommitSave: (updater: (prev: GameSaveState) => GameSaveState) => void;
  } | null>(null);

  const t = useMemo(() => getT(settings.language), [settings.language]);
  const lang = settings.language;

  const pushToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 3000);
  }, []);

  // Persist settings, apply RTL, and sync World-Integrated UI accessibility variables
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
    const root = document.documentElement;
    root.dir = isRtlLanguage(settings.language) ? 'rtl' : 'ltr';
    root.lang = settings.language;
    root.style.setProperty('--ui-scale', String(settings.uiScale ?? 1));
    root.dataset.reducedEffects = settings.reducedEffects ? 'true' : 'false';
    root.dataset.colorblind = settings.colorblindMode ?? 'none';
    document.body.classList.toggle('high-contrast', Boolean(settings.isHighContrast));
    audioEngine.setVolumes(settings.musicVolume, settings.sfxVolume, settings.muted);
  }, [settings]);

  // Persist save state & auto-evaluate achievements
  const commitSave = useCallback((updater: (prev: GameSaveState) => GameSaveState) => {
    setSaveState((prev) => {
      const nextRaw = updater(prev);
      const { nextState } = evaluateAchievements(nextRaw);
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(nextState));
        setHasExistingSave(true);
      } catch {
        // ignore quota errors
      }
      return nextState;
    });
  }, []);

  useEffect(() => {
    const currentIds = saveState.achievementIds ?? [];
    const prevSet = new Set(prevAchIdsRef.current);
    const newlyUnlocked = currentIds.filter((id) => !prevSet.has(id));
    if (newlyUnlocked.length > 0) {
      prevAchIdsRef.current = currentIds;
      const ach = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[0]);
      if (ach) {
        audioEngine.playRelicChime();
        const curLang = settingsRef.current.language;
        const isRu = curLang === 'ru' || curLang === 'uk';
        pushToast(
          isRu
            ? `Достижение: ${pickText(curLang, ach.title)}`
            : `Achievement unlocked: ${pickText(curLang, ach.title)}`
        );
      }
    }
  }, [saveState.achievementIds, pushToast]);

  const chapterExitReady = useMemo(() => isChapterExitReady(saveState), [saveState]);
  const objectiveChecklist = useMemo(() => buildObjectiveChecklist(saveState), [saveState]);

  // Trigger celebratory exit-unlock banner & checklist step chime on genuine in-chapter progression
  useEffect(() => {
    const prev = prevExitReadyRef.current;
    const unlockedNow =
      screenState === 'playing' &&
      prev.chapter === saveState.chapter &&
      !prev.ready &&
      chapterExitReady;

    prevExitReadyRef.current = { chapter: saveState.chapter, ready: chapterExitReady };

    const sig = `${saveState.chapter}|${objectiveChecklist
      .filter((it) => it.kind !== 'exit')
      .map((it) => `${it.id}:${it.current}:${it.done ? 1 : 0}`)
      .join(',')}`;

    const prevSig = prevChecklistSigRef.current;
    prevChecklistSigRef.current = sig;

    if (unlockedNow) {
      setExitUnlockBanner(true);
      audioEngine.playRelicChime();
      if (exitBannerTimerRef.current) clearTimeout(exitBannerTimerRef.current);
      exitBannerTimerRef.current = window.setTimeout(() => setExitUnlockBanner(false), 2650);

      if (!settingsRef.current.reducedEffects) {
        setGoldenFlash(true);
        if (goldenFlashTimerRef.current) clearTimeout(goldenFlashTimerRef.current);
        goldenFlashTimerRef.current = window.setTimeout(() => setGoldenFlash(false), 650);
      }
      return;
    }

    if (
      screenState === 'playing' &&
      prevSig &&
      prevSig.startsWith(`${saveState.chapter}|`) &&
      prevSig !== sig
    ) {
      audioEngine.playDroplet();
    }
  }, [saveState.chapter, objectiveChecklist, screenState, chapterExitReady]);

  // One-shot-per-session contextual micro-hints in Full Guide Mode
  useEffect(() => {
    if (screenState !== 'playing') return;
    if ((saveState.guideMode ?? 'full') !== 'full') return;
    if (dialogue || toastText) return;

    if (hud.moisture < 28 && !hud.isTun && !shownHintsRef.current.has('low_moisture')) {
      shownHintsRef.current.add('low_moisture');
      pushToast(getT(settings.language).hint_low_moisture);
    } else if (hud.baronGustWarning && !shownHintsRef.current.has('baron_gust')) {
      shownHintsRef.current.add('baron_gust');
      pushToast(getT(settings.language).hint_baron_gust);
    } else if (
      saveState.chapter === 2 &&
      hud.isMoving &&
      !hud.isJelly &&
      !shownHintsRef.current.has('jelly_rapids')
    ) {
      shownHintsRef.current.add('jelly_rapids');
      pushToast(getT(settings.language).hint_jelly_rapids);
    }
  }, [
    screenState,
    saveState.guideMode,
    saveState.chapter,
    hud.moisture,
    hud.isTun,
    hud.baronGustWarning,
    hud.isMoving,
    hud.isJelly,
    dialogue,
    toastText,
    settings.language,
    pushToast,
  ]);

  const openSusyaNode = useCallback(
    (nodeId: string, pos: { x: number; y: number; z: number }, overrideSave?: GameSaveState) => {
      const node = SUSYA_DIALOGUE[nodeId];
      if (!node) return;
      const curSave = overrideSave ?? saveRef.current;
      const curLang = settingsRef.current.language;
      const isRu = curLang === 'ru' || curLang === 'uk';
      const pPos = engineRef.current?.getPlayerPosition();
      let dist = 1.5;
      if (pPos) {
        const dx = pPos.x - pos.x;
        const dz = pPos.z - pos.z;
        dist = Math.sqrt(dx * dx + dz * dz);
      }

      // Record ch5SushenMet immediately when waking Susya so HUD objective updates smoothly
      if (nodeId === 's_bundle_1' && !curSave.puzzles.ch5SushenMet) {
        commitSave((prev) => advanceDialogue(prev, 's_bundle_1').nextState);
      }

      susyaNodeRef.current = { nodeId, pos: { x: pos.x, y: pos.y, z: pos.z } };
      setDialogue({
        speakerKey:
          node.speaker === 'tikhon'
            ? isRu
              ? 'Тихон'
              : 'Tikhon'
            : isRu
              ? 'Суся (Трисолярианин)'
              : 'Susya (Trisolaran)',
        speakerColor: node.speaker === 'tikhon' ? '#fde68a' : '#ffc04d',
        textKey: node.id,
        fallbackText: pickText(curLang, node.text),
        choices: node.choices?.map((c) => ({
          id: c.id,
          labelKey: pickText(curLang, c.label),
        })),
        hasNextNode: Boolean(node.next && !node.choices?.length),
        sourcePos: { x: pos.x, y: pos.y, z: pos.z },
        dismissRadius: computeDialogueDismissRadius(dist),
      });
    },
    [commitSave]
  );

  // Mirror state to document.body.dataset.state & track active play session across unexpected reloads
  useEffect(() => {
    document.body.dataset.state = screenState;
    try {
      if (screenState === 'playing' || screenState === 'paused') {
        sessionStorage.setItem(ACTIVE_PLAY_SESSION_KEY, '1');
      } else if (screenState === 'title' || screenState === 'gameover') {
        sessionStorage.removeItem(ACTIVE_PLAY_SESSION_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [screenState]);

  useEffect(() => {
    document.body.dataset.loadPercent = String(Math.round(loadProgress.percent));
    if (!loadProgress.ready) {
      setShowLoadBar(true);
      const watchdog = window.setTimeout(() => {
        setLoadProgress((prev) => (prev.ready ? prev : { percent: 100, stage: 'ready', ready: true }));
      }, 12000);
      return () => window.clearTimeout(watchdog);
    }
    const timer = window.setTimeout(() => setShowLoadBar(false), 450);
    return () => window.clearTimeout(timer);
  }, [loadProgress]);

  // Sync adaptive device & input mode to SceneEngine whenever inputMode or device changes
  useEffect(() => {
    engineRef.current?.syncExternalState({
      isMobile: effectiveInputMode === 'touch' || isPhoneOrTabletTouch,
      inputMode: effectiveInputMode,
    });
  }, [effectiveInputMode, isPhoneOrTabletTouch]);

  // Interaction handler for 3D world anchors
  const handleInteract = (item: WorldInteractable) => {
      const s = saveRef.current;
      const isRu = settingsRef.current.language === 'ru' || settingsRef.current.language === 'uk';

      const openDialogueAtItem = (
        payload: Omit<ActiveDialogue, 'sourcePos' | 'dismissRadius'>
      ) => {
        susyaNodeRef.current = null;
        const pPos = engineRef.current?.getPlayerPosition();
        let dist = 1.5;
        if (pPos) {
          const dx = pPos.x - item.position.x;
          const dz = pPos.z - item.position.z;
          dist = Math.sqrt(dx * dx + dz * dz);
        }
        setDialogue({
          ...payload,
          sourcePos: { x: item.position.x, y: item.position.y, z: item.position.z },
          dismissRadius: computeDialogueDismissRadius(dist),
        });
      };

      if (item.kind === 'droplet') {
        audioEngine.playDroplet();
        engineRef.current?.markCollected(item.id);
        commitSave((prev) =>
          recordInteractableDone(
            {
              ...prev,
              moisture: Math.min(100, prev.moisture + 34),
            },
            item.id
          )
        );
        openDialogueAtItem({
          speakerKey: isRu ? 'Капля росы' : 'Morning Droplet',
          speakerColor: '#7dd3fc',
          textKey: item.id,
          fallbackText: isRu
            ? 'Прохладная прозрачная капля! Вы можете оставить шутливое имя или вписать своё — Тихон запомнит его в дневнике.'
            : 'Cool, shimmering water (+34% Moisture). Keep the witty name or write your own for your mental diary.',
          canNameEntity: { id: item.id, type: 'droplet' },
        });
        return;
      }

      if (item.kind === 'algae') {
        audioEngine.playDroplet();
        engineRef.current?.markCollected(item.id);
        commitSave((prev) =>
          recordInteractableDone(
            {
              ...prev,
              chewingEnergy: Math.min(100, prev.chewingEnergy + 40),
            },
            item.id
          )
        );
        pushToast(isRu ? '+40% Жевательной энергии водорослей!' : '+40% Algae Fuel chewed!');
        return;
      }

      if (item.kind === 'dust') {
        audioEngine.playPuzzleChime();
        engineRef.current?.markCollected(item.id);
        commitSave((prev) => ({
          ...prev,
          dustCount: prev.dustCount + 1,
          collectedDustIds: prev.collectedDustIds.includes(item.id)
            ? prev.collectedDustIds
            : [...prev.collectedDustIds, item.id],
        }));
        pushToast(isRu ? '+1 Пылинка мира для Улитки Умо!' : '+1 World Dust collected for Snail Umo!');
        return;
      }

      if (item.kind === 'relic') {
        const relic = MICRO_RELICS.find((r) => r.id === item.relicId);
        audioEngine.playRelicChime();
        engineRef.current?.markCollected(item.id);
        if (relic) {
          const alreadyFive =
            !s.collectedRelicIds.includes(relic.id) && s.collectedRelicIds.length === 5;
          const alreadyThirteen =
            !s.collectedRelicIds.includes(relic.id) && s.collectedRelicIds.length === 13;
          commitSave((prev) => collectMicroRelic(prev, item.id, relic.id, relic.diaryKey));
          const def = DIARY_TEXTS[relic.diaryKey];
          const curLang = settingsRef.current.language;
          openDialogueAtItem({
            speakerKey: pickText(curLang, relic.title),
            speakerColor: '#fde68a',
            textKey: relic.diaryKey,
            fallbackText: def ? pickText(curLang, def.text) : '',
          });
          if (alreadyFive) {
            pushToast(
              isRu
                ? '6/14 артефактов! В лавке Умо открыт тайный «Перламутровый панцирь»!'
                : '6/14 Relics! Secret “Mother-of-Pearl Shell” unlocked in Umo’s Shop!'
            );
          } else if (alreadyThirteen) {
            pushToast(
              isRu
                ? '14/14 артефактов! Открыта легендарная «Мантия астролябии Трёх Солнц»!'
                : '14/14 Relics! Legendary “Three-Sun Astrolabe Mantle” unlocked!'
            );
          }
        }
        return;
      }

      if (item.kind === 'lore') {
        const plaque = LORE_PLAQUES.find((lp) => lp.id === item.id);
        const diaryKey = plaque?.diaryKey ?? item.loreDiaryKey;
        const isFirstEdgeDiscovery =
          item.id.endsWith('_edge') && !s.completedInteractableIds.includes(item.id);
        audioEngine.playPuzzleChime();
        engineRef.current?.markCollected(item.id);
        commitSave((prev) => {
          const isNewEdge =
            item.id.endsWith('_edge') && !prev.completedInteractableIds.includes(item.id);
          const updated = recordInteractableDone(
            isNewEdge
              ? {
                  ...prev,
                  moisture: Math.min(100, prev.moisture + 12),
                  dustCount: prev.dustCount + 1,
                }
              : prev,
            item.id
          );
          if (!diaryKey || !DIARY_TEXTS[diaryKey]) return updated;
          const nextDiary = appendUniqueDiaryEntry(
            updated.diary,
            `entry_${item.id}`,
            diaryKey,
            updated.chapter,
            updated.dayCount
          );
          return nextDiary === updated.diary ? updated : { ...updated, diary: nextDiary };
        });
        if (diaryKey && DIARY_TEXTS[diaryKey]) {
          const def = DIARY_TEXTS[diaryKey];
          const curLang = settingsRef.current.language;
          openDialogueAtItem({
            speakerKey: plaque ? pickText(curLang, plaque.title) : pickText(curLang, def.title),
            speakerColor: '#5eead4',
            textKey: diaryKey,
            fallbackText: pickText(curLang, def.text),
          });
          const nextFarCount = Math.min(
            14,
            countFarEdgeDiscoveries(s) + (isFirstEdgeDiscovery ? 1 : 0)
          );
          pushToast(
            isFirstEdgeDiscovery
              ? nextFarCount >= 14
                ? isRu
                  ? 'Все 14 дальних кромок мира исследованы! Тихон нанёс весь периметр (+12% Влаги, +1 Пыль)'
                  : 'All 14/14 Far Edges chronicled! Perimeter mapped (+12% Moisture, +1 Dust)'
                : isRu
                  ? `Дальняя кромка мира исследована (${nextFarCount}/14)! (+12% Влаги, +1 Пыль)`
                  : `Far Edge chronicled (${nextFarCount}/14)! (+12% Moisture, +1 Dust)`
              : isRu
                ? 'Воспоминание мха сохранено в дневник!'
                : 'Moss Memory etched into Mental Diary!'
          );
        }
        return;
      }

      if (item.kind === 'webnode') {
        audioEngine.playDroplet();
        engineRef.current?.markCollected(item.id);
        const echoKey = `diary_web_echo_${s.chapter}`;
        const echoEntryId = `entry_web_echo_ch${s.chapter}`;
        const echoDef = DIARY_TEXTS[echoKey];
        const hasEcho = s.diary.some((d) => d.id === echoEntryId || d.titleKey === echoKey);

        commitSave((prev) => {
          const updated = recordInteractableDone(
            {
              ...prev,
              moisture: Math.min(100, prev.moisture + 8),
            },
            item.id
          );
          if (!echoDef) return updated;
          const nextDiary = appendUniqueDiaryEntry(
            updated.diary,
            echoEntryId,
            echoKey,
            updated.chapter,
            updated.dayCount
          );
          return nextDiary === updated.diary ? updated : { ...updated, diary: nextDiary };
        });

        if (echoDef && !hasEcho) {
          const curLang = settingsRef.current.language;
          openDialogueAtItem({
            speakerKey: pickText(curLang, echoDef.title),
            speakerColor: '#c4b5fd',
            textKey: echoKey,
            fallbackText: pickText(curLang, echoDef.text),
          });
          pushToast(
            isRu
              ? 'Эхо паутины записано в дневник (+8% влаги)!'
              : 'Resonant silk echo archived in Diary (+8% Moisture)!'
          );
        } else {
          pushToast(
            isRu
              ? 'Жемчужина росы снята с паутины (+8% влаги)!'
              : 'Gathered a shimmering dew pearl from the spiderweb (+8% Moisture)!'
          );
        }
        return;
      }

      if (item.kind === 'shop') {
        setJournalTab('shop');
        setShowJournal(true);
        return;
      }

      if (item.kind === 'exit') {
        if (isChapterExitReady(s)) {
          audioEngine.playPuzzleChime();
          setDialogue(null);
          setPendingInterlude(resolveInterludeId(s.chapter));
        } else {
          pushToast(
            isRu
              ? 'Сначала завершите основные дела в этом биоме (см. цель вверху слева).'
              : 'Complete the chapter tasks first (see top-left objective).'
          );
        }
        return;
      }

      // Puzzle nodes
      if (item.kind === 'puzzle') {
        audioEngine.playPuzzleChime();
        if (item.puzzleTag === 'ch1_channel') {
          engineRef.current?.markCollected(item.id);
          const nextChannels = Math.min(3, s.puzzles.ch1ChannelsDug + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                moisture: Math.min(100, prev.moisture + 15),
                puzzles: { ...prev.puzzles, ch1ChannelsDug: prev.puzzles.ch1ChannelsDug + 1 },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `💧 Роса пошла к корню! (${nextChannels}/3)`
              : `💧 Moss channel dug! Dew flows to the root (${nextChannels}/3)`
          );
        } else if (item.puzzleTag === 'ch1_recipe') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch1RecipeFound: true },
              },
              item.id
            )
          );
          openDialogueAtItem({
            speakerKey: isRu ? 'Записка стариков' : 'Elders’ Recipe Note',
            speakerColor: '#fbbf24',
            textKey: 'recipe',
            fallbackText: isRu
              ? '«На дальнем берегу есть Оранжерея. Там всегда лето, и вода падает трижды в день по расписанию».'
              : '“Across the yard stands the Glass Greenhouse. Perpetual summer—and mist falls three times a day on schedule.”',
          });
        } else if (item.puzzleTag === 'ch2_fiber') {
          engineRef.current?.markCollected(item.id);
          const nextFibers = Math.min(3, s.puzzles.ch2CapillaryFibers + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch2CapillaryFibers: prev.puzzles.ch2CapillaryFibers + 1 },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `🌿 Капиллярный мостик укреплён! (${nextFibers}/3)`
              : `🌿 Capillary fiber woven! Water climbs upward (${nextFibers}/3)`
          );
        } else if (item.puzzleTag === 'ch3_delivery') {
          engineRef.current?.markCollected(item.id);
          const nextCount = s.puzzles.ch3DeliveriesDone + 1;
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                dustCount: prev.dustCount + (nextCount >= 5 ? 2 : 1),
                puzzles: { ...prev.puzzles, ch3DeliveriesDone: prev.puzzles.ch3DeliveriesDone + 1 },
              },
              item.id
            )
          );
          pushToast(
            nextCount >= 5
              ? isRu
                ? 'Все 5/5 маршрутов «Экспресс-Реснички» доставлены! (+2 пыли)'
                : 'All 5/5 Cilia-Express pollen routes completed! (+2 Dust)'
              : isRu
                ? `Посылка «Экспресс-Ресничка» доставлена (${nextCount}/5) +1 пыль`
                : `Cilia-Express spore message delivered (${nextCount}/5) +1 Dust`
          );
        } else if (item.puzzleTag === 'ch3_calm_daphnia') {
          engineRef.current?.markCollected(item.id);
          const nextCalm = Math.min(2, s.puzzles.ch3DaphniaCalmed + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch3DaphniaCalmed: prev.puzzles.ch3DaphniaCalmed + 1 },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `Дафнии свернулись в спокойные бочки (${nextCalm}/2)`
              : `Daphnia curled calmly into Tuns (${nextCalm}/2)`
          );
        } else if (item.puzzleTag === 'ch4_scent') {
          engineRef.current?.markCollected(item.id);
          const nextScent = Math.min(3, s.puzzles.ch4ScentMarksPlaced + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch4ScentMarksPlaced: prev.puzzles.ch4ScentMarksPlaced + 1 },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `Пахучая отметка карты поставлена в шерсти (${nextScent}/3)`
              : `Scent-map waypoint marked in Baron’s fur (${nextScent}/3)`
          );
        } else if (item.puzzleTag === 'ch5_trap') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                moisture: 100,
                puzzles: { ...prev.puzzles, ch5CondenserTrapBuilt: true },
              },
              item.id
            )
          );
          pushToast(isRu ? 'Ловушка для капли конденсата готова! Влага 100%.' : 'Fridge condenser drip trap built! Moisture restored.');
        } else if (item.puzzleTag === 'ch5_chaotic') {
          const curCount = s.puzzles.ch5ChaoticErasSurvived ?? 0;
          const nextCount = Math.min(3, curCount + 1);
          commitSave((prev) =>
            recordChaoticEraSurvived(prev, {
              eraActive: true,
              isTun: true,
              distanceToSusya: 2.0,
            })
          );
          pushToast(
            nextCount >= 3
              ? getT(settingsRef.current.language).susyaAct2Objective
              : isRu
                ? `Вспышка хаотической эры пережита (${nextCount}/3)`
                : `Chaotic flare endured (${nextCount}/3)`
          );
        } else if (item.puzzleTag === 'ch5_drops') {
          if (!s.puzzles.ch5SushenMet) {
            pushToast(getT(settingsRef.current.language).susyaPrompt);
            return;
          }
          if ((s.puzzles.ch5ChaoticErasSurvived ?? 0) < 3) {
            pushToast(getT(settingsRef.current.language).susyaAct1Objective);
            return;
          }
          const existing = s.puzzles.ch5DroppedCoords ?? [];
          const nextCoords = [...existing, { x: item.position.x, z: item.position.z }];
          if (nextCoords.length < 3) {
            commitSave((prev) => ({
              ...prev,
              puzzles: { ...prev.puzzles, ch5DroppedCoords: nextCoords },
            }));
            pushToast(
              isRu
                ? `Капля росы уложена у свёртка (${nextCoords.length}/3)`
                : `Dewdrop placed beside the bundle (${nextCoords.length}/3)`
            );
          } else {
            const evalRes = evaluateThreeDropLayout(nextCoords, SUSYA_SILL_POS);
            if (evalRes.feedback === 'susya_fb_done') {
              audioEngine.playRelicChime();
              let updatedSave = s;
              commitSave((prev) => {
                updatedSave = {
                  ...prev,
                  puzzles: {
                    ...prev.puzzles,
                    ch5DroppedCoords: nextCoords,
                    ch5ThreeDropsPlaced: true,
                    ch5ThreeDropsFirstTry: !prev.puzzles.ch5ThreeDropsAttempted,
                  },
                };
                return updatedSave;
              });
              openSusyaNode('s_finale', {
                x: SUSYA_SILL_POS.x,
                y: item.position.y,
                z: SUSYA_SILL_POS.z,
              });
            } else {
              commitSave((prev) => ({
                ...prev,
                puzzles: {
                  ...prev.puzzles,
                  ch5DroppedCoords: [],
                  ch5ThreeDropsAttempted: true,
                },
              }));
              const msg =
                evalRes.feedback === 'susya_fb_tooClose'
                  ? isRu
                    ? 'Слишком близко! Вода зальёт анналы — расставьте капли шире вокруг свёртка.'
                    : 'Too close! You will soak my annals—place the drops wider around the ring.'
                  : evalRes.feedback === 'susya_fb_tooFar'
                    ? isRu
                      ? 'Слишком далеко — молекулы даже не дотянутся.'
                      : 'Too far—the mist cannot reach my dried husk from out there.'
                    : isRu
                      ? 'Перекос! Это орбита трёх звёзд, а не тарелка: нужна симметрия 120°!'
                      : 'Lopsided! Three suns demand symmetry—place the three drops evenly around the ring!';
              pushToast(msg);
            }
          }
        } else if (item.puzzleTag === 'ch6_pipe') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch6PipeReached: true },
              },
              item.id
            )
          );
          pushToast(isRu ? 'Выбрались на трубку увлажнителя!' : 'Reached the greenhouse humidifier nozzle!');
        } else if (item.puzzleTag === 'ch6_ladder') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch6CapillaryLadderBuilt: true },
              },
              item.id
            )
          );
          pushToast(isRu ? 'Капиллярная лестница из веточек сплетена!' : 'Capillary ladder woven along the inclined pipe!');
        } else if (item.puzzleTag === 'ch6_clog') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: {
                  ...prev.puzzles,
                  ch6ClogCleared: true,
                  ch6LucyArrived: prev.lucySaved,
                },
              },
              item.id
            )
          );
          openDialogueAtItem({
            speakerKey: isRu ? 'Увлажнитель оранжереи' : 'Greenhouse Humidifier',
            speakerColor: '#34d399',
            textKey: 'clog',
            fallbackText: s.lucySaved
              ? isRu
                ? 'Засор выбит ударом в бочке! Капля Люся из 2-й главы принесла живительную влагу в самый нужный миг!'
                : 'The giant dust clog rolled free! Droplet Lucy from Chapter 2 arrived right in time with cool mist!'
              : isRu
                ? 'Пылевой засор размером с Тихон сдвинулся с места! Трубка снова свободна.'
                : 'The Tikhon-sized dust clog tumbled loose! The humidifier tube breathes again.',
          });
        } else if (item.puzzleTag === 'ch7_stream') {
          engineRef.current?.markCollected(item.id);
          const nextStreams = Math.min(3, s.puzzles.ch7RootStreams + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                moisture: Math.min(100, prev.moisture + 12),
                puzzles: { ...prev.puzzles, ch7RootStreams: Math.min(3, prev.puzzles.ch7RootStreams + 1) },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `💧 Подземный ручей корней расчищен (${nextStreams}/3)`
              : `💧 Capillary root stream cleared (${nextStreams}/3)`
          );
        } else if (item.puzzleTag === 'ch7_soil') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch7SoilNote: true },
              },
              item.id
            )
          );
          openDialogueAtItem({
            speakerKey: isRu ? 'Почвенный слой' : 'Soil Stratum Note',
            speakerColor: '#fbbf24',
            textKey: 'ch7_soil',
            fallbackText: isRu
              ? '«Корни помнят дожди прошлых лет. За пещерой бьётся светящееся Сердце мицелия».'
              : '“Roots remember rains of past summers. Deeper beyond the cavern beats the luminous Heart of the Mycelium.”',
          });
        } else if (item.puzzleTag === 'ch8_spore') {
          engineRef.current?.markCollected(item.id);
          const nextSpores = Math.min(3, s.puzzles.ch8SporeNodes + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                moisture: Math.min(100, prev.moisture + 10),
                puzzles: { ...prev.puzzles, ch8SporeNodes: Math.min(3, prev.puzzles.ch8SporeNodes + 1) },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `✨ Узел мицелия пробуждён! (${nextSpores}/3)`
              : `✨ Mycelium spore node awakened! (${nextSpores}/3)`
          );
        } else if (item.puzzleTag === 'ch8_worm') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch8WormBridge: true },
              },
              item.id
            )
          );
          openDialogueAtItem({
            speakerKey: isRu ? 'Торфяной Червь-Патриарх' : 'Patriarch Earthworm',
            speakerColor: '#fbbf24',
            textKey: 'ch8_worm',
            fallbackText: isRu
              ? 'Могучие кольца перегноя выгнулись мостом прямо к тёплой тяге на стеклянную крышу оранжереи!'
              : 'Great humus rings arch into a warm living bridge toward the conservatory glass slope above!',
          });
        } else if (item.puzzleTag === 'ch9_vane') {
          engineRef.current?.markCollected(item.id);
          const nextVanes = Math.min(3, s.puzzles.ch9Vanes + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch9Vanes: Math.min(3, prev.puzzles.ch9Vanes + 1) },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `🌬️ Латунный флюгер пойман по ветру (${nextVanes}/3)`
              : `🌬️ Brass roof weathervane aligned (${nextVanes}/3)`
          );
        } else if (item.puzzleTag === 'ch10_prism') {
          engineRef.current?.markCollected(item.id);
          const nextPrisms = Math.min(3, s.puzzles.ch10Prisms + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch10Prisms: Math.min(3, prev.puzzles.ch10Prisms + 1) },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `🔮 Звёздная призма росы настроена (${nextPrisms}/3)`
              : `🔮 Starlight dew prism aligned (${nextPrisms}/3)`
          );
        } else if (item.puzzleTag === 'ch10_bridge') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch10StarBridge: true },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? '✨ Звёздно-шёлковый мост Умо натянут над куполом!'
              : '✨ Umo’s luminous star-silk bridge spun across the dome!'
          );
        } else if (item.puzzleTag === 'ch11_dam') {
          engineRef.current?.markCollected(item.id);
          const nextDams = Math.min(3, s.puzzles.ch11LeafDams + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch11LeafDams: Math.min(3, prev.puzzles.ch11LeafDams + 1) },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `🍂 Лиственная запруда разобрана (${nextDams}/3)`
              : `🍂 Autumn leaf dam cleared (${nextDams}/3)`
          );
        } else if (item.puzzleTag === 'ch11_pollen') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                dustCount: prev.dustCount + 2,
                puzzles: { ...prev.puzzles, ch11PollenFound: true },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? '🌼 Осенняя сонная пыльца собрана! (+2 пыли для лавки Умо)'
              : '🌼 Preserved seasonal pollen gathered! (+2 Dust)'
          );
        } else if (item.puzzleTag === 'ch12_lens') {
          engineRef.current?.markCollected(item.id);
          const nextLenses = Math.min(3, s.puzzles.ch12IceLenses + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                moisture: Math.min(100, prev.moisture + 12),
                puzzles: { ...prev.puzzles, ch12IceLenses: Math.min(3, prev.puzzles.ch12IceLenses + 1) },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `❄️ Ледяная линза растаяла в капли (${nextLenses}/3) · +12% влаги`
              : `❄️ Ice lens melted into fresh spring dew (${nextLenses}/3) · +12% Moisture`
          );
        } else if (item.puzzleTag === 'ch13_siphon') {
          engineRef.current?.markCollected(item.id);
          const nextValves = Math.min(3, s.puzzles.ch13SiphonValves + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch13SiphonValves: Math.min(3, prev.puzzles.ch13SiphonValves + 1) },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `🔧 Клапан медного сифона откалиброван (${nextValves}/3)`
              : `🔧 Copper siphon water-seal valve tuned (${nextValves}/3)`
          );
        } else if (item.puzzleTag === 'ch13_note') {
          engineRef.current?.markCollected(item.id);
          const nextNotes = Math.min(2, s.puzzles.ch13StoveNotes + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch13StoveNotes: Math.min(2, prev.puzzles.ch13StoveNotes + 1) },
              },
              item.id
            )
          );
          openDialogueAtItem({
            speakerKey: isRu ? `Записка у плиты (${nextNotes}/2)` : `Kitchen Stove Note (${nextNotes}/2)`,
            speakerColor: '#38bdf8',
            textKey: item.id,
            fallbackText:
              nextNotes === 1
                ? isRu
                  ? '«Тёплая тяга от горелок поднимает без усилий прямо к медной колени сифона».'
                  : '“Rising stove drafts carry any tiny climber straight up toward the copper U-trap.”'
                : isRu
                  ? '«Наверху, за двойным стеклом окна, три медных солнца ведут свой вечный танец».'
                  : '“Above the siphon pipe, three brass suns keep their celestial watch on the sunlit window sill.”',
          });
        } else if (item.puzzleTag === 'ch14_beacon') {
          engineRef.current?.markCollected(item.id);
          const nextBeacons = Math.min(3, s.puzzles.ch14SunBeacons + 1);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch14SunBeacons: Math.min(3, prev.puzzles.ch14SunBeacons + 1) },
              },
              item.id
            )
          );
          pushToast(
            isRu
              ? `☀️ Маяк астролябии Трёх Солнц согласован (${nextBeacons}/3)`
              : `☀️ Three-Sun astrolabe beacon aligned (${nextBeacons}/3)`
          );
        } else if (item.puzzleTag === 'ch14_phase') {
          engineRef.current?.markCollected(item.id);
          commitSave((prev) =>
            recordInteractableDone(
              {
                ...prev,
                puzzles: { ...prev.puzzles, ch14ChaoticPhase: true },
              },
              item.id
            )
          );
          openDialogueAtItem({
            speakerKey: isRu ? 'Циферблат Стабильной Эры' : 'Chaotic / Stable Era Dial',
            speakerColor: '#fde047',
            textKey: 'ch14_phase',
            fallbackText: isRu
              ? 'Кольца астролябии защелкнулись в гармонии! Три солнца выстроились в ровную Стабильную эру.'
              : 'The brass rings lock into calm resonance—aligning all three suns into a gentle Stable Era!',
          });
        }
        return;
      }

      // NPC dialogues
      if (item.kind === 'npc') {
        audioEngine.playPuzzleChime();
        if (item.npcKind === 'bubble') {
          const story = BUBBLE_FLOOD_STORIES[s.bubbleTalkCount % BUBBLE_FLOOD_STORIES.length];
          const patternNote =
            s.activePattern !== 'none'
              ? isRu
                ? ' (И какой изящный узор на спинке, кстати!)'
                : ' (Also—what a distinguished dorsal pattern you wear today!)'
              : '';
          commitSave((prev) => ({
            ...prev,
            bubbleTalkCount: prev.bubbleTalkCount + 1,
            unlockedBestiary: prev.unlockedBestiary.includes('rotifer_bubble')
              ? prev.unlockedBestiary
              : [...prev.unlockedBestiary, 'rotifer_bubble'],
            puzzles: {
              ...prev.puzzles,
              ch1BubbleTalked: s.chapter === 1 ? true : prev.puzzles.ch1BubbleTalked,
              ch7BubbleLantern: s.chapter === 7 ? true : prev.puzzles.ch7BubbleLantern,
            },
          }));
          openDialogueAtItem({
            speakerKey: isRu ? 'Пузырь (Коловратка)' : 'Bubble the Rotifer',
            speakerColor: '#67e8f9',
            textKey: s.chapter === 7 ? 'bubble_ch7' : 'bubble',
            fallbackText:
              (s.chapter === 7
                ? isRu
                  ? 'Тихон! Я спустился сюда со споровым фонариком! Расчисти три запруженных ручья под корнями — и мы услышим песню мицелия!'
                  : 'Tikhon! I brought my luminous spore lantern down the drain! Clear the three choked root streams and listen to the mycelium sing!'
                : pickText(settingsRef.current.language, story)) + patternNote,
          });
        } else if (item.npcKind === 'lucy') {
          commitSave((prev) => ({
            ...prev,
            lucySaved: true,
            puzzles: { ...prev.puzzles, ch2LucyGuided: true },
          }));
          engineRef.current?.markCollected(item.id);
          openDialogueAtItem({
            speakerKey: isRu ? 'Капля Люся' : 'Lucy the Nervous Droplet',
            speakerColor: '#bae6fd',
            textKey: 'lucy',
            fallbackText: isRu
              ? 'Ой, солнце такое яркое, я вот-вот испарюсь! Спасибо, что проводила меня в тень листа. Я запомню доброту и выручу тебя в теплице!'
              : 'Oh, the sun is terrifyingly bright! Thank you for guiding me under the leaf shade. I will remember this if you ever reach the Greenhouse!',
          });
        } else if (item.npcKind === 'dunya') {
          commitSave((prev) => ({
            ...prev,
            puzzles: { ...prev.puzzles, ch3DaphniaCalmed: prev.puzzles.ch3DaphniaCalmed + 1 },
          }));
          engineRef.current?.markCollected(item.id);
          openDialogueAtItem({
            speakerKey: isRu ? 'Дафния Дуня' : 'Dunya the Frantic Daphnia',
            speakerColor: '#fde68a',
            textKey: 'dunya',
            fallbackText: isRu
              ? 'Полдень близко, лужа тает! Но ты говоришь — можно свернуться в бочку и просто подождать следующий дождь? Хм... в этом есть странный покой.'
              : 'Noon is coming, the puddle is shrinking! Wait—you say we can curl into stillness and wait for the next rain? That sounds... oddly comforting.',
          });
        } else if (item.npcKind === 'fleas') {
          const legQuip =
            s.legsCount < 8
              ? isRu
                ? ' Ого, да у тебя уже одной не хватает — ну ты отчаянная!'
                : ' Blimey, you’re already short a leg—respect!'
              : '';
          openDialogueAtItem({
            speakerKey: isRu ? 'Блохи-разбойники' : 'Baron’s Flea Collective',
            speakerColor: '#fb923c',
            textKey: 'fleas',
            fallbackText:
              (isRu
                ? 'Стой, восьмилапая! Это наш шерстяной переулок! Но если покажешь свой мирный закон — может, и договоримся.'
                : 'Halt, eight-legs! This fur-alley is ours—unless you offer a treaty we can respect!') +
              legQuip,
            choices: [
              {
                id: 'flea_treaty',
                labelKey: isRu
                  ? '«Укусил лапку — извинись и отросшую погладь!»'
                  : '“Bite one leg, apologize & pet it when it grows back!”',
              },
            ],
          });
        } else if (item.npcKind === 'gosha' && s.chapter === 4) {
          openDialogueAtItem({
            speakerKey: isRu ? 'Рачок Гоша' : 'Gosha the Swimmer',
            speakerColor: '#f59e0b',
            textKey: 'gosha4',
            fallbackText: isRu
              ? 'Барон лезет в таз с лавандовой водой! Огромный пластиковый океан! Как будешь спасаться, Тихон?'
              : 'Baron is stepping into the lavender bath basin! A giant plastic ocean! How will you cross?',
            choices: [
              {
                id: 'bath_cling',
                labelKey: isRu ? 'Держаться за шерсть (потерять 3-ю лапку)' : 'Cling to fur (lose 3rd leg bravely)',
              },
              {
                id: 'bath_barrel',
                labelKey: isRu ? 'Прыгнуть в бочке в лавандовую воду' : 'Dive in Tun barrel into lavender waves',
              },
            ],
          });
        } else if (item.npcKind === 'gosha' && s.chapter === 9) {
          commitSave((prev) => ({
            ...prev,
            puzzles: { ...prev.puzzles, ch9RoofMap: true },
          }));
          openDialogueAtItem({
            speakerKey: isRu ? 'Картограф Гоша (Крыша)' : 'Roof Navigator Gosha',
            speakerColor: '#fbbf24',
            textKey: 'gosha9',
            fallbackText: isRu
              ? 'Все тёплые потоки стекла нанесены на схему! Прыгай на упругие подушки росы и удерживай Пробел в колоннах пара — они поднимут прямо к флюгерам!'
              : 'All glasshouse updrafts are charted! Bounce off dew pads and hold Jump in the warm columns to soar straight up to the brass weathervanes!',
          });
        } else if (item.npcKind === 'semyon') {
          openDialogueAtItem({
            speakerKey: isRu ? 'Клещ Семён' : 'Semyon the Dust Mite',
            speakerColor: '#d6d3d1',
            textKey: 'semyon',
            fallbackText: s.puzzles.ch5PatienceDone
              ? isRu
                ? 'Видишь? Когда не спешишь, пыль сама складывается в дорогу. Иди к Гоше Второму.'
                : 'See? When you stop rushing, even dust arranges itself into a path.'
              : isRu
                ? 'Все бегут... А ты просто постой рядом со мной 6 секунд и вообще не шевелись. Тогда мир заговорит.'
                : 'Everyone rushes. Stand beside me for 6 calm seconds without moving a single claw, and the desert will speak.',
          });
        } else if (item.npcKind === 'gosha' && s.chapter === 5) {
          openDialogueAtItem({
            speakerKey: isRu ? 'Таракан Гоша Второй' : 'Cockroach Gosha II',
            speakerColor: '#d97706',
            textKey: 'gosha5',
            fallbackText: isRu
              ? 'Не спрашивай, тот ли я Гоша из таза. Тариф через кухонную магистраль — пара хороших историй из прошлых глав!'
              : 'Don’t ask if I’m the same Gosha from the lavender basin. My toll across the kitchen highway is two good travel stories!',
            choices: [
              {
                id: 'story_moss',
                labelKey: isRu ? 'Рассказать про Пузыря и Потоп' : 'Tell Bubble’s Flood story',
              },
              {
                id: 'story_baron',
                labelKey: isRu ? 'Рассказать про шерсть Барона' : 'Tell Baron’s Fur Continent story',
              },
            ],
          });
        } else if (item.npcKind === 'elder') {
          commitSave((prev) => ({
            ...prev,
            puzzles: {
              ...prev.puzzles,
              ch6ElderAwakened: s.chapter === 6 ? true : prev.puzzles.ch6ElderAwakened,
              ch12ElderSpring: s.chapter === 12 ? true : prev.puzzles.ch12ElderSpring,
            },
          }));
          openDialogueAtItem({
            speakerKey: isRu ? 'Старейшина Тихон-старшая' : 'Elder Tikhon',
            speakerColor: '#a3e635',
            textKey: s.chapter === 12 ? 'elder_ch12' : 'elder',
            fallbackText:
              s.chapter === 12
                ? isRu
                  ? 'Вот и весенняя оттепель! Ты растопила ледяные линзы, и снег стал тёплой рекой. Свежий ветер уже открывает форточку в Кухню II!'
                  : 'Spring thaw at last! Your warmth melted every ice lens into singing drops. A fresh garden breeze already beckons toward Kitchen II!'
                : isRu
                  ? 'Ох, тёплая капля... Ты тоже Тихон? Всех нас так называют! Запомни главное: дом — это не место, где вода. Дом — это место, откуда уходишь и куда возвращаешься.'
                  : 'Ah, a drop of moisture... Wait, your name is Tikhon too? Almost all of us are! Remember: home is not where the water is—it is where you leave from and return to.',
          });
        } else if (item.npcKind === 'sushen') {
          if (s.chapter === 10) {
            commitSave((prev) => ({
              ...prev,
              puzzles: { ...prev.puzzles, ch10ScoutMet: true },
            }));
            openDialogueAtItem({
              speakerKey: isRu ? 'Разведчик Трёх Солнц' : 'Trisolaran Star-Scout',
              speakerColor: '#93c5fd',
              textKey: 'sushen_ch10',
              fallbackText: isRu
                ? 'Мы послали второго разведчика на купол стекла! Ваши призмы росы рисуют радугу ровнее, чем наши орбитальные расчёты. Записываю: «Бочка работает даже под звёздами».'
                : 'Our second scout reached the high dome! Your dew prisms bend starlight straighter than our celestial charts. Logging: “The Tun technique holds even among the stars.”',
            });
          } else if (s.chapter === 14) {
            commitSave((prev) => ({
              ...prev,
              puzzles: { ...prev.puzzles, ch14ColonyAwakened: true },
            }));
            openDialogueAtItem({
              speakerKey: isRu ? 'Суся и Скрытая Колония' : 'Susya & Awakened Colony',
              speakerColor: '#fde047',
              textKey: 'sushen_ch14',
              fallbackText: isRu
                ? 'Свёрток раскрылся, и вся наша колония пробудилась в золотом свете Трёх Солнц! Все восемь лапок целы — пора завершать Великую хронику!'
                : 'The bundle unfurls! Every hidden sleeper of our colony awakens beneath the Three Brass Suns. All eight legs intact—step to the glowing sanctuary for the Grand Finale!',
            });
          } else {
            openSusyaNode(resolveSusyaDialogueEntry(saveRef.current), item.position);
          }
        }
      }
  };

  const handleBadDay = () => {
    commitSave((prev) => applyBadDayRecovery(prev));
    pushToast(getT(settingsRef.current.language).badDayToast);
  };

  const handlePatienceComplete = () => {
    audioEngine.playPuzzleChime();
    commitSave((prev) => ({
      ...prev,
      puzzles: { ...prev.puzzles, ch5PatienceDone: true },
    }));
    pushToast(getT(settingsRef.current.language).patienceDonePrompt);
  };

  const handleResourceSync = (moisture: number, chewingEnergy: number) => {
    saveRef.current.moisture = moisture;
    saveRef.current.chewingEnergy = chewingEnergy;
  };

  engineHandlersRef.current = {
    onInteract: handleInteract,
    onBadDay: handleBadDay,
    onResourceSync: handleResourceSync,
    onPatienceComplete: handlePatienceComplete,
    onPushToast: pushToast,
    onCommitSave: commitSave,
  };

  // Mount Three.js engine once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    let engine: SceneEngine | null = null;
    try {
      engine = new SceneEngine(container, settingsRef.current, saveRef.current, {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onInteract: (item) => engineHandlersRef.current?.onInteract(item),
        onBadDay: () => engineHandlersRef.current?.onBadDay(),
        onResourceSync: (m, e) => engineHandlersRef.current?.onResourceSync(m, e),
        onPatienceComplete: () => engineHandlersRef.current?.onPatienceComplete(),
        onOpenDiary: () => {
          setJournalTab('diary');
          setShowJournal((v) => !v);
        },
        onTogglePhotoMode: () => {
          if (screenRef.current === 'playing' && !showJournalRef.current && !showSettingsRef.current && !dialogueRef.current) {
            setIsPhotoMode((v) => !v);
          }
        },
        onBaronGustResult: (sheltered) => {
          const curT = getT(settingsRef.current.language);
          const isRu = settingsRef.current.language === 'ru' || settingsRef.current.language === 'uk';
          if (saveRef.current.chapter === 11) {
            engineHandlersRef.current?.onPushToast(
              sheltered
                ? isRu
                  ? 'Осенний шквал пронесся мимо — бочка (T) удержала Тихона на листе!'
                  : 'Autumn dust gale passed—Tun (T) anchored you cleanly!'
                : isRu
                  ? 'Осенний порыв сдвинул Тихона! Сворачивайтесь в бочку (T) при жёлтой тревоге.'
                  : 'Autumn gust nudged you off course! Curl into Tun (T) during the warning!'
            );
          } else {
            engineHandlersRef.current?.onPushToast(
              sheltered ? curT.baronGustShelteredToast : curT.baronGustNudgedToast
            );
          }
        },
        onCh6ClogRoll: (item) => engineHandlersRef.current?.onInteract(item),
        onNpcWhisper: (npcKind) => {
          const curSave = saveRef.current;
          const ambient = selectAmbientWhisper(
            curSave,
            npcKind as NpcKind,
            curSave.dayCount
          );
          const fallback = NPC_QUIET_WHISPERS[npcKind];
          const chosen = ambient?.text ?? fallback;
          engineHandlersRef.current?.onCommitSave((prev) => ({
            ...prev,
            puzzles: {
              ...prev.puzzles,
              whispersHeard: (prev.puzzles.whispersHeard ?? 0) + 1,
            },
          }));
          if (chosen && !dialogueRef.current) {
            engineHandlersRef.current?.onPushToast(pickText(settingsRef.current.language, chosen));
          }
        },
        onWeatherFrontObserved: (front) => {
          engineHandlersRef.current?.onCommitSave((prev) => recordWeatherFrontSeen(prev, front));
        },
        onQuietHourComplete: () => {
          audioEngine.playRelicChime();
          engineHandlersRef.current?.onCommitSave((prev) => {
            if ((prev.puzzles.quietHourLastDay ?? -1) === prev.dayCount) return prev;
            const entryId = `entry_quiet_${prev.dayCount}`;
            return {
              ...prev,
              moisture: Math.min(100, prev.moisture + 15),
              puzzles: { ...prev.puzzles, quietHourLastDay: prev.dayCount },
              diary: appendUniqueDiaryEntry(
                prev.diary,
                entryId,
                'diary_quiet_hour',
                prev.chapter,
                prev.dayCount
              ),
            };
          });
          engineHandlersRef.current?.onPushToast(getT(settingsRef.current.language).quietHourToast);
        },
        onChaoticEraSurvived: () => {
          audioEngine.playPuzzleChime();
          const curCount = saveRef.current.puzzles.ch5ChaoticErasSurvived ?? 0;
          const nextCount = Math.min(3, curCount + 1);
          engineHandlersRef.current?.onCommitSave((prev) =>
            recordChaoticEraSurvived(prev, {
              eraActive: true,
              isTun: true,
              distanceToSusya: 2.0,
            })
          );
          const curT = getT(settingsRef.current.language);
          const isRu = settingsRef.current.language === 'ru' || settingsRef.current.language === 'uk';
          engineHandlersRef.current?.onPushToast(
            nextCount >= 3
              ? curT.susyaAct2Objective
              : isRu
                ? `Хаотическая эра пережита в бочке (${nextCount}/3)`
                : `Chaotic Era endured in Tun (${nextCount}/3)`
          );
        },
        onAutoCloseDialogue: () => {
          susyaNodeRef.current = null;
          setDialogue(null);
        },
        onLoadProgress: (progress) => setLoadProgress(progress),
        onContextLost: (lost) => setWebglContextLost(lost),
        onTogglePause: () => {
          if (showSettingsRef.current) {
            setShowSettings(false);
            return;
          }
          if (showJournalRef.current) {
            setShowJournal(false);
            return;
          }
          if (dialogueRef.current) {
            setDialogue(null);
            return;
          }
          setIsPhotoMode(false);
          setScreenState((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
        },
      });
      engineRef.current = engine;
      engine.syncExternalState({
        isMobile: effectiveInputMode === 'touch' || isPhoneOrTabletTouch,
        inputMode: effectiveInputMode,
      });
      setWebglError(false);
    } catch {
      setWebglError(true);
    }

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (exitBannerTimerRef.current) clearTimeout(exitBannerTimerRef.current);
      if (goldenFlashTimerRef.current) clearTimeout(goldenFlashTimerRef.current);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync external state into SceneEngine without remounting
  useEffect(() => {
    engineRef.current?.syncExternalState(screenState, settings, saveState);
  }, [screenState, settings, saveState]);

  useEffect(() => {
    engineRef.current?.setActiveDialogueAnchor(
      dialogue?.sourcePos ?? null,
      dialogue?.dismissRadius ?? 3.8
    );
  }, [dialogue]);

  useEffect(() => {
    if (screenState !== 'playing' || showJournal || showSettings || dialogue) {
      setIsPhotoMode(false);
    }
  }, [screenState, showJournal, showSettings, dialogue]);

  useEffect(() => {
    engineRef.current?.setPhotoMode(isPhotoMode);
  }, [isPhotoMode]);

  const isMenuTransitioningRef = useRef(isMenuTransitioning);
  isMenuTransitioningRef.current = isMenuTransitioning;

  const runTransitionToPlay = useCallback(() => {
    if (isMenuTransitioningRef.current) return;
    if (engineRef.current) {
      setIsMenuTransitioning(true);
      engineRef.current.startMenuTransition(() => {
        setIsMenuTransitioning(false);
        setScreenState('playing');
      });
    } else {
      setScreenState('playing');
    }
  }, []);

  // Enter / Space on Title screen starts gameplay with smooth camera transition
  useEffect(() => {
    if (screenState !== 'title' || showSettings || isMenuTransitioning) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        audioEngine.unlock();
        audioEngine.playMenuClick('droplet');
        runTransitionToPlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screenState, showSettings, isMenuTransitioning, runTransitionToPlay]);

  const startNewGame = useCallback(
    (mode: 'normal' | 'bubble' | 'barrel' = 'normal') => {
      audioEngine.unlock();
      const curSave = saveRef.current;
      const shouldVaryWorld = hasExistingSave || mode !== 'normal' || curSave.ngPlusUnlocked;
      const nextSeed = shouldVaryWorld ? Math.floor(Math.random() * 100000) + 1 : 0;
      const fresh = createInitialSaveState({
        character: mode === 'bubble' ? 'bubble' : 'tikhon',
        barrelChallenge: mode === 'barrel',
        ngPlusUnlocked: curSave.ngPlusUnlocked,
        worldSeed: nextSeed,
      });
      commitSave(() => fresh);
      shownHintsRef.current.clear();
      setDialogue(null);
      setShowJournal(false);
      setPendingInterlude(null);
      setIsPhotoMode(false);
      setExitUnlockBanner(false);
      setGoldenFlash(false);
      if (screenRef.current === 'title') {
        runTransitionToPlay();
      } else {
        setScreenState('playing');
      }
    },
    [commitSave, hasExistingSave, runTransitionToPlay]
  );

  const continueGame = useCallback(() => {
    audioEngine.unlock();
    setDialogue(null);
    runTransitionToPlay();
  }, [runTransitionToPlay]);

  const handleAdvanceSusyaDialogue = useCallback(() => {
    const cur = susyaNodeRef.current;
    if (!cur) {
      setDialogue(null);
      return;
    }
    const curSave = saveRef.current;
    const curT = getT(settingsRef.current.language);
    audioEngine.playPuzzleChime();

    if (cur.nodeId === 's_coach_3' && (curSave.puzzles.ch5ChaoticErasSurvived ?? 0) < 3) {
      susyaNodeRef.current = null;
      setDialogue(null);
      pushToast(curT.susyaAct1Objective);
      return;
    }
    if (cur.nodeId === 's_puzzle_intro' && !curSave.puzzles.ch5ThreeDropsPlaced) {
      susyaNodeRef.current = null;
      setDialogue(null);
      pushToast(curT.susyaAct2Objective);
      return;
    }

    const res = advanceDialogue(curSave, cur.nodeId);
    commitSave(() => res.nextState);
    if (
      res.nextNodeId &&
      !(
        res.nextNodeId === 's_idle_ambient' &&
        (cur.nodeId === 's_finale_stay' || cur.nodeId === 's_finale_go')
      )
    ) {
      openSusyaNode(res.nextNodeId, cur.pos, res.nextState);
    } else {
      susyaNodeRef.current = null;
      setDialogue(null);
    }
  }, [commitSave, openSusyaNode, pushToast]);

  const handleCapturePhoto = useCallback(() => {
    const meta = engineRef.current?.capturePhotoFrameMeta();
    if (!meta) return;
    const { nextState, completedId } = submitPhoto(
      saveRef.current,
      saveRef.current.dayCount,
      meta
    );
    const curLang = settingsRef.current.language;
    const isRu = curLang === 'ru' || curLang === 'uk';
    if (completedId) {
      audioEngine.playRelicChime();
      commitSave(() => nextState);
      const card = PHOTO_CHALLENGES.find((c) => c.id === completedId);
      const title = card ? pickText(curLang, card.title) : completedId;
      pushToast(isRu ? `Фото-карточка: ${title}! (+1 пыль)` : `Photo card completed: ${title}! (+1 Dust)`);
    } else {
      audioEngine.playDroplet();
      pushToast(
        isRu
          ? 'Снимок сделан! Сверьте ракурс с дневными карточками «Микрокосма».'
          : 'Snap saved! Check active Microcosm photo cards in Journal for matching frames.'
      );
    }
  }, [commitSave, pushToast]);

  const handleDialogueChoice = useCallback(
    (choiceId: string) => {
      const curLang = settingsRef.current.language;
      const isRu = curLang === 'ru' || curLang === 'uk';
      audioEngine.playPuzzleChime();
      if (
        susyaNodeRef.current &&
        (choiceId === 'c_curl' ||
          choiceId === 'c_hide' ||
          choiceId === 'c_stay' ||
          choiceId === 'c_go')
      ) {
        const { nodeId, pos } = susyaNodeRef.current;
        const res = advanceDialogue(saveRef.current, nodeId, choiceId);
        commitSave(() => res.nextState);
        if (choiceId === 'c_stay' || choiceId === 'c_go') {
          pushToast(
            isRu
              ? 'Узор «Полосы хаотической эры» открыт в лавке Умо!'
              : 'Unlocked “Chaotic Era Stripes” dorsal pattern in Umo’s Shop!'
          );
        }
        if (res.nextNodeId) {
          openSusyaNode(res.nextNodeId, pos, res.nextState);
        } else {
          susyaNodeRef.current = null;
          setDialogue(null);
        }
        return;
      }
      if (choiceId === 'flea_treaty') {
        commitSave((prev) => ({
          ...prev,
          puzzles: { ...prev.puzzles, ch4FleasDiplomacy: true },
        }));
        setDialogue(null);
        pushToast(isRu ? 'Договор с блохами заключён!' : 'Flea Collective Peace Treaty signed!');
      } else if (choiceId === 'bath_cling') {
        commitSave((prev) => ({
          ...prev,
          legsCount: 7,
          puzzles: { ...prev.puzzles, ch4BathChoice: 'clung', ch4LegLost: true },
        }));
        setDialogue(null);
        pushToast(
          isRu
            ? 'Удержались! Но 3-я лапка оторвалась — отрастёт в следующей главе.'
            : 'Clung tight! 3rd leg popped off—it will regenerate next chapter.'
        );
      } else if (choiceId === 'bath_barrel') {
        commitSave((prev) => ({
          ...prev,
          puzzles: { ...prev.puzzles, ch4BathChoice: 'barrel_dive' },
        }));
        setDialogue(null);
        pushToast(
          isRu
            ? 'Сплав в бочке по лавандовой волне удался!'
            : 'Splashed through lavender waves safely in Tun barrel!'
        );
      } else if (choiceId === 'story_moss' || choiceId === 'story_baron') {
        const nextStories = Math.min(2, saveRef.current.puzzles.ch5GoshaStoriesTold + 1);
        commitSave((prev) => ({
          ...prev,
          puzzles: {
            ...prev.puzzles,
            ch5GoshaStoriesTold: Math.min(2, prev.puzzles.ch5GoshaStoriesTold + 1),
          },
        }));
        setDialogue(null);
        pushToast(
          isRu
            ? `Гоша Второй оценил историю! (${nextStories}/2)`
            : `Gosha II loved that travel story! (${nextStories}/2)`
        );
      }
    },
    [commitSave, openSusyaNode, pushToast]
  );

  const handleNameDroplet = useCallback(
    (id: string, type: 'droplet' | 'dust', name: string) => {
      const curLang = settingsRef.current.language;
      commitSave((prev) => ({
        ...prev,
        namedDroplets: [...prev.namedDroplets, { id, type, name, chapter: prev.chapter }],
        diary: [
          {
            id: `named_${id}_${Date.now()}`,
            day: prev.dayCount,
            chapter: prev.chapter,
            titleKey: 'named_custom',
            textKey: 'named_custom',
            customDetail:
              curLang === 'ru'
                ? `Я дала капле имя «${name}». Она была весьма прохладной.`
                : `I named a passing droplet "${name}". It was remarkably refreshing.`,
            timestamp: Date.now(),
          },
          ...prev.diary,
        ],
      }));
      setDialogue(null);
      pushToast(curLang === 'ru' ? `Капля названа: ${name}` : `Droplet named: ${name}`);
    },
    [commitSave, pushToast]
  );

  const handleOpenSettings = useCallback(() => setShowSettings(true), []);
  const handleCloseSettings = useCallback(() => setShowSettings(false), []);
  const handleCloseJournal = useCallback(() => setShowJournal(false), []);
  const handleChangeLanguage = useCallback(
    (newLang: LanguageCode) => setSettings((prev) => ({ ...prev, language: newLang })),
    []
  );
  const handleUpdateSettings = useCallback((next: GameSettings) => setSettings(next), []);
  const handleChangeGuideMode = useCallback(
    (mode: 'off' | 'subtle' | 'full') =>
      commitSave((prev) => ({ ...prev, guideMode: mode })),
    [commitSave]
  );
  const handleToggleGuideMode = useCallback(
    () =>
      commitSave((prev) => ({
        ...prev,
        guideMode: (prev.guideMode ?? 'full') === 'off' ? 'full' : 'off',
      })),
    [commitSave]
  );
  const handleInterludeContinue = useCallback(() => {
    const prevCh = saveRef.current.chapter;
    const next = advanceToNextChapter(saveRef.current);
    commitSave(() => next);
    setPendingInterlude(null);
    const curLang = settingsRef.current.language;
    const isRu = curLang === 'ru' || curLang === 'uk';
    if (next.completedGame) {
      setScreenState('gameover');
      pushToast(
        isRu
          ? 'День 742: Большой финал завершён! Мантия астролябии Трёх Солнц открыта.'
          : 'Day 742: Grand Finale complete! Three-Sun Astrolabe Mantle unlocked.'
      );
    } else if (prevCh === 6 && next.chapter === 7) {
      pushToast(
        isRu
          ? 'Акт II: Подземная пещера корней! Разблокирован режим «Новая игра+».'
          : 'Act II: Underground Root Cavern begins! New Game+ mode unlocked.'
      );
    } else {
      pushToast(
        isRu
          ? `Глава ${next.chapter} началась! Дневник сохранён.`
          : `Chapter ${next.chapter} begins! Diary auto-saved.`
      );
    }
  }, [commitSave, pushToast]);
  const handleResumeGame = useCallback(() => setScreenState('playing'), []);
  const handleEnterPhotoModeFromPause = useCallback(() => {
    setScreenState('playing');
    setIsPhotoMode(true);
  }, []);
  const handleSelectChapter = useCallback(
    (ch: ChapterId) => {
      susyaNodeRef.current = null;
      shownHintsRef.current.clear();
      setDialogue(null);
      setIsPhotoMode(false);
      commitSave((prev) => ({ ...prev, chapter: ch }));
      setScreenState('playing');
    },
    [commitSave]
  );
  const handleReturnToMenu = useCallback(() => {
    susyaNodeRef.current = null;
    shownHintsRef.current.clear();
    setDialogue(null);
    setShowJournal(false);
    setPendingInterlude(null);
    setIsPhotoMode(false);
    setExitUnlockBanner(false);
    setGoldenFlash(false);
    setToastText(null);
    setIsMenuTransitioning(false);
    setScreenState('title');
  }, []);
  const handleOpenDenFromPause = useCallback(() => {
    setScreenState('playing');
    setJournalTab('den');
    setShowJournal(true);
  }, []);
  const handleBuyPattern = useCallback(
    (pat: DorsalPattern, cost: number) => commitSave((prev) => purchasePattern(prev, pat, cost)),
    [commitSave]
  );
  const handleBuyStickyFeet = useCallback(
    (cost: number) => commitSave((prev) => purchaseStickyFeet(prev, cost)),
    [commitSave]
  );
  const handleActivateCalmBuff = useCallback(() => {
    const { nextState, granted } = applyLegCalmBuff(saveRef.current);
    const curT = getT(settingsRef.current.language);
    if (granted) {
      commitSave(() => nextState);
      audioEngine.playPuzzleChime();
      pushToast(curT.calmBuffGranted);
    } else {
      pushToast(curT.calmBuffAlreadyUsed);
    }
  }, [commitSave, pushToast]);
  const handleSelectDenBiome = useCallback(
    (biome: ChapterId) => {
      audioEngine.playPuzzleChime();
      commitSave((prev) => ({ ...prev, denBiome: biome }));
    },
    [commitSave]
  );
  const handleToggleDenDecor = useCallback(
    (decorId: string) => {
      audioEngine.playDroplet();
      commitSave((prev) => {
        const cur = prev.denDecorIds ?? [];
        const next = cur.includes(decorId)
          ? cur.filter((id) => id !== decorId)
          : [...cur, decorId];
        return { ...prev, denDecorIds: next };
      });
    },
    [commitSave]
  );
  const handleCollectMorningDew = useCallback(() => {
    const res = collectMorningDew(saveRef.current, saveRef.current.dayCount);
    if (res.dew > 0) {
      audioEngine.playDroplet();
      commitSave(() => res.nextState);
      const curLang = settingsRef.current.language;
      const isRu = curLang === 'ru' || curLang === 'uk';
      pushToast(
        isRu
          ? `+${res.dew}% росы и +${res.dust} пыль в норке!`
          : `+${res.dew}% Morning Dew & +${res.dust} Dust collected!`
      );
    }
  }, [commitSave, pushToast]);
  const handleEnterPhotoModeFromJournal = useCallback(() => {
    setShowJournal(false);
    setIsPhotoMode(true);
  }, []);

  const handleTogglePhotoMode = useCallback(() => setIsPhotoMode((v) => !v), []);
  const handleTriggerJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleTriggerTun = useCallback(() => engineRef.current?.triggerBarrel(), []);
  const handleTriggerJelly = useCallback(() => engineRef.current?.triggerHydroJelly(), []);
  const handleTriggerSense = useCallback(() => engineRef.current?.triggerWaterSense(), []);
  const handleTriggerInteract = useCallback(() => engineRef.current?.triggerInteractNearest(), []);
  const handleTriggerResetCamera = useCallback(() => engineRef.current?.triggerResetCamera(), []);
  const handleOpenDiaryFromHud = useCallback(() => {
    setJournalTab('diary');
    setShowJournal(true);
  }, []);
  const handleToggleMute = useCallback(
    () => setSettings((prev) => ({ ...prev, muted: !prev.muted })),
    []
  );
  const handleOpenPause = useCallback(() => setScreenState('paused'), []);
  const handleStickMove = useCallback(
    (x: number, y: number) => engineRef.current?.setJoystick(x, y),
    []
  );
  const handleCloseDialogue = useCallback(() => {
    susyaNodeRef.current = null;
    setDialogue(null);
  }, []);
  const handleProceedNextChapter = useCallback(() => {
    susyaNodeRef.current = null;
    setDialogue(null);
    setPendingInterlude(resolveInterludeId(saveRef.current.chapter));
  }, []);

  const effectiveMobileControls =
    effectiveInputMode === 'touch' ||
    viewportWidth <= 768 ||
    (settings.touchControlsMode !== 'off' && isPhoneOrTabletTouch);
  const layoutMode = getViewportLayoutMode(viewportWidth, viewportHeight, effectiveMobileControls);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1411]">
      {/* Isolated 3D WebGL Canvas Mount */}
      <div ref={canvasMountRef} data-testid="game-canvas" className="fixed inset-0 w-full h-full z-0" />
      <FireflyCursor disabled={settings.reducedEffects || effectiveMobileControls} />
      {goldenFlash && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(circle at center, rgba(253, 230, 138, 0.16) 0%, rgba(245, 158, 11, 0.24) 65%, rgba(217, 119, 6, 0.34) 100%)',
          }}
        />
      )}

      {webglError && (
        <div
          role="alert"
          className="fixed inset-x-4 top-16 z-30 mx-auto max-w-md rounded-xl bg-[#0d1914]/95 border border-amber-300/35 px-4 py-3 text-xs sm:text-sm text-amber-100 text-center shadow-xl"
        >
          {lang === 'ru' || lang === 'uk'
            ? 'Не удалось запустить 3D-сцену WebGL на этом устройстве. Попробуйте обновить страницу или включить аппаратное ускорение.'
            : 'Unable to initialize the 3D WebGL scene on this device. Please reload or enable hardware graphics acceleration.'}
        </div>
      )}

      {!webglError && webglContextLost && (
        <div
          role="status"
          data-testid="webgl-context-restoring"
          className="fixed inset-x-4 top-16 z-40 mx-auto max-w-md rounded-xl bg-[#0b1914]/95 border border-cyan-300/40 px-4 py-2.5 text-xs sm:text-sm text-cyan-100 text-center shadow-xl"
        >
          {t.webglRestoringLabel}
        </div>
      )}

      {!webglError && showLoadBar && (
        <div
          data-testid="loading-progress-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(loadProgress.percent)}
          className={`pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[min(90vw,320px)] rounded-xl bg-[#0a1410]/95 border border-emerald-400/30 px-3.5 py-2.5 shadow-2xl transition-opacity duration-300 ${
            loadProgress.ready ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-emerald-100/90 mb-1.5 tracking-wide">
            <span>{getLoadStageLabel(lang, loadProgress.stage)}</span>
            <span className="tabular-nums text-emerald-300 font-semibold">
              {Math.round(loadProgress.percent)}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-950/90">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 transition-[width] duration-150 ease-out"
              style={{ width: `${Math.min(100, Math.max(0, loadProgress.percent))}%` }}
            />
          </div>
        </div>
      )}

      {screenState === 'title' && (
        <TitleScreen
          t={t}
          settings={settings}
          saveState={saveState}
          hasExistingSave={hasExistingSave}
          isTransitioning={isMenuTransitioning}
          isCompactUi={layoutMode.isCompactUi}
          isLandscapePhone={layoutMode.isLandscapePhone}
          onStartNew={startNewGame}
          onContinue={continueGame}
          onOpenSettings={handleOpenSettings}
          onChangeLanguage={handleChangeLanguage}
          onToggleMute={handleToggleMute}
          onToggleGuideMode={handleToggleGuideMode}
        />
      )}

      {screenState === 'playing' && (
        <GameHUD
          t={t}
          settings={settings}
          saveState={saveState}
          hud={hud}
          dialogue={dialogue}
          toastText={toastText}
          chapterReadyBanner={chapterExitReady}
          exitUnlockBanner={exitUnlockBanner}
          inputMode={effectiveInputMode}
          isCompactUi={layoutMode.isCompactUi}
          isLandscapePhone={layoutMode.isLandscapePhone}
          isMobileDevice={isPhoneOrTabletTouch}
          isPhotoMode={isPhotoMode}
          onTogglePhotoMode={handleTogglePhotoMode}
          onJump={handleTriggerJump}
          onTun={handleTriggerTun}
          onJelly={handleTriggerJelly}
          onSense={handleTriggerSense}
          onInteract={handleTriggerInteract}
          onResetCamera={handleTriggerResetCamera}
          onOpenDiary={handleOpenDiaryFromHud}
          onToggleMute={handleToggleMute}
          onOpenPause={handleOpenPause}
          onStickMove={handleStickMove}
          onDialogueChoice={handleDialogueChoice}
          onAdvanceDialogue={handleAdvanceSusyaDialogue}
          onCapturePhoto={handleCapturePhoto}
          onNameDroplet={handleNameDroplet}
          onCloseDialogue={handleCloseDialogue}
          onProceedNextChapter={handleProceedNextChapter}
          onToggleGuideMode={handleToggleGuideMode}
        />
      )}

      {pendingInterlude && (
        <InterludeModal
          interludeId={pendingInterlude}
          lang={lang}
          onContinue={handleInterludeContinue}
        />
      )}

      {(screenState === 'paused' || screenState === 'gameover') && (
        <PauseVictoryModal
          mode={screenState}
          t={t}
          lang={lang}
          saveState={saveState}
          onResume={handleResumeGame}
          onEnterPhotoMode={handleEnterPhotoModeFromPause}
          onOpenSettings={handleOpenSettings}
          onSelectChapter={handleSelectChapter}
          onReturnToMenu={handleReturnToMenu}
          onStartNgPlus={startNewGame}
          onOpenDen={handleOpenDenFromPause}
          onToggleGuideMode={handleToggleGuideMode}
        />
      )}

      {showJournal && (
        <JournalModal
          t={t}
          lang={lang}
          saveState={saveState}
          initialTab={journalTab}
          onBuyPattern={handleBuyPattern}
          onBuyStickyFeet={handleBuyStickyFeet}
          onActivateCalmBuff={handleActivateCalmBuff}
          onSelectDenBiome={handleSelectDenBiome}
          onToggleDenDecor={handleToggleDenDecor}
          onCollectMorningDew={handleCollectMorningDew}
          onEnterPhotoMode={handleEnterPhotoModeFromJournal}
          onClose={handleCloseJournal}
        />
      )}

      {showSettings && (
        <SettingsModal
          t={t}
          settings={settings}
          guideMode={saveState.guideMode ?? 'full'}
          inputMode={effectiveInputMode}
          onUpdateSettings={handleUpdateSettings}
          onChangeGuideMode={handleChangeGuideMode}
          onClose={handleCloseSettings}
        />
      )}
    </div>
  );
}

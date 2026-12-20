import { LocalizedText } from '../i18n/translations';
import {
  ChapterId,
  ChapterPuzzleState,
  DifficultyLevel,
  DiaryEntry,
  DorsalPattern,
  EdgeArrow,
  GameSaveState,
  GuideMode,
  InputMode,
  InteractableKind,
  MicroClimateKind,
  NpcKind,
  PlayableCharacter,
  WeatherCondition,
  WeatherFront,
} from './types';

export type { WeatherFront };

export function createInitialPuzzleState(): ChapterPuzzleState {
  return {
    ch1ChannelsDug: 0,
    ch1BubbleTalked: false,
    ch1RecipeFound: false,
    ch2CapillaryFibers: 0,
    ch2LucyGuided: false,
    ch2RapidsCrossed: false,
    ch3DeliveriesDone: 0,
    ch3DaphniaCalmed: 0,
    ch3NoonWarningShown: false,
    ch4ScentMarksPlaced: 0,
    ch4FleasDiplomacy: false,
    ch4BathChoice: 'none',
    ch4LegLost: false,
    ch5CondenserTrapBuilt: false,
    ch5PatienceProgress: 0,
    ch5PatienceDone: false,
    ch5GoshaStoriesTold: 0,
    ch5SushenMet: false,
    ch5ChaoticErasSurvived: 0,
    ch5ThreeDropsPlaced: false,
    ch5ThreeDropsFirstTry: false,
    ch5ThreeDropsAttempted: false,
    ch5DroppedCoords: [],
    ch5SusyaRehydrated: false,
    ch5SusyaStayed: false,
    ch6PipeReached: false,
    ch6CapillaryLadderBuilt: false,
    ch6ClogCleared: false,
    ch6ElderAwakened: false,
    ch6LucyArrived: false,
    ch7RootStreams: 0,
    ch7BubbleLantern: false,
    ch7SoilNote: false,
    ch8SporeNodes: 0,
    ch8WormBridge: false,
    ch9Vanes: 0,
    ch9RoofMap: false,
    ch10Prisms: 0,
    ch10StarBridge: false,
    ch10ScoutMet: false,
    ch11LeafDams: 0,
    ch11PollenFound: false,
    ch12IceLenses: 0,
    ch12ElderSpring: false,
    ch13SiphonValves: 0,
    ch13StoveNotes: 0,
    ch14SunBeacons: 0,
    ch14ChaoticPhase: false,
    ch14ColonyAwakened: false,
    quietHourLastDay: undefined,
    weatherFrontsSeen: [],
    photoDoneDay: undefined,
    photoDoneIds: [],
    photoCardsDone: 0,
    whispersHeard: 0,
  };
}

export function createInitialSaveState(options?: {
  character?: PlayableCharacter;
  barrelChallenge?: boolean;
  ngPlusUnlocked?: boolean;
  worldSeed?: number;
}): GameSaveState {
  const character = options?.character ?? 'tikhon';
  const barrelChallenge = options?.barrelChallenge ?? false;
  return {
    version: 2,
    chapter: 1,
    dayCount: 412,
    character,
    barrelChallenge,
    ngPlusUnlocked: options?.ngPlusUnlocked ?? false,
    guideMode: 'full',
    moisture: 88,
    chewingEnergy: 65,
    legsCount: 8,
    dustCount: 0,
    collectedDustIds: [],
    completedInteractableIds: [],
    collectedRelicIds: [],
    calmBuffSeconds: 0,
    calmChaptersUsed: [],
    bubbleTalkCount: 0,
    unlockedPatterns: ['none'],
    activePattern: 'none',
    stickyFeetUpgrade: false,
    unlockedBestiary: ['tardigrade', 'moss'],
    diary: [
      {
        id: 'entry_start_412',
        day: 412,
        chapter: 1,
        titleKey: 'diary_wake_title',
        textKey: 'diary_wake_text',
        timestamp: Date.now(),
      },
    ],
    namedDroplets: [],
    puzzles: createInitialPuzzleState(),
    badDaysCount: 0,
    lucySaved: false,
    completedGame: false,
    worldSeed: typeof options?.worldSeed === 'number' ? options.worldSeed : 0,
    achievementIds: [],
    denBiome: null,
    denDecorIds: [],
    denStreak: 0,
    denLastVisitDay: -1,
  };
}

export function hydrateSaveState(parsed: Partial<GameSaveState>): GameSaveState {
  const base = createInitialSaveState({
    character: parsed.character,
    barrelChallenge: parsed.barrelChallenge,
    ngPlusUnlocked: parsed.ngPlusUnlocked,
    worldSeed: typeof parsed.worldSeed === 'number' ? parsed.worldSeed : 0,
  });
  const parsedPuzzles = parsed.puzzles ?? ({} as Partial<ChapterPuzzleState>);
  return {
    ...base,
    ...parsed,
    version: 2,
    guideMode:
      parsed.guideMode === 'off' || parsed.guideMode === 'subtle' || parsed.guideMode === 'full'
        ? parsed.guideMode
        : 'full',
    collectedDustIds: Array.isArray(parsed.collectedDustIds) ? parsed.collectedDustIds : [],
    completedInteractableIds: Array.isArray(parsed.completedInteractableIds)
      ? parsed.completedInteractableIds
      : [],
    collectedRelicIds: Array.isArray(parsed.collectedRelicIds) ? parsed.collectedRelicIds : [],
    calmBuffSeconds:
      typeof parsed.calmBuffSeconds === 'number' && Number.isFinite(parsed.calmBuffSeconds)
        ? Math.max(0, parsed.calmBuffSeconds)
        : 0,
    calmChaptersUsed: Array.isArray(parsed.calmChaptersUsed) ? parsed.calmChaptersUsed : [],
    bubbleTalkCount:
      typeof parsed.bubbleTalkCount === 'number' && Number.isFinite(parsed.bubbleTalkCount)
        ? Math.max(0, Math.floor(parsed.bubbleTalkCount))
        : 0,
    unlockedPatterns: Array.isArray(parsed.unlockedPatterns) ? parsed.unlockedPatterns : ['none'],
    unlockedBestiary: Array.isArray(parsed.unlockedBestiary)
      ? parsed.unlockedBestiary
      : ['tardigrade', 'moss'],
    diary: Array.isArray(parsed.diary) && parsed.diary.length > 0 ? parsed.diary : base.diary,
    namedDroplets: Array.isArray(parsed.namedDroplets) ? parsed.namedDroplets : [],
    moisture:
      typeof parsed.moisture === 'number' && Number.isFinite(parsed.moisture)
        ? Math.max(0, Math.min(100, parsed.moisture))
        : base.moisture,
    chewingEnergy:
      typeof parsed.chewingEnergy === 'number' && Number.isFinite(parsed.chewingEnergy)
        ? Math.max(0, Math.min(100, parsed.chewingEnergy))
        : base.chewingEnergy,
    puzzles: {
      ...createInitialPuzzleState(),
      ...parsedPuzzles,
      ch5DroppedCoords: Array.isArray(parsedPuzzles.ch5DroppedCoords)
        ? parsedPuzzles.ch5DroppedCoords
        : [],
      weatherFrontsSeen: Array.isArray(parsedPuzzles.weatherFrontsSeen)
        ? parsedPuzzles.weatherFrontsSeen
        : [],
      photoDoneIds: Array.isArray(parsedPuzzles.photoDoneIds) ? parsedPuzzles.photoDoneIds : [],
    },
    worldSeed: typeof parsed.worldSeed === 'number' && Number.isFinite(parsed.worldSeed) ? parsed.worldSeed : 0,
    achievementIds: Array.isArray(parsed.achievementIds) ? parsed.achievementIds : [],
    denBiome: typeof parsed.denBiome === 'number' && Number.isFinite(parsed.denBiome) ? parsed.denBiome : null,
    denDecorIds: Array.isArray(parsed.denDecorIds) ? parsed.denDecorIds : [],
    denStreak:
      typeof parsed.denStreak === 'number' && Number.isFinite(parsed.denStreak)
        ? Math.max(0, Math.floor(parsed.denStreak))
        : 0,
    denLastVisitDay:
      typeof parsed.denLastVisitDay === 'number' && Number.isFinite(parsed.denLastVisitDay)
        ? parsed.denLastVisitDay
        : -1,
  };
}

export interface MovementModifiers {
  speedMultiplier: number;
  moistureDrainRate: number;
  chewingDrainRate: number;
}

const MICRO_DEW_ZONES: Record<ChapterId, readonly (readonly [number, number, number])[]> = {
  1: [
    [-5.5, 2.5, 4.2],
    [6.8, -4.5, 4.2],
    [0, -14.5, 4.5],
  ],
  2: [
    [-7.2, -3.5, 4.4],
    [6.5, -10.0, 4.4],
  ],
  3: [
    [-7.0, 0.5, 4.5],
    [7.2, -9.5, 4.5],
  ],
  4: [
    [-5.5, 1.5, 4.0],
    [6.0, -7.0, 4.0],
  ],
  5: [
    [0.0, -14.0, 4.8],
    [-8.0, 2.0, 3.8],
  ],
  6: [
    [-6.0, -2.5, 4.6],
    [6.5, -10.5, 4.6],
  ],
  7: [
    [-6.0, -4.0, 4.4],
    [6.2, -11.5, 4.4],
  ],
  8: [
    [-6.5, -3.5, 4.5],
    [6.8, -12.0, 4.5],
  ],
  9: [[-7.5, 2.0, 4.0]],
  10: [[0.0, 1.5, 4.2]],
  11: [
    [-5.0, -4.5, 4.2],
    [5.5, -13.0, 4.2],
  ],
  12: [
    [-6.0, 1.5, 4.4],
    [6.2, -8.5, 4.4],
    [0.0, -16.5, 4.6],
  ],
  13: [
    [0.0, -10.5, 4.5],
    [-7.5, -5.5, 4.0],
  ],
  14: [
    [0.0, 1.5, 4.4],
    [7.0, -11.0, 4.4],
  ],
};

const MICRO_WARM_ZONES: Record<ChapterId, readonly (readonly [number, number, number])[]> = {
  1: [[8.8, 7.2, 4.0]],
  2: [[9.5, 4.5, 4.0]],
  3: [[1.0, 9.0, 4.4]],
  4: [[0.5, -13.5, 4.6]],
  5: [
    [7.5, -3.5, 4.8],
    [-7.0, -10.5, 4.5],
  ],
  6: [[9.5, 4.0, 4.0]],
  7: [[9.5, 4.5, 3.6]],
  8: [[10.5, 5.0, 3.4]],
  9: [
    [0.0, -5.0, 3.8],
    [-7.0, -12.0, 3.8],
    [7.0, -12.0, 3.8],
    [0.0, -18.0, 3.8],
  ],
  10: [
    [-6.0, -7.0, 3.8],
    [6.0, -12.0, 3.8],
    [0.0, -17.0, 3.8],
  ],
  11: [
    [-8.5, 3.0, 4.4],
    [8.5, -3.5, 4.4],
  ],
  12: [],
  13: [
    [-6.0, -10.0, 3.8],
    [6.0, -10.0, 3.8],
  ],
  14: [[-7.5, -9.0, 4.2]],
};

export const THERMAL_UPDRAFT_COLUMNS: Partial<Record<ChapterId, readonly (readonly [number, number, number, number])[]>> = {
  9: [
    [0.0, -5.0, 3.6, 5.8],
    [-7.0, -12.0, 3.6, 6.2],
    [7.0, -12.0, 3.6, 6.2],
    [0.0, -18.0, 3.8, 6.6],
  ],
  10: [
    [-6.0, -7.0, 3.6, 6.0],
    [6.0, -12.0, 3.6, 6.4],
    [0.0, -17.0, 3.8, 6.8],
  ],
  13: [
    [-6.0, -10.0, 3.6, 6.2],
    [6.0, -10.0, 3.6, 6.2],
  ],
};

export interface ThermalUpdraftResult {
  active: boolean;
  liftVelocity: number;
}

export function evaluateThermalUpdraft(
  chapter: ChapterId,
  x: number,
  z: number,
  out?: ThermalUpdraftResult
): ThermalUpdraftResult {
  const res = out ?? { active: false, liftVelocity: 0 };
  res.active = false;
  res.liftVelocity = 0;
  const cols = THERMAL_UPDRAFT_COLUMNS[chapter];
  if (!cols || !Number.isFinite(x) || !Number.isFinite(z)) return res;
  for (let i = 0; i < cols.length; i++) {
    const col = cols[i];
    const dx = x - col[0];
    const dz = z - col[1];
    if (dx * dx + dz * dz <= col[2] * col[2]) {
      res.active = true;
      res.liftVelocity = col[3];
      return res;
    }
  }
  return res;
}

export const DEW_BOUNCE_PADS: Partial<Record<ChapterId, readonly (readonly [number, number, number])[]>> = {
  9: [
    [-5.0, -6.5, 2.3],
    [5.0, -6.5, 2.3],
  ],
  10: [
    [-5.5, -11.5, 2.3],
    [5.5, -11.5, 2.3],
  ],
};

export function evaluateDewPadBounce(chapter: ChapterId, x: number, z: number): boolean {
  const pads = DEW_BOUNCE_PADS[chapter];
  if (!pads || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    const dx = x - p[0];
    const dz = z - p[1];
    if (dx * dx + dz * dz <= p[2] * p[2]) return true;
  }
  return false;
}

export function isFrostColdExposure(
  chapter: ChapterId,
  microClimate: MicroClimateKind,
  isTun: boolean,
  isJelly: boolean
): boolean {
  return chapter === 12 && !isTun && !isJelly && microClimate !== 'dew_oasis';
}

export interface MicroClimateResult {
  kind: MicroClimateKind;
  drainFactor: number;
}

export function evaluateMicroClimate(
  chapter: ChapterId,
  x: number,
  z: number,
  out?: MicroClimateResult
): MicroClimateResult {
  const res = out ?? { kind: 'neutral' as MicroClimateKind, drainFactor: 1.0 };
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    res.kind = 'neutral';
    res.drainFactor = chapter === 12 ? 1.38 : 1.0;
    return res;
  }
  // Dew oasis pockets conserve moisture (-35% drain); warm draft / fridge-coil pockets dry slightly faster (+25%)
  const dewList = MICRO_DEW_ZONES[chapter];
  if (dewList) {
    for (let i = 0; i < dewList.length; i++) {
      const zone = dewList[i];
      const dx = x - zone[0];
      const dz = z - zone[1];
      if (dx * dx + dz * dz <= zone[2] * zone[2]) {
        res.kind = 'dew_oasis';
        res.drainFactor = 0.65;
        return res;
      }
    }
  }
  const warmList = MICRO_WARM_ZONES[chapter];
  if (warmList) {
    for (let i = 0; i < warmList.length; i++) {
      const zone = warmList[i];
      const dx = x - zone[0];
      const dz = z - zone[1];
      if (dx * dx + dz * dz <= zone[2] * zone[2]) {
        res.kind = 'warm_draft';
        res.drainFactor = 1.25;
        return res;
      }
    }
  }
  res.kind = 'neutral';
  res.drainFactor = chapter === 12 ? 1.38 : 1.0;
  return res;
}

export function computeModifiers(
  params: {
    difficulty: DifficultyLevel;
    character: PlayableCharacter;
    isTun: boolean;
    isJelly: boolean;
    legsCount: number;
    stickyFeetUpgrade: boolean;
    chapter: ChapterId;
    calmBuffActive?: boolean;
    microClimateFactor?: number;
  },
  out?: MovementModifiers
): MovementModifiers {
  const {
    difficulty,
    character,
    isTun,
    isJelly,
    legsCount,
    stickyFeetUpgrade,
    chapter,
    calmBuffActive,
    microClimateFactor = 1.0,
  } = params;

  let diffDrain = 1.0;
  if (difficulty === 'zen') diffDrain = 0.35;
  else if (difficulty === 'barrel') diffDrain = 1.35;

  // Biome aridity / humidity tuning across Ch 1..14
  const biomeDryness =
    chapter === 5
      ? 1.45
      : chapter === 13
        ? 1.25
        : chapter === 11
          ? 1.22
          : chapter === 3
            ? 1.15
            : chapter === 14
              ? 1.12
              : chapter === 6 || chapter === 7 || chapter === 8
                ? 0.78
                : 1.0;

  // Bubble the rotifer moves faster but drinks twice as much water
  const charSpeed = character === 'bubble' ? 1.38 : 1.0;
  const charDrain = character === 'bubble' ? 2.0 : 1.0;

  // Missing a leg makes Tikhon walk slightly slower & funnier
  const legPenalty = legsCount < 8 ? 0.84 : 1.0;
  const stickyBonus = stickyFeetUpgrade ? 1.12 : 1.0;
  const calmFactor = calmBuffActive ? 0.8 : 1.0;
  // Hydro-Jelly shields against Ch. 12 frost chill!
  const effectiveClimateFactor =
    chapter === 12 && isJelly && microClimateFactor > 1.0 ? 0.65 : microClimateFactor;

  const res = out ?? { speedMultiplier: 0, moistureDrainRate: 0, chewingDrainRate: 0 };
  if (isTun) {
    // In Tun barrel: moisture freeze! Time stops for metabolism.
    res.speedMultiplier = 0.72 * charSpeed;
    res.moistureDrainRate = 0;
    res.chewingDrainRate = 0;
    return res;
  }

  res.speedMultiplier = charSpeed * legPenalty * stickyBonus;
  res.moistureDrainRate =
    0.9 * diffDrain * biomeDryness * charDrain * calmFactor * effectiveClimateFactor;
  res.chewingDrainRate = isJelly ? 7.5 : 0;
  return res;
}

export interface StepResourcesResult {
  moisture: number;
  chewingEnergy: number;
  triggeredBadDay: boolean;
  jellyDepleted: boolean;
}

export function stepResources(
  moisture: number,
  chewingEnergy: number,
  dt: number,
  mods: MovementModifiers,
  isJelly: boolean,
  out?: StepResourcesResult
): StepResourcesResult {
  const safeMoisture = Number.isFinite(moisture) ? moisture : 0;
  const safeEnergy = Number.isFinite(chewingEnergy) ? chewingEnergy : 0;
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  let nextMoisture = safeMoisture - (Number.isFinite(mods.moistureDrainRate) ? mods.moistureDrainRate : 0) * safeDt;
  let nextEnergy = safeEnergy - (Number.isFinite(mods.chewingDrainRate) ? mods.chewingDrainRate : 0) * safeDt;
  let triggeredBadDay = false;
  let jellyDepleted = false;

  if (isJelly && nextEnergy <= 0) {
    nextEnergy = 0;
    jellyDepleted = true;
  }

  if (nextMoisture <= 0) {
    nextMoisture = 0;
    triggeredBadDay = true;
  }

  const res = out ?? {
    moisture: 0,
    chewingEnergy: 0,
    triggeredBadDay: false,
    jellyDepleted: false,
  };
  res.moisture = Math.min(100, Math.max(0, nextMoisture));
  res.chewingEnergy = Math.min(100, Math.max(0, nextEnergy));
  res.triggeredBadDay = triggeredBadDay;
  res.jellyDepleted = jellyDepleted;
  return res;
}

/**
 * Philosophy rule: Tikhon can never die. If moisture hits 0,
 * she enters Tun dormancy ("Bad Day") and wakes up days later when moisture returns.
 */
export function applyBadDayRecovery(state: GameSaveState): GameSaveState {
  const newDay = state.dayCount + 21; // Sleeps three weeks
  const newEntry: DiaryEntry = {
    id: `entry_badday_${newDay}_${state.badDaysCount + 1}`,
    day: newDay,
    chapter: state.chapter,
    titleKey: 'diary_badday_title',
    textKey: 'diary_badday_text',
    timestamp: Date.now(),
  };
  return {
    ...state,
    dayCount: newDay,
    moisture: 68,
    badDaysCount: state.badDaysCount + 1,
    diary: [newEntry, ...state.diary],
  };
}

export function isChapterExitReady(state: GameSaveState): boolean {
  const p = state.puzzles;
  switch (state.chapter) {
    case 1:
      return p.ch1ChannelsDug >= 3 && p.ch1RecipeFound;
    case 2:
      return p.ch2CapillaryFibers >= 3;
    case 3:
      return p.ch3DeliveriesDone >= 3 && p.ch3DaphniaCalmed >= 2;
    case 4:
      return p.ch4ScentMarksPlaced >= 3 && p.ch4FleasDiplomacy && p.ch4BathChoice !== 'none';
    case 5:
      return p.ch5CondenserTrapBuilt && p.ch5PatienceDone && p.ch5GoshaStoriesTold >= 2;
    case 6:
      return p.ch6ClogCleared && p.ch6ElderAwakened;
    case 7:
      return p.ch7BubbleLantern && p.ch7RootStreams >= 3 && p.ch7SoilNote;
    case 8:
      return p.ch8SporeNodes >= 3 && p.ch8WormBridge;
    case 9:
      return p.ch9Vanes >= 3 && p.ch9RoofMap;
    case 10:
      return p.ch10Prisms >= 3 && p.ch10StarBridge && p.ch10ScoutMet;
    case 11:
      return p.ch11LeafDams >= 3 && p.ch11PollenFound;
    case 12:
      return p.ch12IceLenses >= 3 && p.ch12ElderSpring;
    case 13:
      return p.ch13SiphonValves >= 3 && p.ch13StoveNotes >= 2;
    case 14:
      return p.ch14SunBeacons >= 3 && p.ch14ChaoticPhase && p.ch14ColonyAwakened;
    default:
      return false;
  }
}

export function getChapterProgressRatio(state: GameSaveState): number {
  const p = state.puzzles;
  switch (state.chapter) {
    case 1: {
      const steps =
        (p.ch1BubbleTalked ? 1 : 0) +
        Math.min(3, p.ch1ChannelsDug) +
        (p.ch1RecipeFound ? 1 : 0);
      return steps / 5;
    }
    case 2: {
      const steps =
        Math.min(3, p.ch2CapillaryFibers) + (p.ch2LucyGuided ? 1 : 0);
      return steps / 4;
    }
    case 3: {
      const steps =
        Math.min(3, p.ch3DeliveriesDone) + Math.min(2, p.ch3DaphniaCalmed);
      return steps / 5;
    }
    case 4: {
      const steps =
        Math.min(3, p.ch4ScentMarksPlaced) +
        (p.ch4FleasDiplomacy ? 1 : 0) +
        (p.ch4BathChoice !== 'none' ? 1 : 0);
      return steps / 5;
    }
    case 5: {
      const steps =
        (p.ch5CondenserTrapBuilt ? 1 : 0) +
        (p.ch5PatienceDone ? 1 : 0) +
        Math.min(2, p.ch5GoshaStoriesTold);
      return steps / 4;
    }
    case 6: {
      const steps =
        (p.ch6PipeReached ? 1 : 0) +
        (p.ch6CapillaryLadderBuilt ? 1 : 0) +
        (p.ch6ClogCleared ? 1 : 0) +
        (p.ch6ElderAwakened ? 1 : 0);
      return steps / 4;
    }
    case 7: {
      const steps =
        (p.ch7BubbleLantern ? 1 : 0) +
        Math.min(3, p.ch7RootStreams) +
        (p.ch7SoilNote ? 1 : 0);
      return steps / 5;
    }
    case 8: {
      const steps = Math.min(3, p.ch8SporeNodes) + (p.ch8WormBridge ? 1 : 0);
      return steps / 4;
    }
    case 9: {
      const steps = Math.min(3, p.ch9Vanes) + (p.ch9RoofMap ? 1 : 0);
      return steps / 4;
    }
    case 10: {
      const steps =
        Math.min(3, p.ch10Prisms) +
        (p.ch10StarBridge ? 1 : 0) +
        (p.ch10ScoutMet ? 1 : 0);
      return steps / 5;
    }
    case 11: {
      const steps = Math.min(3, p.ch11LeafDams) + (p.ch11PollenFound ? 1 : 0);
      return steps / 4;
    }
    case 12: {
      const steps = Math.min(3, p.ch12IceLenses) + (p.ch12ElderSpring ? 1 : 0);
      return steps / 4;
    }
    case 13: {
      const steps = Math.min(3, p.ch13SiphonValves) + Math.min(2, p.ch13StoveNotes);
      return steps / 5;
    }
    case 14: {
      const steps =
        Math.min(3, p.ch14SunBeacons) +
        (p.ch14ChaoticPhase ? 1 : 0) +
        (p.ch14ColonyAwakened ? 1 : 0);
      return steps / 5;
    }
  }
}

export function advanceToNextChapter(state: GameSaveState): GameSaveState {
  if (state.chapter >= 14) {
    const nextUnlocked = state.unlockedPatterns.includes('solar_astrolabe')
      ? state.unlockedPatterns
      : [...state.unlockedPatterns, 'solar_astrolabe' as DorsalPattern];
    return {
      ...state,
      completedGame: true,
      ngPlusUnlocked: true,
      dayCount: 742,
      unlockedPatterns: nextUnlocked,
      diary: [
        {
          id: 'entry_expansion_finale_742',
          day: 742,
          chapter: 14,
          titleKey: 'diary_expansion_finale_title',
          textKey: 'diary_expansion_finale_title',
          timestamp: Date.now(),
        },
        ...state.diary,
      ],
    };
  }

  const nextChapter = (state.chapter + 1) as ChapterId;
  const dayDeltas: Record<ChapterId, number> = {
    1: 412,
    2: 415,
    3: 419,
    4: 438,
    5: 498,
    6: 540,
    7: 561,
    8: 574,
    9: 593,
    10: 612,
    11: 640,
    12: 688,
    13: 715,
    14: 736,
  };
  const nextDay = dayDeltas[nextChapter];

  // Leg regeneration rule: Lost in Ch4 (7 legs), grows back in Ch5+!
  const regeneratedLegs =
    nextChapter >= 5 && state.legsCount < 8 ? 8 : state.legsCount;

  const entry: DiaryEntry = {
    id: `entry_ch${nextChapter}_${nextDay}`,
    day: nextDay,
    chapter: nextChapter,
    titleKey: `diary_ch${nextChapter}_title`,
    textKey: `diary_ch${nextChapter}_text`,
    timestamp: Date.now(),
  };

  const extraDiary: DiaryEntry[] = [];
  let ngPlusUnlocked = state.ngPlusUnlocked;
  if (state.chapter === 6) {
    ngPlusUnlocked = true;
    extraDiary.push({
      id: 'entry_finale_561',
      day: 561,
      chapter: 6,
      titleKey: 'diary_finale_title',
      textKey: 'diary_finale_text',
      timestamp: Date.now() - 1,
    });
  }

  const newBestiary = [...state.unlockedBestiary];
  if (nextChapter === 2 && !newBestiary.includes('snail_umo')) newBestiary.push('snail_umo');
  if (nextChapter === 3 && !newBestiary.includes('daphnia')) newBestiary.push('daphnia');
  if (nextChapter === 4 && !newBestiary.includes('flea')) newBestiary.push('flea');
  if (nextChapter === 5 && !newBestiary.includes('mite_semyon')) newBestiary.push('mite_semyon');
  if (nextChapter === 6 && !newBestiary.includes('elder_tikhon')) newBestiary.push('elder_tikhon');
  if (nextChapter === 7 && !newBestiary.includes('mycelium_web')) newBestiary.push('mycelium_web');
  if (nextChapter === 8 && !newBestiary.includes('peat_worm')) newBestiary.push('peat_worm');
  if (nextChapter === 10 && !newBestiary.includes('trisolaran_scout')) newBestiary.push('trisolaran_scout');
  if (nextChapter === 12 && !newBestiary.includes('springtail_courier')) newBestiary.push('springtail_courier');

  return {
    ...state,
    chapter: nextChapter,
    dayCount: nextDay,
    ngPlusUnlocked,
    moisture: Math.max(state.moisture, 78),
    legsCount: regeneratedLegs,
    unlockedBestiary: newBestiary,
    diary: [entry, ...extraDiary, ...state.diary],
  };
}

export function purchasePattern(
  state: GameSaveState,
  pattern: DorsalPattern,
  cost: number
): GameSaveState {
  if (state.unlockedPatterns.includes(pattern)) {
    return { ...state, activePattern: pattern };
  }
  if (state.dustCount < cost) return state;
  return {
    ...state,
    dustCount: state.dustCount - cost,
    unlockedPatterns: [...state.unlockedPatterns, pattern],
    activePattern: pattern,
  };
}

export function purchaseStickyFeet(state: GameSaveState, cost: number): GameSaveState {
  if (state.stickyFeetUpgrade || state.dustCount < cost) return state;
  return {
    ...state,
    dustCount: state.dustCount - cost,
    stickyFeetUpgrade: true,
  };
}

export function isInteractableDone(state: GameSaveState, id: string): boolean {
  return (
    state.completedInteractableIds.includes(id) ||
    state.collectedDustIds.includes(id) ||
    state.collectedRelicIds.includes(id)
  );
}

export function recordInteractableDone(state: GameSaveState, id: string): GameSaveState {
  if (state.completedInteractableIds.includes(id)) return state;
  return {
    ...state,
    completedInteractableIds: [...state.completedInteractableIds, id],
  };
}

export function collectMicroRelic(
  state: GameSaveState,
  interactableId: string,
  relicId: string,
  diaryTitleKey: string
): GameSaveState {
  if (state.collectedRelicIds.includes(relicId)) return state;
  const nextRelicIds = [...state.collectedRelicIds, relicId];
  const newEntry: DiaryEntry = {
    id: `entry_relic_${relicId}_${state.dayCount}`,
    day: state.dayCount,
    chapter: state.chapter,
    titleKey: diaryTitleKey,
    textKey: diaryTitleKey,
    timestamp: Date.now(),
  };

  let nextUnlocked = state.unlockedPatterns;
  const extraDiary: DiaryEntry[] = [];
  if (nextRelicIds.length >= 6 && !nextUnlocked.includes('mother_of_pearl')) {
    nextUnlocked = [...nextUnlocked, 'mother_of_pearl'];
    extraDiary.push({
      id: `entry_master_relics_${state.dayCount}`,
      day: state.dayCount,
      chapter: state.chapter,
      titleKey: 'diary_master_relics',
      textKey: 'diary_master_relics',
      timestamp: Date.now() + 1,
    });
  }
  if (nextRelicIds.length >= 14 && !nextUnlocked.includes('solar_astrolabe')) {
    nextUnlocked = [...nextUnlocked, 'solar_astrolabe'];
    extraDiary.push({
      id: `entry_master_relics_14_${state.dayCount}`,
      day: state.dayCount,
      chapter: state.chapter,
      titleKey: 'diary_master_relics_14',
      textKey: 'diary_master_relics_14',
      timestamp: Date.now() + 2,
    });
  }

  return {
    ...state,
    dustCount: state.dustCount + 1,
    collectedRelicIds: nextRelicIds,
    completedInteractableIds: state.completedInteractableIds.includes(interactableId)
      ? state.completedInteractableIds
      : [...state.completedInteractableIds, interactableId],
    unlockedPatterns: nextUnlocked,
    diary: [...extraDiary, newEntry, ...state.diary],
  };
}

export function applyLegCalmBuff(state: GameSaveState): {
  nextState: GameSaveState;
  granted: boolean;
} {
  if (state.calmChaptersUsed.includes(state.chapter)) {
    return { nextState: state, granted: false };
  }
  return {
    granted: true,
    nextState: {
      ...state,
      calmBuffSeconds: 120,
      calmChaptersUsed: [...state.calmChaptersUsed, state.chapter],
    },
  };
}

export function resolveBaronGustOutcome(params: {
  isTun: boolean;
  stickyFeetUpgrade: boolean;
  dryingPro?: boolean;
}): { sheltered: boolean; pushDistance: number } {
  if (params.isTun || params.dryingPro) {
    return { sheltered: true, pushDistance: 0 };
  }
  return {
    sheltered: false,
    pushDistance: params.stickyFeetUpgrade ? 1.25 : 2.35,
  };
}

/**
 * Hero length is ~2.0 world units. Auto-close dialogue when Tikhon walks
 * ~1-2 hero body lengths away from the interaction spot.
 */
const HERO_BODY_LENGTH = 2.0;

export function computeDialogueDismissRadius(initialDistFromObject: number): number {
  const safeDist = Number.isFinite(initialDistFromObject) ? Math.max(0, initialDistFromObject) : 1.5;
  return Math.min(4.8, Math.max(3.4, safeDist + HERO_BODY_LENGTH * 1.15));
}

export function shouldAutoCloseDialogue(
  playerPos: { x: number; y: number; z: number },
  sourcePos: { x: number; y: number; z: number } | undefined,
  dismissRadius = 3.8
): boolean {
  if (!sourcePos) return false;
  const dx = playerPos.x - sourcePos.x;
  const dz = playerPos.z - sourcePos.z;
  return dx * dx + dz * dz > dismissRadius * dismissRadius;
}

const WITTY_DROPLET_NAMES_RU = [
  'Сэр Кап-Капыч',
  'Аш-Два-Олеговна',
  'Молекула Зина',
  'Блестяшка-412',
  'Росинка Надежда',
  'Крошка Бульк',
  'Кристаллина Мховна',
  'Графиня Лужица',
];

const WITTY_DROPLET_NAMES_EN = [
  'Sir Splashalot',
  'H2-Olga',
  'Baroness Drip',
  'Dewbert McShimmer',
  'Lady Plink',
  'Tiny Rippleton',
  'Princess Condensation',
  'Bubbleina IV',
];

const WITTY_DUST_NAMES_RU = [
  'Профессор Пылин',
  'Космическая Крошка',
  'Золотинка Семёновна',
  'Былинка-Невеличка',
];

const WITTY_DUST_NAMES_EN = [
  'Professor Speck',
  'Cosmic Crumb',
  'Sir Lint-a-Lot',
  'Shimmer Mote',
];

export function getWittyDefaultObjectName(
  entityId: string,
  entityType: 'droplet' | 'dust',
  language: string
): string {
  const isRu = language === 'ru' || language === 'uk';
  const pool =
    entityType === 'dust'
      ? isRu
        ? WITTY_DUST_NAMES_RU
        : WITTY_DUST_NAMES_EN
      : isRu
        ? WITTY_DROPLET_NAMES_RU
        : WITTY_DROPLET_NAMES_EN;

  let hash = 0;
  for (let i = 0; i < entityId.length; i++) {
    hash = (hash * 31 + entityId.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length];
}

export type InputDetectionEventKind =
  | 'touchstart'
  | 'keydown'
  | 'mousemove'
  | 'gamepadconnected'
  | 'gamepadactive'
  | 'gamepaddisconnected';

export function resolveNextInputMode(
  eventKind: InputDetectionEventKind,
  ctx: {
    currentMode: InputMode;
    lastTouchMs: number;
    nowMs: number;
    mouseDeltaPx?: number;
    hasConnectedGamepad?: boolean;
    hasTouchCapability?: boolean;
    fromTouchEvent?: boolean;
    isPrimaryTouchDevice?: boolean;
  }
): InputMode {
  if (eventKind === 'touchstart') return 'touch';
  if (eventKind === 'keydown') return 'desktop';
  if (eventKind === 'gamepadconnected' || eventKind === 'gamepadactive') return 'gamepad';
  if (eventKind === 'gamepaddisconnected') {
    if (ctx.hasConnectedGamepad) return 'gamepad';
    return ctx.hasTouchCapability ? 'touch' : 'desktop';
  }
  // mousemove: ignore compatibility mouse events synthesized by mobile browsers after touch
  if (ctx.fromTouchEvent || (ctx.isPrimaryTouchDevice && ctx.currentMode === 'touch')) {
    return ctx.currentMode;
  }
  const sinceTouch = ctx.nowMs - ctx.lastTouchMs;
  if (sinceTouch >= 0 && sinceTouch < 700) {
    return ctx.currentMode;
  }
  if ((ctx.mouseDeltaPx ?? 0) < 3) {
    return ctx.currentMode;
  }
  return 'desktop';
}

/**
 * Splits long dialogue lines into readable pages at sentence or word boundaries.
 */
export function paginateDialogueText(rawText: string, maxChars = 135): string[] {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? [clean];
  const pages: string[] = [];
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) {
      pages.push(current.trim());
      current = '';
    }
  };

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (current && current.length + 1 + sentence.length <= maxChars) {
      current = `${current} ${sentence}`;
      continue;
    }

    if (current) {
      pushCurrent();
    }

    if (sentence.length <= maxChars) {
      current = sentence;
    } else {
      const words = sentence.split(' ');
      for (const word of words) {
        if (!current) {
          current = word;
        } else if (current.length + 1 + word.length <= maxChars) {
          current = `${current} ${word}`;
        } else {
          pushCurrent();
          current = word;
        }
      }
    }
  }
  pushCurrent();

  return pages.length > 0 ? pages : [clean];
}

interface PaginatedSlice<T> {
  items: T[];
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

/**
 * Slices a list into deterministic viewport-fitting pages for Back/Next modal navigation.
 */
export function paginateList<T>(
  items: readonly T[],
  pageSize: number,
  pageIndex: number
): PaginatedSlice<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const safePage = Math.max(0, Math.min(totalPages - 1, Math.floor(pageIndex)));
  const start = safePage * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    totalPages,
    hasPrev: safePage > 0,
    hasNext: safePage < totalPages - 1,
  };
}

/**
 * Deterministic run-to-run droplet/dust coordinate variation when worldSeed > 0.
 * Keeps seed === 0 deterministic for first playthrough & tests.
 */
export function computeSeededSpotOffset(
  worldSeed: number | undefined,
  chapter: ChapterId,
  slotIndex: number
): { dx: number; dz: number } {
  if (!worldSeed || !Number.isFinite(worldSeed)) {
    return { dx: 0, dz: 0 };
  }
  const h1 = Math.sin(worldSeed * 12.9898 + chapter * 78.233 + slotIndex * 43.17) * 43758.5453;
  const h2 = Math.sin(worldSeed * 93.989 + chapter * 19.13 + slotIndex * 67.31) * 24634.6345;
  const fx = (h1 - Math.floor(h1)) * 2 - 1;
  const fz = (h2 - Math.floor(h2)) * 2 - 1;
  return {
    dx: Math.round(fx * 2.1 * 100) / 100,
    dz: Math.round(fz * 2.1 * 100) / 100,
  };
}

/**
 * Chapter 5 Under-Fridge Lamp Cycle: alternates between warm refrigerator illumination
 * and quiet kitchen darkness (~24s total period).
 */
export interface FridgeLampCycleResult {
  lampOn: boolean;
  lightFactor: number;
}

export function evaluateFridgeLampCycle(
  simTime: number,
  out?: FridgeLampCycleResult
): FridgeLampCycleResult {
  const res = out ?? { lampOn: true, lightFactor: 1 };
  const period = 24;
  const phase = ((simTime % period) + period) % period;
  // Lamp glows warmly for first 14s, then kitchen falls quiet & dim for 10s
  if (phase < 14) {
    const fadeIn = Math.min(1, phase / 1.2);
    const fadeOut = phase > 12.5 ? Math.max(0.25, (14 - phase) / 1.5) : 1;
    res.lampOn = true;
    res.lightFactor = Math.max(0.32, Math.min(1, fadeIn * fadeOut));
    return res;
  }
  const darkElapsed = phase - 14;
  const wakeRamp = darkElapsed > 9 ? (darkElapsed - 9) * 0.45 : 0;
  res.lampOn = false;
  res.lightFactor = Math.min(1, 0.32 + wakeRamp);
  return res;
}

export type InterludeId =
  | '1_to_2'
  | '2_to_3'
  | '3_to_4'
  | '4_to_5'
  | '5_to_6'
  | '6_to_7'
  | '7_to_8'
  | '8_to_9'
  | '9_to_10'
  | '10_to_11'
  | '11_to_12'
  | '12_to_13'
  | '13_to_14'
  | '14_to_finale';

export function resolveInterludeId(fromChapter: ChapterId): InterludeId {
  switch (fromChapter) {
    case 1:
      return '1_to_2';
    case 2:
      return '2_to_3';
    case 3:
      return '3_to_4';
    case 4:
      return '4_to_5';
    case 5:
      return '5_to_6';
    case 6:
      return '6_to_7';
    case 7:
      return '7_to_8';
    case 8:
      return '8_to_9';
    case 9:
      return '9_to_10';
    case 10:
      return '10_to_11';
    case 11:
      return '11_to_12';
    case 12:
      return '12_to_13';
    case 13:
      return '13_to_14';
    case 14:
      return '14_to_finale';
  }
}

export type LodTier = 0 | 1 | 2;

export function computeLodTier(
  distSq: number,
  highDistSq = 196,
  midDistSq = 576
): LodTier {
  if (!Number.isFinite(distSq) || distSq <= highDistSq) return 0;
  if (distSq <= midDistSq) return 1;
  return 2;
}

export function computeTurnBankAndHeadLook(
  turnRate: number,
  speed: number,
  out?: { bankRoll: number; headYaw: number; headPitch: number }
): { bankRoll: number; headYaw: number; headPitch: number } {
  const clampTurn = Number.isFinite(turnRate) ? Math.max(-6, Math.min(6, turnRate)) : 0;
  const safeSpeed = Number.isFinite(speed) ? Math.max(0, Math.min(12, speed)) : 0;
  const moveFactor = Math.min(1, safeSpeed / 4.2);
  const rawBank = Math.max(-0.18, Math.min(0.18, -clampTurn * 0.032 * (0.35 + moveFactor * 0.65)));
  const rawYaw = Math.max(-0.34, Math.min(0.34, clampTurn * 0.068));
  const rawPitch = Math.max(-0.12, Math.min(0.14, moveFactor * 0.065));
  const res = out ?? { bankRoll: 0, headYaw: 0, headPitch: 0 };
  res.bankRoll = rawBank === 0 ? 0 : rawBank;
  res.headYaw = rawYaw === 0 ? 0 : rawYaw;
  res.headPitch = rawPitch === 0 ? 0 : rawPitch;
  return res;
}

export type ActionGesture = 'none' | 'spray' | 'flourish';

export function isAquaticZone(
  chapter: ChapterId,
  x: number,
  z: number,
  isJelly: boolean
): boolean {
  if (isJelly) return true;
  if (chapter === 2) {
    // Ch2 gutter central rainwater stream (width ~10m -> |x| < 4.9)
    return Math.abs(x) < 4.9;
  }
  if (chapter === 3) {
    // Ch3 evening streetlamp puddle basin centered around (0, -8.5) radius ~11.2m
    const dx = x;
    const dz = z + 8.5;
    return dx * dx + dz * dz < 11.2 * 11.2;
  }
  if (chapter === 1) {
    // Ch1 sunken bottle-cap basin landmark (-18.5, -10.5) radius ~2.0m
    const dx = x + 18.5;
    const dz = z + 10.5;
    return dx * dx + dz * dz < 2.0 * 2.0;
  }
  if (chapter === 7) {
    // Ch7 subterranean groundwater root canal
    return Math.abs(x) < 6.5;
  }
  if (chapter === 11) {
    // Ch11 flooded autumn leaf canal meandering along Z
    return Math.abs(x + Math.sin(z * 0.14) * 5) < 5.2;
  }
  if (chapter === 12) {
    // Ch12 spring thaw meltwater basin around (-0, -8)
    const dx = x;
    const dz = z + 8;
    return dx * dx + dz * dz < 64;
  }
  return false;
}

export function computeBiomeWetnessFactor(params: {
  chapter: ChapterId;
  weather: WeatherCondition;
  microClimate: MicroClimateKind;
  isSwimming: boolean;
  isJelly: boolean;
}): number {
  let wet =
    params.chapter === 2 || params.chapter === 3 || params.chapter === 7 || params.chapter === 8
      ? 0.58
      : params.chapter === 6 || params.chapter === 12
        ? 0.44
        : params.chapter === 5 || params.chapter === 11 || params.chapter === 13
          ? 0.14
          : 0.28;
  if (params.weather === 'rain') wet += 0.42;
  else if (params.weather === 'mist') wet += 0.24;
  else if (params.weather === 'heat') wet -= 0.14;
  if (params.microClimate === 'dew_oasis') wet += 0.25;
  else if (params.microClimate === 'warm_draft') wet -= 0.12;
  if (params.isSwimming) wet = Math.max(wet, 0.92);
  if (params.isJelly) wet = 1.0;
  return Math.max(0.05, Math.min(1.0, Math.round(wet * 100) / 100));
}

export interface LegKinematicsFrame {
  hipSwing: number;
  femurLift: number;
  kneeBend: number;
  anklePitch: number;
  wristRoll: number;
  clawSpread: number;
  clawGrip: number;
  foreProbe: number;
  clawCurlDistal: number;
  fingerWave: number;
}

export interface TikhonGaitPose {
  walkWeight: number;
  runWeight: number;
  swimWeight: number;
  glideWeight: number;
  sprayWeight: number;
  flourishWeight: number;
  bodyPitch: number;
  bodyRoll: number;
  comHeave: number;
  pelvisPitchLag: number;
  headRoll: number;
  dorsalWave: [number, number, number, number];
  dorsalTwist: [number, number, number, number];
  dorsalSway: [number, number, number, number];
  legFrames: LegKinematicsFrame[];
}

function normZero(v: number): number {
  return Math.abs(v) < 1e-7 ? 0 : v;
}

const LEG_PAIR_OFFSETS = [0, 0.9, 1.75, 2.65];

export function createTikhonGaitPoseBuffer(): TikhonGaitPose {
  const legFrames: LegKinematicsFrame[] = [];
  for (let i = 0; i < 8; i++) {
    legFrames.push({
      hipSwing: 0,
      femurLift: 0,
      kneeBend: 0,
      anklePitch: 0,
      wristRoll: 0,
      clawSpread: 0,
      clawGrip: 0,
      foreProbe: 0,
      clawCurlDistal: 0,
      fingerWave: 0,
    });
  }
  return {
    walkWeight: 0,
    runWeight: 0,
    swimWeight: 0,
    glideWeight: 0,
    sprayWeight: 0,
    flourishWeight: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    comHeave: 0,
    pelvisPitchLag: 0,
    headRoll: 0,
    dorsalWave: [0, 0, 0, 0],
    dorsalTwist: [0, 0, 0, 0],
    dorsalSway: [0, 0, 0, 0],
    legFrames,
  };
}

const _gaitBankScratch = { bankRoll: 0, headYaw: 0, headPitch: 0 };

export function computeTikhonGaitAndPose(
  params: {
    time: number;
    distanceTraveled: number;
    speed: number;
    velY?: number;
    isGrounded?: boolean;
    justLandedIntensity?: number;
    isTun: boolean;
    isSwimming?: boolean;
    isJelly?: boolean;
    turnRate?: number;
    nearFood?: boolean;
    nearInteractable?: boolean;
    actionGesture?: ActionGesture;
    actionProgress?: number;
    glideHolding?: boolean;
    comboStep?: number;
    legsCount?: number;
  },
  out?: TikhonGaitPose
): TikhonGaitPose {
  const pose = out ?? createTikhonGaitPoseBuffer();
  const safeTime = Number.isFinite(params.time) ? params.time : 0;
  const safeSpeed = Number.isFinite(params.speed) ? Math.max(0, Math.min(14, params.speed)) : 0;
  const safeDist = Number.isFinite(params.distanceTraveled) ? params.distanceTraveled : 0;
  const safeVelY = Number.isFinite(params.velY) ? Math.max(-15, Math.min(15, params.velY ?? 0)) : 0;
  const isGrounded = params.isGrounded ?? true;
  const landImpulse = isGrounded ? Math.max(0, Math.min(1, params.justLandedIntensity ?? 0)) : 0;
  const turnRate = Number.isFinite(params.turnRate) ? Math.max(-6, Math.min(6, params.turnRate ?? 0)) : 0;
  const gesture: ActionGesture = params.actionGesture ?? 'none';
  const actP = Math.max(0, Math.min(1, params.actionProgress ?? 0));
  const glideHolding = Boolean(params.glideHolding);
  const comboStep = Math.abs(Math.floor(params.comboStep ?? 0)) % 3;
  const legsCount =
    typeof params.legsCount === 'number' && Number.isFinite(params.legsCount)
      ? Math.max(7, Math.min(8, Math.round(params.legsCount)))
      : 8;
  const hasInjuryLimp = legsCount < 8;

  if (params.isTun) {
    pose.walkWeight = 0;
    pose.runWeight = 0;
    pose.swimWeight = 0;
    pose.glideWeight = 0;
    pose.sprayWeight = 0;
    pose.flourishWeight = 0;
    pose.bodyPitch = 0;
    pose.bodyRoll = 0;
    pose.comHeave = 0;
    pose.pelvisPitchLag = 0;
    pose.headRoll = 0;
    pose.dorsalWave[0] = 0;
    pose.dorsalWave[1] = 0;
    pose.dorsalWave[2] = 0;
    pose.dorsalWave[3] = 0;
    pose.dorsalTwist[0] = 0;
    pose.dorsalTwist[1] = 0;
    pose.dorsalTwist[2] = 0;
    pose.dorsalTwist[3] = 0;
    pose.dorsalSway[0] = 0;
    pose.dorsalSway[1] = 0;
    pose.dorsalSway[2] = 0;
    pose.dorsalSway[3] = 0;
    for (let i = 0; i < 8; i++) {
      const f = pose.legFrames[i];
      f.hipSwing = 0;
      f.femurLift = -0.45;
      f.kneeBend = 0.72;
      f.anklePitch = 0.35;
      f.wristRoll = 0;
      f.clawSpread = -0.25;
      f.clawGrip = 0.45;
      f.foreProbe = 0;
      f.clawCurlDistal = 0.65;
      f.fingerWave = 0;
    }
    return pose;
  }

  const rawWalk = Math.max(0, Math.min(1, safeSpeed / 1.4));
  const walkWeight = rawWalk * rawWalk * (3 - 2 * rawWalk);
  const rawRun = Math.max(0, Math.min(1, (safeSpeed - 2.3) / 2.2));
  const runWeight = rawRun * rawRun * (3 - 2 * rawRun);
  const airFactor = isGrounded ? 0 : 1;
  const swimWeight =
    params.isSwimming || params.isJelly ? (isGrounded ? 1 : 0.45) : 0;
  const baseGlide =
    !isGrounded && safeVelY < 2.2 ? Math.min(1, (2.2 - safeVelY) / 4.2) : 0;
  const glideWeight = !isGrounded && glideHolding ? Math.max(0.76, baseGlide) : baseGlide;
  const actEnv = gesture !== 'none' ? Math.sin(actP * Math.PI) : 0;
  const sprayWeight = gesture === 'spray' ? actEnv : 0;
  const flourishWeight = gesture === 'flourish' ? actEnv : 0;

  // Turn bank + speed lean + jump/glide pitch + swimming buoyancy pitch + landing cushion dip + limp compensation
  const { bankRoll } = computeTurnBankAndHeadLook(turnRate, safeSpeed, _gaitBankScratch);
  const airPitch =
    airFactor *
    (Math.max(-0.24, Math.min(0.26, safeVelY * 0.042)) * (1 - glideWeight * 0.55) - glideWeight * 0.09);
  const runPitch = -0.058 * runWeight * (1 - airFactor) * (1 - swimWeight * 0.5);
  const stridePitchOsc =
    Math.sin(safeDist * 8.8 - 0.55) * (0.014 + runWeight * 0.022) * walkWeight * (1 - airFactor) * (1 - swimWeight * 0.65);
  const swimPitch = swimWeight * (0.045 + Math.sin(safeTime * 4.4) * 0.045);
  const sprayPitch = sprayWeight * 0.16;
  const flourishPitch =
    flourishWeight *
    (comboStep === 2 ? -0.19 * Math.sin(actP * Math.PI) : Math.sin((actP - 0.32) * Math.PI) * -0.14);
  const landPitch = 0.105 * landImpulse;
  const bodyPitch = normZero(runPitch + stridePitchOsc + airPitch + swimPitch + sprayPitch + flourishPitch + landPitch);

  const swimRoll = swimWeight * Math.sin(safeTime * 4.8) * 0.085;
  const flourishDir = comboStep === 1 ? -1 : 1;
  const flourishRoll = flourishWeight * Math.sin(actP * Math.PI * 2) * 0.22 * flourishDir;
  const limpRoll = hasInjuryLimp ? (-0.032 - Math.max(0, Math.sin(safeDist * 4.4 + 0.9)) * 0.038 * walkWeight) : 0;
  const strideRoll = Math.sin(safeDist * 4.4) * (0.028 + runWeight * 0.016) * walkWeight * (1 - airFactor);
  const bodyRoll = normZero(bankRoll + swimRoll + flourishRoll + strideRoll + limpRoll);

  // Asymmetric stance-vs-flight Center-of-Mass vertical heave + delayed pelvis pitch follow-through + horizon-stabilizing head roll
  const breath = Math.sin(safeTime * 2.15);
  const strideCycle2x = safeDist * 8.8;
  const stanceCompression = (Math.sin(strideCycle2x) * 0.5 + Math.sin(strideCycle2x * 2 - 0.8) * 0.18 + 0.34);
  const walkHeave =
    stanceCompression * (0.032 + runWeight * 0.028) * walkWeight * (1 - airFactor) * (1 - swimWeight * 0.55);
  const swimBob = swimWeight * (0.14 + Math.sin(safeTime * 4.6) * 0.055);
  const glideLift = glideWeight * 0.08;
  const comHeave = normZero(breath * 0.016 + walkHeave + swimBob + glideLift - landImpulse * 0.068);

  const pelvisPitchLag = normZero(
    -stridePitchOsc * 1.45 -
      Math.sin(safeDist * 8.8 - 1.35) * (0.016 + runWeight * 0.02) * walkWeight * (1 - airFactor) -
      landImpulse * 0.09 +
      airFactor * (safeVelY >= 0 ? -0.045 : 0.055)
  );
  const headRoll = normZero(
    -bankRoll * 0.58 - strideRoll * 0.48 + turnRate * 0.018 * (0.3 + walkWeight * 0.7)
  );

  // Metachronal dorsal spine wave + counter-phase torsion twist + lateral S-curve sway across 4 tergite segments
  const archDelta =
    airFactor * (safeVelY >= 0 ? -0.08 : 0.06 - glideWeight * 0.07) +
    landImpulse * 0.12 -
    sprayWeight * 0.08 +
    flourishWeight * 0.05;
  for (let segIdx = 0; segIdx < 4; segIdx++) {
    const segPhaseLag = segIdx * 0.78;
    const segBreath = Math.sin(safeTime * 2.15 - segIdx * 0.55) * (0.022 + (3 - segIdx) * 0.003);
    const strideWave =
      Math.sin(safeDist * 4.4 - segPhaseLag) *
      (0.048 + runWeight * 0.054) *
      walkWeight *
      (1 - airFactor);
    const swimWaveAmp = (0.095 + walkWeight * 0.055) * (0.65 + segIdx * 0.24);
    const swimWave =
      swimWeight * Math.sin(safeTime * 6.4 - segIdx * 1.05) * swimWaveAmp;
    const segArch = archDelta * (segIdx - 1.3) * 0.58 + pelvisPitchLag * (segIdx - 1.5) * 0.35;
    pose.dorsalWave[segIdx] = normZero(segBreath + strideWave + swimWave + segArch);

    // Counter-phase shoulder vs pelvis yaw torsion + turning spine bend
    const girdleCounter = segIdx < 2 ? 1.0 : -0.88;
    const strideTwist =
      Math.sin(safeDist * 4.4 - segIdx * 0.82) *
      (0.048 + runWeight * 0.042) *
      walkWeight *
      (1 - airFactor) *
      girdleCounter;
    const turnTwist = Math.max(-0.17, Math.min(0.17, turnRate * 0.028 * (1.5 - segIdx)));
    const swimTwist = swimWeight * Math.sin(safeTime * 6.0 - segIdx * 1.02) * (0.125 + segIdx * 0.025);
    const flourishTwist = flourishWeight * Math.sin(actP * Math.PI * 2 - segIdx * 0.5) * 0.16 * flourishDir;
    pose.dorsalTwist[segIdx] = normZero(strideTwist + turnTwist + swimTwist + flourishTwist);

    const lateralStride =
      Math.cos(safeDist * 4.4 - segIdx * 0.85) *
      (0.011 + runWeight * 0.01) *
      walkWeight *
      (1 - airFactor);
    const lateralTurnBend = Math.max(-0.028, Math.min(0.028, -turnRate * 0.0055 * (segIdx - 1.2)));
    const lateralSwim = swimWeight * Math.cos(safeTime * 6.0 - segIdx * 1.02) * (0.018 + segIdx * 0.005);
    pose.dorsalSway[segIdx] = normZero(lateralStride + lateralTurnBend + lateralSwim);
  }

  for (let i = 0; i < 8; i++) {
    const pairIdx = Math.floor(i / 2);
    const isLeft = i % 2 === 0;
    const sideSign = isLeft ? 1 : -1;
    const phase = safeDist * 4.4 + LEG_PAIR_OFFSETS[pairIdx] + (isLeft ? 0 : Math.PI);
    // Asymmetric stance-push vs rapid swing recovery curve
    const rawSwing = Math.sin(phase);
    const swing = rawSwing - 0.22 * Math.sin(phase * 2) * walkWeight;
    const cosPhase = Math.cos(phase);
    const lift = Math.max(0, cosPhase + 0.18 * Math.sin(phase * 2) * walkWeight);
    const stanceContact = Math.max(0, -cosPhase);

    const limpCompMul = hasInjuryLimp && (i === 0 || i === 4 || i === 3) ? 1.18 : 1.0;
    const amp = (0.34 + runWeight * 0.17) * walkWeight * limpCompMul;
    let hipSwing = swing * amp;
    let femurLift = lift * (0.29 + runWeight * 0.15) * walkWeight * limpCompMul - stanceContact * 0.055 * walkWeight - landImpulse * 0.22;
    let kneeBend =
      0.24 +
      lift * (0.44 + runWeight * 0.22) * walkWeight +
      stanceContact * Math.max(0, -rawSwing) * 0.14 * walkWeight +
      landImpulse * 0.36;
    // Plantarflexion push at end of stance + clean dorsiflexion on lift
    let anklePitch =
      -0.14 -
      lift * 0.27 * walkWeight +
      stanceContact * Math.max(0, -rawSwing) * 0.24 * walkWeight;
    let wristRoll = cosPhase * (0.15 + runWeight * 0.13) * walkWeight * sideSign;
    // Pre-contact claw splay right before footfall, firm clamp during stance push
    const preContactSpread = Math.max(0, Math.sin(phase + 0.65)) * lift;
    let clawSpread = 0.06 + (lift * 0.22 + preContactSpread * 0.14) * walkWeight - stanceContact * 0.06 * walkWeight - landImpulse * 0.1;
    let clawGrip = stanceContact * (0.28 + runWeight * 0.12) * walkWeight + landImpulse * 0.26;
    let clawCurlDistal = 0.14 + clawGrip * 0.9 - lift * 0.18 * walkWeight + landImpulse * 0.28;
    let fingerWave = Math.sin(safeTime * 2.6 + pairIdx * 0.9 + (isLeft ? 0 : 1.4)) * (0.08 + walkWeight * 0.14);

    // Rhythmic breaststroke power-vs-recovery & hydrofoil forelimb streamline
    if (swimWeight > 0.05) {
      const swimFreq = 5.4 + walkWeight * 3.8;
      const sPhase = safeTime * swimFreq - pairIdx * 0.92 + (isLeft ? 0 : 0.35);
      const rawStroke = Math.sin(sPhase);
      const stroke = rawStroke - 0.26 * Math.sin(sPhase * 2);
      const feather = Math.cos(sPhase);
      const powerDrive = Math.max(0, -rawStroke);
      const recoveryTuck = Math.max(0, rawStroke);
      const streamTuck = pairIdx >= 2 ? 0.14 : 0.04;
      const swHip = stroke * (0.46 + walkWeight * 0.2) - streamTuck;
      const swLift = 0.22 + Math.max(0, feather) * 0.38 - recoveryTuck * 0.18;
      const swKnee = 0.14 + recoveryTuck * 0.42 - powerDrive * 0.08;
      const swSpread = 0.18 + powerDrive * 0.34 - recoveryTuck * 0.14;
      const swWrist = feather * 0.38 * sideSign;
      hipSwing = hipSwing * (1 - swimWeight) + swHip * swimWeight;
      femurLift = femurLift * (1 - swimWeight) + swLift * swimWeight;
      kneeBend = kneeBend * (1 - swimWeight) + swKnee * swimWeight;
      anklePitch = anklePitch * (1 - swimWeight) + (-0.34 + recoveryTuck * 0.16) * swimWeight;
      wristRoll = wristRoll * (1 - swimWeight) + swWrist * swimWeight;
      clawSpread = clawSpread * (1 - swimWeight) + swSpread * swimWeight;
      clawCurlDistal = clawCurlDistal * (1 - swimWeight) + (0.06 + recoveryTuck * 0.34) * swimWeight;
      fingerWave = feather * 0.44 * swimWeight;
    }

    // Airborne paddling + cambered aerodynamic spread glide & bank aileron trim
    if (!isGrounded) {
      const paddle = Math.sin(safeTime * 9.5 + i * 0.9);
      const bankTrim = Math.max(-0.22, Math.min(0.22, turnRate * 0.045)) * sideSign;
      const landingFlare = glideWeight * Math.max(0, (-safeVelY - 0.8) * 0.09);
      const wingSpread = glideWeight * (pairIdx <= 1 ? 0.62 : -0.44) - landingFlare * (pairIdx === 0 ? -0.22 : 0.12);
      hipSwing = (paddle * 0.24 + (pairIdx - 1.5) * 0.06) * (1 - glideWeight * 0.74) + wingSpread;
      femurLift = 0.22 + paddle * 0.16 * (1 - glideWeight * 0.58) + glideWeight * (pairIdx <= 1 ? 0.52 + bankTrim : -0.1 + bankTrim * 0.5);
      kneeBend = (0.48 - Math.max(-0.2, Math.min(0.25, safeVelY * 0.03))) * (1 - glideWeight * 0.54) + landingFlare * 0.18;
      anklePitch = -0.25 - glideWeight * 0.22;
      wristRoll = (Math.cos(safeTime * 9.5 + i * 0.9) * 0.22 * (1 - glideWeight * 0.52) + glideWeight * (0.32 + bankTrim * 0.8)) * sideSign;
      clawSpread = 0.22 + Math.max(0, paddle) * 0.15 + glideWeight * 0.36;
      clawGrip = 0.12 * (1 - glideWeight);
      clawCurlDistal = 0.05 * (1 - glideWeight);
      fingerWave = Math.sin(safeTime * 5.5 + i) * 0.22;
    }

    // Front-pair moss/dew reaching, probing & finger manipulation near food or points of interest
    let foreProbe = 0;
    const isApproachingTarget = walkWeight < (params.nearFood ? 0.55 : 0.25);
    if (pairIdx === 0 && isApproachingTarget && isGrounded && gesture === 'none') {
      const curiosityScale = 1 - Math.max(0, (walkWeight - 0.15) / 0.45);
      const probeAmp = (params.nearFood ? 0.34 : params.nearInteractable ? 0.28 : 0.12) * Math.max(0.25, curiosityScale);
      const probeFreq = params.nearFood ? 4.4 : params.nearInteractable ? 3.8 : 1.7;
      foreProbe = Math.sin(safeTime * probeFreq + (isLeft ? 0 : 1.1)) * probeAmp;
      hipSwing += Math.max(0, foreProbe) * (params.nearFood ? 0.42 : 0.18);
      femurLift += Math.max(0, foreProbe) * 0.58;
      kneeBend += Math.max(0, -foreProbe) * 0.35;
      wristRoll += foreProbe * 0.72 * sideSign;
      clawSpread += Math.max(0, foreProbe) * 0.48;
      clawCurlDistal += (params.nearFood ? Math.max(0, -foreProbe) * 0.42 : 0);
      fingerWave =
        Math.sin(safeTime * (params.nearFood ? 6.4 : params.nearInteractable ? 5.6 : 2.8) + (isLeft ? 0 : 0.9)) *
        (params.nearFood ? 0.48 : params.nearInteractable ? 0.44 : 0.24) *
        Math.max(0.25, curiosityScale);
    }

    // Aimed Dew-Sonar Spray: raise forelimbs forward framing snout, brace hind legs firmly
    if (sprayWeight > 0.01) {
      if (pairIdx === 0) {
        hipSwing = hipSwing * (1 - sprayWeight) + 0.62 * sprayWeight;
        femurLift = femurLift * (1 - sprayWeight) + 0.58 * sprayWeight;
        kneeBend = kneeBend * (1 - sprayWeight) + 0.18 * sprayWeight;
        wristRoll = wristRoll * (1 - sprayWeight) + 0.38 * sprayWeight * sideSign;
        clawSpread = clawSpread * (1 - sprayWeight) + 0.44 * sprayWeight;
        clawCurlDistal = clawCurlDistal * (1 - sprayWeight) + 0.06 * sprayWeight;
      } else {
        hipSwing = hipSwing * (1 - sprayWeight) - 0.18 * sprayWeight;
        kneeBend = kneeBend * (1 - sprayWeight) + 0.45 * sprayWeight;
        clawGrip = clawGrip * (1 - sprayWeight) + 0.48 * sprayWeight;
        clawCurlDistal = clawCurlDistal * (1 - sprayWeight) + 0.52 * sprayWeight;
      }
    }

    // Precision Foreclaw & Stylet Fencing Combo: alternating left slash, right parry-rip, dual lunge
    if (flourishWeight > 0.01) {
      const slashArc = Math.sin((actP - 0.18) * Math.PI * 1.48);
      if (pairIdx === 0) {
        const dualLead =
          comboStep === 2
            ? slashArc * 0.92
            : comboStep === 1
              ? isLeft
                ? -slashArc * 0.58
                : slashArc
              : isLeft
                ? slashArc
                : -slashArc * 0.65;
        hipSwing = hipSwing * (1 - flourishWeight) + (0.52 + dualLead * 0.58) * flourishWeight;
        femurLift = femurLift * (1 - flourishWeight) + (0.48 + Math.abs(slashArc) * 0.38) * flourishWeight;
        kneeBend = kneeBend * (1 - flourishWeight) + 0.12 * flourishWeight;
        anklePitch = anklePitch * (1 - flourishWeight) - 0.4 * flourishWeight;
        wristRoll = wristRoll * (1 - flourishWeight) + slashArc * 0.52 * flourishWeight * sideSign * flourishDir;
        clawSpread = clawSpread * (1 - flourishWeight) + 0.42 * flourishWeight;
        clawCurlDistal = clawCurlDistal * (1 - flourishWeight) - 0.08 * flourishWeight;
        foreProbe = Math.max(foreProbe, flourishWeight);
      } else if (pairIdx === 1) {
        hipSwing = hipSwing * (1 - flourishWeight) + (isLeft ? -0.24 : 0.32) * flourishWeight * flourishDir;
        femurLift = femurLift * (1 - flourishWeight) + 0.24 * flourishWeight;
      } else {
        kneeBend = kneeBend * (1 - flourishWeight) + 0.42 * flourishWeight;
        clawGrip = clawGrip * (1 - flourishWeight) + 0.44 * flourishWeight;
        clawCurlDistal = clawCurlDistal * (1 - flourishWeight) + 0.48 * flourishWeight;
      }
    }

    const lf = pose.legFrames[i];
    lf.hipSwing = normZero(hipSwing);
    lf.femurLift = normZero(femurLift);
    lf.kneeBend = normZero(kneeBend);
    lf.anklePitch = normZero(anklePitch);
    lf.wristRoll = normZero(wristRoll);
    lf.clawSpread = normZero(clawSpread);
    lf.clawGrip = normZero(clawGrip);
    lf.foreProbe = normZero(foreProbe);
    lf.clawCurlDistal = normZero(clawCurlDistal);
    lf.fingerWave = normZero(fingerWave);
  }

  pose.walkWeight = walkWeight;
  pose.runWeight = runWeight;
  pose.swimWeight = swimWeight;
  pose.glideWeight = glideWeight;
  pose.sprayWeight = sprayWeight;
  pose.flourishWeight = flourishWeight;
  pose.bodyPitch = bodyPitch;
  pose.bodyRoll = bodyRoll;
  pose.comHeave = comHeave;
  pose.pelvisPitchLag = pelvisPitchLag;
  pose.headRoll = headRoll;
  return pose;
}

export interface TikhonFaceExpression {
  browPitch: number;
  browRoll: number;
  eyeYawLeft: number;
  eyeYawRight: number;
  eyePitch: number;
  blinkScale: number;
  cheekPuff: number;
  mouthOpen: number;
  styletExtend: number;
  snoutPitch: number;
  upperLipLift: number;
  lowerLipDrop: number;
  pupilDilation: number;
}

export function createTikhonFaceExpressionBuffer(): TikhonFaceExpression {
  return {
    browPitch: 0,
    browRoll: 0,
    eyeYawLeft: 0,
    eyeYawRight: 0,
    eyePitch: 0,
    blinkScale: 1,
    cheekPuff: 0,
    mouthOpen: 0,
    styletExtend: 0,
    snoutPitch: 0,
    upperLipLift: 0,
    lowerLipDrop: 0,
    pupilDilation: 1,
  };
}

export function computeTikhonFaceExpression(
  params: {
    time: number;
    speed: number;
    turnRate?: number;
    isSpeaking?: boolean;
    nearFood?: boolean;
    nearInteractable?: boolean;
    isLowMoisture?: boolean;
    isGustWarning?: boolean;
    isSwimming?: boolean;
    isTun: boolean;
    actionGesture?: ActionGesture;
    actionProgress?: number;
  },
  out?: TikhonFaceExpression
): TikhonFaceExpression {
  const res = out ?? createTikhonFaceExpressionBuffer();
  if (params.isTun) {
    res.browPitch = 0.18;
    res.browRoll = 0;
    res.eyeYawLeft = 0;
    res.eyeYawRight = 0;
    res.eyePitch = 0;
    res.blinkScale = 0.14;
    res.cheekPuff = 0;
    res.mouthOpen = 0;
    res.styletExtend = 0;
    res.snoutPitch = 0;
    res.upperLipLift = 0;
    res.lowerLipDrop = 0;
    res.pupilDilation = 0.72;
    return res;
  }

  const t = Number.isFinite(params.time) ? params.time : 0;
  const safeSpd = Number.isFinite(params.speed) ? Math.max(0, params.speed) : 0;
  const turn = Number.isFinite(params.turnRate) ? Math.max(-6, Math.min(6, params.turnRate ?? 0)) : 0;
  const isSpeaking = Boolean(params.isSpeaking);
  const nearFood = Boolean(params.nearFood);
  const nearInteractable = Boolean(params.nearInteractable);
  const stressed = Boolean(params.isLowMoisture || params.isGustWarning);
  const gesture: ActionGesture = params.actionGesture ?? 'none';
  const actP = Math.max(0, Math.min(1, params.actionProgress ?? 0));
  const actEnv = gesture !== 'none' ? Math.sin(actP * Math.PI) : 0;

  // Asymmetric biological blink (fast snap shut 32%, relaxed open 68%) + subtle calm double-blink
  const blinkRate = stressed ? 0.55 : 0.34;
  const blinkPhaseFull = t * blinkRate;
  const blinkCycle = ((blinkPhaseFull % 1) + 1) % 1;
  const blinkIdx = Math.floor(blinkPhaseFull);
  let rawBlink = 1;
  if (blinkCycle > 0.92) {
    const bp = (blinkCycle - 0.92) / 0.08;
    const wave = bp < 0.32 ? Math.sin((bp / 0.32) * (Math.PI * 0.5)) : Math.cos(((bp - 0.32) / 0.68) * (Math.PI * 0.5));
    rawBlink = Math.max(0.14, 1 - wave);
  } else if (!stressed && blinkIdx % 5 === 3 && blinkCycle > 0.05 && blinkCycle < 0.12) {
    const bp2 = (blinkCycle - 0.05) / 0.07;
    const wave2 = bp2 < 0.35 ? Math.sin((bp2 / 0.35) * (Math.PI * 0.5)) : Math.cos(((bp2 - 0.35) / 0.65) * (Math.PI * 0.5));
    rawBlink = Math.max(0.24, 1 - wave2 * 0.85);
  }
  const actionSquint = gesture === 'spray' ? 1 - actEnv * 0.24 : 1;
  const swimSquint = params.isSwimming ? 0.86 : 1;
  const blinkScale = Math.min(stressed ? Math.min(rawBlink, 0.74) : rawBlink, actionSquint, swimSquint);

  // Smooth ballistic micro-saccades (eased across initial 14% of step) + turn/curiosity gaze bias
  const saccadeRaw = t * 1.4;
  const saccadeStep = Math.floor(saccadeRaw);
  const saccadeFrac = saccadeRaw - saccadeStep;
  const saccadeBlend = saccadeFrac < 0.14 ? 1 - Math.pow(1 - saccadeFrac / 0.14, 3) : 1;
  const prevSaccadeYaw = Math.sin((saccadeStep - 1) * 12.9898) * 0.11;
  const nextSaccadeYaw = Math.sin(saccadeStep * 12.9898) * 0.11;
  const prevSaccadePitch = Math.cos((saccadeStep - 1) * 7.233) * 0.07;
  const nextSaccadePitch = Math.cos(saccadeStep * 7.233) * 0.07;
  const microSaccadeYaw = prevSaccadeYaw + (nextSaccadeYaw - prevSaccadeYaw) * saccadeBlend;
  const microSaccadePitch = prevSaccadePitch + (nextSaccadePitch - prevSaccadePitch) * saccadeBlend;
  const turnGaze = turn * 0.045;
  const curiosityPitch = nearInteractable || isSpeaking ? 0.08 : stressed ? -0.07 : 0;
  const eyeYawBase = Math.max(-0.28, Math.min(0.28, turnGaze + microSaccadeYaw * 0.65 * (1 - actEnv * 0.85)));
  const eyePitch = Math.max(-0.18, Math.min(0.18, microSaccadePitch * 0.5 + curiosityPitch + actEnv * 0.05));

  // Brow micromimics: focused in spray/flourish/sprint, furrowed in stress/gust, gently raised in curiosity/dialogue
  const sprintFocus = Math.max(0, Math.min(1, (safeSpd - 2.6) / 2.4)) * 0.055;
  const baseBrowPitch = stressed
    ? 0.16
    : isSpeaking || nearInteractable
      ? -0.11
      : -0.02 + Math.sin(t * 1.3) * 0.025 + sprintFocus;
  const actionBrow = gesture === 'flourish' ? 0.13 * actEnv : gesture === 'spray' ? 0.09 * actEnv : 0;
  const browPitch = baseBrowPitch + actionBrow;
  const browRoll =
    (stressed ? 0.09 : Math.sin(t * 0.9) * 0.03 + (nearInteractable ? 0.05 : 0)) +
    (gesture === 'flourish' ? actEnv * 0.12 : 0);

  // Buccal lip papillae & stylet articulation
  const breathe = 0.08 + Math.sin(t * 2.4) * 0.05;
  const speechCadence = 0.42 + 0.34 * Math.sin(t * 11.5) + 0.22 * Math.sin(t * 17.3 + 0.8);
  let mouthOpen = isSpeaking
    ? Math.max(0.15, Math.min(1, speechCadence))
    : nearFood
      ? 0.26 + Math.sin(t * 7.2) * 0.14
      : Math.max(0.02, breathe);
  if (gesture === 'spray') {
    mouthOpen = Math.max(mouthOpen, 0.72 * actEnv);
  }

  let styletExtend = nearFood
    ? 0.45 + Math.max(0, Math.sin(t * 8.0)) * 0.5
    : isSpeaking
      ? 0.18 + Math.max(0, Math.sin(t * 9.0)) * 0.22
      : 0.04;
  if (gesture === 'flourish') {
    styletExtend = Math.max(styletExtend, 0.95 * actEnv);
  } else if (gesture === 'spray') {
    styletExtend = Math.max(styletExtend, 0.55 * actEnv);
  }

  const cheekPuff =
    (isSpeaking
      ? 0.06 + Math.max(0, Math.sin(t * 6.0)) * 0.08
      : nearFood
        ? 0.07 + Math.sin(t * 5.0) * 0.04
        : Math.sin(t * 2.1) * 0.025) +
    (gesture === 'spray' ? 0.11 * actEnv : 0);

  const snoutPitch =
    (isSpeaking
      ? -0.06 + Math.sin(t * 5.2) * 0.045
      : nearFood
        ? 0.1
        : stressed
          ? 0.06
          : Math.sin(t * 1.6) * 0.02) -
    (gesture === 'spray' ? 0.12 * actEnv : 0);

  const upperLipLift = Math.max(
    0,
    Math.min(
      0.68,
      mouthOpen * 0.44 +
        (isSpeaking ? Math.sin(t * 13.7) * 0.09 + Math.cos(t * 21.1) * 0.04 : 0) +
        (gesture === 'flourish' ? actEnv * 0.15 : 0)
    )
  );
  const lowerLipDrop = Math.max(
    0,
    Math.min(0.88, mouthOpen * 0.6 + (gesture === 'spray' ? actEnv * 0.25 : 0))
  );
  const pupilDilation = Math.max(
    0.58,
    Math.min(
      1.28,
      (nearInteractable || isSpeaking ? 1.15 : stressed ? 0.8 : 0.96) +
        (gesture === 'spray' ? -0.22 * actEnv : gesture === 'flourish' ? 0.14 * actEnv : 0) +
        Math.sin(t * 0.8) * 0.04
    )
  );
  const convergenceBias = nearFood || isSpeaking ? 0.032 : 0.02;

  res.browPitch = normZero(browPitch);
  res.browRoll = normZero(browRoll);
  res.eyeYawLeft = normZero(eyeYawBase - convergenceBias);
  res.eyeYawRight = normZero(eyeYawBase + convergenceBias);
  res.eyePitch = normZero(eyePitch);
  res.blinkScale = blinkScale;
  res.cheekPuff = normZero(cheekPuff);
  res.mouthOpen = normZero(mouthOpen);
  res.styletExtend = normZero(styletExtend);
  res.snoutPitch = normZero(snoutPitch);
  res.upperLipLift = normZero(upperLipLift);
  res.lowerLipDrop = normZero(lowerLipDrop);
  res.pupilDilation = normZero(pupilDilation);
  return res;
}

export interface WaypointCandidate {
  id: string;
  kind: InteractableKind;
  x?: number;
  z?: number;
  position?: { x: number; z: number };
  collected?: boolean;
  npcKind?: string;
  puzzleTag?: string;
}

export function selectWaypointTarget(
  saveState: GameSaveState,
  interactables: WaypointCandidate[],
  exitPos: { x: number; z: number },
  playerPos: { x: number; z: number } = { x: 0, z: 0 },
  out?: { id: string; kind: InteractableKind; x: number; z: number }
): { id: string; kind: InteractableKind; x: number; z: number } | null {
  if (isChapterExitReady(saveState)) {
    for (let i = 0; i < interactables.length; i++) {
      const exitItem = interactables[i];
      if (exitItem.kind === 'exit') {
        const x = exitItem.position ? exitItem.position.x : (exitItem.x ?? 0);
        const z = exitItem.position ? exitItem.position.z : (exitItem.z ?? 0);
        const res = out ?? { id: '', kind: 'exit' as InteractableKind, x: 0, z: 0 };
        res.id = exitItem.id;
        res.kind = 'exit';
        res.x = x;
        res.z = z;
        return res;
      }
    }
    const res = out ?? { id: '', kind: 'exit' as InteractableKind, x: 0, z: 0 };
    res.id = 'exit';
    res.kind = 'exit';
    res.x = exitPos.x;
    res.z = exitPos.z;
    return res;
  }

  const p = saveState.puzzles;
  const ch = saveState.chapter;
  const px = Number.isFinite(playerPos.x) ? playerPos.x : 0;
  const pz = Number.isFinite(playerPos.z) ? playerPos.z : 0;

  let bestItem: WaypointCandidate | null = null;
  let bestX = 0;
  let bestZ = 0;
  let bestDistSq = Infinity;

  for (let i = 0; i < interactables.length; i++) {
    const it = interactables[i];
    if (it.collected) continue;
    let isPrimary = false;
    if (ch === 1) {
      if (!p.ch1BubbleTalked && it.kind === 'npc' && it.npcKind === 'bubble') isPrimary = true;
      else if (p.ch1ChannelsDug < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch1_channel') isPrimary = true;
      else if (!p.ch1RecipeFound && it.kind === 'puzzle' && it.puzzleTag === 'ch1_recipe') isPrimary = true;
    } else if (ch === 2) {
      if (p.ch2CapillaryFibers < 4 && it.kind === 'puzzle' && it.puzzleTag === 'ch2_fiber') isPrimary = true;
      else if (!p.ch2LucyGuided && it.kind === 'npc' && it.npcKind === 'lucy') isPrimary = true;
    } else if (ch === 3) {
      if (p.ch3DeliveriesDone < 5 && it.kind === 'puzzle' && it.puzzleTag === 'ch3_delivery') isPrimary = true;
      else if (p.ch3DaphniaCalmed < 4 && (it.puzzleTag === 'ch3_calm_daphnia' || it.npcKind === 'dunya')) isPrimary = true;
    } else if (ch === 4) {
      if (!p.ch4FleasDiplomacy && it.kind === 'npc' && it.npcKind === 'fleas') isPrimary = true;
      else if (p.ch4ScentMarksPlaced < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch4_scent') isPrimary = true;
      else if (p.ch4BathChoice === 'none' && it.kind === 'npc' && it.npcKind === 'gosha') isPrimary = true;
    } else if (ch === 5) {
      if (!p.ch5CondenserTrapBuilt && it.kind === 'puzzle' && it.puzzleTag === 'ch5_trap') isPrimary = true;
      else if (!p.ch5PatienceDone && it.kind === 'npc' && it.npcKind === 'semyon') isPrimary = true;
      else if (p.ch5GoshaStoriesTold < 2 && it.kind === 'npc' && it.npcKind === 'gosha') isPrimary = true;
    } else if (ch === 6) {
      if (!p.ch6PipeReached && it.kind === 'puzzle' && it.puzzleTag === 'ch6_pipe') isPrimary = true;
      else if (!p.ch6CapillaryLadderBuilt && it.kind === 'puzzle' && it.puzzleTag === 'ch6_ladder') isPrimary = true;
      else if (!p.ch6ClogCleared && it.kind === 'puzzle' && it.puzzleTag === 'ch6_clog') isPrimary = true;
      else if (!p.ch6ElderAwakened && it.kind === 'npc' && it.npcKind === 'elder') isPrimary = true;
    } else if (ch === 7) {
      if (!p.ch7BubbleLantern && it.kind === 'npc' && it.npcKind === 'bubble') isPrimary = true;
      else if (p.ch7RootStreams < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch7_stream') isPrimary = true;
      else if (!p.ch7SoilNote && it.kind === 'puzzle' && it.puzzleTag === 'ch7_soil') isPrimary = true;
    } else if (ch === 8) {
      if (p.ch8SporeNodes < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch8_spore') isPrimary = true;
      else if (!p.ch8WormBridge && it.kind === 'puzzle' && it.puzzleTag === 'ch8_worm') isPrimary = true;
    } else if (ch === 9) {
      if (p.ch9Vanes < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch9_vane') isPrimary = true;
      else if (!p.ch9RoofMap && it.kind === 'npc' && it.npcKind === 'gosha') isPrimary = true;
    } else if (ch === 10) {
      if (p.ch10Prisms < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch10_prism') isPrimary = true;
      else if (!p.ch10StarBridge && it.kind === 'puzzle' && it.puzzleTag === 'ch10_bridge') isPrimary = true;
      else if (!p.ch10ScoutMet && it.kind === 'npc' && it.npcKind === 'sushen') isPrimary = true;
    } else if (ch === 11) {
      if (p.ch11LeafDams < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch11_dam') isPrimary = true;
      else if (!p.ch11PollenFound && it.kind === 'puzzle' && it.puzzleTag === 'ch11_pollen') isPrimary = true;
    } else if (ch === 12) {
      if (p.ch12IceLenses < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch12_lens') isPrimary = true;
      else if (!p.ch12ElderSpring && it.kind === 'npc' && it.npcKind === 'elder') isPrimary = true;
    } else if (ch === 13) {
      if (p.ch13SiphonValves < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch13_siphon') isPrimary = true;
      else if (p.ch13StoveNotes < 2 && it.kind === 'puzzle' && it.puzzleTag === 'ch13_note') isPrimary = true;
    } else {
      if (p.ch14SunBeacons < 3 && it.kind === 'puzzle' && it.puzzleTag === 'ch14_beacon') isPrimary = true;
      else if (!p.ch14ChaoticPhase && it.kind === 'puzzle' && it.puzzleTag === 'ch14_phase') isPrimary = true;
      else if (!p.ch14ColonyAwakened && it.kind === 'npc' && it.npcKind === 'sushen') isPrimary = true;
    }
    if (!isPrimary) continue;

    const cx = it.position ? it.position.x : (it.x ?? 0);
    const cz = it.position ? it.position.z : (it.z ?? 0);
    const dx = cx - px;
    const dz = cz - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestItem = it;
      bestX = cx;
      bestZ = cz;
    }
  }

  if (!bestItem) return null;
  const res = out ?? { id: '', kind: bestItem.kind, x: 0, z: 0 };
  res.id = bestItem.id;
  res.kind = bestItem.kind;
  res.x = bestX;
  res.z = bestZ;
  return res;
}

export function computeWaypointTrailNode(
  px: number,
  pz: number,
  tx: number,
  tz: number,
  index: number,
  count: number,
  time: number,
  out?: { x: number; z: number; lift: number; scale: number }
): { x: number; z: number; lift: number; scale: number } {
  const res = out ?? { x: 0, z: 0, lift: 0, scale: 0 };
  const safeCount = Math.max(1, count);
  const dx = tx - px;
  const dz = tz - pz;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist < 0.001) {
    res.x = px;
    res.z = pz;
    res.lift = 0.25;
    res.scale = 0;
    return res;
  }
  const dirX = dx / dist;
  const dirZ = dz / dist;
  const perpX = -dirZ;
  const perpZ = dirX;

  // Cap guide ribbon span to ~12.5 units ahead so trail smoothly leads out into the world
  const span = Math.min(dist * 0.88, 12.5);
  const u = (index + 0.8) / (safeCount + 0.6);
  const flowPhase = ((u - time * 0.22) % 1 + 1) % 1;
  const meander = Math.sin(u * Math.PI * 2.2 + time * 1.4) * Math.min(0.85, span * 0.08);
  const forwardDist = 1.15 + u * Math.max(0.5, span - 1.15);

  const fadeEnds = Math.sin(u * Math.PI);
  const pulse = 0.65 + 0.35 * Math.sin(flowPhase * Math.PI * 2);
  const distFade = dist < 3.4 ? Math.max(0, (dist - 1.4) / 2.0) : 1;

  res.x = px + dirX * forwardDist + perpX * meander;
  res.z = pz + dirZ * forwardDist + perpZ * meander;
  res.lift = 0.24 + Math.sin(u * Math.PI + time * 2.1 + index * 0.4) * 0.1;
  res.scale = Math.max(0, fadeEnds * pulse * distFade);
  return res;
}

// ============================================================================
// SUSYA ("THE DRIED GUEST") + CHAOTIC ERA + THREE-DROP PUZZLE
// ============================================================================

export const SUSYA_SILL_POS = { x: 12.5, z: -16.5 };

/**
 * Chaotic Era on the sunlit sill: the sun (window + kitchen lamp + kettle blinks)
 * rises an unpredictable number of times. Trisolaran nightmare, tardigrade weather.
 * Deterministic: same gameTime -> same era schedule.
 */
export interface ChaoticEraCycleResult {
  eraActive: boolean;
  sunRisesSoFar: number;
  nextRiseIn: number;
}

export function evaluateChaoticEraCycle(
  gameTime: number,
  out?: ChaoticEraCycleResult
): ChaoticEraCycleResult {
  const res = out ?? { eraActive: false, sunRisesSoFar: 0, nextRiseIn: 0 };
  const safeT = Math.max(0, gameTime);
  const eraWindow = 240; // one era = 4 real-time minutes
  const eraIndex = Math.floor(safeT / eraWindow);
  const isOddEra = eraIndex % 2 === 1;
  const tInEra = safeT % eraWindow;
  const riseCount =
    1 + (Math.floor(Math.abs(Math.sin(eraIndex * 12.9898) * 43758.5453)) % 4);
  const riseEvery = eraWindow / riseCount;
  const sunRisesSoFar = Math.min(riseCount, Math.floor(tInEra / riseEvery) + 1);
  res.eraActive = isOddEra;
  res.sunRisesSoFar = isOddEra ? sunRisesSoFar : 0;
  res.nextRiseIn = riseEvery - (tInEra % riseEvery);
  return res;
}

/**
 * Survival credit: Tikhon must stay in Tun within 3.5 units of Susya
 * while an era is active. Three such eras complete Act I.
 */
export function recordChaoticEraSurvived(
  state: GameSaveState,
  opts: { eraActive: boolean; isTun: boolean; distanceToSusya: number }
): GameSaveState {
  if (!opts.eraActive || !opts.isTun || opts.distanceToSusya > 3.5) return state;
  const already = state.puzzles.ch5ChaoticErasSurvived ?? 0;
  if (already >= 3) return state;
  return {
    ...state,
    puzzles: {
      ...state.puzzles,
      ch5ChaoticErasSurvived: Math.min(3, already + 1),
    },
  };
}

export interface DropPlacement {
  x: number;
  z: number;
}

export type SusyaDropFeedback =
  | 'susya_fb_needMore'
  | 'susya_fb_tooClose'
  | 'susya_fb_tooFar'
  | 'susya_fb_asymmetric'
  | 'susya_fb_done';

const TWO_PI = Math.PI * 2;
const TARGET_THREE_DROP_GAP = TWO_PI / 3;

export function evaluateThreeDropLayout(
  drops: DropPlacement[],
  bundle: DropPlacement
): { feedback: SusyaDropFeedback; anglesOk: boolean } {
  if (drops.length < 3) return { feedback: 'susya_fb_needMore', anglesOk: false };

  let minR = Infinity;
  let maxR = -Infinity;
  for (let i = 0; i < drops.length; i++) {
    const dx = drops[i].x - bundle.x;
    const dz = drops[i].z - bundle.z;
    const r = Math.sqrt(dx * dx + dz * dz);
    if (!Number.isFinite(r)) return { feedback: 'susya_fb_tooFar', anglesOk: false };
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
  }
  if (minR < 1.2) return { feedback: 'susya_fb_tooClose', anglesOk: false };
  if (maxR > 3.4) return { feedback: 'susya_fb_tooFar', anglesOk: false };

  if (drops.length === 3) {
    let a0 = Math.atan2(drops[0].z - bundle.z, drops[0].x - bundle.x);
    let a1 = Math.atan2(drops[1].z - bundle.z, drops[1].x - bundle.x);
    let a2 = Math.atan2(drops[2].z - bundle.z, drops[2].x - bundle.x);
    if (a0 > a1) {
      const tmp = a0;
      a0 = a1;
      a1 = tmp;
    }
    if (a1 > a2) {
      const tmp = a1;
      a1 = a2;
      a2 = tmp;
    }
    if (a0 > a1) {
      const tmp = a0;
      a0 = a1;
      a1 = tmp;
    }
    const g0 = (a1 - a0 + TWO_PI) % TWO_PI;
    const g1 = (a2 - a1 + TWO_PI) % TWO_PI;
    const g2 = (a0 - a2 + TWO_PI) % TWO_PI;
    const anglesOk =
      Math.abs(g0 - TARGET_THREE_DROP_GAP) < 0.49 &&
      Math.abs(g1 - TARGET_THREE_DROP_GAP) < 0.49 &&
      Math.abs(g2 - TARGET_THREE_DROP_GAP) < 0.49;
    return anglesOk
      ? { feedback: 'susya_fb_done', anglesOk: true }
      : { feedback: 'susya_fb_asymmetric', anglesOk: false };
  }

  const angles = drops
    .map((d) => Math.atan2(d.z - bundle.z, d.x - bundle.x))
    .sort((a, b) => a - b);
  let anglesOk = true;
  for (let i = 0; i < angles.length; i++) {
    const next = angles[(i + 1) % angles.length];
    const gap = (next - angles[i] + TWO_PI) % TWO_PI;
    if (Math.abs(gap - TARGET_THREE_DROP_GAP) >= 0.49) {
      anglesOk = false;
      break;
    }
  }
  if (!anglesOk) return { feedback: 'susya_fb_asymmetric', anglesOk: false };

  return { feedback: 'susya_fb_done', anglesOk: true };
}

// ============================================================================
// VIBE RETENTION MECHANICS: BAROMETER, WHISPERS, QUIET HOUR, PERSONAL DEN
// ============================================================================

interface WeatherForecast {
  front: WeatherFront;
  drainFactor: number;
  musicMood: string;
  hudBadgeKey: 'weather_rain' | 'weather_dew' | 'weather_heat' | 'weather_fog';
}

const FRONT_KEYS: readonly WeatherFront[] = ['rain', 'dew', 'heat', 'fog'];

const FRONT_WEIGHTS: Record<ChapterId, Record<WeatherFront, number>> = {
  1: { rain: 3, dew: 4, heat: 1, fog: 2 },
  2: { rain: 4, dew: 2, heat: 1, fog: 3 },
  3: { rain: 2, dew: 3, heat: 2, fog: 3 },
  4: { rain: 1, dew: 2, heat: 3, fog: 2 },
  5: { rain: 1, dew: 1, heat: 4, fog: 1 },
  6: { rain: 2, dew: 4, heat: 1, fog: 3 },
  7: { rain: 1, dew: 4, heat: 1, fog: 4 },
  8: { rain: 1, dew: 3, heat: 1, fog: 5 },
  9: { rain: 2, dew: 2, heat: 3, fog: 2 },
  10: { rain: 1, dew: 3, heat: 2, fog: 3 },
  11: { rain: 2, dew: 1, heat: 4, fog: 2 },
  12: { rain: 1, dew: 3, heat: 1, fog: 4 },
  13: { rain: 1, dew: 2, heat: 4, fog: 1 },
  14: { rain: 2, dew: 3, heat: 3, fog: 2 },
};

const FRONT_EFFECTS: Record<WeatherFront, Omit<WeatherForecast, 'front'>> = {
  rain: { drainFactor: 0.7, musicMood: 'rain', hudBadgeKey: 'weather_rain' },
  dew: { drainFactor: 0.85, musicMood: 'dew', hudBadgeKey: 'weather_dew' },
  heat: { drainFactor: 1.35, musicMood: 'heat', hudBadgeKey: 'weather_heat' },
  fog: { drainFactor: 1.0, musicMood: 'fog', hudBadgeKey: 'weather_fog' },
};

/** Deterministic daily weather front per biome/dayCount. */
export function evaluateWeatherFront(dayCount: number, chapter: ChapterId): WeatherForecast {
  const h = Math.abs(Math.sin(dayCount * 78.233 + chapter * 12.9898) * 43758.5453) % 1;
  const weights = FRONT_WEIGHTS[chapter];
  const total = weights.rain + weights.dew + weights.heat + weights.fog;
  let acc = h * total;
  let front: WeatherFront = 'dew';
  for (let i = 0; i < FRONT_KEYS.length; i++) {
    const key = FRONT_KEYS[i];
    acc -= weights[key];
    if (acc <= 0) {
      front = key;
      break;
    }
  }
  return { front, ...FRONT_EFFECTS[front] };
}

export function recordWeatherFrontSeen(
  state: GameSaveState,
  front: WeatherFront
): GameSaveState {
  const seen = state.puzzles.weatherFrontsSeen ?? [];
  if (seen.includes(front)) return state;
  return {
    ...state,
    puzzles: {
      ...state.puzzles,
      weatherFrontsSeen: [...seen, front],
    },
  };
}

export interface AmbientWhisper {
  id: string;
  npc: NpcKind;
  minChapter?: ChapterId;
  flag?: 'ngPlusUnlocked' | 'relicsHalf' | 'susyaDone';
  text: LocalizedText;
}

export const AMBIENT_WHISPERS: AmbientWhisper[] = [
  {
    id: 'aw_bubble_1',
    npc: 'bubble',
    text: {
      en: 'Bubble counts droplets aloud: “...forty-one, forty-two. The moss is rich today, VERY rich.”',
      ru: 'Пузырь считает капли вслух: «...сорок одна, сорок две. Мох сегодня богатый, ОЧЕНЬ богатый».',
    },
  },
  {
    id: 'aw_umo_1',
    npc: 'umo',
    minChapter: 3,
    text: {
      en: 'Snail Umo yawns: “I started a new groove today. It is three grains ahead of the old one.”',
      ru: 'Улитка Умо зевает: «Сегодня начала новую борозду. Она на три песчинки впереди старой».',
    },
  },
  {
    id: 'aw_dunya_1',
    npc: 'dunya',
    text: {
      en: 'Dunya whispers: “The noon came... and quietly left. Nobody exploded. I don’t know what to feel.”',
      ru: 'Дуня шепчет: «Полдень пришёл... и тихо ушёл. Никто не взорвался. Я не знаю, что чувствовать».',
    },
  },
  {
    id: 'aw_semyon_1',
    npc: 'semyon',
    minChapter: 5,
    text: {
      en: 'Semyon murmurs: “The compressor skipped a beat today. Even giants have bad days.”',
      ru: 'Семён бормочет: «Компрессор сбился сегодня. Даже у великанов бывают плохие дни».',
    },
  },
  {
    id: 'aw_susya_1',
    npc: 'sushen',
    flag: 'susyaDone',
    text: {
      en: 'Susya checks the sky for the ninth time: “Still one sun. Still suspicious.”',
      ru: 'Суся девятый раз проверяет небо: «Всё ещё одно солнце. Всё ещё подозрительно».',
    },
  },
  {
    id: 'aw_susya_2',
    npc: 'sushen',
    flag: 'susyaDone',
    text: {
      en: 'Susya holds his annals: “Entry: day N. Barrel. All well. Terse, but capacious.”',
      ru: 'Суся держит анналы: «Запись: день N. Бочка. Всё хорошо. Коротко, но ёмко».',
    },
  },
  {
    id: 'aw_susya_3',
    npc: 'sushen',
    flag: 'susyaDone',
    text: {
      en: 'Susya whispers: “If your sun ever rises three times... what then?” Tikhon: “Then we curl into one more barrel.”',
      ru: 'Суся шепчет: «Слушай... а если твоё солнце однажды взойдёт трижды?» — «Тогда будет на одну бочку больше».',
    },
  },
  {
    id: 'aw_susya_4',
    npc: 'sushen',
    flag: 'susyaDone',
    text: {
      en: 'Susya grumbles: “My orchestra permit was denied. Local daphnia demand noon.”',
      ru: 'Суся ворчит: «Мою заявку на оркестр отклонили. Местный дафнийный оркестр требует полдень».',
    },
  },
  {
    id: 'aw_susya_5',
    npc: 'sushen',
    flag: 'susyaDone',
    text: {
      en: 'Susya frets: “Your puddle has been stable for five hundred days. I am still terrified. Is it curable?”',
      ru: 'Суся волнуется: «Твоя лужа стабильна уже пятьсот дней. Мне всё ещё страшно. Это лечится?»',
    },
  },
  {
    id: 'aw_susya_6',
    npc: 'sushen',
    flag: 'susyaDone',
    text: {
      en: 'Susya mutters: “If you ever spot a catalog titled Useful Fibers... please hide it.”',
      ru: 'Суся бормочет: «Если увидишь каталог „Полезные волокна“ — убери. Пожалуйста».',
    },
  },
  {
    id: 'aw_elder_1',
    npc: 'elder',
    minChapter: 6,
    text: {
      en: 'Elder Tikhon breathes slowly: “Rain, mist, drought — the greenhouse tastes all of them the same. Slowly.”',
      ru: 'Старейшина Тихон дышит медленно: «Дождь, туман, сушь — оранжерея пробует их одинаково. Не спеша».',
    },
  },
  {
    id: 'aw_bubble_ng',
    npc: 'bubble',
    flag: 'ngPlusUnlocked',
    text: {
      en: 'Bubble squints: “Have we met before? You look like someone who has heard the Flood story twice.”',
      ru: 'Пузырь щурится: «Мы не встречались? Ты выглядишь так, будто уже слушала историю о Потопе. Дважды».',
    },
  },
  {
    id: 'aw_gosha_1',
    npc: 'gosha',
    minChapter: 4,
    text: {
      en: 'Gosha taps a crumb: “Fell from a toast at dawn. Upstairs, someone is having a good morning.”',
      ru: 'Гоша постукивает по крошке: «Упала с тоста на рассвете. Наверху у кого-то хорошее утро».',
    },
  },
  {
    id: 'aw_fleas_1',
    npc: 'fleas',
    minChapter: 4,
    text: {
      en: 'A flea polishes a claw: “Treaty day. Polite leg-petting at noon, as the elders agreed.”',
      ru: 'Блоха полирует коготок: «Сегодня день договора. Вежливое поглаживание лапок в полдень, как договорились старики».',
    },
  },
  {
    id: 'aw_bubble_root',
    npc: 'bubble',
    minChapter: 7,
    text: {
      en: 'Bubble listens to a clay root: “Hear that low hum? That is mycelium sending telegrams under our paws.”',
      ru: 'Пузырь прикладывает ухо к корню: «Слышишь гул? Это мицелий перестукивается под нашими лапками».',
    },
  },
  {
    id: 'aw_umo_roof',
    npc: 'umo',
    minChapter: 10,
    text: {
      en: 'Umo gazes through the dome glass: “A snail on a glass ridge carries her own horizon.”',
      ru: 'Умо смотрит сквозь купольное стекло: «Улитка на коньке крыши сама носит свой горизонт».',
    },
  },
  {
    id: 'aw_elder_spring',
    npc: 'elder',
    minChapter: 12,
    text: {
      en: 'Elder Tikhon chuckles by the thaw pool: “Every frost melts on schedule when someone remembers where the sun lives.”',
      ru: 'Старейшина Тихон улыбается у проталины: «Любой мороз тает в срок, если кто-то помнит, где живёт солнце».',
    },
  },
  {
    id: 'aw_sushen_sill',
    npc: 'sushen',
    minChapter: 14,
    text: {
      en: 'Susya adjusts his tiny brass lens: “Three kettle glints... and zero panic! Write that in the chronicle!”',
      ru: 'Суся поправляет латунную линзочку: «Три отблеска чайника... и ноль паники! Запиши это в хроники!»',
    },
  },
];

const DEN_VISITOR_POOL: readonly NpcKind[] = ['bubble', 'umo', 'dunya', 'gosha', 'semyon', 'sushen'];

/** Deterministic whisper selector filtered by chapter & progression flags (zero-GC two-pass). */
export function selectAmbientWhisper(
  state: GameSaveState,
  npc: NpcKind,
  dayCount: number
): AmbientWhisper | null {
  const relicsHalf = state.collectedRelicIds.length >= 3;
  let matchCount = 0;
  for (let i = 0; i < AMBIENT_WHISPERS.length; i++) {
    const w = AMBIENT_WHISPERS[i];
    if (w.npc !== npc || (w.minChapter ?? 1) > state.chapter) continue;
    if (
      w.flag === 'ngPlusUnlocked' && !state.ngPlusUnlocked ||
      w.flag === 'relicsHalf' && !relicsHalf ||
      w.flag === 'susyaDone' && state.puzzles.ch5SusyaRehydrated !== true
    ) {
      continue;
    }
    matchCount++;
  }
  if (matchCount === 0) return null;
  const safeDay = Number.isFinite(dayCount) ? dayCount : 1;
  const targetIdx = Math.floor(
    Math.abs(Math.sin(safeDay * 91.7 + npc.length) * 43758.5453) % matchCount
  );
  let seen = 0;
  for (let i = 0; i < AMBIENT_WHISPERS.length; i++) {
    const w = AMBIENT_WHISPERS[i];
    if (w.npc !== npc || (w.minChapter ?? 1) > state.chapter) continue;
    if (
      w.flag === 'ngPlusUnlocked' && !state.ngPlusUnlocked ||
      w.flag === 'relicsHalf' && !relicsHalf ||
      w.flag === 'susyaDone' && state.puzzles.ch5SusyaRehydrated !== true
    ) {
      continue;
    }
    if (seen === targetIdx) return w;
    seen++;
  }
  return null;
}

export interface QuietHourResult {
  progress: number;
  completed: boolean;
  nextState: GameSaveState;
}

const QUIET_HOUR_SECONDS = 60;

export function updateQuietHour(
  state: GameSaveState,
  dtSeconds: number,
  opts: { isTun: boolean; movedDistance: number; totalSecondsStill: number },
  out?: QuietHourResult
): QuietHourResult {
  const safeStill = Number.isFinite(opts.totalSecondsStill) ? Math.max(0, opts.totalSecondsStill) : 0;
  const safeDt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
  const safeMoved = Number.isFinite(opts.movedDistance) ? Math.max(0, opts.movedDistance) : Infinity;
  let still = safeStill;
  if (opts.isTun && safeMoved < 0.05) {
    still += safeDt;
  } else {
    still = 0;
  }
  const progress = Math.max(0, Math.min(1, still / QUIET_HOUR_SECONDS));
  const alreadyToday = (state.puzzles.quietHourLastDay ?? -1) === state.dayCount;
  const res = out ?? { progress: 0, completed: false, nextState: state };
  res.progress = progress;

  if (progress >= 1 && !alreadyToday) {
    const newEntry: DiaryEntry = {
      id: `entry_quiet_${state.dayCount}`,
      day: state.dayCount,
      chapter: state.chapter,
      titleKey: 'diary_quiet_hour',
      textKey: 'diary_quiet_hour',
      timestamp: Date.now(),
    };
    res.completed = true;
    res.nextState = {
      ...state,
      moisture: Math.min(100, state.moisture + 15),
      puzzles: { ...state.puzzles, quietHourLastDay: state.dayCount },
      diary: [newEntry, ...state.diary],
    };
    return res;
  }
  res.completed = false;
  res.nextState = state;
  return res;
}

export function scheduleDenVisitor(dayCount: number, npcUnlocked: readonly NpcKind[]): NpcKind {
  const safePool: readonly NpcKind[] = npcUnlocked.length > 0 ? npcUnlocked : ['bubble'];
  const safeDay = Number.isFinite(dayCount) ? dayCount : 1;
  const idx = Math.floor(
    Math.abs(Math.sin(safeDay * 26.54) * 43758.5453) % safePool.length
  );
  return safePool[idx];
}

export function computeDenCozinessScore(state: GameSaveState): number {
  const decor = (state.denDecorIds?.length ?? 0) * 12;
  const relicBonus = (state.collectedRelicIds?.length ?? 0) * 5;
  const streak = Math.min(state.denStreak ?? 0, 7) * 3;
  return decor + relicBonus + streak;
}

export type DenCozinessLevel = 'dry_leaf' | 'warm_crevice' | 'moss_manor';

export function denCozinessLevel(score: number): DenCozinessLevel {
  if (score >= 120) return 'moss_manor';
  if (score >= 60) return 'warm_crevice';
  return 'dry_leaf';
}

export interface MorningDewResult {
  dew: number;
  dust: number;
  visitor: NpcKind | null;
  nextState: GameSaveState;
}

export function collectMorningDew(state: GameSaveState, dayCount: number): MorningDewResult {
  const safeDay = Number.isFinite(dayCount) ? Math.floor(dayCount) : state.dayCount;
  if (state.denLastVisitDay === safeDay) {
    return { dew: 0, dust: 0, visitor: null, nextState: state };
  }
  const activeBiome = state.denBiome ?? state.chapter;
  const level = denCozinessLevel(computeDenCozinessScore(state));
  const levelTier = level === 'moss_manor' ? 3 : level === 'warm_crevice' ? 2 : 1;
  const dew = 12 + levelTier * 3;
  const dust = 1 + (levelTier - 1);
  const visitor = scheduleDenVisitor(safeDay, DEN_VISITOR_POOL);
  return {
    dew,
    dust,
    visitor,
    nextState: {
      ...state,
      denBiome: activeBiome,
      moisture: Math.min(100, state.moisture + dew),
      dustCount: state.dustCount + dust,
      denStreak: state.denLastVisitDay === safeDay - 1 ? state.denStreak + 1 : 1,
      denLastVisitDay: safeDay,
    },
  };
}

// ============================================================================
// GUIDE MODE ("ПРОВОДНИК"): OBJECTIVE CHECKLIST, WORLD MARKER & EDGE ARROW
// ============================================================================

export interface ObjectiveChecklistItem {
  id: string;
  labelKey: string;
  done: boolean;
  current: number;
  total: number;
  kind: 'npc' | 'puzzle' | 'exit';
}

export function buildObjectiveChecklist(state: GameSaveState): ObjectiveChecklistItem[] {
  const p = state.puzzles;
  const exitReady = isChapterExitReady(state);
  const exitLabel =
    state.chapter === 6
      ? 'obj_exit_greenhouse'
      : state.chapter === 7 || state.chapter === 8
        ? 'obj_exit_cavern'
        : state.chapter === 9 || state.chapter === 10
          ? 'obj_exit_roof'
          : state.chapter === 11 || state.chapter === 12
            ? 'obj_exit_seasons'
            : state.chapter === 13 || state.chapter === 14
              ? 'obj_exit_kitchen'
              : 'obj_exit_sanctuary';

  switch (state.chapter) {
    case 1:
      return [
        {
          id: 'ch1_bubble',
          labelKey: 'obj_ch1_bubble',
          done: Boolean(p.ch1BubbleTalked),
          current: p.ch1BubbleTalked ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'ch1_channels',
          labelKey: 'obj_ch1_channels',
          done: p.ch1ChannelsDug >= 3,
          current: Math.min(3, p.ch1ChannelsDug),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch1_recipe',
          labelKey: 'obj_ch1_recipe',
          done: Boolean(p.ch1RecipeFound),
          current: p.ch1RecipeFound ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 2:
      return [
        {
          id: 'ch2_fibers',
          labelKey: 'obj_ch2_fibers',
          done: p.ch2CapillaryFibers >= 3,
          current: Math.min(3, p.ch2CapillaryFibers),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch2_lucy',
          labelKey: 'obj_ch2_lucy',
          done: Boolean(p.ch2LucyGuided),
          current: p.ch2LucyGuided ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 3:
      return [
        {
          id: 'ch3_deliveries',
          labelKey: 'obj_ch3_deliveries',
          done: p.ch3DeliveriesDone >= 3,
          current: Math.min(3, p.ch3DeliveriesDone),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch3_daphnia',
          labelKey: 'obj_ch3_daphnia',
          done: p.ch3DaphniaCalmed >= 2,
          current: Math.min(2, p.ch3DaphniaCalmed),
          total: 2,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 4:
      return [
        {
          id: 'ch4_fleas',
          labelKey: 'obj_ch4_fleas',
          done: Boolean(p.ch4FleasDiplomacy),
          current: p.ch4FleasDiplomacy ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'ch4_scent',
          labelKey: 'obj_ch4_scent',
          done: p.ch4ScentMarksPlaced >= 3,
          current: Math.min(3, p.ch4ScentMarksPlaced),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch4_bath',
          labelKey: 'obj_ch4_bath',
          done: p.ch4BathChoice !== 'none',
          current: p.ch4BathChoice !== 'none' ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 5:
      return [
        {
          id: 'ch5_trap',
          labelKey: 'obj_ch5_trap',
          done: Boolean(p.ch5CondenserTrapBuilt),
          current: p.ch5CondenserTrapBuilt ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'ch5_patience',
          labelKey: 'obj_ch5_patience',
          done: Boolean(p.ch5PatienceDone),
          current: p.ch5PatienceDone ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'ch5_gosha',
          labelKey: 'obj_ch5_gosha',
          done: p.ch5GoshaStoriesTold >= 2,
          current: Math.min(2, p.ch5GoshaStoriesTold),
          total: 2,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 6:
      return [
        {
          id: 'ch6_pipe',
          labelKey: 'obj_ch6_pipe',
          done: Boolean(p.ch6PipeReached),
          current: p.ch6PipeReached ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'ch6_ladder',
          labelKey: 'obj_ch6_ladder',
          done: Boolean(p.ch6CapillaryLadderBuilt),
          current: p.ch6CapillaryLadderBuilt ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'ch6_clog',
          labelKey: 'obj_ch6_clog',
          done: Boolean(p.ch6ClogCleared),
          current: p.ch6ClogCleared ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'ch6_elder',
          labelKey: 'obj_ch6_elder',
          done: Boolean(p.ch6ElderAwakened),
          current: p.ch6ElderAwakened ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 7:
      return [
        {
          id: 'ch7_bubble',
          labelKey: 'obj_ch7_bubble',
          done: Boolean(p.ch7BubbleLantern),
          current: p.ch7BubbleLantern ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'ch7_streams',
          labelKey: 'obj_ch7_streams',
          done: p.ch7RootStreams >= 3,
          current: Math.min(3, p.ch7RootStreams),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch7_soil',
          labelKey: 'obj_ch7_soil',
          done: Boolean(p.ch7SoilNote),
          current: p.ch7SoilNote ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 8:
      return [
        {
          id: 'ch8_spores',
          labelKey: 'obj_ch8_spores',
          done: p.ch8SporeNodes >= 3,
          current: Math.min(3, p.ch8SporeNodes),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch8_worm',
          labelKey: 'obj_ch8_worm',
          done: Boolean(p.ch8WormBridge),
          current: p.ch8WormBridge ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 9:
      return [
        {
          id: 'ch9_vanes',
          labelKey: 'obj_ch9_vanes',
          done: p.ch9Vanes >= 3,
          current: Math.min(3, p.ch9Vanes),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch9_map',
          labelKey: 'obj_ch9_map',
          done: Boolean(p.ch9RoofMap),
          current: p.ch9RoofMap ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 10:
      return [
        {
          id: 'ch10_prisms',
          labelKey: 'obj_ch10_prisms',
          done: p.ch10Prisms >= 3,
          current: Math.min(3, p.ch10Prisms),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch10_bridge',
          labelKey: 'obj_ch10_bridge',
          done: Boolean(p.ch10StarBridge),
          current: p.ch10StarBridge ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'ch10_scout',
          labelKey: 'obj_ch10_scout',
          done: Boolean(p.ch10ScoutMet),
          current: p.ch10ScoutMet ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 11:
      return [
        {
          id: 'ch11_dams',
          labelKey: 'obj_ch11_dams',
          done: p.ch11LeafDams >= 3,
          current: Math.min(3, p.ch11LeafDams),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch11_pollen',
          labelKey: 'obj_ch11_pollen',
          done: Boolean(p.ch11PollenFound),
          current: p.ch11PollenFound ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 12:
      return [
        {
          id: 'ch12_lenses',
          labelKey: 'obj_ch12_lenses',
          done: p.ch12IceLenses >= 3,
          current: Math.min(3, p.ch12IceLenses),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch12_elder',
          labelKey: 'obj_ch12_elder',
          done: Boolean(p.ch12ElderSpring),
          current: p.ch12ElderSpring ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 13:
      return [
        {
          id: 'ch13_siphons',
          labelKey: 'obj_ch13_siphons',
          done: p.ch13SiphonValves >= 3,
          current: Math.min(3, p.ch13SiphonValves),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch13_stove',
          labelKey: 'obj_ch13_stove',
          done: p.ch13StoveNotes >= 2,
          current: Math.min(2, p.ch13StoveNotes),
          total: 2,
          kind: 'puzzle',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
    case 14:
      return [
        {
          id: 'ch14_beacons',
          labelKey: 'obj_ch14_beacons',
          done: p.ch14SunBeacons >= 3,
          current: Math.min(3, p.ch14SunBeacons),
          total: 3,
          kind: 'puzzle',
        },
        {
          id: 'ch14_phase',
          labelKey: 'obj_ch14_phase',
          done: Boolean(p.ch14ChaoticPhase),
          current: p.ch14ChaoticPhase ? 1 : 0,
          total: 1,
          kind: 'puzzle',
        },
        {
          id: 'ch14_colony',
          labelKey: 'obj_ch14_colony',
          done: Boolean(p.ch14ColonyAwakened),
          current: p.ch14ColonyAwakened ? 1 : 0,
          total: 1,
          kind: 'npc',
        },
        {
          id: 'exit',
          labelKey: exitLabel,
          done: false,
          current: exitReady ? 1 : 0,
          total: 1,
          kind: 'exit',
        },
      ];
  }
}

export interface GuideMarker {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  scale: number;
  opacity: number;
}

export function computeGuideMarker(
  target: { x: number; z: number } | null,
  groundY: number,
  time: number,
  distanceToPlayer: number,
  out?: GuideMarker
): GuideMarker {
  const res = out ?? { visible: false, x: 0, y: 0, z: 0, scale: 0, opacity: 0 };
  if (!target) {
    res.visible = false;
    res.x = 0;
    res.y = 0;
    res.z = 0;
    res.scale = 0;
    res.opacity = 0;
    return res;
  }
  const safeGroundY = Number.isFinite(groundY) ? groundY : 0;
  const safeTime = Number.isFinite(time) ? time : 0;
  const safeDist = Number.isFinite(distanceToPlayer) ? Math.max(0, distanceToPlayer) : 0;
  const bob = Math.sin(safeTime * 2.6) * 0.14;
  const nearScale = safeDist < 2.2 ? 0.65 + (safeDist / 2.2) * 0.35 : 1.0;
  const farBoost = Math.min(0.35, safeDist * 0.014);
  res.visible = true;
  res.x = target.x;
  res.y = safeGroundY + 1.48 + bob;
  res.z = target.z;
  res.scale = Math.max(0.6, Math.min(1.4, nearScale + farBoost));
  res.opacity = 0.76 + Math.sin(safeTime * 3.2) * 0.16;
  return res;
}

export function countFarEdgeDiscoveries(state: GameSaveState): number {
  const ids = state.completedInteractableIds;
  let count = 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (id.endsWith('_edge') && ids.indexOf(id) === i) count++;
  }
  return count;
}

export function computeEdgeArrow(
  ndc: { x: number; y: number },
  isOnScreen: boolean,
  out?: EdgeArrow
): EdgeArrow {
  const res = out ?? { visible: false, x: 0, y: 0, angleRad: 0 };
  if (isOnScreen) {
    res.visible = false;
    res.x = 0;
    res.y = 0;
    res.angleRad = 0;
    return res;
  }
  let nx = Number.isFinite(ndc.x) ? ndc.x : 0;
  let ny = Number.isFinite(ndc.y) ? ndc.y : -1;
  if (Math.abs(nx) < 1e-4 && Math.abs(ny) < 1e-4) {
    ny = -1;
  }
  const maxAbs = Math.max(Math.abs(nx), Math.abs(ny));
  if (maxAbs > 0) {
    const scale = 0.88 / maxAbs;
    nx *= scale;
    ny *= scale;
  }
  const x = Math.max(-0.9, Math.min(0.9, nx));
  const y = Math.max(-0.9, Math.min(0.9, ny));
  const angleRad = Math.atan2(-y, x);
  res.visible = true;
  res.x = x;
  res.y = y;
  res.angleRad = Math.abs(angleRad) < 1e-7 ? 0 : angleRad;
  return res;
}

export interface GuideStepAdvice {
  whatToDo: string;
  whereToGo: string;
}

const GUIDE_ADVICE_BY_STEP: Record<string, { ru: GuideStepAdvice; en: GuideStepAdvice }> = {
  ch1_bubble: {
    ru: { whatToDo: 'Подойди к коловратке Пузырю и нажми E / тап', whereToGo: 'К бирюзовому кругу рядом с мшистым руслом' },
    en: { whatToDo: 'Approach Bubble the Rotifer and press E / tap', whereToGo: 'Toward the teal glow beside the dry stream' },
  },
  ch1_channels: {
    ru: { whatToDo: 'Прокопай 3 сухих канавки во мху (E у трещин)', whereToGo: 'Вдоль пересохшего ручья по следам росы' },
    en: { whatToDo: 'Dig 3 dew channels along dry moss cracks (E)', whereToGo: 'Follow the pale cracks along the stream bed' },
  },
  ch1_recipe: {
    ru: { whatToDo: 'Осмотри свиток-записку стариков (E)', whereToGo: 'На каменистом уступе у края мха' },
    en: { whatToDo: 'Inspect the elders’ Greenhouse scroll (E)', whereToGo: 'On the stone ledge near the moss rim' },
  },
  ch2_fibers: {
    ru: { whatToDo: 'Протяни 3 капиллярных мостика через бурный жёлоб (E)', whereToGo: 'К опорам по краям металлического потока' },
    en: { whatToDo: 'Weave 3 capillary bridges across the gutter rapids (E)', whereToGo: 'Toward the anchor posts along the metal stream' },
  },
  ch2_lucy: {
    ru: { whatToDo: 'Проводи каплю Люсю в прохладную тень листа (E)', whereToGo: 'К светящейся капле у берега и далее под лист' },
    en: { whatToDo: 'Guide Droplet Lucy safely into leaf shade (E)', whereToGo: 'To the glowing droplet near the bank, then under the leaf' },
  },
  ch3_deliveries: {
    ru: { whatToDo: 'Разнеси 3 посылки со спорами между кварталами (E)', whereToGo: 'К неоновым меткам доставки за спичечными мостками' },
    en: { whatToDo: 'Deliver 3 spore parcels across the puddle districts (E)', whereToGo: 'Cross the matchstick bridges to glowing beacons' },
  },
  ch3_daphnia: {
    ru: { whatToDo: 'Успокой суетливых дафний (E рядом с ними)', whereToGo: 'У берега неоновой лужи перед полуденным жаром' },
    en: { whatToDo: 'Calm frantic daphnia before midday heat (E nearby)', whereToGo: 'Along the glowing neon puddle shoreline' },
  },
  ch4_fleas: {
    ru: { whatToDo: 'Поговори с коллективом блох и подпиши мирный договор (E)', whereToGo: 'На поляне густого меха у золотого жетона' },
    en: { whatToDo: 'Speak with the Flea Collective and sign the peace treaty (E)', whereToGo: 'At the dense fur clearing near the collar tag' },
  },
  ch4_scent: {
    ru: { whatToDo: 'Поставь 3 пахучие метки ориентира в шерсти (E)', whereToGo: 'На узловых тропах между ошейником и холкой' },
    en: { whatToDo: 'Place 3 scent beacons through the warm fur trails (E)', whereToGo: 'Along the fur paths between collar and flank' },
  },
  ch4_bath: {
    ru: { whatToDo: 'Поговори с Гошей у края таза и выбери способ переправы', whereToGo: 'К мыльной пене и краю ванны, прячься в Бочку (T) при тревоге' },
    en: { whatToDo: 'Talk to Gosha at the bath edge and pick your crossing', whereToGo: 'Toward the soap suds rim; curl into Tun (T) during gusts' },
  },
  ch5_trap: {
    ru: { whatToDo: 'Построй ловушку-конденсатор под холодильником (E)', whereToGo: 'У медной трубки в тёплой сухой зоне' },
    en: { whatToDo: 'Assemble the condenser drip trap under the fridge (E)', whereToGo: 'Near the copper pipe in the dry warm zone' },
  },
  ch5_patience: {
    ru: { whatToDo: 'Подойди к Семёну и постой неподвижно 6 секунд', whereToGo: 'К философу в очках у края пыльной полосы' },
    en: { whatToDo: 'Stand beside Semyon without moving for 6 seconds', whereToGo: 'Toward the scholarly mite near the dusty ledge' },
  },
  ch5_gosha: {
    ru: { whatToDo: 'Расскажи Гоше Второму 2 дорожные истории в диалоге (E)', whereToGo: 'К таракану Гоше в центре подхолодильной пустыни' },
    en: { whatToDo: 'Tell Gosha II two travel stories in dialogue (E)', whereToGo: 'Toward Gosha in the under-fridge expanse' },
  },
  ch6_pipe: {
    ru: { whatToDo: 'Поднимись на влажную трубку увлажнителя (E / прыжок)', whereToGo: 'К зелёной трубке с конденсатом в центре оранжереи' },
    en: { whatToDo: 'Climb onto the misting humidifier tube (E / jump)', whereToGo: 'Toward the condensing green pipe in mid-greenhouse' },
  },
  ch6_ladder: {
    ru: { whatToDo: 'Сплети капиллярную лестницу к засору (E)', whereToGo: 'К опоре рядом с верхней точкой трубки' },
    en: { whatToDo: 'Weave the capillary twig ladder up to the clog (E)', whereToGo: 'At the anchor brace beside the upper pipe' },
  },
  ch6_clog: {
    ru: { whatToDo: 'Расчисти кварцевый засор в форсунке (E)', whereToGo: 'Наверху у кристалла перед главным раструбом' },
    en: { whatToDo: 'Clear the quartz clog blocking the mist nozzle (E)', whereToGo: 'At the upper crystal beside the pipe mouth' },
  },
  ch6_elder: {
    ru: { whatToDo: 'Разбуди Старейшину Тихона во мху (E)', whereToGo: 'К древней тихоходке с посохом у тёплой тени' },
    en: { whatToDo: 'Awaken Elder Tikhon in the lush moss (E)', whereToGo: 'Toward the elder with the glowing staff' },
  },
  ch7_bubble: {
    ru: { whatToDo: 'Поговори с Пузырём у светящегося фонаря (E)', whereToGo: 'К входу корневого тоннеля под землёй' },
    en: { whatToDo: 'Speak with Bubble beside the glowing lantern (E)', whereToGo: 'At the entrance of the deep root tunnel' },
  },
  ch7_streams: {
    ru: { whatToDo: 'Направь 3 подземных корневых ручейка (E)', whereToGo: 'Вдоль влажных корней в глубине пещеры' },
    en: { whatToDo: 'Guide 3 underground root streams (E)', whereToGo: 'Along the damp root channels deeper in the cavern' },
  },
  ch7_soil: {
    ru: { whatToDo: 'Найди старинную запись почвы (E)', whereToGo: 'У светящейся таблички на корнях' },
    en: { whatToDo: 'Read the ancient soil record note (E)', whereToGo: 'By the glowing moss tablet among the roots' },
  },
  ch8_spores: {
    ru: { whatToDo: 'Зажги 3 узла мицелия для связи сети (E)', whereToGo: 'К крупным светящимся споровым грибам' },
    en: { whatToDo: 'Ignite 3 mycelium relay nodes (E)', whereToGo: 'Toward the luminous spore clusters in the cavern' },
  },
  ch8_worm: {
    ru: { whatToDo: 'Открой песчано-торфяной мост через разлом (E)', whereToGo: 'К гигантскому сегментированному червю-мосту' },
    en: { whatToDo: 'Open the living worm bridge across the chasm (E)', whereToGo: 'Toward the giant segmented worm crossing' },
  },
  ch9_vanes: {
    ru: { whatToDo: 'Настрой 3 латунных флюгера по восходящим потокам (E)', whereToGo: 'Используй подушки росы и восходящие потоки ветра' },
    en: { whatToDo: 'Align 3 brass wind vanes along roof gusts (E)', whereToGo: 'Ride dew bounce pads and warm updrafts across the roof' },
  },
  ch9_map: {
    ru: { whatToDo: 'Получи карту стеклянной крыши у Семёна / разведчика (E)', whereToGo: 'У гнезда ласточки под стропилами' },
    en: { whatToDo: 'Collect the conservatory roof map (E)', whereToGo: 'By the woven swallow nest beneath the rafters' },
  },
  ch10_prisms: {
    ru: { whatToDo: 'Настрой 3 звёздные призмы под куполом (E)', whereToGo: 'К переливающимся кристаллам вдоль арочного купола' },
    en: { whatToDo: 'Tune 3 starlight dew prisms beneath the dome (E)', whereToGo: 'Follow glowing updrafts toward prismatic crystals' },
  },
  ch10_bridge: {
    ru: { whatToDo: 'Активируй звёздный мост Умо (E)', whereToGo: 'К началу арочного моста со светящимися рунами' },
    en: { whatToDo: 'Activate Umo’s arched starlight bridge (E)', whereToGo: 'At the rune-lit bridgehead near center dome' },
  },
  ch10_scout: {
    ru: { whatToDo: 'Встреть звёздного разведчика Трёх Солнц (E)', whereToGo: 'К синему силуэту под бронзовыми рёбрами купола' },
    en: { whatToDo: 'Meet the Trisolaran Star-Scout (E)', whereToGo: 'Toward the azure figure under the bronze dome ribs' },
  },
  ch11_dams: {
    ru: { whatToDo: 'Сложи 3 запруды из осенних листьев (E)', whereToGo: 'Вдоль извилистого канала; прячься в Бочку (T) при шквале' },
    en: { whatToDo: 'Anchor 3 autumn leaf dams (E)', whereToGo: 'Along the winding canal; curl into Tun (T) when gales warn' },
  },
  ch11_pollen: {
    ru: { whatToDo: 'Собери образец золотой пыльцы (E)', whereToGo: 'На сухом кленовом листе у излучины' },
    en: { whatToDo: 'Gather the golden pollen cache (E)', whereToGo: 'On the curled leaf by the canal bend' },
  },
  ch12_lenses: {
    ru: { whatToDo: 'Растопи 3 ледяные линзы тёплой энергией (E у линз)', whereToGo: 'Грейся на мшистых оазисах росы или в Гидро-желе (J)' },
    en: { whatToDo: 'Melt 3 frost ice lenses (E near lenses)', whereToGo: 'Stay warm at dew oases or toggle Hydro-Jelly (J)' },
  },
  ch12_elder: {
    ru: { whatToDo: 'Поговори со Старейшиной у оттаявшего родника (E)', whereToGo: 'К латунному садовому крану в центре оттепели' },
    en: { whatToDo: 'Speak with the Elder at the spring thaw (E)', whereToGo: 'Toward the brass garden tap beside the melted pool' },
  },
  ch13_siphons: {
    ru: { whatToDo: 'Отрегулируй 3 вентиля медных сифонов плиты (E)', whereToGo: 'К латунным барашкам вокруг чугунных конфорок' },
    en: { whatToDo: 'Tune 3 brass siphon valves on the stove pipes (E)', whereToGo: 'Toward the glowing valve handles around the cast-iron grates' },
  },
  ch13_stove: {
    ru: { whatToDo: 'Осмотри 2 заметки тепловых потоков (E)', whereToGo: 'На тёплых уступах у конфорок и медных колен' },
    en: { whatToDo: 'Inspect 2 stove thermal notes (E)', whereToGo: 'Along the copper bends beside the stove grates' },
  },
  ch14_beacons: {
    ru: { whatToDo: 'Зажги 3 солнечных маяка подоконника (E)', whereToGo: 'Вокруг астролябии Трёх Солнц на светлом уступе' },
    en: { whatToDo: 'Kindle 3 solar beacons on the sill (E)', whereToGo: 'Around the Three-Sun Astrolabe on the bright ledge' },
  },
  ch14_phase: {
    ru: { whatToDo: 'Синхронизируй хаотическую фазу Трёх Солнц (E)', whereToGo: 'К вращающимся кольцам астролябии; при вспышке жми Бочку (T)' },
    en: { whatToDo: 'Align the Chaotic Phase on the astrolabe (E)', whereToGo: 'At the spinning brass rings; use Tun (T) during surges' },
  },
  ch14_colony: {
    ru: { whatToDo: 'Разбуди Сусю и скрытую колонию (E)', whereToGo: 'К светящемуся свёртку под тремя светилами' },
    en: { whatToDo: 'Awaken Susya and the hidden colony (E)', whereToGo: 'At the radiant bundle beneath the Three Suns' },
  },
  exit: {
    ru: { whatToDo: 'Подойди к Храму Росы и нажми E / тап для перехода дальше', whereToGo: 'К высокому золотисто-бирюзовому лучу портала' },
    en: { whatToDo: 'Step into the glowing Dew Sanctuary and press E / tap', whereToGo: 'Follow the bright teal-gold portal spire ahead' },
  },
};

export function formatRelativeDirection(
  bearingRad: number | null | undefined,
  isRu: boolean
): string | null {
  if (typeof bearingRad !== 'number' || !Number.isFinite(bearingRad)) return null;
  const deg = (bearingRad * 180) / Math.PI;
  const a = ((deg % 360) + 360) % 360;
  // 0 = ahead, 90 = right, 180 = behind, 270 = left
  if (a < 22.5 || a >= 337.5) return isRu ? 'прямо впереди' : 'straight ahead';
  if (a < 67.5) return isRu ? 'впереди справа' : 'ahead-right';
  if (a < 112.5) return isRu ? 'справа' : 'to the right';
  if (a < 157.5) return isRu ? 'сзади справа' : 'back-right';
  if (a < 202.5) return isRu ? 'позади' : 'behind you';
  if (a < 247.5) return isRu ? 'сзади слева' : 'back-left';
  if (a < 292.5) return isRu ? 'слева' : 'to the left';
  return isRu ? 'впереди слева' : 'ahead-left';
}

export function getGuideStepAdvice(
  chapter: ChapterId,
  stepId: string,
  isRu: boolean
): GuideStepAdvice {
  const entry = GUIDE_ADVICE_BY_STEP[stepId];
  if (entry) return isRu ? entry.ru : entry.en;
  if (stepId === 'exit') {
    return isRu ? GUIDE_ADVICE_BY_STEP.exit.ru : GUIDE_ADVICE_BY_STEP.exit.en;
  }
  return isRu
    ? {
        whatToDo: `Выполни задачу главы ${chapter} рядом с активным маяком (E)`,
        whereToGo: 'Следуй за светящейся тропой из капель росы',
      }
    : {
        whatToDo: `Complete the Chapter ${chapter} objective at the active beacon (E)`,
        whereToGo: 'Follow the glowing trail of dew pearls ahead',
      };
}

export type { GuideMode };

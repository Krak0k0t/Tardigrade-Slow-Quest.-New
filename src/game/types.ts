export type LanguageCode =
  | 'en'
  | 'fr'
  | 'de'
  | 'es'
  | 'pt'
  | 'zh'
  | 'ar'
  | 'uk'
  | 'ru'
  | 'ja'
  | 'pl'
  | 'it'
  | 'vi'
  | 'fa'
  | 'elv'
  | 'orc';

export type GraphicsQuality = 'low' | 'balanced' | 'high' | 'cinematic';

export type DifficultyLevel = 'zen' | 'standard' | 'barrel';

export type PlayableCharacter = 'tikhon' | 'bubble';

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type InputMode = 'desktop' | 'touch' | 'gamepad';

export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export type WeatherCondition = 'calm' | 'wind' | 'rain' | 'heat' | 'mist';

export type WeatherFront = 'rain' | 'dew' | 'heat' | 'fog';

export type NpcKind =
  | 'bubble'
  | 'umo'
  | 'lucy'
  | 'dunya'
  | 'semyon'
  | 'gosha'
  | 'elder'
  | 'fleas'
  | 'sushen';

export type ActionId =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'tun'
  | 'jelly'
  | 'waterSense'
  | 'interact'
  | 'diary'
  | 'resetCamera'
  | 'pause';

export type KeyBindings = Record<ActionId, string>;

export type DorsalPattern =
  | 'none'
  | 'moss_stripes'
  | 'dew_spots'
  | 'golden_amber'
  | 'starlight'
  | 'mother_of_pearl'
  | 'chaotic_era'
  | 'mycelium_glow'
  | 'sky_prism'
  | 'frost_crystal'
  | 'solar_astrolabe';

export interface DiaryEntry {
  id: string;
  day: number;
  chapter: ChapterId;
  titleKey: string;
  textKey: string;
  customDetail?: string;
  timestamp: number;
}

export interface NamedDroplet {
  id: string;
  name: string;
  chapter: ChapterId;
  type: 'droplet' | 'dust';
}

export interface ChapterPuzzleState {
  // Ch 1: Dry Stream (0..3 stones placed/channel dug)
  ch1ChannelsDug: number;
  ch1BubbleTalked: boolean;
  ch1RecipeFound: boolean;
  // Ch 2: Gutter & Siphon
  ch2CapillaryFibers: number; // 0..3
  ch2LucyGuided: boolean;
  ch2RapidsCrossed: boolean;
  // Ch 3: Puddle Metropolis
  ch3DeliveriesDone: number; // 0..3
  ch3DaphniaCalmed: number; // 0..3
  ch3NoonWarningShown: boolean;
  // Ch 4: Baron the Dog
  ch4ScentMarksPlaced: number; // 0..3
  ch4FleasDiplomacy: boolean;
  ch4BathChoice: 'none' | 'clung' | 'barrel_dive';
  ch4LegLost: boolean;
  // Ch 5: Under-Fridge Desert
  ch5CondenserTrapBuilt: boolean;
  ch5PatienceProgress: number; // 0..1 (stay still for Semyon)
  ch5PatienceDone: boolean;
  ch5GoshaStoriesTold: number; // 0..2
  // Ch 5 Hidden Side-Zone: "Подоконник Суши" / Trisolaran "Dried Guest"
  ch5SushenMet: boolean;
  ch5ChaoticErasSurvived: number; // 0..3
  ch5ThreeDropsPlaced: boolean;
  ch5ThreeDropsFirstTry: boolean;
  ch5ThreeDropsAttempted: boolean;
  ch5DroppedCoords: { x: number; z: number }[];
  ch5SusyaRehydrated: boolean;
  ch5SusyaStayed: boolean;
  // Ch 6: Greenhouse Oasis (Act I Milestone)
  ch6PipeReached: boolean;
  ch6CapillaryLadderBuilt: boolean;
  ch6ClogCleared: boolean;
  ch6ElderAwakened: boolean;
  ch6LucyArrived: boolean;
  // Arc I (Ch 7–8): Underground & Mycelium Network
  ch7RootStreams: number; // 0..3
  ch7BubbleLantern: boolean;
  ch7SoilNote: boolean;
  ch8SporeNodes: number; // 0..3
  ch8WormBridge: boolean;
  // Arc II (Ch 9–10): Big Thaw & Conservatory Roof
  ch9Vanes: number; // 0..3
  ch9RoofMap: boolean;
  ch10Prisms: number; // 0..3
  ch10StarBridge: boolean;
  ch10ScoutMet: boolean;
  // Arc III (Ch 11–12): Four Seasons of the Garden
  ch11LeafDams: number; // 0..3
  ch11PollenFound: boolean;
  ch12IceLenses: number; // 0..3
  ch12ElderSpring: boolean;
  // Arc IV (Ch 13–14): Operation "Kitchen" II & Three-Sun Finale
  ch13SiphonValves: number; // 0..3
  ch13StoveNotes: number; // 0..2
  ch14SunBeacons: number; // 0..3
  ch14ChaoticPhase: boolean;
  ch14ColonyAwakened: boolean;
  // Retention vibe tracking
  quietHourLastDay?: number;
  weatherFrontsSeen: WeatherFront[];
  photoDoneDay?: number;
  photoDoneIds: string[];
  photoCardsDone: number;
  whispersHeard: number;
}

export type ColorblindMode = 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia';

export type GuideMode = 'off' | 'subtle' | 'full';

export interface EdgeArrow {
  visible: boolean;
  x: number;
  y: number;
  angleRad: number;
}

export interface GameSettings {
  language: LanguageCode;
  graphics: GraphicsQuality;
  difficulty: DifficultyLevel;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  touchControlsMode: 'auto' | 'always' | 'off';
  uiScale: number;
  colorblindMode: ColorblindMode;
  reducedEffects: boolean;
  isHighContrast: boolean;
  autoHideDock: boolean;
  bindings: KeyBindings;
}

export interface GameSaveState {
  version: number;
  chapter: ChapterId;
  dayCount: number;
  character: PlayableCharacter;
  barrelChallenge: boolean;
  ngPlusUnlocked: boolean;
  guideMode: GuideMode;
  moisture: number; // 0..100
  chewingEnergy: number; // 0..100
  legsCount: number; // 8 normally, 7 during Ch4 after bite until Ch5 regeneration
  dustCount: number;
  collectedDustIds: string[];
  completedInteractableIds: string[];
  collectedRelicIds: string[];
  calmBuffSeconds: number;
  calmChaptersUsed: ChapterId[];
  bubbleTalkCount: number;
  unlockedPatterns: DorsalPattern[];
  activePattern: DorsalPattern;
  stickyFeetUpgrade: boolean;
  unlockedBestiary: string[];
  diary: DiaryEntry[];
  namedDroplets: NamedDroplet[];
  puzzles: ChapterPuzzleState;
  badDaysCount: number;
  lucySaved: boolean;
  completedGame: boolean;
  worldSeed?: number;
  // Achievements & Personal Den (NG+ cozy home)
  achievementIds: string[];
  denBiome: ChapterId | null;
  denDecorIds: string[];
  denStreak: number;
  denLastVisitDay: number;
}

export interface DialogueChoice {
  labelKey: string;
  fallbackLabel?: string;
  action: () => void;
}

export interface ActiveDialogue {
  speakerKey: string;
  speakerColor: string;
  textKey: string;
  fallbackText?: string;
  sourcePos?: { x: number; y: number; z: number };
  dismissRadius?: number;
  choices?: {
    id: string;
    labelKey: string;
  }[];
  hasNextNode?: boolean;
  canNameEntity?: {
    id: string;
    type: 'droplet' | 'dust';
  };
}

export type InteractableKind =
  | 'npc'
  | 'puzzle'
  | 'droplet'
  | 'dust'
  | 'algae'
  | 'exit'
  | 'shop'
  | 'webnode'
  | 'relic'
  | 'lore';

export type MicroClimateKind = 'neutral' | 'dew_oasis' | 'warm_draft';

export interface WorldPromptScreenPos {
  x: number;
  y: number;
  visible: boolean;
}

export interface MinimapBlip {
  dx: number;
  dz: number;
  kind: InteractableKind;
}

export interface HudSnapshot {
  moisture: number;
  chewingEnergy: number;
  isTun: boolean;
  isJelly: boolean;
  waterSenseActive: boolean;
  nearestWaterAngle: number | null;
  nearestWaterDist: number | null;
  weather: WeatherCondition;
  weatherFront?: WeatherFront;
  legsCount: number;
  calmBuffSeconds: number;
  baronGustWarning: boolean;
  baronGustActive: boolean;
  ch3EvaporationRatio: number;
  fridgeLampOn?: boolean;
  chaoticEraActive?: boolean;
  sunRisesSoFar?: number;
  quietHourProgress?: number;
  susyaDropsCount?: number;
  inThermalUpdraft?: boolean;
  frostChillActive?: boolean;
  microClimate: MicroClimateKind;
  nearbyPrompt: {
    id: string;
    labelKey: string;
    kind: InteractableKind;
  } | null;
  hoveredLabel: string | null;
  worldPromptPos: WorldPromptScreenPos | null;
  minimapBlips: MinimapBlip[];
  deviceInputMode: InputMode;
  patienceActive: boolean;
  patienceProgress: number;
  isMoving: boolean;
  chapterProgress: number; // 0..1
  guideMode?: GuideMode;
  edgeArrow?: EdgeArrow | null;
  targetDistance?: number | null;
  targetBearingRad?: number | null;
  targetKind?: InteractableKind | null;
}

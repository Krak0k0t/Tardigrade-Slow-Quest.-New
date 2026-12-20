import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMaterialBankAsync, MaterialBank } from './materials';
import { textureAssetCache } from './textureCache';
import { createFootprintPool, createTikhonRig, FootprintPool, TikhonRig } from './models';
import { disposeNatureAssetCaches } from './assets/NatureAssets';
import { disposePropAssetCaches } from './assets/PropAndTechAssets';
import { buildBiome, BuiltBiome, WORLD_PLAYABLE_LIMIT, WorldInteractable } from './biomes';
import { audioEngine } from './audioEngine';
import {
  createTactileFxSampleBuffer,
  createTactileFxState,
  SquashSpringState,
  stepSquashSpring,
  stepTactileFx,
  TactileFxState,
  triggerCameraShake,
  triggerFovKick,
  triggerHitStop,
} from './tactileFx';
import {
  ActionGesture,
  computeBiomeWetnessFactor,
  computeEdgeArrow,
  computeGuideMarker,
  computeLodTier,
  computeModifiers,
  computeWaypointTrailNode,
  evaluateChaoticEraCycle,
  evaluateDewPadBounce,
  evaluateFridgeLampCycle,
  evaluateMicroClimate,
  evaluateThermalUpdraft,
  evaluateWeatherFront,
  getChapterProgressRatio,
  isAquaticZone,
  isChapterExitReady,
  isFrostColdExposure,
  resolveBaronGustOutcome,
  selectWaypointTarget,
  shouldAutoCloseDialogue,
  stepResources,
  SUSYA_SILL_POS,
  updateQuietHour,
} from './gameLogic';
import {
  clampPanTarget,
  computeCameraFloorClearanceY,
  computeCameraRelativeMove,
  computeCursorSteerDirection,
  computeDynamicFovTarget,
  getResponsiveCameraConfig,
  isShortClick,
  ResponsiveCameraConfig,
  shouldUseDualMouseSteer,
  writeInstanceTRS,
  writeInstanceZRotTRS,
} from './cameraMath';
import {
  areEdgeArrowsEqual,
  areSampledPixelsBlank,
  areWorldPromptPositionsEqual,
  haveMinimapBlipsChanged,
  RenderPipelinePolicy,
  resolveRenderPipelinePolicy,
} from './renderPolicy';
import { SECONDARY_JUMP_KEY, SECONDARY_RESET_CAMERA_KEY } from './inputConfig';
import { FrameMeta } from './photoChallenges';
import {
  ChapterId,
  EdgeArrow,
  GameSaveState,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  InputMode,
  MicroClimateKind,
  MinimapBlip,
  WeatherCondition,
  WeatherFront,
  WorldPromptScreenPos,
} from './types';

function buildVertexColoredMergedGeometry(
  parts: Array<{ geo: THREE.BufferGeometry; hex: number }>
): THREE.BufferGeometry {
  const col = new THREE.Color();
  const normalized: THREE.BufferGeometry[] = [];
  for (let i = 0; i < parts.length; i++) {
    const raw = parts[i].geo;
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    raw.dispose();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const posAttr = g.getAttribute('position');
    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
    }
    col.setHex(parts[i].hex);
    const colors = new Float32Array(posAttr.count * 3);
    for (let v = 0; v < posAttr.count; v++) {
      colors[v * 3] = col.r;
      colors[v * 3 + 1] = col.g;
      colors[v * 3 + 2] = col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    normalized.push(g);
  }
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < normalized.length; i++) normalized[i].dispose();
  return merged;
}

function createStudioEnvDataTexture(): THREE.DataTexture {
  const w = 32;
  const h = 16;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1); // 0 = bottom, 1 = top in DataTexture flipY=false / standard
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const skyMix = Math.min(1, Math.max(0, v));
      const az = Math.sin(u * Math.PI * 2);
      const azCos = Math.cos(u * Math.PI * 2);
      // Key moonlight lobe & warm amber bounce + teal moss rim
      const moonHighlight = Math.pow(Math.max(0, az * 0.7 + (v - 0.55)), 4) * 165;
      const warmLobe = Math.pow(Math.max(0, -azCos * 0.65 + (0.6 - Math.abs(v - 0.52))), 4) * 110;
      const r = Math.min(255, Math.round(14 + skyMix * 26 + moonHighlight * 0.78 + warmLobe * 1.15));
      const g = Math.min(255, Math.round(28 + skyMix * 48 + moonHighlight * 0.96 + warmLobe * 0.88));
      const b = Math.min(255, Math.round(36 + skyMix * 68 + moonHighlight * 1.12 + warmLobe * 0.45));
      const idx = (y * w + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function normalizeGeometryPart(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const posAttr = g.getAttribute('position');
  if (!g.getAttribute('uv')) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
  }
  return g;
}

const ChromaticShader = {
  uniforms: {
    tDiffuse: { value: null },
    amount: { value: 0.0018 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float amount;
    varying vec2 vUv;
    void main() {
      vec2 dir = vUv - 0.5;
      float d = length(dir);
      float r = texture2D(tDiffuse, vUv - dir * amount * d).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv + dir * amount * d).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `,
};

// Subtle cool nocturnal color grading: cool blue-teal shadows + gentle filmic contrast
const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    coolShift: { value: new THREE.Vector3(0.93, 0.99, 1.09) },
    shadowTint: { value: new THREE.Vector3(0.02, 0.045, 0.085) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 coolShift;
    uniform vec3 shadowTint;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
      vec3 graded = tex.rgb * coolShift + shadowTint * (1.0 - smoothstep(0.0, 0.45, luma));
      // Preserve warm organic tones on highlights
      graded = mix(graded, tex.rgb, smoothstep(0.55, 0.95, luma) * 0.45);
      gl_FragColor = vec4(max(graded, vec3(0.0)), tex.a);
    }
  `,
};

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onInteract: (item: WorldInteractable) => void;
  onBadDay: () => void;
  onResourceSync: (moisture: number, chewingEnergy: number) => void;
  onPatienceComplete: () => void;
  onOpenDiary: () => void;
  onTogglePause: () => void;
  onBaronGustResult?: (sheltered: boolean) => void;
  onCh6ClogRoll?: (item: WorldInteractable) => void;
  onTogglePhotoMode?: () => void;
  onNpcWhisper?: (npcKind: string) => void;
  onAutoCloseDialogue?: () => void;
  onWeatherFrontObserved?: (front: WeatherFront) => void;
  onQuietHourComplete?: () => void;
  onChaoticEraSurvived?: () => void;
  onLoadProgress?: (progress: { percent: number; stage: string; ready: boolean }) => void;
  onContextLost?: (lost: boolean) => void;
}

// Pre-allocated scratch math helpers (Zero-GC in animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _preShakePos = new THREE.Vector3();
const _preShakeEuler = new THREE.Euler();
const _rayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _mouseNdc = new THREE.Vector2();
const _dummy = new THREE.Object3D();
const _RAIN_COS = Math.cos(-0.14);
const _RAIN_SIN = Math.sin(-0.14);
const _WIND_COS = Math.cos(Math.PI * 0.44);
const _WIND_SIN = Math.sin(Math.PI * 0.44);
const _heroNeutralCol = new THREE.Color(0xffdfb8);
const _heroDewCol = new THREE.Color(0x9ae6ff);
const _heroWarmCol = new THREE.Color(0xffcfa0);
const _jetSprayCol = new THREE.Color(0x67e8f9);
const _jetSparkCol = new THREE.Color(0xfef08a);
const _boltCol = new THREE.Color(0x7dd3fc);
const _ch5ChaoticCol = new THREE.Color(0xffc04d);
const _ch5LampOnCol = new THREE.Color(0xffe4b5);
const _ch5LampOffCol = new THREE.Color(0x64748b);
const _weatherColRain = new THREE.Color(0xbae6fd);
const _weatherColHeat = new THREE.Color(0xfde68a);
const _weatherColMist = new THREE.Color(0x99f6e4);
const _weatherColCalm = new THREE.Color(0xe0f2fe);
const _playerXZScratch = { x: 0, z: 0 };
const _wpTargetScratch: { id: string; kind: WorldInteractable['kind']; x: number; z: number } = {
  id: '',
  kind: 'droplet',
  x: 0,
  z: 0,
};
const _wpTrailNodeScratch = { x: 0, z: 0, lift: 0, scale: 0 };
const _guideMarkerScratch = { visible: false, x: 0, y: 0, z: 0, scale: 0, opacity: 0 };
const _raycastCandidates: WorldInteractable[] = [];
const _raycastMeshes: THREE.Object3D[] = [];
const _nearestWaterScratch = { angle: 0, dist: 0 };
const _edgeArrowNdcScratch = { x: 0, y: 0 };
const _wetnessParamsScratch: Parameters<typeof computeBiomeWetnessFactor>[0] = {
  chapter: 1,
  weather: 'calm',
  microClimate: 'neutral',
  isSwimming: false,
  isJelly: false,
};
const _modParamsScratch: Parameters<typeof computeModifiers>[0] = {
  difficulty: 'standard',
  character: 'tikhon',
  isTun: false,
  isJelly: false,
  legsCount: 8,
  stickyFeetUpgrade: false,
  chapter: 1,
  calmBuffActive: false,
  microClimateFactor: 1,
};
const _fridgeLampScratch = { lampOn: true, lightFactor: 1 };
const _chaoticEraScratch = { eraActive: false, sunRisesSoFar: 0, nextRiseIn: 0 };
const _microClimateScratch: { kind: MicroClimateKind; drainFactor: number } = {
  kind: 'neutral',
  drainFactor: 1,
};
const _thermalUpdraftScratch = { active: false, liftVelocity: 0 };
const _modsResultScratch = {
  speedMultiplier: 1,
  moistureDrainRate: 0,
  chewingDrainRate: 0,
};
const _stepResourcesScratch = {
  moisture: 0,
  chewingEnergy: 0,
  triggeredBadDay: false,
  jellyDepleted: false,
};
const _quietHourOptsScratch = { isTun: false, movedDistance: 0, totalSecondsStill: 0 };
let _quietHourResultScratch: ReturnType<typeof updateQuietHour> | null = null;
const _tikhonVisualParamsScratch: Parameters<TikhonRig['updateVisualState']>[0] = {
  time: 0,
  distanceTraveled: 0,
  speed: 0,
  isTun: false,
  isJelly: false,
  isBubble: false,
  legsCount: 8,
  squashY: 1,
  rollSpeed: 0,
  turnRate: 0,
  nearFood: false,
  velY: 0,
  isGrounded: true,
  justLandedIntensity: 0,
  isSpeaking: false,
  isLowMoisture: false,
  isGustWarning: false,
  nearInteractable: false,
  isSwimming: false,
  actionGesture: 'none',
  actionProgress: 0,
  wetness: 0.35,
  windX: 0,
  windZ: -0.45,
  dt: 0.016,
  glideHolding: false,
  comboStep: 0,
};
const _minimapBlipPool: { dx: number; dz: number; kind: WorldInteractable['kind'] }[] = Array.from(
  { length: 14 },
  () => ({ dx: 0, dz: 0, kind: 'droplet' as WorldInteractable['kind'] })
);
const _minimapBlipsScratch: { dx: number; dz: number; kind: WorldInteractable['kind'] }[] = [];
const _tactileSampleScratch = createTactileFxSampleBuffer();
const _cameraMoveScratch = { worldX: 0, worldZ: 0 };
const _panTargetScratch = { x: 0, y: 0, z: 0 };
const _blankSampleBuf = new Uint8Array(4);
const _blankSampleFracs: readonly [number, number][] = [
  [0.5, 0.5],
  [0.25, 0.25],
  [0.75, 0.25],
  [0.25, 0.75],
  [0.75, 0.75],
];
const _edgeArrowOut: EdgeArrow = { visible: true, x: 0, y: 0, angleRad: 0 };
const _worldPromptOut = { x: 0, y: 0, visible: true };
const _blankSamplesScratch: [number, number, number, number][] = [
  [0, 0, 0, 0],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
];

function detectSoftwareRendererFromContext(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectMobileGpuDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const smallTouch =
    (navigator.maxTouchPoints ?? 0) > 0 && Math.min(window.innerWidth, window.innerHeight) < 820;
  return coarse || uaMobile || smallTouch;
}

function createSafeWebGLRenderer(isMobileDevice: boolean): THREE.WebGLRenderer {
  const attempts: THREE.WebGLRendererParameters[] = [
    {
      antialias: !isMobileDevice,
      alpha: false,
      powerPreference: isMobileDevice ? 'default' : 'high-performance',
      failIfMajorPerformanceCaveat: false,
    },
    {
      antialias: false,
      alpha: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    },
  ];
  let lastErr: unknown = null;
  for (const opts of attempts) {
    try {
      return new THREE.WebGLRenderer(opts);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('WebGLRenderer initialization failed');
}

function probeHalfFloatRenderTargetSupport(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const hasExt = Boolean(
      gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float')
    );
    if (!hasExt) return false;
    const rt = new THREE.WebGLRenderTarget(16, 16, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    renderer.setRenderTarget(prevTarget);
    rt.dispose();
    return status === gl.FRAMEBUFFER_COMPLETE;
  } catch {
    return false;
  }
}

export class SceneEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;
  private supportsHalfFloat: boolean;
  private supportsVertexTextures: boolean;
  private policy: RenderPipelinePolicy;
  private composerFailed = false;
  private composerVerifyFrames = 0;
  private contextLost = false;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private vignettePass: ShaderPass | null = null;
  private mats: MaterialBank | null = null;
  private tikhon: TikhonRig | null = null;
  private biome: BuiltBiome | null = null;
  private cachedSemyonItem: WorldInteractable | null = null;
  private cachedClogItem: WorldInteractable | null = null;
  private cachedNpcItems: WorldInteractable[] = [];
  private isReady = false;
  private pendingExternalState: {
    screenState: GameScreenState;
    settings: GameSettings;
    saveState: GameSaveState;
  } | null = null;
  private pendingDeviceState: { isMobile: boolean; inputMode: InputMode } | null = null;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private bounceLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private heroLight: THREE.PointLight;
  private senseRing: THREE.Mesh;
  private senseWaveRing: THREE.Mesh;
  private senseArrow: THREE.Mesh;
  private footprintPool: FootprintPool | null = null;
  private stepFootprintDist = 0;

  // Pooled particle ring buffer (Zero-GC)
  private particleMesh: THREE.InstancedMesh;
  private particlePool: { pos: THREE.Vector3; vel: THREE.Vector3; life: number; maxLife: number; wasAlive: boolean }[] = [];
  private particleCursor = 0;

  // Slowly drifting nocturnal dust motes & spores (100% GPU-driven InstancedMesh)
  private ambientMotesMesh: THREE.InstancedMesh | null = null;

  // Proposal #1: Pooled Acoustic Dew Ripples (Zero-GC expanding ring InstancedMesh)
  private rippleMesh: THREE.InstancedMesh;
  private ripplePool: { x: number; y: number; z: number; life: number; maxLife: number; maxScale: number; wasAlive: boolean }[] = [];
  private rippleCursor = 0;

  // Proposal #2: Bioluminescent Spore-Firefly Flock (Single-draw-call InstancedMesh + setColorAt)
  private fireflyMesh: THREE.InstancedMesh;
  private fireflyData: { bx: number; by: number; bz: number; phase: number; speed: number; radius: number; wasVisible: boolean }[] = [];
  private fireflyTime = 0;
  private lightShaftsMesh: THREE.InstancedMesh | null = null;

  // Proposal #2/#3: Single-draw-call Biome Weather InstancedMesh (rain / mist / wind / heat / calm)
  private weatherFxMesh: THREE.InstancedMesh;
  private weatherFxData: { ox: number; oy: number; oz: number; speed: number; phase: number }[] = [];
  private weatherCalmMaskApplied = false;

  // Diegetic Firefly Waypoint Trail (single-draw-call InstancedMesh along terrain toward next objective)
  private waypointTrailMesh: THREE.InstancedMesh | null = null;
  private waypointCount = 16;
  private guideMarkerMesh: THREE.Mesh | null = null;
  private targetRingMesh: THREE.Mesh | null = null;
  private arrivedTargetIds = new Set<string>();
  private activeWpTarget: { id: string; kind: WorldInteractable['kind']; x: number; z: number } | null = null;

  // Proposal #2/#3: Zero-GC Pooled Dew-Sonar Spray & Foreclaw Flourish Sparkle Jet (InstancedMesh)
  private dewJetMesh: THREE.InstancedMesh;
  private dewJetPool: { pos: THREE.Vector3; vel: THREE.Vector3; life: number; maxLife: number; scale: number; wasAlive: boolean }[] = [];
  private dewJetCursor = 0;

  // Pooled ballistic Dew-Bolt projectiles (Zero-GC shooting system)
  private dewBoltMesh: THREE.InstancedMesh;
  private dewBoltPool: {
    active: boolean;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
  }[] = [];
  private dewBoltCursor = 0;

  private deviceInputMode: InputMode = 'desktop';
  private prevGamepadButtons: boolean[] = [];
  private gamepadMove = { x: 0, z: 0 };
  private gamepadLook = { x: 0, y: 0 };
  private gamepadGlideHeld = false;

  private screenState: GameScreenState = 'title';
  private settings: GameSettings;
  private saveState: GameSaveState;
  private activeChapterRendered: ChapterId | null = null;
  private activeQualityRendered: string | null = null;
  private activeWorldSeedRendered = 0;
  private fridgeLampOn = true;

  // Simulation state
  private playerPos = new THREE.Vector3(0, 0, 5.5);
  private lastFollowedPlayerPos = new THREE.Vector3(0, 0, 5.5);
  private playerVelY = 0;
  private playerYaw = Math.PI;
  private lastPlayerYaw = Math.PI;
  private smoothedTurnRate = 0;
  private isGrounded = true;
  private squashY = 1.0;
  private squashSpring: SquashSpringState = { value: 1.0, velocity: 0 };
  private landingImpulse = 0;
  private distanceTraveled = 0;
  private clickTargetPos = new THREE.Vector3();
  private hasClickTarget = false;

  private isTun = false;
  private isJelly = false;
  private isPhotoMode = false;
  private menuTunPreview = false;
  private menuTunTimer = 0;
  private isTransitioning = false;
  private transitionTimer = 0;
  private transitionDuration = 0.85;
  private transitionCallback: (() => void) | null = null;
  private isResettingCamera = false;

  private waterSenseTimer = 0;
  private actionGesture: ActionGesture = 'none';
  private actionTimer = 0;
  private actionDuration = 0.6;
  private fencingComboStep = 0;
  private comboResetTimer = 0;
  private glideHolding = false;
  private smoothedWetness = 0.25;
  private weather: WeatherCondition = 'calm';
  private weatherFront: WeatherFront = 'dew';
  private curWindX = 0.4;
  private curWindZ = -0.25;
  private smoothedPlayerWake = 0;
  private lastMoveSpeed = 0;
  private prevCamFloorY = Number.NaN;
  private targetFogDensity = 0.015;
  private targetWeatherColor: THREE.Color = _weatherColCalm;
  private targetWeatherOpacity = 0.24;
  private activeWeatherDay = -1;
  private chaoticEraActive = false;
  private sunRisesSoFar = 0;
  private quietHourStillSec = 0;
  private chaoticEraDwellSec = 0;
  private quietHourProgress = 0;
  private quietHourRings: THREE.Mesh[] = [];
  private simTime = 0;
  private frameCounter = 0;
  private wpLastQx = NaN;
  private wpLastQz = NaN;
  private wpLastId = '';
  private lastGuideMarkerHex = -1;
  private lastTargetRingHex = -1;
  private lastSanctuaryLightHex = -1;
  private lastShadowSnapX = Infinity;
  private lastShadowSnapY = Infinity;
  private lastShadowSnapZ = Infinity;
  private lastFrameTime = performance.now();
  private lastHudEmit = 0;
  private lastHudSnapshot: HudSnapshot | null = null;
  private cachedNearbyPrompt: HudSnapshot['nearbyPrompt'] = null;
  private cachedWorldPromptPos: WorldPromptScreenPos | null = null;
  private cachedEdgeArrow: EdgeArrow | null = null;
  private readonly minimapBlipSlotA: MinimapBlip[] = Array.from({ length: 14 }, () => ({ dx: 0, dz: 0, kind: 'droplet' }));
  private readonly minimapBlipSlotB: MinimapBlip[] = Array.from({ length: 14 }, () => ({ dx: 0, dz: 0, kind: 'droplet' }));
  private minimapBlipOutA: MinimapBlip[] = [];
  private minimapBlipOutB: MinimapBlip[] = [];
  private minimapBlipFlip = false;
  private cachedMinimapBlips: MinimapBlip[] = [];
  private lastHudPatiencePct = 0;
  private lastHudChapProg = -1;
  private lastHudQhPct = -1;
  private lastHudEvapRatio = -1;
  private cachedExitId = 'exit_ch1';
  private cachedExitReady = false;
  private prevExitReady = false;
  private exitReadyDirty = true;
  private lastExitReadyCheck = 0;
  private stepAudioCooldown = 0;
  private wasSwimming = false;
  private swimWakeCooldown = 0;
  private patienceTimer = 0;
  private baronGustTimer = 14;
  private baronGustWarning = false;
  private baronGustActiveTimer = 0;
  private ch3EvapClock = 0;
  private quietStandTimer = 0;
  private whisperCooldown = 0;
  private whisperedNpcs = new Set<string>();
  private rollingFrameMs = 16.6;
  private drsScale = 1.0;
  private lastDrsCheck = 0;
  private activeDialogueAnchor: { x: number; y: number; z: number } | null = null;
  private activeDialogueDismissRadius = 3.8;
  private currentMicroClimate: MicroClimateKind = 'neutral';
  private inThermalUpdraft = false;
  private frostChillActive = false;
  private dewBounceCooldown = 0;
  private tactileFx: TactileFxState = createTactileFxState();

  // Input & Hover state
  private keysHeld = new Set<string>();
  private virtualStick = { x: 0, y: 0 };
  private raycaster = new THREE.Raycaster();
  private leftDownInfo = { x: 0, y: 0, time: 0, shift: false, active: false };
  private leftButtonHeld = false;
  private rightButtonHeld = false;
  private rightPendingJump = false;
  private rightDownEngagedDual = false;
  private dualMouseSteerActive = false;
  private lastPointerClient = { x: 0, y: 0 };
  private hoveredItemId: string | null = null;
  private hoveredItemLabel: string | null = null;
  private lastHoverRaycast = 0;
  private cachedCanvasRect = { left: 0, top: 0, width: 1280, height: 720 };
  private canvasRectDirty = true;
  private viewportWidth = 1280;
  private viewportHeight = 720;
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;
  private camCfg: ResponsiveCameraConfig;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialSave: GameSaveState,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = initialSettings;
    this.saveState = initialSave;
    this.callbacks = callbacks;
    this.isMobileDevice = detectMobileGpuDevice();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(200, container.clientHeight || window.innerHeight);
    this.viewportWidth = width;
    this.viewportHeight = height;

    this.renderer = createSafeWebGLRenderer(this.isMobileDevice);
    const glCtx = this.renderer.getContext();
    this.isSoftwareGl = detectSoftwareRendererFromContext(glCtx);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setClearColor(0x08131d, 1);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.position = 'absolute';
    this.renderer.domElement.style.inset = '0';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);
    this.callbacks.onLoadProgress?.({ percent: 8, stage: 'webgl_renderer', ready: false });

    this.supportsHalfFloat = probeHalfFloatRenderTargetSupport(this.renderer);
    this.supportsVertexTextures = Number(glCtx.getParameter(glCtx.MAX_VERTEX_TEXTURE_IMAGE_UNITS) ?? 0) > 0;
    this.policy = resolveRenderPipelinePolicy({
      isSoftwareGl: this.isSoftwareGl,
      isMobileDevice: this.isMobileDevice,
      supportsHalfFloat: this.supportsHalfFloat,
      supportsVertexTextures: this.supportsVertexTextures,
      composerFailed: this.composerFailed,
      graphics: initialSettings.graphics,
    });

    this.scene = new THREE.Scene();
    this.camCfg = getResponsiveCameraConfig(width / height);
    this.camera = new THREE.PerspectiveCamera(this.camCfg.fov, width / height, 0.2, 640);
    // Start immediately in intimate macro Title framing (responsive for portrait & desktop)
    this.camera.position.set(
      this.playerPos.x + this.camCfg.titleCamOffset.x,
      this.playerPos.y + this.camCfg.titleCamOffset.y,
      this.playerPos.z + this.camCfg.titleCamOffset.z
    );
    this.camera.lookAt(
      this.playerPos.x + this.camCfg.titleLookOffset.x,
      this.playerPos.y + this.camCfg.titleLookOffset.y,
      this.playerPos.z + this.camCfg.titleLookOffset.z
    );

    // Full Orbit / Zoom / Pan controller tailored for slow-quest comfort (PC & Mobile)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 46.0;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.45;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.85;
    // Left Drag = Orbit (Shift+Left = Pan natively), Middle Drag = Pan, Right-Click stays free for Jump!
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: null as unknown as THREE.MOUSE,
    };
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.enabled = false;
    this.controls.addEventListener('start', () => {
      this.isResettingCamera = false;
    });

    // Contrasting nocturnal moonlight rig
    this.hemiLight = new THREE.HemisphereLight(
      0x26486e,
      0x070e0c,
      this.policy.usePmrem ? 0.36 : 0.68
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xaad4ff, 2.55);
    this.keyLight.position.set(11, 18, 12);
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 22;
    this.keyLight.shadow.camera.bottom = -22;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 62;
    this.keyLight.shadow.radius = 2.6;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.018;
    this.scene.add(this.keyLight.target);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.96);
    this.rimLight.position.set(-14, 7, -14);
    this.scene.add(this.rimLight);

    // Proposal #1: Adaptive Biome Bounce-Light Rig (soft upward fill simulating moss/water/tile bounce)
    this.bounceLight = new THREE.DirectionalLight(0x1f6f58, 0.54);
    this.bounceLight.position.set(-10, -4, -9);
    this.scene.add(this.bounceLight);

    // Subtle warm personal glow near Tikhon so she looks warm & alive against cool night shadows
    this.heroLight = new THREE.PointLight(0xffdfb8, 1.15, 8.5, 1.5);
    this.heroLight.position.set(0.8, 2.2, 7.0);
    this.scene.add(this.heroLight);

    // Water Sense visual compass dial, sonar ring & sculpted brass/crystal needle around Tikhon
    const senseDialParts: Array<{ geo: THREE.BufferGeometry; hex: number }> = [
      { geo: new THREE.RingGeometry(1.38, 1.56, 48), hex: 0x38bdf8 },
      { geo: new THREE.RingGeometry(1.16, 1.22, 48), hex: 0xfbbf24 },
    ];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const isCardinal = i % 2 === 0;
      const tick = new THREE.PlaneGeometry(isCardinal ? 0.065 : 0.04, isCardinal ? 0.24 : 0.14);
      tick.rotateZ(-ang);
      tick.translate(Math.sin(ang) * 1.46, Math.cos(ang) * 1.46, 0.005);
      senseDialParts.push({ geo: tick, hex: isCardinal ? 0xfde68a : 0x7dd3fc });
    }
    this.senseRing = new THREE.Mesh(
      buildVertexColoredMergedGeometry(senseDialParts),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.senseRing.rotation.x = -Math.PI / 2;
    this.senseRing.position.y = 0.12;
    this.senseRing.visible = false;
    this.scene.add(this.senseRing);

    const waveParts: Array<{ geo: THREE.BufferGeometry; hex: number }> = [
      { geo: new THREE.RingGeometry(0.9, 1.07, 44), hex: 0x38bdf8 },
      { geo: new THREE.RingGeometry(0.68, 0.74, 40), hex: 0x99f6e4 },
    ];
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const pip = new THREE.CircleGeometry(0.064, 4);
      pip.scale(1.4, 0.72, 1);
      pip.rotateZ(ang);
      pip.translate(Math.cos(ang) * 0.99, Math.sin(ang) * 0.99, 0.006);
      waveParts.push({ geo: pip, hex: 0xe0f2fe });
    }
    this.senseWaveRing = new THREE.Mesh(
      buildVertexColoredMergedGeometry(waveParts),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.senseWaveRing.rotation.x = -Math.PI / 2;
    this.senseWaveRing.position.y = 0.16;
    this.senseWaveRing.visible = false;
    this.scene.add(this.senseWaveRing);

    const spearTip = new THREE.ConeGeometry(0.19, 0.56, 6);
    spearTip.rotateX(Math.PI / 2);
    spearTip.translate(0, 0, 0.28);
    const spearSpine = new THREE.BoxGeometry(0.036, 0.16, 0.36);
    spearSpine.translate(0, 0.07, -0.02);
    const wingL = new THREE.ConeGeometry(0.12, 0.34, 4);
    wingL.scale(0.28, 1, 1.15);
    wingL.rotateX(-Math.PI / 2);
    wingL.rotateY(-0.38);
    wingL.translate(-0.13, 0, -0.14);
    const wingR = new THREE.ConeGeometry(0.12, 0.34, 4);
    wingR.scale(0.28, 1, 1.15);
    wingR.rotateX(-Math.PI / 2);
    wingR.rotateY(0.38);
    wingR.translate(0.13, 0, -0.14);
    const tailRing = new THREE.TorusGeometry(0.095, 0.025, 6, 16);
    tailRing.rotateX(Math.PI / 2);
    tailRing.translate(0, 0, -0.25);

    this.senseArrow = new THREE.Mesh(
      buildVertexColoredMergedGeometry([
        { geo: spearTip, hex: 0x7dd3fc },
        { geo: spearSpine, hex: 0x38bdf8 },
        { geo: wingL, hex: 0xf59e0b },
        { geo: wingR, hex: 0xf59e0b },
        { geo: tailRing, hex: 0xfde68a },
      ]),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.senseArrow.position.y = 0.38;
    this.senseArrow.visible = false;
    this.scene.add(this.senseArrow);

    // 3 pooled Quiet Hour meditation mist/memory rings around Tikhon (shared sculpted mandala geometry)
    const qhOuter = new THREE.RingGeometry(0.84, 0.97, 36);
    const qhInner = new THREE.RingGeometry(0.67, 0.72, 32);
    const qhParts: THREE.BufferGeometry[] = [
      normalizeGeometryPart(qhOuter),
      normalizeGeometryPart(qhInner),
    ];
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      const tick = new THREE.CircleGeometry(0.068, 4);
      tick.scale(1.45, 0.65, 1);
      tick.rotateZ(ang);
      tick.translate(Math.cos(ang) * 0.78, Math.sin(ang) * 0.78, 0.004);
      qhParts.push(normalizeGeometryPart(tick));
    }
    const qhGeo = mergeGeometries(qhParts, false);
    for (let k = 0; k < qhParts.length; k++) qhParts[k].dispose();
    for (let i = 0; i < 3; i++) {
      const qhRing = new THREE.Mesh(
        qhGeo,
        new THREE.MeshBasicMaterial({
          color: 0x5eead4,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      qhRing.rotation.x = -Math.PI / 2;
      qhRing.visible = false;
      this.scene.add(qhRing);
      this.quietHourRings.push(qhRing);
    }

    // Zero-GC Pooled Particle Ring Buffer (sculpted faceted droplet LatheGeometry)
    const pCount = 72;
    const pGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.088),
        new THREE.Vector2(0.062, -0.052),
        new THREE.Vector2(0.086, -0.006),
        new THREE.Vector2(0.058, 0.056),
        new THREE.Vector2(0.018, 0.105),
        new THREE.Vector2(0.0, 0.128),
      ],
      10
    );
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.82,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, pCount);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.visible = false;
    const pArr = this.particleMesh.instanceMatrix.array;
    for (let i = 0; i < pCount; i++) {
      this.particlePool.push({
        pos: new THREE.Vector3(0, -50, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        wasAlive: false,
      });
      writeInstanceTRS(pArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Proposal #1: Zero-GC Pooled Acoustic Dew Ripples (16 expanding sculpted dual-concentric rings)
    const rCount = 16;
    const rOuter = new THREE.RingGeometry(0.41, 0.52, 28);
    rOuter.rotateX(-Math.PI / 2);
    const rInner = new THREE.RingGeometry(0.24, 0.3, 24);
    rInner.rotateX(-Math.PI / 2);
    rInner.translate(0, 0.008, 0);
    const rParts = [normalizeGeometryPart(rOuter), normalizeGeometryPart(rInner)];
    const rGeo = mergeGeometries(rParts, false);
    for (let k = 0; k < rParts.length; k++) rParts[k].dispose();
    const rMat = new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rippleMesh = new THREE.InstancedMesh(rGeo, rMat, rCount);
    this.rippleMesh.frustumCulled = false;
    this.rippleMesh.visible = false;
    const rArr = this.rippleMesh.instanceMatrix.array;
    for (let i = 0; i < rCount; i++) {
      this.ripplePool.push({ x: 0, y: -50, z: 0, life: 0, maxLife: 0.75, maxScale: 3, wasAlive: false });
      writeInstanceTRS(rArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
    }
    this.rippleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rippleMesh);

    // Proposal #2: Bioluminescent Spore-Firefly Flock (72 glowing sculpted tailed micro-spores across expanded 68m ring)
    const fCount = 72;
    const fCore = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.075),
        new THREE.Vector2(0.018, -0.045),
        new THREE.Vector2(0.046, -0.012),
        new THREE.Vector2(0.062, 0.016),
        new THREE.Vector2(0.044, 0.048),
        new THREE.Vector2(0.0, 0.064),
      ],
      10
    );
    const fHalo = new THREE.TorusGeometry(0.072, 0.009, 5, 14);
    fHalo.rotateX(Math.PI / 2 - 0.35);
    const fParts = [normalizeGeometryPart(fCore), normalizeGeometryPart(fHalo)];
    const fGeo = mergeGeometries(fParts, false);
    for (let k = 0; k < fParts.length; k++) fParts[k].dispose();
    const fMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
    });
    this.fireflyMesh = new THREE.InstancedMesh(fGeo, fMat, fCount);
    this.fireflyMesh.frustumCulled = false;
    const fArr = this.fireflyMesh.instanceMatrix.array;
    const palette = [new THREE.Color(0x5eead4), new THREE.Color(0x93c5fd), new THREE.Color(0xfef08a)];
    for (let i = 0; i < fCount; i++) {
      const shellR = 7 + ((i * 19) % 61);
      const ang = i * 2.3999632; // Golden-angle phyllotaxis spiral across biome
      const bx = Math.cos(ang) * shellR;
      const bz = Math.sin(ang) * shellR - 2;
      const by = 0.65 + ((i * 13) % 24) / 10;
      this.fireflyData.push({
        bx,
        by,
        bz,
        phase: i * 0.83,
        speed: 0.65 + (i % 5) * 0.16,
        radius: 1.1 + (i % 4) * 0.45,
        wasVisible: true,
      });
      writeInstanceTRS(fArr, i, bx, by, bz, 1, 1, 1);
      this.fireflyMesh.setColorAt(i, palette[i % palette.length]);
    }
    this.fireflyMesh.instanceMatrix.needsUpdate = true;
    if (this.fireflyMesh.instanceColor) this.fireflyMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.fireflyMesh);

    // Volumetric sun/moon light shafts (single-draw-call InstancedMesh with soft Fresnel & vertical fade)
    const shaftCount = this.isMobileDevice ? 4 : 6;
    const shaftGeo = new THREE.CylinderGeometry(0.55, 2.75, 20.0, 20, 1, true);
    const shaftMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x9eeeff) },
        uOpacity: { value: this.isSoftwareGl ? 0.085 : 0.11 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vec3 worldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          #else
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vec3 worldNormal = normalize(mat3(modelMatrix) * normal);
          #endif
          vec4 mvPos = viewMatrix * worldPos;
          vViewNormal = normalize(mat3(viewMatrix) * worldNormal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          float edgeSoft = max(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0001);
          edgeSoft = pow(edgeSoft, 2.6);
          float vertFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
          float shimmer = 0.82 + 0.18 * sin(uTime * 0.42 + vUv.y * 5.0 + vUv.x * 6.2831);
          float alpha = edgeSoft * vertFade * shimmer * uOpacity;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const shaftInst = new THREE.InstancedMesh(shaftGeo, shaftMat, shaftCount);
    shaftInst.frustumCulled = false;
    const sDummy = new THREE.Object3D();
    for (let i = 0; i < shaftCount; i++) {
      const ang = (i / shaftCount) * Math.PI * 2 + 0.65;
      const dist = 10.5 + (i % 3) * 5.0;
      sDummy.position.set(Math.cos(ang) * dist, 8.2, Math.sin(ang) * dist - 2.5);
      sDummy.rotation.set(0.16, ang * 0.35, -0.32);
      const sc = 0.9 + (i % 3) * 0.28;
      sDummy.scale.set(sc, 1.0, sc);
      sDummy.updateMatrix();
      shaftInst.setMatrixAt(i, sDummy.matrix);
    }
    shaftInst.instanceMatrix.needsUpdate = true;
    shaftInst.matrixAutoUpdate = false;
    shaftInst.updateMatrix();
    this.lightShaftsMesh = shaftInst;
    this.scene.add(shaftInst);

    // Biome Weather FX (single-draw-call InstancedMesh around camera/player, sculpted tapered droplet Lathe)
    const wCount = this.isMobileDevice ? 48 : 80;
    const wGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.21),
        new THREE.Vector2(0.022, -0.11),
        new THREE.Vector2(0.026, -0.02),
        new THREE.Vector2(0.015, 0.09),
        new THREE.Vector2(0.005, 0.175),
        new THREE.Vector2(0.0, 0.21),
      ],
      8
    );
    const wMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.weatherFxMesh = new THREE.InstancedMesh(wGeo, wMat, wCount);
    this.weatherFxMesh.frustumCulled = false;
    const wArr = this.weatherFxMesh.instanceMatrix.array;
    for (let i = 0; i < wCount; i++) {
      this.weatherFxData.push({
        ox: ((i * 73) % 280) / 10 - 14,
        oy: ((i * 41) % 90) / 10,
        oz: ((i * 119) % 280) / 10 - 14,
        speed: 0.8 + (i % 5) * 0.18,
        phase: i * 0.67,
      });
      writeInstanceTRS(wArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
    }
    this.weatherFxMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.weatherFxMesh);

    // Proposal #2/#3: Zero-GC Pooled Dew-Sonar Spray & Flourish Sparkle Jet (sculpted raindrop Lathe)
    const jCount = 28;
    const jGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.072),
        new THREE.Vector2(0.054, -0.048),
        new THREE.Vector2(0.072, -0.012),
        new THREE.Vector2(0.046, 0.042),
        new THREE.Vector2(0.016, 0.085),
        new THREE.Vector2(0.0, 0.105),
      ],
      10
    );
    const jMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.6,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.dewJetMesh = new THREE.InstancedMesh(jGeo, jMat, jCount);
    this.dewJetMesh.frustumCulled = false;
    this.dewJetMesh.visible = false;
    const jArr = this.dewJetMesh.instanceMatrix.array;
    for (let i = 0; i < jCount; i++) {
      this.dewJetPool.push({
        pos: new THREE.Vector3(0, -50, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.65,
        scale: 1,
        wasAlive: false,
      });
      writeInstanceTRS(jArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
      this.dewJetMesh.setColorAt(i, _jetSprayCol);
    }
    this.dewJetMesh.instanceMatrix.needsUpdate = true;
    if (this.dewJetMesh.instanceColor) this.dewJetMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.dewJetMesh);

    // Pooled ballistic Dew-Bolt hydro-comet projectiles (12 bolts, pointing along +Z)
    const bCount = 12;
    const boltBody = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.26),
        new THREE.Vector2(0.048, -0.14),
        new THREE.Vector2(0.115, 0.02),
        new THREE.Vector2(0.1, 0.12),
        new THREE.Vector2(0.045, 0.21),
        new THREE.Vector2(0.0, 0.26),
      ],
      12
    );
    boltBody.rotateX(Math.PI / 2);
    const boltCollar = new THREE.TorusGeometry(0.105, 0.022, 6, 16);
    boltCollar.translate(0, 0, 0.02);
    const boltFinParts: Array<{ geo: THREE.BufferGeometry; hex: number }> = [
      { geo: boltBody, hex: 0xe0f2fe },
      { geo: boltCollar, hex: 0x7dd3fc },
    ];
    for (let f = 0; f < 3; f++) {
      const fin = new THREE.ConeGeometry(0.055, 0.18, 4);
      fin.scale(0.32, 1, 0.85);
      fin.rotateX(-Math.PI / 2);
      fin.rotateZ((f / 3) * Math.PI * 2);
      fin.translate(Math.sin((f / 3) * Math.PI * 2) * 0.085, Math.cos((f / 3) * Math.PI * 2) * 0.085, -0.12);
      boltFinParts.push({ geo: fin, hex: 0x38bdf8 });
    }
    const bGeo = buildVertexColoredMergedGeometry(boltFinParts);
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.9,
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.94,
    });
    this.dewBoltMesh = new THREE.InstancedMesh(bGeo, bMat, bCount);
    this.dewBoltMesh.frustumCulled = false;
    this.dewBoltMesh.visible = false;
    const bArr = this.dewBoltMesh.instanceMatrix.array;
    for (let i = 0; i < bCount; i++) {
      this.dewBoltPool.push({
        active: false,
        pos: new THREE.Vector3(0, -50, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1.25,
      });
      writeInstanceTRS(bArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
      this.dewBoltMesh.setColorAt(i, _boltCol);
    }
    this.dewBoltMesh.instanceMatrix.needsUpdate = true;
    if (this.dewBoltMesh.instanceColor) this.dewBoltMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.dewBoltMesh);

    this.applyGraphicsQuality();
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastFrameTime = performance.now();
    void this.initAsyncPipeline(initialSave);
  }

  private yieldFrame(): Promise<void> {
    return new Promise((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  }

  private async initAsyncPipeline(initialSave: GameSaveState) {
    try {
      await this.yieldFrame();
      if (this.disposed) return;

      // Lightweight equirectangular studio reflection probe (avoids heavy RoomEnvironment 3D scene shaders)
      if (this.policy.usePmrem) {
        this.callbacks.onLoadProgress?.({ percent: 12, stage: 'env_probe', ready: false });
        try {
          const pmrem = new THREE.PMREMGenerator(this.renderer);
          const studioTex = createStudioEnvDataTexture();
          this.scene.environment = pmrem.fromEquirectangular(studioTex).texture;
          this.scene.environmentIntensity = 0.45;
          studioTex.dispose();
          pmrem.dispose();
          this.hemiLight.intensity = 0.36;
        } catch {
          this.scene.environment = null;
        }
      }

      const mats = await createMaterialBankAsync(this.renderer, this.policy.disableTransmissionFbo, {
        textureScale: this.policy.textureScale,
        useDisplacementMap: this.policy.useDisplacementMap,
        hasEnvironment: Boolean(this.scene.environment),
        onProgress: (percent, stage) => {
          if (!this.disposed) {
            this.callbacks.onLoadProgress?.({ percent, stage, ready: false });
          }
        },
      });
      if (this.disposed) {
        mats.dispose();
        return;
      }
      this.mats = mats;

      this.callbacks.onLoadProgress?.({ percent: 64, stage: 'hero_rig', ready: false });
      await this.yieldFrame();
      if (this.disposed) return;

      this.tikhon = createTikhonRig(mats);
      this.tikhon.setPattern(initialSave.activePattern);
      this.scene.add(this.tikhon.root);

      this.footprintPool = createFootprintPool(mats);
      this.scene.add(this.footprintPool.mesh);

      // Slowly drifting nocturnal dust motes & spores (220 across 118m radius for expanded world)
      const moteCount = 220;
      const mGeo = new THREE.SphereGeometry(0.06, 6, 6);
      const moteData = new Float32Array(moteCount * 4);
      for (let i = 0; i < moteCount; i++) {
        moteData[i * 4 + 0] = i * 0.7;
        moteData[i * 4 + 1] = 0.25 + (i % 5) * 0.08;
        moteData[i * 4 + 2] = 0.55 + (i % 4) * 0.25;
        moteData[i * 4 + 3] = 0;
      }
      mGeo.setAttribute('aMoteData', new THREE.InstancedBufferAttribute(moteData, 4));
      this.ambientMotesMesh = new THREE.InstancedMesh(mGeo, mats.moteMat, moteCount);
      this.ambientMotesMesh.frustumCulled = false;
      const mArr = this.ambientMotesMesh.instanceMatrix.array;
      for (let i = 0; i < moteCount; i++) {
        const mx = Math.sin(i * 1.7) * 118;
        const mz = Math.cos(i * 2.3) * 118 - 4;
        const my = 0.5 + ((i * 17) % 36) / 10;
        writeInstanceTRS(mArr, i, mx, my, mz, 1, 1, 1);
      }
      this.ambientMotesMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(this.ambientMotesMesh);

      // Diegetic Firefly Waypoint Trail (16 glowing teardrop wisps guiding along the terrain contours in Full Guide Mode)
      const wpDrop = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.14),
          new THREE.Vector2(0.088, -0.092),
          new THREE.Vector2(0.115, -0.025),
          new THREE.Vector2(0.084, 0.055),
          new THREE.Vector2(0.034, 0.128),
          new THREE.Vector2(0.0, 0.168),
        ],
        12
      );
      const wpAura = new THREE.TorusGeometry(0.155, 0.013, 6, 18);
      wpAura.rotateX(Math.PI / 2 - 0.32);
      const wpParts = [normalizeGeometryPart(wpDrop), normalizeGeometryPart(wpAura)];
      const wpGeo = mergeGeometries(wpParts, false);
      for (let k = 0; k < wpParts.length; k++) wpParts[k].dispose();
      this.waypointTrailMesh = new THREE.InstancedMesh(wpGeo, mats.waypointMoteMat, this.waypointCount);
      this.waypointTrailMesh.frustumCulled = false;
      this.waypointTrailMesh.visible = false;
      const wpArr = this.waypointTrailMesh.instanceMatrix.array;
      for (let i = 0; i < this.waypointCount; i++) {
        writeInstanceTRS(wpArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
      }
      this.waypointTrailMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(this.waypointTrailMesh);

      // World Target Floating Astrolabe Crystal Marker (Subtle & Full Guide Mode)
      const gmSpire = new THREE.OctahedronGeometry(0.21, 0);
      gmSpire.scale(0.82, 1.48, 0.82);
      const gmEquatorial = new THREE.TorusGeometry(0.32, 0.024, 6, 26);
      gmEquatorial.rotateX(Math.PI / 2 - 0.25);
      const gmMeridian = new THREE.TorusGeometry(0.38, 0.02, 6, 26);
      gmMeridian.rotateY(0.45);
      const gmApex = new THREE.OctahedronGeometry(0.055, 0);
      gmApex.translate(0, 0.44, 0);
      const gmNadir = new THREE.OctahedronGeometry(0.045, 0);
      gmNadir.translate(0, -0.44, 0);
      const gmGeo = buildVertexColoredMergedGeometry([
        { geo: gmSpire, hex: 0xffffff },
        { geo: gmEquatorial, hex: 0xfff8dc },
        { geo: gmMeridian, hex: 0xe0f2fe },
        { geo: gmApex, hex: 0xffffff },
        { geo: gmNadir, hex: 0xffffff },
      ]);
      const gmMat = new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.guideMarkerMesh = new THREE.Mesh(gmGeo, gmMat);
      this.guideMarkerMesh.visible = false;
      this.guideMarkerMesh.renderOrder = 4;
      this.scene.add(this.guideMarkerMesh);

      // Target Proximity Ground Ring (Full Guide Mode only when < 6.5m)
      const trGeo = new THREE.TorusGeometry(1.15, 0.048, 8, 32);
      const trMat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.targetRingMesh = new THREE.Mesh(trGeo, trMat);
      this.targetRingMesh.rotation.x = -Math.PI / 2;
      this.targetRingMesh.visible = false;
      this.targetRingMesh.renderOrder = 3;
      this.scene.add(this.targetRingMesh);

      this.callbacks.onLoadProgress?.({ percent: 74, stage: 'hero_rig', ready: false });
      // Render an early atmospheric sky/hero backdrop before biome construction so the viewport isn't raw black void
      this.renderSceneFrame();
      this.callbacks.onLoadProgress?.({ percent: 82, stage: 'biome_world', ready: false });
      await this.yieldFrame();
      if (this.disposed) return;

      const activeSave = this.pendingExternalState?.saveState ?? initialSave;
      this.saveState = activeSave;
      try {
        this.loadChapterBiome(activeSave.chapter);
      } catch {
        // Fallback: still allow loop & camera to run if biome assets hit a transient WebGL error
      }

      if (!this.isSoftwareGl && !this.isMobileDevice) {
        this.callbacks.onLoadProgress?.({ percent: 92, stage: 'shader_compile', ready: false });
        await this.yieldFrame();
        if (this.disposed) return;
        const rendererWithAsync = this.renderer as THREE.WebGLRenderer & {
          compileAsync?: (scene: THREE.Object3D, camera: THREE.Camera) => Promise<void>;
        };
        if (typeof rendererWithAsync.compileAsync === 'function') {
          await Promise.race([
            rendererWithAsync.compileAsync(this.scene, this.camera).catch(() => {}),
            new Promise<void>((resolve) => setTimeout(resolve, 550)),
          ]);
          if (this.disposed) return;
        } else {
          try {
            this.renderer.compile(this.scene, this.camera);
          } catch {
            // ignore transient shader warmup errors
          }
        }
      }

      this.isReady = true;
      if (this.pendingDeviceState) {
        this.syncExternalState(this.pendingDeviceState);
        this.pendingDeviceState = null;
      }
      if (this.pendingExternalState) {
        const pending = this.pendingExternalState;
        this.pendingExternalState = null;
        this.syncExternalState(pending.screenState, pending.settings, pending.saveState);
      }
      this.callbacks.onLoadProgress?.({ percent: 100, stage: 'ready', ready: true });
      this.lastFrameTime = performance.now();
      this.tick();
    } catch {
      if (!this.disposed) {
        this.isReady = true;
        this.callbacks.onLoadProgress?.({ percent: 100, stage: 'ready', ready: true });
        this.lastFrameTime = performance.now();
        this.tick();
      }
    }
  }

  private disposeComposerPasses(composer: EffectComposer) {
    const passes = composer.passes as Array<{ dispose?: () => void; material?: THREE.Material }>;
    for (let i = 0; i < passes.length; i++) {
      const pass = passes[i];
      if (typeof pass.dispose === 'function') {
        pass.dispose();
      } else if (pass.material) {
        pass.material.dispose();
      }
    }
    composer.dispose();
  }

  private setupComposer(width: number, height: number) {
    if (this.composer) {
      this.disposeComposerPasses(this.composer);
      this.composer = null;
    }
    this.bloomPass = null;
    this.vignettePass = null;
    this.composerVerifyFrames = 0;

    if (!this.policy.useComposer) {
      this.composer = null;
      return;
    }
    const q = this.settings.graphics;

    try {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));

      // Selective HDR Bloom: high threshold (0.92) catches only emissive droplets, magic rings, spiderwebs & portal
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(Math.max(64, Math.floor(width / 2)), Math.max(64, Math.floor(height / 2))),
        q === 'cinematic' ? 0.62 : 0.48,
        0.52,
        0.92
      );
      composer.addPass(bloom);
      this.bloomPass = bloom;

      // Mystical cool nocturnal color grading pass
      composer.addPass(new ShaderPass(ColorGradingShader));

      if (q === 'cinematic') {
        composer.addPass(new ShaderPass(ChromaticShader));
      }

      const vig = new ShaderPass(VignetteShader);
      vig.uniforms['offset'].value = 0.98;
      vig.uniforms['darkness'].value = 1.08;
      composer.addPass(vig);
      this.vignettePass = vig;

      composer.addPass(new OutputPass());
      this.composer = composer;
    } catch {
      this.composerFailed = true;
      this.composer = null;
    }
  }

  private applyGraphicsQuality() {
    const q = this.settings.graphics;
    if (this.activeQualityRendered === q) return;
    this.activeQualityRendered = q;

    this.policy = resolveRenderPipelinePolicy({
      isSoftwareGl: this.isSoftwareGl,
      isMobileDevice: this.isMobileDevice,
      supportsHalfFloat: this.supportsHalfFloat,
      supportsVertexTextures: this.supportsVertexTextures,
      composerFailed: this.composerFailed,
      graphics: q,
    });

    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(200, this.container.clientHeight || window.innerHeight);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.policy.pixelRatioCap) * this.drsScale);
    this.renderer.shadowMap.enabled = this.policy.useShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.keyLight.castShadow = this.policy.useShadows;

    if (this.policy.useShadows) {
      const size = this.policy.shadowMapSize;
      if (this.keyLight.shadow.mapSize.width !== size) {
        this.keyLight.shadow.mapSize.set(size, size);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
    }

    this.setupComposer(width, height);
  }

  private loadChapterBiome(chapter: ChapterId) {
    if (!this.mats) return;
    if (this.biome) {
      this.scene.remove(this.biome.group);
      this.biome.dispose();
    }
    const seed = this.saveState.worldSeed ?? 0;
    this.biome = buildBiome(chapter, this.mats, this.settings.graphics, seed);
    this.biome.syncPuzzleVisuals(this.saveState);
    this.scene.add(this.biome.group);
    this.activeChapterRendered = chapter;
    this.activeWorldSeedRendered = seed;
    this.wpLastId = '';
    this.wpLastQx = NaN;
    this.wpLastQz = NaN;
    this.lastSanctuaryLightHex = -1;
    this.lastShadowSnapX = Infinity;
    this.prevCamFloorY = Number.NaN;
    this.cachedExitReady = isChapterExitReady(this.saveState);
    this.prevExitReady = this.cachedExitReady;
    this.exitReadyDirty = false;
    this.cachedSemyonItem = null;
    this.cachedClogItem = null;
    this.cachedNpcItems = [];
    for (let i = 0; i < this.biome.interactables.length; i++) {
      const it = this.biome.interactables[i];
      if (it.id === 'npc_semyon') this.cachedSemyonItem = it;
      if (it.puzzleTag === 'ch6_clog') this.cachedClogItem = it;
      if (it.kind === 'npc' || it.kind === 'shop') this.cachedNpcItems.push(it);
    }

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(this.biome.skyColor);
    } else {
      this.scene.background = new THREE.Color(this.biome.skyColor);
    }
    this.renderer.setClearColor(this.biome.skyColor, 1);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(this.biome.skyColor);
      this.scene.fog.density = this.biome.fogDensity;
    } else {
      this.scene.fog = new THREE.FogExp2(this.biome.skyColor, this.biome.fogDensity);
    }
    this.targetFogDensity = this.biome.fogDensity;
    this.keyLight.color.setHex(this.biome.keyLightColor);
    this.keyLight.intensity = this.biome.keyLightIntensity;
    this.hemiLight.color.setHex(this.biome.hemiSky);
    this.hemiLight.groundColor.setHex(this.biome.hemiGround);
    const bounceHex =
      chapter === 2
        ? 0x22799c
        : chapter === 3
          ? 0x5b6c46
          : chapter === 4
            ? 0x524432
            : chapter === 5
              ? 0x6b583e
              : chapter === 7
                ? 0x165359
                : chapter === 8
                  ? 0x1e4d6b
                  : chapter === 9
                    ? 0x425b7d
                    : chapter === 10
                      ? 0x364770
                      : chapter === 11
                        ? 0x6b4728
                        : chapter === 12
                          ? 0x385970
                          : chapter === 13
                            ? 0x6b4222
                            : chapter === 14
                              ? 0x5c5328
                              : 0x1f6f58;
    this.bounceLight.color.setHex(bounceHex);
    this.bounceLight.intensity = chapter === 5 || chapter === 13 || chapter === 14 ? 0.56 : 0.48;
    const rimHex =
      chapter === 4
        ? 0xc084fc
        : chapter === 5
          ? 0xfbbf24
          : chapter === 6
            ? 0x5eead4
            : chapter === 7 || chapter === 8
              ? 0x2dd4bf
              : chapter === 9 || chapter === 10
                ? 0x93c5fd
                : chapter === 11
                  ? 0xfb923c
                  : chapter === 12
                    ? 0xbae6fd
                    : chapter === 13
                      ? 0xf59e0b
                      : chapter === 14
                        ? 0xfde047
                        : 0x38bdf8;
    this.rimLight.color.setHex(rimHex);
    this.rimLight.intensity = chapter === 5 ? 0.84 : chapter === 6 || chapter === 8 || chapter === 14 ? 1.05 : 0.96;
    this.renderer.toneMappingExposure =
      chapter === 4 || chapter === 7
        ? 1.08
        : chapter === 5 || chapter === 14
          ? 1.15
          : chapter === 6 || chapter === 10 || chapter === 12
            ? 1.14
            : 1.12;

    this.playerPos.copy(this.biome.spawnPoint);
    this.lastFollowedPlayerPos.copy(this.playerPos);
    this.playerVelY = 0;
    this.isGrounded = true;
    this.landingImpulse = 0;
    this.hasClickTarget = false;
    this.patienceTimer = 0;
    this.actionGesture = 'none';
    this.actionTimer = 0;
    this.baronGustTimer = 14;
    this.baronGustWarning = false;
    this.baronGustActiveTimer = 0;
    const spawnMicro = evaluateMicroClimate(
      chapter,
      this.playerPos.x,
      this.playerPos.z,
      _microClimateScratch
    );
    this.currentMicroClimate = spawnMicro.kind;
    this.cachedExitId = `exit_ch${chapter}`;
    this.inThermalUpdraft = evaluateThermalUpdraft(
      chapter,
      this.playerPos.x,
      this.playerPos.z,
      _thermalUpdraftScratch
    ).active;
    this.frostChillActive = isFrostColdExposure(
      chapter,
      spawnMicro.kind,
      this.isTun,
      this.isJelly
    );
    this.dewBounceCooldown = 0;
    this.ch3EvapClock = 0;
    this.quietStandTimer = 0;
    this.chaoticEraDwellSec = 0;
    this.quietHourStillSec = 0;
    this.arrivedTargetIds.clear();
    this.activeWpTarget = null;
    this.sunRisesSoFar = 0;
    this.chaoticEraActive = false;
    this.quietHourProgress = 0;
    this.whisperedNpcs.clear();
    this.hoveredItemId = null;
    this.hoveredItemLabel = null;
    this.activeDialogueAnchor = null;
    this.lastHudSnapshot = null;
    this.lastHudEmit = 0;
    this.endDualMouseSteer();
    this.leftButtonHeld = false;
    this.rightButtonHeld = false;
    this.rightPendingJump = false;

    if (this.screenState !== 'title') {
      this.snapGameplayCamera();
    }

    this.applyDailyWeatherFront(chapter, this.saveState.dayCount ?? 1);
  }

  private applyDailyWeatherFront(chapter: ChapterId, dayCount: number) {
    this.activeWeatherDay = dayCount;
    this.weatherCalmMaskApplied = false;
    const forecast = evaluateWeatherFront(dayCount, chapter);
    const front = forecast.front;
    this.weatherFront = front;
    this.weather =
      front === 'rain'
        ? 'rain'
        : front === 'heat'
          ? 'heat'
          : front === 'fog'
            ? 'mist'
            : 'calm';

    if (this.biome) {
      const fogScale = front === 'fog' ? 1.45 : front === 'rain' ? 1.12 : 1.0;
      this.targetFogDensity = this.biome.fogDensity * fogScale;
      if (!(this.scene.fog instanceof THREE.FogExp2)) {
        this.scene.fog = new THREE.FogExp2(this.biome.skyColor, this.targetFogDensity);
      } else {
        this.scene.fog.color.setHex(this.biome.skyColor);
      }
    }

    if (this.weather === 'rain') {
      this.targetWeatherColor = _weatherColRain;
      this.targetWeatherOpacity = 0.52;
    } else if (this.weather === 'heat') {
      this.targetWeatherColor = _weatherColHeat;
      this.targetWeatherOpacity = 0.42;
    } else if (this.weather === 'mist') {
      this.targetWeatherColor = _weatherColMist;
      this.targetWeatherOpacity = 0.36;
    } else {
      this.targetWeatherColor = _weatherColCalm;
      this.targetWeatherOpacity = 0.24;
    }
    audioEngine.setEnvironment(chapter, this.weather, this.isJelly, this.isTun);
    this.callbacks.onWeatherFrontObserved?.(front);
  }

  private snapGameplayCamera() {
    this.isResettingCamera = false;
    this.lastFollowedPlayerPos.copy(this.playerPos);
    const { gameplayTargetOffset, gameplayCamOffset } = this.camCfg;
    this.controls.target.set(
      this.playerPos.x + gameplayTargetOffset.x,
      this.playerPos.y + gameplayTargetOffset.y,
      this.playerPos.z + gameplayTargetOffset.z
    );
    this.camera.position.set(
      this.playerPos.x + gameplayCamOffset.x,
      this.playerPos.y + gameplayCamOffset.y,
      this.playerPos.z + gameplayCamOffset.z
    );
    this.controls.update();
  }

  public syncExternalState(
    screenOrDevice:
      | GameScreenState
      | { isMobile: boolean; inputMode: InputMode },
    settings?: GameSettings,
    saveState?: GameSaveState
  ) {
    if (typeof screenOrDevice === 'object' && screenOrDevice !== null) {
      if (!this.isReady) {
        this.pendingDeviceState = screenOrDevice;
      }
      this.deviceInputMode = screenOrDevice.inputMode;
      this.controls.rotateSpeed = screenOrDevice.isMobile ? 0.65 : 0.72;
      this.controls.zoomSpeed = screenOrDevice.isMobile ? 0.85 : 0.9;
      return;
    }

    if (!settings || !saveState) return;
    const screenState = screenOrDevice;
    if (!this.isReady) {
      this.pendingExternalState = { screenState, settings, saveState };
      this.screenState = screenState;
      this.settings = settings;
      this.saveState = saveState;
      return;
    }

    const prevScreen = this.screenState;
    this.screenState = screenState;
    this.settings = settings;
    this.saveState = saveState;
    this.exitReadyDirty = true;

    if (prevScreen !== screenState && screenState === 'playing') {
      this.keysHeld.clear();
      this.menuTunPreview = false;
      this.isTransitioning = false;
      this.hoveredItemId = null;
      this.hoveredItemLabel = null;
      if (saveState.barrelChallenge) {
        this.isTun = true;
      }
      if (prevScreen === 'title') {
        this.snapGameplayCamera();
      }
    }

    if (screenState !== 'playing') {
      this.hoveredItemId = null;
      this.hoveredItemLabel = null;
      this.endDualMouseSteer();
      this.leftButtonHeld = false;
      this.rightButtonHeld = false;
      this.rightPendingJump = false;
    }

    audioEngine.setMusicMode(screenState === 'title' ? 'menu' : 'adventure');
    this.tikhon?.setPattern(saveState.activePattern);

    const qualityChanged = this.activeQualityRendered !== settings.graphics;
    if (qualityChanged) {
      this.applyGraphicsQuality();
    }

    const nextSeed = saveState.worldSeed ?? 0;
    const seedChanged = this.activeWorldSeedRendered !== nextSeed;
    const biomeReloaded =
      this.activeChapterRendered !== saveState.chapter || qualityChanged || seedChanged;

    if (biomeReloaded) {
      this.loadChapterBiome(saveState.chapter);
    } else {
      this.biome?.syncPuzzleVisuals(saveState);
      if (this.activeWeatherDay !== (saveState.dayCount ?? 1)) {
        this.applyDailyWeatherFront(saveState.chapter, saveState.dayCount ?? 1);
      }
    }

    audioEngine.setEnvironment(saveState.chapter, this.weather, this.isJelly, this.isTun);

    if (biomeReloaded || prevScreen !== screenState) {
      this.emitHudSnapshot(true, performance.now(), false, null);
      if (biomeReloaded) {
        this.renderSceneFrame();
      }
    }
  }

  public setPhotoMode(active: boolean) {
    this.isPhotoMode = active;
    this.controls.minDistance = active ? 2.0 : 3.2;
    this.controls.maxDistance = active ? 52.0 : 46.0;
    this.controls.update();
  }

  public capturePhotoFrameMeta(): FrameMeta {
    const ch = this.saveState.chapter;
    let subjectKind: NonNullable<FrameMeta['subjectKind']> = 'none';
    let subjectShare = 0;

    if (this.isTun) {
      const camDist = this.camera.position.distanceTo(this.playerPos);
      if (camDist < 7.2) {
        subjectKind = 'tikhon_tun';
        subjectShare = Math.min(0.85, Math.max(0.15, (4.2 / Math.max(1, camDist)) * 0.55));
      }
    }

    if (subjectKind === 'none' && this.biome) {
      let susya: WorldInteractable | null = null;
      const items = this.biome.interactables;
      for (let i = 0; i < items.length; i++) {
        if (items[i].id === 'npc_sushen') {
          susya = items[i];
          break;
        }
      }
      if (susya) {
        _v1.copy(susya.position);
        _v1.y += 0.6;
        _v1.project(this.camera);
        const dist = this.camera.position.distanceTo(susya.position);
        if (_v1.z >= -1 && _v1.z <= 1 && Math.abs(_v1.x) < 0.88 && Math.abs(_v1.y) < 0.88 && dist < 18) {
          subjectKind = 'susya';
          subjectShare = Math.min(0.82, Math.max(0.15, (4.0 / Math.max(1, dist)) * 0.48));
        }
      }
    }

    if (subjectKind === 'none' && ch === 4) {
      const camPitchUp = this.camera.position.y < this.playerPos.y + 4.8;
      if (camPitchUp || this.baronGustWarning || this.baronGustActiveTimer > 0) {
        subjectKind = 'baron';
        subjectShare = 0.36;
      }
    }

    if (subjectKind === 'none' && this.biome) {
      let bestDist = Infinity;
      const items = this.biome.interactables;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.collected || it.kind !== 'droplet') continue;
        _v1.copy(it.position);
        _v1.y += 0.45;
        _v1.project(this.camera);
        if (_v1.z >= -1 && _v1.z <= 1 && Math.abs(_v1.x) < 0.92 && Math.abs(_v1.y) < 0.92) {
          const d = this.camera.position.distanceTo(it.position);
          if (d < bestDist && d < 14) {
            bestDist = d;
          }
        }
      }
      if (bestDist < Infinity) {
        subjectKind = 'droplet';
        subjectShare = Math.min(0.8, Math.max(0.12, (3.2 / Math.max(0.8, bestDist)) * 0.52));
      }
    }

    return {
      subjectKind,
      subjectShare,
      chapter: ch,
      isTun: this.isTun,
      eraActive: this.chaoticEraActive,
      weather: this.weatherFront,
    };
  }

  public setActiveDialogueAnchor(pos: { x: number; y: number; z: number } | null, dismissRadius = 3.8) {
    this.activeDialogueAnchor = pos ? { x: pos.x, y: pos.y, z: pos.z } : null;
    this.activeDialogueDismissRadius = dismissRadius;
  }

  public getPlayerPosition(): { x: number; y: number; z: number } {
    return { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z };
  }

  public startMenuTransition(onDone: () => void) {
    if (this.isTransitioning) return;
    this.isTransitioning = true;
    this.transitionTimer = 0;
    this.menuTunPreview = false;
    this.controls.enabled = false;
    this.transitionCallback = onDone;
    audioEngine.setMusicMode('adventure');
  }

  public triggerResetCamera() {
    if (this.screenState !== 'playing') return;
    this.isResettingCamera = true;
    audioEngine.playMenuClick('moss');
  }

  public setVirtualStick(x: number, y: number) {
    this.virtualStick.x = x;
    this.virtualStick.y = y;
  }

  public setJoystick(x: number, y: number) {
    this.setVirtualStick(x, y);
  }

  public triggerJump() {
    if (this.screenState !== 'playing' || !this.isReady || !this.isGrounded) return;
    this.playerVelY = this.isTun ? 7.2 : 6.4;
    this.isGrounded = false;
    this.squashY = 1.24;
    this.squashSpring.value = 1.24;
    this.squashSpring.velocity = 2.6;
    if (this.saveState.character === 'bubble' && !this.isTun) {
      this.playerPos.x = THREE.MathUtils.clamp(
        this.playerPos.x + Math.sin(this.playerYaw) * 1.15,
        -WORLD_PLAYABLE_LIMIT,
        WORLD_PLAYABLE_LIMIT
      );
      this.playerPos.z = THREE.MathUtils.clamp(
        this.playerPos.z + Math.cos(this.playerYaw) * 1.15,
        -WORLD_PLAYABLE_LIMIT,
        WORLD_PLAYABLE_LIMIT
      );
      audioEngine.playCiliaDash();
      triggerCameraShake(this.tactileFx, 0.22, 26);
      triggerFovKick(this.tactileFx, 1.8);
      this.spawnBurst(this.playerPos, 10);
    } else {
      audioEngine.playJump();
      triggerFovKick(this.tactileFx, 1.15);
      this.spawnBurst(this.playerPos, 5);
    }
  }

  public triggerTunToggle() {
    if (this.screenState !== 'playing' || !this.isReady) return;
    if (this.saveState.barrelChallenge && this.isTun) return; // Barrel mode locks Tun!
    this.isTun = !this.isTun;
    if (this.isTun) this.isJelly = false;
    // Drying Pro passive (Susya reward): crisp 20% faster barrel transition impulse
    if (this.saveState.puzzles.ch5SusyaRehydrated) {
      this.squashY = this.isTun ? 0.8 : 1.18;
    } else {
      this.squashY = this.isTun ? 0.84 : 1.12;
    }
    this.squashSpring.value = this.squashY;
    this.squashSpring.velocity = this.isTun ? -2.2 : 2.1;
    const shakeScale = this.settings.reducedEffects ? 0.3 : 1.0;
    triggerHitStop(this.tactileFx, this.isTun ? 0.032 : 0.024, 0.28);
    triggerCameraShake(this.tactileFx, (this.isTun ? 0.2 : 0.14) * shakeScale, this.isTun ? 18 : 24);
    triggerFovKick(this.tactileFx, this.isTun ? -1.8 : 1.3);
    audioEngine.playTunToggle(this.isTun);
    audioEngine.setEnvironment(this.saveState.chapter, this.weather, this.isJelly, this.isTun);
    this.spawnBurst(this.playerPos, this.saveState.puzzles.ch5SusyaRehydrated ? 9 : 6);
    this.spawnDewRipple(this.playerPos.x, this.playerPos.y + 0.06, this.playerPos.z, this.isTun ? 2.6 : 2.1, 0.55);
  }

  public triggerBarrel() {
    this.triggerTunToggle();
  }

  public triggerJellyToggle() {
    if (this.screenState !== 'playing' || !this.isReady) return;
    if (!this.isJelly && this.saveState.chewingEnergy < 5) return;
    this.isJelly = !this.isJelly;
    if (this.isJelly) this.isTun = false;
    this.squashY = this.isJelly ? 1.15 : 0.92;
    this.squashSpring.value = this.squashY;
    this.squashSpring.velocity = this.isJelly ? 1.8 : -1.4;
    const shakeScale = this.settings.reducedEffects ? 0.3 : 1.0;
    triggerCameraShake(this.tactileFx, 0.12 * shakeScale, 15);
    triggerFovKick(this.tactileFx, this.isJelly ? -1.4 : 0.9);
    audioEngine.setEnvironment(this.saveState.chapter, this.weather, this.isJelly, this.isTun);
    this.spawnBurst(this.playerPos, 8);
    this.spawnDewRipple(this.playerPos.x, this.playerPos.y + 0.08, this.playerPos.z, 3.2, 0.72);
  }

  public triggerHydroJelly() {
    this.triggerJellyToggle();
  }

  public triggerWaterSense() {
    if (this.screenState !== 'playing' || !this.isReady) return;
    this.waterSenseTimer = 3.2;
    this.actionGesture = 'spray';
    this.actionDuration = 0.65;
    this.actionTimer = 0.65;

    const nearest = this.findNearestWater();
    const norm = nearest ? Math.min(1, nearest.dist / 24) : 1;
    let stereoPan = 0;
    if (nearest) {
      this.camera.getWorldDirection(_camDir);
      const fLen = Math.sqrt(_camDir.x * _camDir.x + _camDir.z * _camDir.z) || 1;
      const rightX = -_camDir.z / fLen;
      const rightZ = _camDir.x / fLen;
      const dirX = Math.sin(nearest.angle);
      const dirZ = Math.cos(nearest.angle);
      stereoPan = dirX * rightX + dirZ * rightZ;
    }
    audioEngine.playSensePulse(norm, stereoPan);
    triggerCameraShake(this.tactileFx, 0.14, 18);
    this.spawnDewRipple(this.playerPos.x, this.playerPos.y + 0.08, this.playerPos.z, 6.2, 1.0);
    const aimYaw = nearest ? nearest.angle : this.playerYaw;
    this.spawnDewJetBurst('spray', aimYaw);
    this.spawnDewBolt(aimYaw);
  }

  public triggerDewShot() {
    if (this.screenState !== 'playing' || !this.isReady || this.isTun) return;
    this.actionGesture = 'spray';
    this.actionDuration = 0.48;
    this.actionTimer = 0.48;
    this.spawnDewJetBurst('spray', this.playerYaw);
    this.spawnDewBolt(this.playerYaw);
    audioEngine.playDroplet();
    triggerCameraShake(this.tactileFx, 0.12, 22);
    triggerFovKick(this.tactileFx, -1.6);
  }

  private spawnDewBolt(aimYaw: number) {
    const idx = this.dewBoltCursor;
    this.dewBoltCursor = (this.dewBoltCursor + 1) % this.dewBoltPool.length;
    const bolt = this.dewBoltPool[idx];
    const fx = Math.sin(aimYaw);
    const fz = Math.cos(aimYaw);
    bolt.active = true;
    bolt.pos.set(this.playerPos.x + fx * 0.78, this.playerPos.y + 0.58, this.playerPos.z + fz * 0.78);
    bolt.vel.set(fx * 18.2, 2.85, fz * 18.2);
    bolt.maxLife = 1.25;
    bolt.life = 1.25;
  }

  public triggerFencingSlash(allowLunge = true) {
    if (this.screenState !== 'playing' || !this.isReady || this.isTun) return;
    this.fencingComboStep = this.comboResetTimer > 0 ? (this.fencingComboStep + 1) % 3 : 0;
    this.comboResetTimer = 1.15;
    this.actionGesture = 'flourish';
    this.actionDuration = 0.52;
    this.actionTimer = 0.52;

    if (allowLunge) {
      const lungeDist = this.fencingComboStep === 2 ? 0.92 : 0.48;
      this.playerPos.x = THREE.MathUtils.clamp(
        this.playerPos.x + Math.sin(this.playerYaw) * lungeDist,
        -WORLD_PLAYABLE_LIMIT,
        WORLD_PLAYABLE_LIMIT
      );
      this.playerPos.z = THREE.MathUtils.clamp(
        this.playerPos.z + Math.cos(this.playerYaw) * lungeDist,
        -WORLD_PLAYABLE_LIMIT,
        WORLD_PLAYABLE_LIMIT
      );
      if (this.biome && this.isGrounded) {
        this.playerPos.y = this.biome.groundHeightAt(this.playerPos.x, this.playerPos.z);
      }
    }

    this.spawnDewJetBurst('flourish', this.playerYaw);
    this.spawnDewRipple(
      this.playerPos.x,
      this.playerPos.y + 0.08,
      this.playerPos.z,
      this.fencingComboStep === 2 ? 3.4 : 2.4,
      0.52
    );
    const shakeScale = this.settings.reducedEffects ? 0.3 : 1.0;
    audioEngine.playCiliaDash();
    triggerHitStop(
      this.tactileFx,
      this.fencingComboStep === 2 ? 0.048 : 0.032,
      this.fencingComboStep === 2 ? 0.18 : 0.32
    );
    triggerCameraShake(
      this.tactileFx,
      (this.fencingComboStep === 2 ? 0.24 : 0.16) * shakeScale,
      this.fencingComboStep === 2 ? 29 : 25
    );
    triggerFovKick(this.tactileFx, this.fencingComboStep === 2 ? -2.4 : -1.4);
  }

  public triggerInteractNearest() {
    if (this.screenState !== 'playing' || !this.isReady) return;
    const nearest = this.findNearestInteractable();
    this.triggerFencingSlash(!nearest);

    if (nearest) {
      if (nearest.kind === 'puzzle' || nearest.kind === 'relic' || nearest.kind === 'webnode') {
        triggerHitStop(this.tactileFx, 0.068, 0.08);
        triggerCameraShake(this.tactileFx, 0.32, 30);
        triggerFovKick(this.tactileFx, -2.2);
      } else {
        triggerCameraShake(this.tactileFx, 0.16, 24);
        triggerFovKick(this.tactileFx, -0.9);
      }
      this.callbacks.onInteract(nearest);
    }
  }

  private spawnDewJetBurst(mode: 'spray' | 'flourish', aimYaw: number) {
    const count = mode === 'spray' ? 18 : 12;
    const fx = Math.sin(aimYaw);
    const fz = Math.cos(aimYaw);
    const rx = Math.cos(aimYaw);
    const rz = -Math.sin(aimYaw);
    for (let i = 0; i < count; i++) {
      const idx = this.dewJetCursor;
      this.dewJetCursor = (this.dewJetCursor + 1) % this.dewJetPool.length;
      const slot = this.dewJetPool[idx];
      if (mode === 'spray') {
        const speed = 5.4 + (i / count) * 3.8;
        const spread = (Math.random() - 0.5) * 0.34;
        slot.pos.set(this.playerPos.x + fx * 0.72, this.playerPos.y + 0.56, this.playerPos.z + fz * 0.72);
        slot.vel.set(
          (fx + rx * spread) * speed,
          1.35 + (i / count) * 1.1 + Math.random() * 0.4,
          (fz + rz * spread) * speed
        );
        slot.maxLife = 0.52 + Math.random() * 0.22;
        slot.scale = 0.85 + Math.random() * 0.45;
        this.dewJetMesh.setColorAt(idx, _jetSprayCol);
      } else {
        const arc = ((i / Math.max(1, count - 1)) - 0.5) * 2.1;
        const dx = fx * Math.cos(arc) + rx * Math.sin(arc);
        const dz = fz * Math.cos(arc) + rz * Math.sin(arc);
        slot.pos.set(
          this.playerPos.x + dx * 0.76,
          this.playerPos.y + 0.44 + Math.abs(arc) * 0.25,
          this.playerPos.z + dz * 0.76
        );
        slot.vel.set(dx * 3.4, 1.9 + (1 - Math.abs(arc)) * 1.1, dz * 3.4);
        slot.maxLife = 0.42 + Math.random() * 0.16;
        slot.scale = 0.72 + Math.random() * 0.35;
        this.dewJetMesh.setColorAt(idx, i % 2 === 0 ? _jetSparkCol : _jetSprayCol);
      }
      slot.life = slot.maxLife;
    }
    if (this.dewJetMesh.instanceColor) this.dewJetMesh.instanceColor.needsUpdate = true;
  }

  public markCollected(id: string) {
    if (!this.biome) return;
    let item: WorldInteractable | null = null;
    const items = this.biome.interactables;
    for (let i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        item = items[i];
        break;
      }
    }
    if (!item) return;
    item.collected = true;
    item.mesh.visible = false;
    this.exitReadyDirty = true;
    this.spawnBurst(item.position, 10);
    this.spawnDewRipple(item.position.x, item.position.y + 0.08, item.position.z, 2.8, 0.7);
  }

  private spawnDewRipple(x: number, y: number, z: number, maxScale = 3.2, maxLife = 0.75) {
    const slot = this.ripplePool[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % this.ripplePool.length;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.maxScale = maxScale;
    slot.maxLife = maxLife;
    slot.life = maxLife;
  }

  private spawnBurst(origin: THREE.Vector3, count: number) {
    for (let i = 0; i < count; i++) {
      const p = this.particlePool[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
      p.pos.set(
        origin.x + (Math.random() - 0.5) * 0.6,
        origin.y + 0.35 + Math.random() * 0.3,
        origin.z + (Math.random() - 0.5) * 0.6
      );
      p.vel.set((Math.random() - 0.5) * 2.4, 1.4 + Math.random() * 2.0, (Math.random() - 0.5) * 2.4);
      p.maxLife = 0.55 + Math.random() * 0.35;
      p.life = p.maxLife;
    }
  }

  private findNearestWater(): { angle: number; dist: number } | null {
    if (!this.biome) return null;
    let bestDistSq = Infinity;
    let bestPos: THREE.Vector3 | null = null;
    const items = this.biome.interactables;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'droplet' && !item.collected) {
        const dx = item.position.x - this.playerPos.x;
        const dy = item.position.y - this.playerPos.y;
        const dz = item.position.z - this.playerPos.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestPos = item.position;
        }
      }
    }
    if (!bestPos) return null;
    _nearestWaterScratch.angle = Math.atan2(
      bestPos.x - this.playerPos.x,
      bestPos.z - this.playerPos.z
    );
    _nearestWaterScratch.dist = Math.sqrt(bestDistSq);
    return _nearestWaterScratch;
  }

  private findNearestInteractable(): WorldInteractable | null {
    if (!this.biome) return null;
    let best: WorldInteractable | null = null;
    let bestDistSq = Infinity;
    const items = this.biome.interactables;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.collected) continue;
      const dx = item.position.x - this.playerPos.x;
      const dy = item.position.y - this.playerPos.y;
      const dz = item.position.z - this.playerPos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq <= item.radius * item.radius && dSq < bestDistSq) {
        bestDistSq = dSq;
        best = item;
      }
    }
    return best;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    // Allow normal typing inside inputs (e.g., naming droplets!)
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    this.keysHeld.add(e.code);
    audioEngine.unlock();

    const b = this.settings.bindings;
    if (e.code === b.pause || e.code === 'KeyP') {
      if (this.screenState === 'playing' || this.screenState === 'paused') {
        this.callbacks.onTogglePause();
      }
      return;
    }

    if (this.screenState !== 'playing') return;

    if (e.code === b.jump || e.code === SECONDARY_JUMP_KEY) {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === b.tun) {
      this.triggerTunToggle();
    } else if (e.code === b.jelly) {
      this.triggerJellyToggle();
    } else if (e.code === b.waterSense) {
      this.triggerWaterSense();
    } else if (e.code === b.interact) {
      this.triggerInteractNearest();
    } else if (e.code === 'KeyF') {
      this.triggerDewShot();
    } else if (e.code === 'KeyX') {
      this.triggerFencingSlash(true);
    } else if (e.code === b.diary) {
      this.callbacks.onOpenDiary();
    } else if (e.code === b.resetCamera || e.code === SECONDARY_RESET_CAMERA_KEY) {
      this.triggerResetCamera();
    } else if (e.code === 'KeyH') {
      this.callbacks.onTogglePhotoMode?.();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private endDualMouseSteer() {
    if (!this.dualMouseSteerActive) return;
    this.dualMouseSteerActive = false;
    this.controls.enableRotate = true;
    this.controls.enablePan = true;
  }

  private onWindowBlur = () => {
    this.keysHeld.clear();
    this.leftDownInfo.active = false;
    this.leftButtonHeld = false;
    this.rightButtonHeld = false;
    this.rightPendingJump = false;
    this.rightDownEngagedDual = false;
    this.endDualMouseSteer();
  };

  private getCanvasRect() {
    if (this.canvasRectDirty || this.cachedCanvasRect.width <= 0) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.cachedCanvasRect.left = rect.left;
      this.cachedCanvasRect.top = rect.top;
      this.cachedCanvasRect.width = Math.max(1, rect.width || this.viewportWidth);
      this.cachedCanvasRect.height = Math.max(1, rect.height || this.viewportHeight);
      this.canvasRectDirty = false;
    }
    return this.cachedCanvasRect;
  }

  private isHittingTikhon(clientX: number, clientY: number): boolean {
    if (!this.tikhon) return false;
    const rect = this.getCanvasRect();
    _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouseNdc, this.camera);
    if (this.raycaster.intersectObject(this.tikhon.root, true).length > 0) {
      return true;
    }
    _v1.set(this.playerPos.x, this.playerPos.y + 0.55, this.playerPos.z);
    return this.raycaster.ray.distanceToPoint(_v1) < 1.35;
  }

  private raycastInteractableAt(clientX: number, clientY: number): WorldInteractable | null {
    if (!this.biome) return null;
    const rect = this.getCanvasRect();
    _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouseNdc, this.camera);

    _raycastCandidates.length = 0;
    _raycastMeshes.length = 0;
    const items = this.biome.interactables;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.collected) continue;
      const boundR = it.radius + 2.2;
      if (this.raycaster.ray.distanceSqToPoint(it.position) <= boundR * boundR) {
        _raycastCandidates.push(it);
        _raycastMeshes.push(it.mesh);
      }
    }
    if (_raycastCandidates.length === 0) return null;
    const hits = this.raycaster.intersectObjects(_raycastMeshes, true);
    if (hits.length === 0) return null;

    const hitObj = hits[0].object;
    for (let i = 0; i < _raycastCandidates.length; i++) {
      const it = _raycastCandidates[i];
      let cur: THREE.Object3D | null = hitObj;
      while (cur) {
        if (cur === it.mesh) return it;
        cur = cur.parent;
      }
    }
    return null;
  }

  private onPointerMove = (e: PointerEvent) => {
    this.lastPointerClient.x = e.clientX;
    this.lastPointerClient.y = e.clientY;

    if (this.screenState === 'title' && !this.isTransitioning) {
      this.renderer.domElement.style.cursor = this.isHittingTikhon(e.clientX, e.clientY)
        ? 'pointer'
        : 'default';
      return;
    }

    if (this.screenState === 'playing' && !this.isTransitioning) {
      if (e.pointerType === 'mouse') {
        if (shouldUseDualMouseSteer(e.buttons)) {
          this.dualMouseSteerActive = true;
          this.rightDownEngagedDual = true;
          this.rightPendingJump = false;
          this.leftDownInfo.active = false;
          this.hasClickTarget = false;
          this.controls.enableRotate = false;
          this.controls.enablePan = false;
          this.renderer.domElement.style.cursor = 'crosshair';
          return;
        } else if (this.dualMouseSteerActive) {
          this.endDualMouseSteer();
        }
      }

      if (
        this.leftDownInfo.active &&
        (Math.abs(e.clientX - this.leftDownInfo.x) > 6 || Math.abs(e.clientY - this.leftDownInfo.y) > 6)
      ) {
        return;
      }

      const now = performance.now();
      if (now - this.lastHoverRaycast < 40) return;
      this.lastHoverRaycast = now;

      const found = this.raycastInteractableAt(e.clientX, e.clientY);
      this.hoveredItemId = found ? found.id : null;
      this.hoveredItemLabel = found ? found.labelKey : null;
      this.renderer.domElement.style.cursor = found ? 'pointer' : 'grab';
    } else if (this.renderer.domElement.style.cursor !== 'default') {
      this.renderer.domElement.style.cursor = 'default';
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    audioEngine.unlock();
    this.lastPointerClient.x = e.clientX;
    this.lastPointerClient.y = e.clientY;
    const activeEl = document.activeElement as HTMLElement | null;
    if (
      activeEl &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')
    ) {
      activeEl.blur();
    }

    // Multi-touch pinch/pan: cancel pending tap-to-move when a secondary finger lands
    if (!e.isPrimary) {
      this.leftDownInfo.active = false;
      return;
    }

    // Title screen interactive Tikhon hero click -> curl into Tun barrel & back!
    if (this.screenState === 'title' && !this.isTransitioning && e.button === 0) {
      if (this.isHittingTikhon(e.clientX, e.clientY)) {
        this.menuTunPreview = !this.menuTunPreview;
        this.menuTunTimer = this.menuTunPreview ? 3.2 : 0;
        document.body.dataset.menuTun = this.menuTunPreview ? '1' : '0';
        audioEngine.playTunToggle(this.menuTunPreview);
        this.spawnBurst(this.playerPos, 7);
      }
      return;
    }

    if (this.screenState !== 'playing') return;

    if (e.pointerType === 'mouse') {
      if (e.button === 0) this.leftButtonHeld = true;
      if (e.button === 2) this.rightButtonHeld = true;
    }

    const bothHeld =
      e.pointerType === 'mouse' &&
      (shouldUseDualMouseSteer(e.buttons) || (this.leftButtonHeld && this.rightButtonHeld));

    if (bothHeld) {
      e.preventDefault();
      this.dualMouseSteerActive = true;
      this.rightDownEngagedDual = true;
      this.rightPendingJump = false;
      this.leftDownInfo.active = false;
      this.hasClickTarget = false;
      this.controls.enableRotate = false;
      this.controls.enablePan = false;
      return;
    }

    const b = this.settings.bindings;
    const mouseCode = `Mouse${e.button}`;

    if (mouseCode === b.jump) {
      e.preventDefault();
      if (e.button === 2 && e.pointerType === 'mouse') {
        // Defer RMB jump slightly to pointerup so RMB+LMB in either order triggers dual-mouse steer cleanly
        this.rightPendingJump = true;
        this.rightDownEngagedDual = false;
      } else {
        this.triggerJump();
      }
      return;
    }
    if (mouseCode === b.tun) {
      this.triggerTunToggle();
      return;
    }
    if (mouseCode === b.jelly) {
      this.triggerJellyToggle();
      return;
    }

    // Track left mouse down / primary touch so short tap triggers move/interact while drag belongs to OrbitControls!
    if (e.button === 0) {
      this.leftDownInfo.x = e.clientX;
      this.leftDownInfo.y = e.clientY;
      this.leftDownInfo.time = performance.now();
      this.leftDownInfo.shift = e.shiftKey;
      this.leftDownInfo.active = true;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) this.leftButtonHeld = false;
      if (e.button === 2) this.rightButtonHeld = false;

      if (this.dualMouseSteerActive && !shouldUseDualMouseSteer(e.buttons) && !(this.leftButtonHeld && this.rightButtonHeld)) {
        this.endDualMouseSteer();
      }

      if (e.button === 2) {
        const shouldJump = this.rightPendingJump && !this.rightDownEngagedDual && this.screenState === 'playing';
        this.rightPendingJump = false;
        this.rightDownEngagedDual = false;
        if (shouldJump) {
          this.triggerJump();
        }
        return;
      }
    }

    if (!e.isPrimary || this.screenState !== 'playing' || e.button !== 0 || !this.leftDownInfo.active) {
      return;
    }
    const down = this.leftDownInfo;
    this.leftDownInfo.active = false;

    const duration = performance.now() - down.time;
    const maxDrag = e.pointerType === 'touch' ? 12 : 6;
    if (!isShortClick(down.x, down.y, e.clientX, e.clientY, duration, e.shiftKey || down.shift, maxDrag)) {
      return;
    }

    const found = this.raycastInteractableAt(e.clientX, e.clientY);
    if (found) {
      const interactReach = found.radius + 1.1;
      if (this.playerPos.distanceToSquared(found.position) <= interactReach * interactReach) {
        this.callbacks.onInteract(found);
      } else {
        this.clickTargetPos.copy(found.position);
        this.hasClickTarget = true;
      }
      return;
    }

    // Intersect ground plane at player's Y for click-to-move
    const rect = this.getCanvasRect();
    _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouseNdc, this.camera);
    _rayPlane.constant = -this.playerPos.y;
    if (this.raycaster.ray.intersectPlane(_rayPlane, _v1)) {
      _v1.x = THREE.MathUtils.clamp(_v1.x, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);
      _v1.z = THREE.MathUtils.clamp(_v1.z, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);
      this.clickTargetPos.copy(_v1);
      this.hasClickTarget = true;
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    // Prevent browser context menu on canvas so Right-Click Jump works seamlessly!
    e.preventDefault();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.composerFailed = false;
    this.activeQualityRendered = null;
    this.supportsHalfFloat = probeHalfFloatRenderTargetSupport(this.renderer);
    this.applyGraphicsQuality();
    if (this.activeChapterRendered) {
      this.loadChapterBiome(this.activeChapterRendered);
    }
    this.renderSceneFrame();
    this.callbacks.onContextLost?.(false);
  };

  private sampleComposerBlankFrame(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
    const dw = gl.drawingBufferWidth;
    const dh = gl.drawingBufferHeight;
    if (dw < 4 || dh < 4) return false;
    for (let i = 0; i < _blankSampleFracs.length; i++) {
      const x = Math.floor(dw * _blankSampleFracs[i][0]);
      const y = Math.floor(dh * _blankSampleFracs[i][1]);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, _blankSampleBuf);
      const out = _blankSamplesScratch[i];
      out[0] = _blankSampleBuf[0];
      out[1] = _blankSampleBuf[1];
      out[2] = _blankSampleBuf[2];
      out[3] = _blankSampleBuf[3];
    }
    return areSampledPixelsBlank(_blankSamplesScratch);
  }

  private renderSceneFrame() {
    if (this.contextLost || this.disposed) return;
    if (this.composer && this.policy.useComposer && !this.composerFailed) {
      try {
        const gl = this.renderer.getContext();
        if (this.composerVerifyFrames < 2) {
          while (gl.getError() !== gl.NO_ERROR) {
            // drain pre-existing errors before verifying composer passes
          }
        }
        this.composer.render();
        if (this.composerVerifyFrames < 2) {
          this.composerVerifyFrames++;
          const err = gl.getError();
          const fbStatus = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
          const isBlank = this.sampleComposerBlankFrame(gl);
          if (err !== gl.NO_ERROR || fbStatus !== gl.FRAMEBUFFER_COMPLETE || isBlank) {
            throw new Error(`Composer invalid output (err=${err}, fb=${fbStatus}, blank=${isBlank})`);
          }
        }
        this.renderer.domElement.dataset.renderMode = 'composer';
        return;
      } catch {
        this.composerFailed = true;
        this.policy = { ...this.policy, useComposer: false };
        this.composer.dispose();
        this.composer = null;
      }
    }
    this.renderer.render(this.scene, this.camera);
    this.renderer.domElement.dataset.renderMode = 'direct';
  }

  private onWindowResize = () => {
    this.handleResize();
  };

  private onWindowScroll = () => {
    this.canvasRectDirty = true;
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('scroll', this.onWindowScroll, { passive: true });
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onWindowBlur);
    window.visualViewport?.addEventListener('resize', this.onWindowResize);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(200, this.container.clientHeight || window.innerHeight);
    this.viewportWidth = width;
    this.viewportHeight = height;
    this.canvasRectDirty = true;
    const aspect = width / height;
    this.camCfg = getResponsiveCameraConfig(aspect);
    this.camera.fov = this.camCfg.fov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, this.policy.pixelRatioCap) * this.drsScale;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      this.composer.setSize(width, height);
      if (this.bloomPass) {
        this.bloomPass.resolution.set(Math.max(64, Math.floor(width / 2)), Math.max(64, Math.floor(height / 2)));
      }
    }
    if (this.isReady) {
      this.renderSceneFrame();
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private isGamepadBtnDown(pad: Gamepad, idx: number): boolean {
    const btn = pad.buttons[idx];
    return btn !== undefined && (btn.pressed || btn.value > 0.5);
  }

  private isGamepadBtnRising(pad: Gamepad, idx: number): boolean {
    return this.isGamepadBtnDown(pad, idx) && !this.prevGamepadButtons[idx];
  }

  private pollGamepad() {
    this.gamepadMove.x = 0;
    this.gamepadMove.z = 0;
    this.gamepadLook.x = 0;
    this.gamepadLook.y = 0;

    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let pad: Gamepad | null = null;
    try {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        const candidate = pads[i];
        if (candidate && candidate.connected) {
          pad = candidate;
          break;
        }
      }
    } catch {
      return;
    }
    if (!pad) return;

    const deadzone = 0.18;
    const ax0 = pad.axes[0] ?? 0;
    const ax1 = pad.axes[1] ?? 0;
    const ax2 = pad.axes[2] ?? 0;
    const ax3 = pad.axes[3] ?? 0;
    if (Math.abs(ax0) > deadzone) this.gamepadMove.x = ax0;
    if (Math.abs(ax1) > deadzone) this.gamepadMove.z = ax1;
    if (Math.abs(ax2) > 0.22) this.gamepadLook.x = ax2;
    if (Math.abs(ax3) > 0.22) this.gamepadLook.y = ax3;

    if (this.isGamepadBtnRising(pad, 9)) {
      if (this.screenState === 'playing' || this.screenState === 'paused') {
        this.callbacks.onTogglePause();
      }
    }

    if (this.screenState === 'playing') {
      this.gamepadGlideHeld = this.isGamepadBtnDown(pad, 0);
      if (this.isGamepadBtnRising(pad, 0)) {
        if (this.activeDialogueAnchor) {
          window.dispatchEvent(new CustomEvent('tardigrade-gamepad-a'));
        } else {
          const nearby = this.findNearestInteractable();
          if (nearby) this.triggerInteractNearest();
          else this.triggerJump();
        }
      }
      if (this.isGamepadBtnRising(pad, 1)) this.triggerTunToggle();
      if (this.isGamepadBtnRising(pad, 2)) this.triggerJellyToggle();
      if (this.isGamepadBtnRising(pad, 3)) this.triggerWaterSense();
      if (this.isGamepadBtnRising(pad, 4) || this.isGamepadBtnRising(pad, 7)) this.triggerDewShot();
      if (this.isGamepadBtnRising(pad, 5)) this.triggerFencingSlash(true);
    } else {
      this.gamepadGlideHeld = false;
    }

    const btnCount = pad.buttons.length;
    for (let i = 0; i < btnCount; i++) {
      this.prevGamepadButtons[i] = this.isGamepadBtnDown(pad, i);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;

    if (!this.isReady || !this.mats || !this.tikhon) {
      if (this.isSoftwareGl) {
        this.afterDraw(this.tick);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
      return;
    }

    this.frameCounter++;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const fxSample = stepTactileFx(this.tactileFx, dt, _tactileSampleScratch);
    const actionDt = dt * fxSample.simScale;
    const transitionDt = Math.min(Math.max(rawDt, 0.001), 0.25);
    this.simTime += actionDt;
    this.mats.updateWindTime(this.simTime);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - actionDt);
      if (this.comboResetTimer <= 0) {
        this.fencingComboStep = 0;
      }
    }

    if (this.actionTimer > 0) {
      this.actionTimer = Math.max(0, this.actionTimer - actionDt);
      if (this.actionTimer <= 0) {
        this.actionGesture = 'none';
      }
    }
    const actionProgress =
      this.actionGesture !== 'none' && this.actionDuration > 0
        ? 1 - this.actionTimer / this.actionDuration
        : 0;
    const isSwimming =
      this.screenState === 'playing' &&
      isAquaticZone(this.saveState.chapter, this.playerPos.x, this.playerPos.z, this.isJelly);
    if (isSwimming && !this.wasSwimming) {
      this.spawnDewRipple(this.playerPos.x, this.playerPos.y + 0.06, this.playerPos.z, 3.4, 0.8);
      this.spawnBurst(this.playerPos, 6);
      this.swimWakeCooldown = 0.28;
    }
    this.wasSwimming = isSwimming;
    if (this.swimWakeCooldown > 0) {
      this.swimWakeCooldown = Math.max(0, this.swimWakeCooldown - dt);
    }
    _wetnessParamsScratch.chapter = this.saveState.chapter;
    _wetnessParamsScratch.weather = this.weather;
    _wetnessParamsScratch.microClimate = this.currentMicroClimate;
    _wetnessParamsScratch.isSwimming = isSwimming;
    _wetnessParamsScratch.isJelly = this.isJelly;
    const targetWetness = computeBiomeWetnessFactor(_wetnessParamsScratch);
    this.smoothedWetness = THREE.MathUtils.damp(this.smoothedWetness, targetWetness, 4.5, dt);
    this.mats.updateWetness(this.smoothedWetness);
    const sonarWaveProgress = this.waterSenseTimer > 0 ? 1 - this.waterSenseTimer / 3.2 : 0;
    const rawWake =
      Math.min(0.65, this.lastMoveSpeed / 7.5) +
      this.landingImpulse * 0.95 +
      (this.actionGesture !== 'none' ? 0.65 : 0) +
      (this.glideHolding ? 0.4 : 0);
    this.smoothedPlayerWake = THREE.MathUtils.damp(this.smoothedPlayerWake, Math.min(1.5, rawWake), 7.5, dt);
    this.mats.updatePlayerInteraction(this.playerPos, sonarWaveProgress, this.smoothedPlayerWake);

    // Dynamic Resolution Scaling (DRS) on capable GPUs to keep 60fps silky
    this.rollingFrameMs = this.rollingFrameMs * 0.92 + rawDt * 1000 * 0.08;
    if (!this.isSoftwareGl && now - this.lastDrsCheck > 1500) {
      this.lastDrsCheck = now;
      let nextScale = this.drsScale;
      if (this.rollingFrameMs > 28 && this.drsScale > 0.8) {
        nextScale = Math.max(0.8, Number((this.drsScale - 0.1).toFixed(2)));
      } else if (this.rollingFrameMs < 18 && this.drsScale < 1.0) {
        nextScale = Math.min(1.0, Number((this.drsScale + 0.1).toFixed(2)));
      }
      if (nextScale !== this.drsScale) {
        this.drsScale = nextScale;
        this.renderer.setPixelRatio(
          Math.min(window.devicePixelRatio || 1, this.policy.pixelRatioCap) * this.drsScale
        );
      }
    }

    if (this.menuTunPreview && this.menuTunTimer > 0) {
      this.menuTunTimer -= dt;
      if (this.menuTunTimer <= 0) {
        this.menuTunPreview = false;
        audioEngine.playTunToggle(false);
      }
    }

    // Gentle biome ambient animations + organic hover glow feedback + Water Sense pulse
    let nearFood = false;
    let nearInteractable = false;
    let ch5SillDistSq = Infinity;
    if (this.biome) {
      this.biome.update(
        this.simTime,
        this.playerPos,
        this.activeDialogueAnchor,
        this.actionGesture,
        this.chaoticEraActive
      );
      if (this.exitReadyDirty || now - this.lastExitReadyCheck > 180) {
        this.cachedExitReady = isChapterExitReady(this.saveState);
        this.exitReadyDirty = false;
        this.lastExitReadyCheck = now;
      }
      const exitReady = this.cachedExitReady;
      if (exitReady && !this.prevExitReady && this.screenState === 'playing' && this.simTime > 1.0) {
        audioEngine.playRelicChime();
        this.spawnBurst(this.biome.exitPoint, 12);
        this.spawnDewRipple(this.biome.exitPoint.x, this.biome.exitPoint.y + 0.16, this.biome.exitPoint.z, 5.2, 1.05);
      }
      this.prevExitReady = exitReady;
      const isExitHovered = this.hoveredItemId === this.cachedExitId;
      this.biome.exitSatellites.rotation.y += dt * (exitReady ? 0.95 : 0.32);
      this.biome.exitSatellites.position.y = 1.24 + Math.sin(this.simTime * 1.8) * 0.08;
      this.biome.exitCoreMat.emissiveIntensity =
        (exitReady ? 1.85 + Math.sin(this.simTime * 2.8) * 0.42 : 0.42) +
        (isExitHovered ? 0.65 : 0);

      if (exitReady && !this.settings.reducedEffects) {
        this.biome.exitSkyBeam.visible = true;
        this.biome.exitBeamMat.opacity = 0.22 + Math.sin(this.simTime * 2.4) * 0.06;
        this.biome.exitPulseRing.visible = true;
        const rp = (this.simTime * 0.62) % 1;
        this.biome.exitPulseRing.scale.setScalar(0.85 + rp * 0.85);
        this.biome.exitRingMat.opacity = (1 - rp) * 0.52;
        if (this.lastSanctuaryLightHex !== 0xfde68a) {
          this.lastSanctuaryLightHex = 0xfde68a;
          this.biome.sanctuaryLight.color.setHex(0xfde68a);
        }
        this.biome.sanctuaryLight.intensity = 3.8 + Math.sin(this.simTime * 3.0) * 0.65;
      } else if (exitReady) {
        this.biome.exitSkyBeam.visible = true;
        this.biome.exitBeamMat.opacity = 0.22;
        this.biome.exitPulseRing.visible = true;
        this.biome.exitPulseRing.scale.setScalar(1.0);
        this.biome.exitRingMat.opacity = 0.38;
        if (this.lastSanctuaryLightHex !== 0xfde68a) {
          this.lastSanctuaryLightHex = 0xfde68a;
          this.biome.sanctuaryLight.color.setHex(0xfde68a);
        }
        this.biome.sanctuaryLight.intensity = 3.6;
      } else {
        this.biome.exitSkyBeam.visible = false;
        this.biome.exitPulseRing.visible = false;
        if (this.lastSanctuaryLightHex !== 0x38bdf8) {
          this.lastSanctuaryLightHex = 0x38bdf8;
          this.biome.sanctuaryLight.color.setHex(0x38bdf8);
        }
        this.biome.sanctuaryLight.intensity = 2.0;
      }

      // Slowly drifting ground mist wisps (baseY pre-cached on userData, culled past 45m)
      const mistList = this.biome.mistPlanes;
      for (let idx = 0; idx < mistList.length; idx++) {
        const m = mistList[idx];
        const mdx = m.position.x - this.playerPos.x;
        const mdz = m.position.z - this.playerPos.z;
        if (mdx * mdx + mdz * mdz > 2025) continue;
        m.rotation.z += dt * (idx % 2 === 0 ? 0.05 : -0.04);
        const baseY =
          typeof m.userData.baseY === 'number'
            ? (m.userData.baseY as number)
            : this.biome.groundHeightAt(m.position.x, m.position.z) + 0.18;
        m.position.y = baseY + Math.sin(this.simTime * 0.7 + idx) * 0.04;
      }

      if (this.biome.swayMode === 'dog_walk') {
        const gustAmp = this.baronGustActiveTimer > 0 ? 0.055 : 0.025;
        this.biome.group.rotation.z = Math.sin(this.simTime * (this.baronGustActiveTimer > 0 ? 2.4 : 0.85)) * gustAmp;
        this.biome.group.position.y = Math.sin(this.simTime * 1.7) * 0.12;
      } else if (this.biome.group.rotation.z !== 0 || this.biome.group.position.y !== 0) {
        this.biome.group.rotation.z = 0;
        this.biome.group.position.y = 0;
      }

      // Ch5 Under-Fridge Lamp Day/Night Schedule + Sushi Sill Chaotic Era solar pulses (smoothly damped)
      if (this.saveState.chapter === 5) {
        const lamp = evaluateFridgeLampCycle(this.simTime, _fridgeLampScratch);
        const chaotic = evaluateChaoticEraCycle(this.simTime, _chaoticEraScratch);
        this.chaoticEraActive = chaotic.eraActive;
        this.sunRisesSoFar = chaotic.sunRisesSoFar;
        const sdx = this.playerPos.x - SUSYA_SILL_POS.x;
        const sdz = this.playerPos.z - SUSYA_SILL_POS.z;
        ch5SillDistSq = sdx * sdx + sdz * sdz;
        this.fridgeLampOn = lamp.lampOn;
        const inChaoticSun = ch5SillDistSq < 90.25 && chaotic.eraActive;
        const targetKeyInt = inChaoticSun
          ? this.biome.keyLightIntensity * 1.48
          : this.biome.keyLightIntensity * (0.42 + 0.72 * lamp.lightFactor);
        const targetKeyCol = inChaoticSun
          ? _ch5ChaoticCol
          : lamp.lampOn
            ? _ch5LampOnCol
            : _ch5LampOffCol;
        const targetHemiInt = (this.scene.environment ? 0.36 : 0.68) * (0.55 + 0.5 * lamp.lightFactor);
        const targetBounceInt = 0.28 + 0.36 * lamp.lightFactor;
        const lightLerp = 1 - Math.exp(-5.5 * dt);
        this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, targetKeyInt, 5.5, dt);
        this.keyLight.color.lerp(targetKeyCol, lightLerp);
        this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, targetHemiInt, 5.5, dt);
        this.bounceLight.intensity = THREE.MathUtils.damp(this.bounceLight.intensity, targetBounceInt, 5.5, dt);
      } else if (this.saveState.chapter === 14) {
        this.fridgeLampOn = true;
        const stableUnlocked = Boolean(this.saveState.puzzles.ch14ChaoticPhase);
        const chaotic = evaluateChaoticEraCycle(this.simTime * 2.2, _chaoticEraScratch);
        this.chaoticEraActive = !stableUnlocked && chaotic.eraActive;
        this.sunRisesSoFar = stableUnlocked ? 3 : chaotic.sunRisesSoFar;
        const targetKeyInt = stableUnlocked
          ? this.biome.keyLightIntensity * 1.12
          : this.biome.keyLightIntensity * (this.chaoticEraActive ? 1.32 : 0.92);
        const targetKeyCol = this.chaoticEraActive ? _ch5ChaoticCol : _ch5LampOnCol;
        this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, targetKeyInt, 4.5, dt);
        this.keyLight.color.lerp(targetKeyCol, 1 - Math.exp(-4.5 * dt));
      } else {
        this.fridgeLampOn = true;
        this.chaoticEraActive = false;
      }

      // Smoothly damp biome fog density, weather particles, and cinematic vignette/bloom post-processing harmony
      const gustFogBoost = this.baronGustActiveTimer > 0 ? 1.18 : this.baronGustWarning ? 1.07 : 1.0;
      const desiredFog = this.targetFogDensity * gustFogBoost;
      if (this.scene.fog instanceof THREE.FogExp2) {
        const fogDiff = this.scene.fog.density - desiredFog;
        if (fogDiff > 1e-5 || fogDiff < -1e-5) {
          this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, desiredFog, 2.8, dt);
        } else if (this.scene.fog.density !== desiredFog) {
          this.scene.fog.density = desiredFog;
        }
      }
      const wMat = this.weatherFxMesh.material as THREE.MeshBasicMaterial;
      const wDr = wMat.color.r - this.targetWeatherColor.r;
      const wDg = wMat.color.g - this.targetWeatherColor.g;
      const wDb = wMat.color.b - this.targetWeatherColor.b;
      if (wDr * wDr + wDg * wDg + wDb * wDb > 1e-6) {
        wMat.color.lerp(this.targetWeatherColor, 1 - Math.exp(-3.2 * dt));
      } else if (!wMat.color.equals(this.targetWeatherColor)) {
        wMat.color.copy(this.targetWeatherColor);
      }
      const wOpDiff = wMat.opacity - this.targetWeatherOpacity;
      if (wOpDiff > 0.0005 || wOpDiff < -0.0005) {
        wMat.opacity = THREE.MathUtils.damp(wMat.opacity, this.targetWeatherOpacity, 3.2, dt);
      } else if (wMat.opacity !== this.targetWeatherOpacity) {
        wMat.opacity = this.targetWeatherOpacity;
      }

      if (this.vignettePass) {
        const reduced = this.settings.reducedEffects;
        const targetOffset = reduced
          ? 1.06
          : this.isPhotoMode
            ? 0.96
            : this.isTun
              ? 0.92
              : this.screenState === 'title'
                ? 0.98
                : 1.0;
        const targetDarkness = reduced
          ? 0.65
          : this.isTun
            ? 1.12
            : this.chaoticEraActive
              ? 0.88
              : this.weather === 'rain' || this.weather === 'mist'
                ? 1.06
                : 0.94;
        const offsetU = this.vignettePass.uniforms['offset'];
        const darkU = this.vignettePass.uniforms['darkness'];
        if (offsetU) {
          const curO = Number(offsetU.value);
          if (Math.abs(curO - targetOffset) > 0.0005) {
            offsetU.value = THREE.MathUtils.damp(curO, targetOffset, 4.5, dt);
          } else if (curO !== targetOffset) {
            offsetU.value = targetOffset;
          }
        }
        if (darkU) {
          const curD = Number(darkU.value);
          if (Math.abs(curD - targetDarkness) > 0.0005) {
            darkU.value = THREE.MathUtils.damp(curD, targetDarkness, 4.5, dt);
          } else if (curD !== targetDarkness) {
            darkU.value = targetDarkness;
          }
        }
      }
      if (this.bloomPass) {
        const qBase = this.settings.graphics === 'cinematic' ? 0.6 : 0.46;
        const chapBoost = this.saveState.chapter === 3 || this.saveState.chapter === 6 ? 0.08 : 0;
        const targetBloom = this.settings.reducedEffects
          ? 0.24
          : qBase + chapBoost + (this.chaoticEraActive ? 0.12 : 0) + (this.cachedExitReady ? 0.06 : 0);
        if (Math.abs(this.bloomPass.strength - targetBloom) > 0.0005) {
          this.bloomPass.strength = THREE.MathUtils.damp(this.bloomPass.strength, targetBloom, 4.0, dt);
        } else if (this.bloomPass.strength !== targetBloom) {
          this.bloomPass.strength = targetBloom;
        }
      }

      // Animate interactables with LOD distance throttling + detect nearFood/nearInteractable curiosity
      const senseActive = this.waterSenseTimer > 0;
      const items = this.biome.interactables;
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        if (it.collected) continue;
        const dxP = it.position.x - this.playerPos.x;
        const dzP = it.position.z - this.playerPos.z;
        const distSq = dxP * dxP + dzP * dzP;
        if (distSq < 8.5) {
          if (it.kind === 'droplet' || it.kind === 'algae') {
            nearFood = true;
          }
          if (it.kind !== 'exit') {
            nearInteractable = true;
          }
        }
        const isHovered = this.hoveredItemId === it.id;
        const lodTier = computeLodTier(distSq, 225, 625);
        if (lodTier === 2 && !isHovered && !senseActive) continue;

        if (it.kind === 'droplet' || it.kind === 'algae' || it.kind === 'dust' || it.kind === 'relic') {
          it.mesh.rotation.y += dt * (it.kind === 'relic' ? 1.25 : 0.9);
          if (lodTier === 0) {
            it.mesh.position.y = it.position.y + Math.sin(this.simTime * 2.2 + idx) * 0.06;
          }
        }

        const targetScale = isHovered ? 1.09 : 1.0;
        const curScale = it.mesh.scale.x;
        if (Math.abs(curScale - targetScale) > 0.0005) {
          it.mesh.scale.setScalar(THREE.MathUtils.damp(curScale, targetScale, 12, dt));
        } else if (curScale !== targetScale) {
          it.mesh.scale.setScalar(targetScale);
        }

        if (it.glowMaterials && typeof it.baseEmissive === 'number' && it.kind !== 'exit') {
          const senseBoost =
            senseActive &&
            (it.kind === 'droplet' || it.kind === 'dust' || it.kind === 'relic' || it.kind === 'lore')
              ? 0.55
              : 0;
          const targetEmissive = isHovered ? it.baseEmissive * 1.65 : it.baseEmissive + senseBoost;
          const glowMats = it.glowMaterials;
          for (let g = 0; g < glowMats.length; g++) {
            const mat = glowMats[g];
            const diff = Math.abs(mat.emissiveIntensity - targetEmissive);
            if (diff > 0.0005) {
              mat.emissiveIntensity = THREE.MathUtils.damp(mat.emissiveIntensity, targetEmissive, 12, dt);
            } else if (mat.emissiveIntensity !== targetEmissive) {
              mat.emissiveIntensity = targetEmissive;
            }
          }
        }
      }
    }

    // Poll connected Gamepad (sticks + A/B/X/Y/Start buttons)
    this.pollGamepad();

    // Gameplay simulation when playing
    let moveSpeed = 0;
    let isMoving = false;
    if (this.screenState === 'playing' && this.biome) {
      if (this.saveState.calmBuffSeconds > 0) {
        this.saveState.calmBuffSeconds = Math.max(0, this.saveState.calmBuffSeconds - dt);
      }
      const micro = evaluateMicroClimate(
        this.saveState.chapter,
        this.playerPos.x,
        this.playerPos.z,
        _microClimateScratch
      );
      this.currentMicroClimate = micro.kind;
      this.frostChillActive = isFrostColdExposure(
        this.saveState.chapter,
        micro.kind,
        this.isTun,
        this.isJelly
      );
      const sillHeatFactor =
        this.saveState.chapter === 5 &&
        this.chaoticEraActive &&
        ch5SillDistSq < 90.25 &&
        !this.isTun
          ? 2.0
          : 1.0;
      const frontFactor =
        this.weatherFront === 'rain' ? 0.82 : this.weatherFront === 'heat' ? 1.25 : 1.0;
      const frostDrainFactor = this.frostChillActive ? 1.45 : 1.0;
      _modParamsScratch.difficulty = this.settings.difficulty;
      _modParamsScratch.character = this.saveState.character;
      _modParamsScratch.isTun = this.isTun;
      _modParamsScratch.isJelly = this.isJelly;
      _modParamsScratch.legsCount = this.saveState.legsCount;
      _modParamsScratch.stickyFeetUpgrade = this.saveState.stickyFeetUpgrade;
      _modParamsScratch.chapter = this.saveState.chapter;
      _modParamsScratch.calmBuffActive = this.saveState.calmBuffSeconds > 0;
      _modParamsScratch.microClimateFactor =
        micro.drainFactor * sillHeatFactor * frontFactor * frostDrainFactor;
      const mods = computeModifiers(_modParamsScratch, _modsResultScratch);

      const simDt = (this.isPhotoMode ? 0 : actionDt) * (this.isJelly ? 0.48 : 1.0);
      const b = this.settings.bindings;

      let mx = this.virtualStick.x + this.gamepadMove.x;
      let mz = this.virtualStick.y + this.gamepadMove.z;
      if (this.keysHeld.has(b.moveLeft) || this.keysHeld.has('ArrowLeft')) mx -= 1;
      if (this.keysHeld.has(b.moveRight) || this.keysHeld.has('ArrowRight')) mx += 1;
      if (this.keysHeld.has(b.moveForward) || this.keysHeld.has('ArrowUp')) mz -= 1;
      if (this.keysHeld.has(b.moveBackward) || this.keysHeld.has('ArrowDown')) mz += 1;

      let worldMoveX = 0;
      let worldMoveZ = 0;
      if (Math.abs(mx) > 0.05 || Math.abs(mz) > 0.05) {
        this.hasClickTarget = false;
        this.camera.getWorldDirection(_camDir);
        const rel = computeCameraRelativeMove(mx, mz, _camDir.x, _camDir.z, _cameraMoveScratch);
        worldMoveX = rel.worldX;
        worldMoveZ = rel.worldZ;
      } else if (this.dualMouseSteerActive) {
        this.hasClickTarget = false;
        const rect = this.getCanvasRect();
        _mouseNdc.x = ((this.lastPointerClient.x - rect.left) / rect.width) * 2 - 1;
        _mouseNdc.y = -((this.lastPointerClient.y - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(_mouseNdc, this.camera);
        _rayPlane.constant = -this.playerPos.y;
        const hitOk = Boolean(this.raycaster.ray.intersectPlane(_rayPlane, _v1));
        this.camera.getWorldDirection(_camDir);
        const steer = computeCursorSteerDirection(
          hitOk ? _v1.x - this.playerPos.x : null,
          hitOk ? _v1.z - this.playerPos.z : null,
          _mouseNdc.x,
          _mouseNdc.y,
          _camDir.x,
          _camDir.z,
          _cameraMoveScratch
        );
        worldMoveX = steer.worldX;
        worldMoveZ = steer.worldZ;
      } else if (this.hasClickTarget) {
        _v2.subVectors(this.clickTargetPos, this.playerPos);
        _v2.y = 0;
        const dist = _v2.length();
        if (dist > 0.35) {
          worldMoveX = _v2.x / dist;
          worldMoveZ = _v2.z / dist;
        } else {
          this.hasClickTarget = false;
        }
      }

      // Sustained aerodynamic cape+wing gliding when holding Jump/Shift while airborne
      const glideInputHeld =
        this.keysHeld.has(b.jump) ||
        this.keysHeld.has(SECONDARY_JUMP_KEY) ||
        this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight') ||
        this.rightButtonHeld ||
        this.gamepadGlideHeld;
      this.glideHolding = !this.isGrounded && !this.isTun && glideInputHeld && this.playerVelY < 2.2;

      const len = Math.sqrt(worldMoveX * worldMoveX + worldMoveZ * worldMoveZ);
      if (len > 0.05) {
        isMoving = true;
        const nx = worldMoveX / Math.max(1, len);
        const nz = worldMoveZ / Math.max(1, len);
        const glideBoost = this.glideHolding ? 1.18 : 1.0;
        const baseSpeed = 4.6 * mods.speedMultiplier * glideBoost;
        moveSpeed = baseSpeed;

        // Gentle stream/canal current drift in Ch2, Ch7, and Ch11 unless Jelly is active
        const ch = this.saveState.chapter;
        const currentPush =
          !this.isJelly && ch === 2
            ? -0.9
            : !this.isJelly && ch === 7 && Math.abs(this.playerPos.x) < 6.5
              ? -0.65
              : !this.isJelly &&
                  ch === 11 &&
                  Math.abs(this.playerPos.x + Math.sin(this.playerPos.z * 0.14) * 5) < 5.2
                ? 0.72
                : 0;

        this.playerPos.x = THREE.MathUtils.clamp(
          this.playerPos.x + nx * baseSpeed * actionDt,
          -WORLD_PLAYABLE_LIMIT,
          WORLD_PLAYABLE_LIMIT
        );
        this.playerPos.z = THREE.MathUtils.clamp(
          this.playerPos.z + (nz * baseSpeed + currentPush) * actionDt,
          -WORLD_PLAYABLE_LIMIT,
          WORLD_PLAYABLE_LIMIT
        );
        this.distanceTraveled += baseSpeed * actionDt;

        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * (1 - Math.exp(-10 * actionDt));

        this.stepAudioCooldown -= actionDt;
        if (this.stepAudioCooldown <= 0 && this.isGrounded && !this.isTun) {
          audioEngine.playStep();
          this.stepAudioCooldown = 0.24;
        }
        if (this.isGrounded && !this.isTun && this.footprintPool) {
          this.stepFootprintDist += baseSpeed * actionDt;
          if (this.stepFootprintDist >= 0.78) {
            this.stepFootprintDist = 0;
            const gY = this.biome.groundHeightAt(this.playerPos.x, this.playerPos.z);
            this.footprintPool.stamp(this.playerPos.x, gY, this.playerPos.z);
          }
        }
      }

      if (this.dewBounceCooldown > 0) {
        this.dewBounceCooldown = Math.max(0, this.dewBounceCooldown - actionDt);
      }

      // Dew Bounce Pads & Thermal Updraft Columns (Ch. 9, 10, 13)
      const floorY = this.biome.groundHeightAt(this.playerPos.x, this.playerPos.z);
      const updraft = evaluateThermalUpdraft(
        this.saveState.chapter,
        this.playerPos.x,
        this.playerPos.z,
        _thermalUpdraftScratch
      );
      const wasInUpdraft = this.inThermalUpdraft;
      this.inThermalUpdraft = updraft.active;
      const shakeScale = this.settings.reducedEffects ? 0.3 : 1.0;

      if (
        this.isGrounded &&
        !this.isTun &&
        this.dewBounceCooldown <= 0 &&
        evaluateDewPadBounce(this.saveState.chapter, this.playerPos.x, this.playerPos.z)
      ) {
        this.playerVelY = 9.4;
        this.isGrounded = false;
        this.squashY = 1.32;
        this.squashSpring.value = 1.32;
        this.squashSpring.velocity = 3.8;
        this.dewBounceCooldown = 0.65;
        triggerHitStop(this.tactileFx, 0.036, 0.18);
        triggerCameraShake(this.tactileFx, 0.24 * shakeScale, 25);
        triggerFovKick(this.tactileFx, 2.2);
        audioEngine.playJump();
        this.spawnDewRipple(this.playerPos.x, floorY + 0.06, this.playerPos.z, 2.8, 0.72);
        this.spawnBurst(this.playerPos, 6);
      } else if (updraft.active && !this.isTun && (!this.isGrounded || glideInputHeld)) {
        if (!wasInUpdraft) {
          triggerCameraShake(this.tactileFx, 0.14 * shakeScale, 20);
          triggerFovKick(this.tactileFx, 1.45);
          this.squashSpring.velocity = 2.0;
        }
        this.isGrounded = false;
        const maxCeiling = floorY + 8.5;
        if (this.playerPos.y < maxCeiling) {
          this.playerVelY = THREE.MathUtils.damp(
            this.playerVelY,
            updraft.liftVelocity,
            7.5,
            actionDt
          );
        }
      }

      // Gravity & Grounding (with aerodynamic glide canopy cushion)
      if (!this.isGrounded) {
        const grav = updraft.active && !this.isTun ? 3.4 : this.glideHolding ? 7.2 : 17.5;
        this.playerVelY -= grav * actionDt;
        if (this.glideHolding && !updraft.active) {
          this.playerVelY = Math.max(this.playerVelY, -2.15);
        }
        this.playerPos.y += this.playerVelY * actionDt;
        if (this.playerPos.y <= floorY && this.playerVelY <= 0) {
          const wasGlidingTouch = this.glideHolding;
          const impact = Math.min(1.0, Math.abs(this.playerVelY) / 9.5) * (wasGlidingTouch ? 0.72 : 1.0);
          this.landingImpulse = Math.max(this.landingImpulse, impact);
          this.playerPos.y = floorY;
          this.playerVelY = 0;
          this.isGrounded = true;
          this.glideHolding = false;
          this.squashY = Math.max(0.72, 0.88 - impact * 0.16);
          this.squashSpring.value = this.squashY;
          this.squashSpring.velocity = -impact * 3.4;
          if (impact > 0.72) {
            triggerHitStop(this.tactileFx, 0.034, 0.2);
          }
          if (impact > 0.36) {
            triggerCameraShake(this.tactileFx, 0.24 * impact * shakeScale, 23);
            triggerFovKick(this.tactileFx, -1.25 * impact);
          }
          this.spawnBurst(this.playerPos, impact > 0.65 ? 8 : 5);
          this.spawnDewRipple(this.playerPos.x, floorY + 0.05, this.playerPos.z, (wasGlidingTouch ? 2.6 : 2.0) + impact * 1.1, 0.65);
        }
      } else {
        this.playerPos.y = floorY;
        this.glideHolding = false;
      }

      this.squashY = stepSquashSpring(this.squashSpring, 1.0, actionDt, 220, 17);
      this.landingImpulse = THREE.MathUtils.damp(this.landingImpulse, 0, 8.5, actionDt);

      // Update Resources (Moisture & Algae Fuel)
      const resStep = stepResources(
        this.saveState.moisture,
        this.saveState.chewingEnergy,
        simDt,
        mods,
        this.isJelly,
        _stepResourcesScratch
      );
      this.saveState.moisture = resStep.moisture;
      this.saveState.chewingEnergy = resStep.chewingEnergy;
      if (resStep.jellyDepleted) {
        this.isJelly = false;
      }
      if (resStep.triggeredBadDay) {
        this.isTun = true;
        this.playerPos.copy(this.biome.spawnPoint);
        this.callbacks.onBadDay();
      }

      // Ch3 Noon Evaporation Rhythm
      if (this.saveState.chapter === 3) {
        this.ch3EvapClock = Math.min(1, this.ch3EvapClock + simDt * 0.0085);
      }

      // Ch4 Baron Shake Gust Cycle & Ch11 Autumn Dust Gales
      if (this.saveState.chapter === 4 || this.saveState.chapter === 11) {
        this.baronGustTimer -= simDt;
        if (!this.baronGustWarning && this.baronGustTimer <= 2.2) {
          this.baronGustWarning = true;
          audioEngine.playBaronRumble();
        }
        if (this.baronGustTimer <= 0) {
          this.baronGustWarning = false;
          this.baronGustActiveTimer = 1.2;
          this.baronGustTimer = 16.5;
          const outcome = resolveBaronGustOutcome({
            isTun: this.isTun,
            stickyFeetUpgrade: this.saveState.stickyFeetUpgrade,
            dryingPro: Boolean(this.saveState.ngPlusUnlocked && this.saveState.puzzles.ch5SusyaRehydrated),
          });
          if (!outcome.sheltered && outcome.pushDistance > 0) {
            this.playerPos.z = THREE.MathUtils.clamp(
              this.playerPos.z + outcome.pushDistance,
              -WORLD_PLAYABLE_LIMIT,
              WORLD_PLAYABLE_LIMIT
            );
            this.squashY = 0.84;
            this.squashSpring.value = 0.84;
            this.squashSpring.velocity = -2.4;
            triggerHitStop(this.tactileFx, 0.075, 0.1);
            triggerCameraShake(this.tactileFx, 0.45 * shakeScale, 28);
            triggerFovKick(this.tactileFx, -2.0);
            this.spawnBurst(this.playerPos, 6);
            this.spawnDewRipple(this.playerPos.x, this.playerPos.y + 0.08, this.playerPos.z, 3.6, 0.7);
          } else {
            this.squashSpring.velocity = -1.1;
            triggerCameraShake(this.tactileFx, 0.14 * shakeScale, 16);
            triggerFovKick(this.tactileFx, -0.8);
          }
          this.callbacks.onBaronGustResult?.(outcome.sheltered);
        }
        if (this.baronGustActiveTimer > 0) {
          this.baronGustActiveTimer = Math.max(0, this.baronGustActiveTimer - dt);
        }
      }

      // Ch5 Patience Trial near Tick Semyon: stand completely still!
      if (this.saveState.chapter === 5 && !this.saveState.puzzles.ch5PatienceDone) {
        const semyon = this.cachedSemyonItem;
        if (semyon && this.playerPos.distanceToSquared(semyon.position) < 20.25 && !isMoving) {
          this.patienceTimer += dt;
          if (this.patienceTimer >= 6.0) {
            this.patienceTimer = 6.0;
            this.callbacks.onPatienceComplete();
          }
        } else {
          this.patienceTimer = Math.max(0, this.patienceTimer - dt * 1.5);
        }
      }

      // Ch5 Sushi Sill Chaotic Era survival in Tun beside Susya (Act I)
      if (
        this.saveState.chapter === 5 &&
        this.saveState.puzzles.ch5SushenMet &&
        (this.saveState.puzzles.ch5ChaoticErasSurvived ?? 0) < 3
      ) {
        if (!this.chaoticEraActive) {
          this.chaoticEraDwellSec = 0;
        } else if (ch5SillDistSq <= 20.25 && this.isTun && this.chaoticEraDwellSec >= 0) {
          this.chaoticEraDwellSec += simDt;
          if (this.chaoticEraDwellSec >= 2.0) {
            this.chaoticEraDwellSec = -1; // wait for next era cycle
            this.callbacks.onChaoticEraSurvived?.();
          }
        }
      }

      // Quiet Hour Meditation in Tun (60s peaceful stillness -> 3 memory rings + moisture reward)
      if (!this.isPhotoMode) {
        const movedDist = isMoving ? moveSpeed * actionDt : 0;
        if (this.isTun && movedDist < 0.05) {
          this.quietHourStillSec += actionDt;
        } else {
          this.quietHourStillSec = 0;
        }
        _quietHourOptsScratch.isTun = this.isTun;
        _quietHourOptsScratch.movedDistance = movedDist;
        _quietHourOptsScratch.totalSecondsStill = this.quietHourStillSec;
        if (!_quietHourResultScratch) {
          _quietHourResultScratch = {
            progress: 0,
            completed: false,
            nextState: this.saveState,
          };
        }
        const qh = updateQuietHour(
          this.saveState,
          actionDt,
          _quietHourOptsScratch,
          _quietHourResultScratch
        );
        this.quietHourProgress = qh.progress;
        for (let r = 0; r < this.quietHourRings.length; r++) {
          const ring = this.quietHourRings[r];
          if (qh.progress > 0.02) {
            ring.visible = true;
            const ringScale = 0.8 + qh.progress * 1.3 + r * 0.45 + Math.sin(this.simTime * 1.4 + r) * 0.08;
            ring.position.set(this.playerPos.x, this.playerPos.y + 0.14 + r * 0.12, this.playerPos.z);
            ring.rotation.z = this.simTime * (r % 2 === 0 ? 0.35 : -0.28);
            ring.scale.setScalar(ringScale);
            (ring.material as THREE.MeshBasicMaterial).opacity =
              (0.18 + 0.35 * qh.progress) * (1 - r * 0.22);
          } else if (ring.visible) {
            ring.visible = false;
            (ring.material as THREE.MeshBasicMaterial).opacity = 0;
          }
        }
        if (qh.completed) {
          this.quietHourStillSec = 0;
          this.saveState.puzzles.quietHourLastDay = this.saveState.dayCount;
          this.callbacks.onQuietHourComplete?.();
        }
      }

      // Ch6 Tun-Roll Momentum Clog Clear
      if (
        this.saveState.chapter === 6 &&
        !this.saveState.puzzles.ch6ClogCleared &&
        this.isTun &&
        isMoving
      ) {
        const clogItem = this.cachedClogItem;
        if (clogItem && !clogItem.collected && this.playerPos.distanceToSquared(clogItem.position) < 6.76) {
          triggerHitStop(this.tactileFx, 0.085, 0.06);
          triggerCameraShake(this.tactileFx, 0.48, 32);
          this.callbacks.onCh6ClogRoll?.(clogItem);
        }
      }

      // Water sense fade & NPC quiet proximity lore whispers
      if (this.waterSenseTimer > 0) {
        this.waterSenseTimer = Math.max(0, this.waterSenseTimer - dt);
      }
      if (this.whisperCooldown > 0) {
        this.whisperCooldown = Math.max(0, this.whisperCooldown - dt);
      }
      if (!isMoving && !this.isPhotoMode) {
        let nearbyNpc: WorldInteractable | null = null;
        for (let i = 0; i < this.cachedNpcItems.length; i++) {
          const it = this.cachedNpcItems[i];
          if (
            !it.collected &&
            it.npcKind &&
            !this.whisperedNpcs.has(it.npcKind) &&
            this.playerPos.distanceToSquared(it.position) < 15.21
          ) {
            nearbyNpc = it;
            break;
          }
        }
        if (nearbyNpc && nearbyNpc.npcKind) {
          this.quietStandTimer += dt;
          if (this.quietStandTimer >= 3.0 && this.whisperCooldown <= 0) {
            this.whisperedNpcs.add(nearbyNpc.npcKind);
            this.whisperCooldown = 20;
            this.quietStandTimer = 0;
            this.callbacks.onNpcWhisper?.(nearbyNpc.npcKind);
          }
        } else {
          this.quietStandTimer = 0;
        }
      } else {
        this.quietStandTimer = 0;
      }

      // Auto-close active dialogue window if Tikhon walks 1-2 hero body lengths away from the anchor object
      if (
        this.activeDialogueAnchor &&
        shouldAutoCloseDialogue(this.playerPos, this.activeDialogueAnchor, this.activeDialogueDismissRadius)
      ) {
        this.activeDialogueAnchor = null;
        this.callbacks.onAutoCloseDialogue?.();
      }
    }

    this.footprintPool?.update(dt);

    // Update Tikhon visual rig & warm personal fill light + follow-cam shadow frustum
    if (this.screenState === 'title') {
      this.glideHolding = false;
      this.playerYaw = -0.32 + Math.sin(this.simTime * 0.42) * 0.07;
    } else if (this.screenState !== 'playing') {
      this.glideHolding = false;
    }
    let yawDelta = this.playerYaw - this.lastPlayerYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    this.lastPlayerYaw = this.playerYaw;
    const rawTurnRate = yawDelta / Math.max(0.005, dt);
    this.smoothedTurnRate = THREE.MathUtils.damp(this.smoothedTurnRate, rawTurnRate, 10, dt);

    if (isSwimming && moveSpeed > 0.45 && this.swimWakeCooldown <= 0 && !this.isTun) {
      this.spawnDewRipple(
        this.playerPos.x,
        this.playerPos.y + 0.05,
        this.playerPos.z,
        2.1 + Math.min(1.8, moveSpeed * 0.35),
        0.58
      );
      if (moveSpeed > 2.2) {
        this.spawnBurst(this.playerPos, 3);
      }
      this.swimWakeCooldown = moveSpeed > 2.2 ? 0.22 : 0.36;
    }

    this.lastMoveSpeed = moveSpeed;
    const baseWindX =
      this.weather === 'wind'
        ? Math.sin(this.simTime * 2.2) * 3.2 + 2.4
        : this.weather === 'rain'
          ? 1.45 + Math.sin(this.simTime * 1.4) * 0.45
          : Math.sin(this.simTime * 1.1) * 0.65;
    const baseWindZ = this.weather === 'wind' ? -1.8 : -0.45;
    const gustSurge = this.baronGustActiveTimer > 0 ? 2.8 : this.baronGustWarning ? 1.35 : 0;
    const windX = baseWindX + gustSurge * (0.65 + Math.sin(this.simTime * 5.4) * 0.35);
    const windZ = baseWindZ - gustSurge * 0.65;
    this.curWindX = THREE.MathUtils.damp(this.curWindX, windX, 6.0, dt);
    this.curWindZ = THREE.MathUtils.damp(this.curWindZ, windZ, 6.0, dt);
    this.mats.updateWindVector(this.curWindX, this.curWindZ);

    this.tikhon.root.position.copy(this.playerPos);
    this.tikhon.root.rotation.y = this.playerYaw;
    _tikhonVisualParamsScratch.time = this.simTime;
    _tikhonVisualParamsScratch.distanceTraveled = this.distanceTraveled;
    _tikhonVisualParamsScratch.speed = moveSpeed;
    _tikhonVisualParamsScratch.isTun = this.screenState === 'title' ? this.menuTunPreview : this.isTun;
    _tikhonVisualParamsScratch.isJelly = this.isJelly;
    _tikhonVisualParamsScratch.isBubble = this.saveState.character === 'bubble';
    _tikhonVisualParamsScratch.legsCount = this.saveState.legsCount;
    _tikhonVisualParamsScratch.squashY = this.squashY;
    _tikhonVisualParamsScratch.rollSpeed = isMoving ? 0.14 : 0.01;
    _tikhonVisualParamsScratch.turnRate = this.smoothedTurnRate;
    _tikhonVisualParamsScratch.nearFood = nearFood;
    _tikhonVisualParamsScratch.velY = this.playerVelY;
    _tikhonVisualParamsScratch.isGrounded = this.isGrounded;
    _tikhonVisualParamsScratch.justLandedIntensity = this.landingImpulse;
    _tikhonVisualParamsScratch.isSpeaking = this.activeDialogueAnchor !== null;
    _tikhonVisualParamsScratch.isLowMoisture = this.saveState.moisture < 28 && !this.isTun;
    _tikhonVisualParamsScratch.isGustWarning = this.baronGustWarning || this.baronGustActiveTimer > 0;
    _tikhonVisualParamsScratch.nearInteractable = nearInteractable;
    _tikhonVisualParamsScratch.isSwimming = isSwimming;
    _tikhonVisualParamsScratch.actionGesture = this.actionGesture;
    _tikhonVisualParamsScratch.actionProgress = actionProgress;
    _tikhonVisualParamsScratch.wetness = this.smoothedWetness;
    _tikhonVisualParamsScratch.windX = this.curWindX;
    _tikhonVisualParamsScratch.windZ = this.curWindZ;
    _tikhonVisualParamsScratch.dt = actionDt;
    _tikhonVisualParamsScratch.glideHolding = this.glideHolding;
    _tikhonVisualParamsScratch.comboStep = this.fencingComboStep;
    this.tikhon.updateVisualState(_tikhonVisualParamsScratch);

    // Guide Mode ("Проводник"): waypoint target, floating marker, target ground ring, and dew breadcrumbs
    const guideMode = this.saveState.guideMode ?? 'full';
    const showGuideVisuals =
      guideMode !== 'off' &&
      Boolean(this.biome) &&
      this.screenState === 'playing' &&
      !this.isTun &&
      !this.isPhotoMode;

    _playerXZScratch.x = this.playerPos.x;
    _playerXZScratch.z = this.playerPos.z;
    this.activeWpTarget =
      showGuideVisuals && this.biome
        ? selectWaypointTarget(
            this.saveState,
            this.biome.interactables,
            this.biome.exitPoint,
            _playerXZScratch,
            _wpTargetScratch
          )
        : null;

    const wpTarget = this.activeWpTarget;
    let distToWp = Infinity;
    if (wpTarget) {
      const wpDx = wpTarget.x - this.playerPos.x;
      const wpDz = wpTarget.z - this.playerPos.z;
      distToWp = Math.sqrt(wpDx * wpDx + wpDz * wpDz);
    }

    const wpGroundY =
      showGuideVisuals && this.biome && wpTarget
        ? this.biome.groundHeightAt(wpTarget.x, wpTarget.z)
        : 0;

    if (this.waypointTrailMesh) {
      if (showGuideVisuals && guideMode === 'full' && this.biome && wpTarget) {
        this.waypointTrailMesh.visible = true;
        const reduced = this.settings.reducedEffects;
        const qx = Math.round(this.playerPos.x * 10);
        const qz = Math.round(this.playerPos.z * 10);
        if (!reduced || qx !== this.wpLastQx || qz !== this.wpLastQz || wpTarget.id !== this.wpLastId) {
          this.wpLastQx = qx;
          this.wpLastQz = qz;
          this.wpLastId = wpTarget.id;
          const wpArr = this.waypointTrailMesh.instanceMatrix.array;
          for (let i = 0; i < this.waypointCount; i++) {
            const node = computeWaypointTrailNode(
              this.playerPos.x,
              this.playerPos.z,
              wpTarget.x,
              wpTarget.z,
              i,
              this.waypointCount,
              reduced ? 0 : this.simTime,
              _wpTrailNodeScratch
            );
            const gy = this.biome.groundHeightAt(node.x, node.z);
            const ns = Math.max(0.001, node.scale);
            writeInstanceTRS(wpArr, i, node.x, gy + node.lift, node.z, ns, ns, ns);
          }
          this.waypointTrailMesh.instanceMatrix.needsUpdate = true;
        }
      } else {
        this.waypointTrailMesh.visible = false;
        this.wpLastId = '';
      }
    }

    if (this.guideMarkerMesh) {
      if (showGuideVisuals && this.biome && wpTarget) {
        const marker = computeGuideMarker(
          wpTarget,
          wpGroundY,
          this.settings.reducedEffects ? 0 : this.simTime,
          distToWp,
          _guideMarkerScratch
        );
        this.guideMarkerMesh.visible = marker.visible;
        this.guideMarkerMesh.position.set(marker.x, marker.y, marker.z);
        this.guideMarkerMesh.scale.setScalar(marker.scale);
        this.guideMarkerMesh.rotation.y = this.settings.reducedEffects ? 0 : this.simTime * 1.85;
        const gmMat = this.guideMarkerMesh.material as THREE.MeshBasicMaterial;
        const gmHex = wpTarget.kind === 'exit' ? 0xfde68a : 0x5eead4;
        if (this.lastGuideMarkerHex !== gmHex) {
          this.lastGuideMarkerHex = gmHex;
          gmMat.color.setHex(gmHex);
        }
        gmMat.opacity = marker.opacity;
      } else {
        this.guideMarkerMesh.visible = false;
      }
    }

    if (this.targetRingMesh) {
      if (showGuideVisuals && guideMode === 'full' && this.biome && wpTarget && distToWp < 6.5) {
        const pulse = this.settings.reducedEffects ? 1.0 : 0.92 + Math.sin(this.simTime * 3.6) * 0.14;
        this.targetRingMesh.visible = true;
        this.targetRingMesh.position.set(wpTarget.x, wpGroundY + 0.18, wpTarget.z);
        this.targetRingMesh.scale.setScalar(pulse);
        const trMat = this.targetRingMesh.material as THREE.MeshBasicMaterial;
        const trHex = wpTarget.kind === 'exit' ? 0xfbbf24 : 0x67e8f9;
        if (this.lastTargetRingHex !== trHex) {
          this.lastTargetRingHex = trHex;
          trMat.color.setHex(trHex);
        }
        trMat.opacity = Math.max(0.25, Math.min(0.75, 1 - distToWp / 7.2));

        if (distToWp < 3.8 && !this.arrivedTargetIds.has(wpTarget.id)) {
          this.arrivedTargetIds.add(wpTarget.id);
          audioEngine.playDroplet();
        }
      } else {
        this.targetRingMesh.visible = false;
      }
    }
    this.heroLight.position.set(this.playerPos.x + 0.6, this.playerPos.y + 1.9, this.playerPos.z + 1.4);
    const targetHeroCol =
      this.currentMicroClimate === 'dew_oasis'
        ? _heroDewCol
        : this.currentMicroClimate === 'warm_draft'
          ? _heroWarmCol
          : _heroNeutralCol;
    const hDr = this.heroLight.color.r - targetHeroCol.r;
    const hDg = this.heroLight.color.g - targetHeroCol.g;
    const hDb = this.heroLight.color.b - targetHeroCol.b;
    if (hDr * hDr + hDg * hDg + hDb * hDb > 1e-6) {
      this.heroLight.color.lerp(targetHeroCol, 1 - Math.exp(-4.5 * dt));
    } else if (!this.heroLight.color.equals(targetHeroCol)) {
      this.heroLight.color.copy(targetHeroCol);
    }
    // Snap directional shadow target to shadow-texel grid (44m frustum) so shadows never shimmer during slow creep
    const shadowRes = Math.max(256, this.policy.shadowMapSize);
    const texelSize = 44 / shadowRes;
    const snapX = Math.round(this.playerPos.x / texelSize) * texelSize;
    const snapY = Math.round(this.playerPos.y / texelSize) * texelSize;
    const snapZ = Math.round(this.playerPos.z / texelSize) * texelSize;
    if (snapX !== this.lastShadowSnapX || snapY !== this.lastShadowSnapY || snapZ !== this.lastShadowSnapZ) {
      this.lastShadowSnapX = snapX;
      this.lastShadowSnapY = snapY;
      this.lastShadowSnapZ = snapZ;
      this.keyLight.position.set(snapX + 11, snapY + 18, snapZ + 7);
      this.keyLight.target.position.set(snapX, snapY, snapZ);
      this.keyLight.target.updateMatrixWorld();
    }

    // Water sense ring + expanding sonar wave + directional needle (hidden & skipped when inactive)
    let nearestWater: { angle: number; dist: number } | null = null;
    if (this.waterSenseTimer > 0) {
      nearestWater = this.findNearestWater();
      const senseAlpha = Math.min(0.85, this.waterSenseTimer * 0.5);
      this.senseRing.visible = true;
      (this.senseRing.material as THREE.MeshBasicMaterial).opacity = senseAlpha * 0.55;
      this.senseRing.position.set(this.playerPos.x, this.playerPos.y + 0.24, this.playerPos.z);

      const waveProgress = 1 - this.waterSenseTimer / 3.2;
      const waveScale = 1.2 + waveProgress * 12.8;
      this.senseWaveRing.visible = true;
      this.senseWaveRing.position.set(this.playerPos.x, this.playerPos.y + 0.28, this.playerPos.z);
      this.senseWaveRing.scale.setScalar(waveScale);
      (this.senseWaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - waveProgress) * 0.65;

      if (nearestWater) {
        this.senseArrow.visible = true;
        (this.senseArrow.material as THREE.MeshBasicMaterial).opacity = senseAlpha;
        this.senseArrow.position.set(
          this.playerPos.x + Math.sin(nearestWater.angle) * 1.9,
          this.playerPos.y + 0.38 + Math.sin(this.simTime * 5.2) * 0.04,
          this.playerPos.z + Math.cos(nearestWater.angle) * 1.9
        );
        this.senseArrow.rotation.y = nearestWater.angle;
        this.senseRing.rotation.z = this.simTime * 0.45;
      } else {
        this.senseArrow.visible = false;
      }
    } else {
      if (this.senseRing.visible) this.senseRing.visible = false;
      if (this.senseWaveRing.visible) this.senseWaveRing.visible = false;
      if (this.senseArrow.visible) this.senseArrow.visible = false;
    }

    // Update pooled particles in-place (skip dead slots after one hide write, zero-GC matrix writes)
    let particleDirty = false;
    let anyParticleAlive = false;
    const pArr = this.particleMesh.instanceMatrix.array;
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vel.y -= 5.2 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const s = Math.max(0.001, (p.life / p.maxLife) * 1.2);
        writeInstanceTRS(pArr, i, p.pos.x, p.pos.y, p.pos.z, s, s, s);
        p.wasAlive = true;
        anyParticleAlive = true;
        particleDirty = true;
      } else if (p.wasAlive) {
        p.wasAlive = false;
        writeInstanceTRS(pArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
        particleDirty = true;
      }
    }
    this.particleMesh.visible = anyParticleAlive;
    if (particleDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Proposal #1: Pooled Acoustic Dew Ripples (Zero-GC, skip dead slots)
    let rippleDirty = false;
    let anyRippleAlive = false;
    const rArr = this.rippleMesh.instanceMatrix.array;
    for (let i = 0; i < this.ripplePool.length; i++) {
      const r = this.ripplePool[i];
      if (r.life > 0) {
        r.life = Math.max(0, r.life - dt);
        const progress = 1 - r.life / r.maxLife;
        const sc = Math.max(0.05, 0.35 + progress * r.maxScale);
        writeInstanceTRS(rArr, i, r.x, r.y, r.z, sc, 1, sc);
        r.wasAlive = true;
        anyRippleAlive = true;
        rippleDirty = true;
      } else if (r.wasAlive) {
        r.wasAlive = false;
        writeInstanceTRS(rArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
        rippleDirty = true;
      }
    }
    this.rippleMesh.visible = anyRippleAlive;
    if (rippleDirty) {
      this.rippleMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Zero-GC Dew-Sonar Spray & Flourish Sparkle Jet
    let jetDirty = false;
    let anyJetAlive = false;
    const jArr = this.dewJetMesh.instanceMatrix.array;
    for (let i = 0; i < this.dewJetPool.length; i++) {
      const jp = this.dewJetPool[i];
      if (jp.life > 0) {
        jp.life = Math.max(0, jp.life - dt);
        jp.vel.y -= 7.2 * dt;
        jp.pos.addScaledVector(jp.vel, dt);
        const s = Math.max(0.001, (jp.life / jp.maxLife) * jp.scale);
        writeInstanceTRS(jArr, i, jp.pos.x, jp.pos.y, jp.pos.z, s, s, s);
        jp.wasAlive = true;
        anyJetAlive = true;
        jetDirty = true;
      } else if (jp.wasAlive) {
        jp.wasAlive = false;
        writeInstanceTRS(jArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
        jetDirty = true;
      }
    }
    this.dewJetMesh.visible = anyJetAlive;
    if (jetDirty) {
      this.dewJetMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Zero-GC ballistic Dew-Bolt projectiles + target impact HitStop/Shake feedback
    let boltDirty = false;
    let anyBoltAlive = false;
    const bArr = this.dewBoltMesh.instanceMatrix.array;
    for (let i = 0; i < this.dewBoltPool.length; i++) {
      const b = this.dewBoltPool[i];
      if (b.active) {
        b.life -= dt;
        b.vel.y -= 11.5 * dt;
        b.pos.addScaledVector(b.vel, dt);
        const gY = this.biome ? this.biome.groundHeightAt(b.pos.x, b.pos.z) : 0;

        let hitTarget = false;
        if (this.biome) {
          const items = this.biome.interactables;
          for (let j = 0; j < items.length; j++) {
            const it = items[j];
            if (it.collected) continue;
            const dx = b.pos.x - it.position.x;
            const dz = b.pos.z - it.position.z;
            const dy = Math.abs(b.pos.y - (it.position.y + 0.55));
            if (dx * dx + dz * dz < 1.35 && dy < 1.5) {
              hitTarget = true;
              break;
            }
          }
        }

        if (hitTarget || b.pos.y <= gY + 0.08 || b.life <= 0) {
          b.active = false;
          this.spawnBurst(b.pos, hitTarget ? 11 : 6);
          this.spawnDewRipple(b.pos.x, gY + 0.06, b.pos.z, hitTarget ? 4.2 : 2.8, hitTarget ? 0.9 : 0.55);
          if (hitTarget) {
            audioEngine.playDroplet();
            triggerHitStop(this.tactileFx, 0.052, 0.16);
            triggerCameraShake(this.tactileFx, 0.24, 28);
            triggerFovKick(this.tactileFx, -1.5);
          }
          writeInstanceTRS(bArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
        } else {
          anyBoltAlive = true;
          const hSpeed = Math.max(0.001, Math.sqrt(b.vel.x * b.vel.x + b.vel.z * b.vel.z));
          _dummy.position.copy(b.pos);
          _dummy.rotation.order = 'YXZ';
          _dummy.rotation.set(-Math.atan2(b.vel.y, hSpeed), Math.atan2(b.vel.x, b.vel.z), this.simTime * 6 + i);
          _dummy.scale.setScalar(1.0);
          _dummy.updateMatrix();
          _dummy.rotation.order = 'XYZ';
          _dummy.matrix.toArray(bArr, i * 16);
        }
        boltDirty = true;
      }
    }
    this.dewBoltMesh.visible = anyBoltAlive;
    if (boltDirty) {
      this.dewBoltMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Proposal #2: Spore-Firefly Flock (42m distance-culled + half-rate on software GL / mobile)
    this.fireflyTime += dt * (this.isJelly ? 0.42 : 1.0);
    const shouldAnimateAtmosphere = this.screenState !== 'paused';
    const updateAtmosphereThisFrame =
      shouldAnimateAtmosphere &&
      (!(this.isSoftwareGl || this.isMobileDevice) || (this.frameCounter & 1) === 0);
    if (updateAtmosphereThisFrame) {
      let fireflyDirty = false;
      const fArr = this.fireflyMesh.instanceMatrix.array;
      for (let i = 0; i < this.fireflyData.length; i++) {
        const f = this.fireflyData[i];
        const fdx = f.bx - this.playerPos.x;
        const fdz = f.bz - this.playerPos.z;
        if (fdx * fdx + fdz * fdz > 1764) {
          if (f.wasVisible) {
            f.wasVisible = false;
            writeInstanceTRS(fArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
            fireflyDirty = true;
          }
          continue;
        }
        const t = this.fireflyTime * f.speed + f.phase;
        const fx = f.bx + Math.cos(t * 0.9) * f.radius + Math.sin(t * 1.7) * 0.35;
        const fz = f.bz + Math.sin(t * 0.85) * f.radius;
        const fy = f.by + Math.sin(t * 1.45) * 0.34;
        const pulse = 0.65 + 0.45 * Math.sin(t * 2.8);
        writeInstanceTRS(fArr, i, fx, fy, fz, pulse, pulse, pulse);
        f.wasVisible = true;
        fireflyDirty = true;
      }
      if (fireflyDirty) {
        this.fireflyMesh.instanceMatrix.needsUpdate = true;
      }
      if (this.lightShaftsMesh) {
        const shaftMat = this.lightShaftsMesh.material as THREE.ShaderMaterial;
        shaftMat.uniforms.uTime.value = this.simTime;
      }
    }

    // Update Biome Weather FX (single-draw-call InstancedMesh, zero-GC, half-rate throttled on SW-GL/mobile)
    if (updateAtmosphereThisFrame) {
      const timeSlowFactor = this.isJelly ? 0.45 : 1.0;
      const wt = this.simTime * timeSlowFactor;
      const isCalm = this.weather === 'calm';
      const wArr = this.weatherFxMesh.instanceMatrix.array;
      for (let i = 0; i < this.weatherFxData.length; i++) {
        const w = this.weatherFxData[i];
        if (this.weather === 'rain') {
          const yLoop = 9.0 - ((wt * 9.5 * w.speed + w.oy) % 9.2);
          const fallAge = 9.0 - yLoop;
          const slantX = fallAge * (0.09 + this.curWindX * 0.032);
          const slantZ = fallAge * (this.curWindZ * 0.024);
          writeInstanceZRotTRS(
            wArr,
            i,
            this.playerPos.x + w.ox + slantX,
            this.playerPos.y + yLoop,
            this.playerPos.z + w.oz + slantZ,
            _RAIN_COS,
            _RAIN_SIN,
            0.85,
            1.35,
            0.85
          );
        } else if (this.weather === 'wind') {
          const gustMult = 1.0 + Math.min(0.85, Math.abs(this.curWindX) * 0.12);
          const xLoop = ((wt * 8.5 * gustMult * w.speed + w.ox + 14) % 28) - 14;
          writeInstanceZRotTRS(
            wArr,
            i,
            this.playerPos.x + xLoop,
            this.playerPos.y + 0.6 + (w.oy % 4.5) + Math.sin(wt * 2.2 + w.phase) * 0.35,
            this.playerPos.z + w.oz + Math.sin(xLoop * 0.25) * this.curWindZ * 0.15,
            _WIND_COS,
            _WIND_SIN,
            0.9,
            1.2,
            0.9
          );
        } else if (this.weather === 'heat') {
          const yRise = (wt * 1.4 * w.speed + w.oy) % 6.5;
          writeInstanceTRS(
            wArr,
            i,
            this.playerPos.x + w.ox + Math.sin(wt * 1.6 + w.phase) * 0.45,
            this.playerPos.y + 0.3 + yRise,
            this.playerPos.z + w.oz,
            1.3,
            0.22,
            1.3
          );
        } else if (this.weather === 'mist') {
          writeInstanceTRS(
            wArr,
            i,
            this.playerPos.x + w.ox + Math.sin(wt * 0.45 + w.phase) * 1.4,
            this.playerPos.y + 0.5 + (w.oy % 4.2) + Math.cos(wt * 0.5 + w.phase) * 0.25,
            this.playerPos.z + w.oz,
            1.6,
            0.18,
            1.6
          );
        } else {
          // Calm nocturnal dew glints: only update every 3rd slot; hide others once on weather entry
          if (i % 3 !== 0) {
            if (this.weatherCalmMaskApplied) continue;
            writeInstanceTRS(wArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
          } else {
            writeInstanceTRS(
              wArr,
              i,
              this.playerPos.x + w.ox,
              this.playerPos.y + 0.6 + ((wt * 0.45 + w.oy) % 4.5),
              this.playerPos.z + w.oz,
              1.1,
              0.14,
              1.1
            );
          }
        }
      }
      if (isCalm) {
        this.weatherCalmMaskApplied = true;
      }
      this.weatherFxMesh.instanceMatrix.needsUpdate = true;
    }

    // Camera choreography:
    // 1) Cinematic transition zoom-in toward Tikhon before entering active play
    // 2) Title screen -> slow macro pan/zoom glide over the nocturnal moss
    // 3) Playing -> Full OrbitControls (Orbit / Zoom / Pan with damping + player follow + smooth reset)
    this.controls.enabled = this.screenState === 'playing' && !this.isTransitioning;

    if (this.isTransitioning) {
      this.transitionTimer += transitionDt;
      const tNorm = Math.min(1, this.transitionTimer / this.transitionDuration);
      const ease = 1 - Math.pow(1 - tNorm, 3);
      const { titleCamOffset, titleLookOffset, gameplayCamOffset, gameplayTargetOffset } = this.camCfg;
      const startCamX = this.playerPos.x + titleCamOffset.x;
      const startCamY = this.playerPos.y + titleCamOffset.y;
      const startCamZ = this.playerPos.z + titleCamOffset.z;
      const endCamX = this.playerPos.x + gameplayCamOffset.x;
      const endCamY = this.playerPos.y + gameplayCamOffset.y;
      const endCamZ = this.playerPos.z + gameplayCamOffset.z;

      if (tNorm < 0.65) {
        const zProgress = tNorm / 0.65;
        _v1.set(
          THREE.MathUtils.lerp(startCamX, this.playerPos.x + 0.35, zProgress),
          THREE.MathUtils.lerp(startCamY, this.playerPos.y + 1.45, zProgress),
          THREE.MathUtils.lerp(startCamZ, this.playerPos.z + 2.55, zProgress)
        );
      } else {
        const sProgress = (tNorm - 0.65) / 0.35;
        _v1.set(
          THREE.MathUtils.lerp(this.playerPos.x + 0.35, endCamX, sProgress),
          THREE.MathUtils.lerp(this.playerPos.y + 1.45, endCamY, sProgress),
          THREE.MathUtils.lerp(this.playerPos.z + 2.55, endCamZ, sProgress)
        );
      }
      this.camera.position.lerp(_v1, 1 - Math.exp(-8.5 * dt));
      _v2.set(
        THREE.MathUtils.lerp(this.playerPos.x + titleLookOffset.x, this.playerPos.x + gameplayTargetOffset.x, ease),
        THREE.MathUtils.lerp(this.playerPos.y + titleLookOffset.y, this.playerPos.y + gameplayTargetOffset.y, ease),
        THREE.MathUtils.lerp(this.playerPos.z + titleLookOffset.z, this.playerPos.z + gameplayTargetOffset.z, ease)
      );
      this.camera.lookAt(_v2);

      if (tNorm >= 1) {
        this.isTransitioning = false;
        this.snapGameplayCamera();
        const cb = this.transitionCallback;
        this.transitionCallback = null;
        if (cb) cb();
      }
    } else if (this.screenState === 'title') {
      const orbitAngle = Math.sin(this.simTime * 0.16) * (this.camCfg.isPortrait ? 0.28 : 0.42);
      const macroZoom = Math.sin(this.simTime * 0.22) * 0.5;
      const { titleCamOffset, titleLookOffset } = this.camCfg;
      _v1.set(
        this.playerPos.x + titleCamOffset.x + Math.sin(orbitAngle) * (this.camCfg.isPortrait ? 1.5 : 2.1),
        this.playerPos.y + titleCamOffset.y + Math.cos(this.simTime * 0.19) * 0.24,
        this.playerPos.z + titleCamOffset.z + macroZoom
      );
      this.camera.position.lerp(_v1, 1 - Math.exp(-3.2 * dt));
      _v2.set(
        this.playerPos.x + titleLookOffset.x + Math.sin(this.simTime * 0.14) * 0.18,
        this.playerPos.y + titleLookOffset.y,
        this.playerPos.z + titleLookOffset.z
      );
      this.camera.lookAt(_v2);
    } else if (this.screenState === 'playing') {
      if (this.isResettingCamera) {
        const { gameplayCamOffset, gameplayTargetOffset } = this.camCfg;
        _v1.set(
          this.playerPos.x + gameplayCamOffset.x,
          this.playerPos.y + gameplayCamOffset.y,
          this.playerPos.z + gameplayCamOffset.z
        );
        _v2.set(
          this.playerPos.x + gameplayTargetOffset.x,
          this.playerPos.y + gameplayTargetOffset.y,
          this.playerPos.z + gameplayTargetOffset.z
        );
        const lerpAlpha = 1 - Math.exp(-6.5 * dt);
        this.camera.position.lerp(_v1, lerpAlpha);
        this.controls.target.lerp(_v2, lerpAlpha);
        this.lastFollowedPlayerPos.copy(this.playerPos);
        if (
          this.camera.position.distanceToSquared(_v1) < 0.0064 &&
          this.controls.target.distanceToSquared(_v2) < 0.0036
        ) {
          this.isResettingCamera = false;
        }
      } else {
        // Carry camera & pan target along smoothly as Tikhon explores
        _v3.subVectors(this.playerPos, this.lastFollowedPlayerPos);
        if (_v3.lengthSq() > 1e-10) {
          this.controls.target.add(_v3);
          this.camera.position.add(_v3);
          this.lastFollowedPlayerPos.copy(this.playerPos);
        }

        const targetFloor = this.biome
          ? this.biome.groundHeightAt(this.controls.target.x, this.controls.target.z)
          : 0;
        const clamped = clampPanTarget(
          this.controls.target.x,
          this.controls.target.y,
          this.controls.target.z,
          this.playerPos.x,
          this.playerPos.y + 0.45,
          this.playerPos.z,
          34.0,
          targetFloor,
          _panTargetScratch
        );
        this.controls.target.set(clamped.x, clamped.y, clamped.z);
      }

      this.controls.update();

      // Right-stick gamepad camera orbit around controls.target
      if (Math.abs(this.gamepadLook.x) > 0.01 || Math.abs(this.gamepadLook.y) > 0.01) {
        _v1.subVectors(this.camera.position, this.controls.target);
        const radius = Math.max(3.2, _v1.length());
        const theta = Math.atan2(_v1.x, _v1.z) - this.gamepadLook.x * 2.1 * dt;
        const phi = THREE.MathUtils.clamp(
          Math.acos(THREE.MathUtils.clamp(_v1.y / radius, -0.99, 0.99)) + this.gamepadLook.y * 1.4 * dt,
          0.3,
          Math.PI * 0.46
        );
        this.camera.position.set(
          this.controls.target.x + radius * Math.sin(phi) * Math.sin(theta),
          this.controls.target.y + radius * Math.cos(phi),
          this.controls.target.z + radius * Math.sin(phi) * Math.cos(theta)
        );
        this.camera.lookAt(this.controls.target);
      }

      // Soft upward terrain clearance with slope lookahead so camera crests moss hills gracefully
      if (this.biome) {
        const camFloor = this.biome.groundHeightAt(this.camera.position.x, this.camera.position.z);
        this.camera.position.y = computeCameraFloorClearanceY(
          this.camera.position.y,
          camFloor,
          this.prevCamFloorY,
          0.68,
          dt
        );
        this.prevCamFloorY = camFloor;
      }

      // Dynamic Macro-Focus Camera FOV Breath scaled by speed, glide, and tactile kicks
      const targetFov = computeDynamicFovTarget(
        this.camCfg.fov,
        this.lastMoveSpeed,
        this.isTun,
        this.isJelly,
        this.glideHolding,
        fxSample.fovKick
      );
      const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7.5, dt);
      if (Math.abs(nextFov - this.camera.fov) > 0.02) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    } else if (Math.abs(this.camera.fov - this.camCfg.fov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.camCfg.fov, 6.0, dt);
      this.camera.updateProjectionMatrix();
    }

    this.emitHudSnapshot(false, now, isMoving, nearestWater);

    // Render safely without halting animation loop on transient shader errors, applying reversible CameraShake around render
    if (fxSample.hasCameraShake) {
      _preShakePos.copy(this.camera.position);
      _preShakeEuler.copy(this.camera.rotation);
      this.camera.position.x += fxSample.shakePosX;
      this.camera.position.y += fxSample.shakePosY;
      this.camera.position.z += fxSample.shakePosZ;
      this.camera.rotation.x += fxSample.shakeRotX;
      this.camera.rotation.y += fxSample.shakeRotY;
      this.camera.rotation.z += fxSample.shakeRotZ;
    }

    try {
      this.renderSceneFrame();
    } catch {
      this.composerFailed = true;
      this.policy = { ...this.policy, useComposer: false };
      try {
        this.renderer.render(this.scene, this.camera);
      } catch {
        // wait for next frame or context restore
      }
    } finally {
      if (fxSample.hasCameraShake) {
        this.camera.position.copy(_preShakePos);
        this.camera.rotation.copy(_preShakeEuler);
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private emitHudSnapshot(
    force: boolean,
    now: number,
    isMoving: boolean,
    nearestWater: { angle: number; dist: number } | null
  ) {
    if (!force && now - this.lastHudEmit <= 110) return;
    this.lastHudEmit = now;

    if (!nearestWater && this.screenState === 'playing') {
      nearestWater = this.findNearestWater();
    }
    const nearby = this.findNearestInteractable();
    let targetPromptItem = nearby;
    if (!targetPromptItem && this.hoveredItemId && this.biome) {
      const items = this.biome.interactables;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it.collected && it.id === this.hoveredItemId) {
          targetPromptItem = it;
          break;
        }
      }
    }
    let worldPromptPos: { x: number; y: number; visible: boolean } | null = null;
    if (targetPromptItem && this.screenState === 'playing') {
      _v1.set(
        targetPromptItem.position.x,
        targetPromptItem.position.y + 1.25,
        targetPromptItem.position.z
      );
      _v1.project(this.camera);
      if (_v1.z >= -1 && _v1.z <= 1) {
        const vw = this.viewportWidth;
        const vh = this.viewportHeight;
        const sx = Math.max(96, Math.min(vw - 96, (_v1.x * 0.5 + 0.5) * vw));
        const sy = Math.max(76, Math.min(vh - 132, (-_v1.y * 0.5 + 0.5) * vh));
        _worldPromptOut.x = Math.round(sx);
        _worldPromptOut.y = Math.round(sy);
        _worldPromptOut.visible = true;
        worldPromptPos = _worldPromptOut;
      }
    }

    // Compute up to 14 nearby minimap blips within 16m rotated into camera space (Zero-GC scratch pool)
    _minimapBlipsScratch.length = 0;
    let camFx = 0;
    let camFz = -1;
    let camRightX = 1;
    let camRightZ = 0;
    if (this.biome && this.screenState === 'playing') {
      this.camera.getWorldDirection(_camDir);
      const fLen = Math.sqrt(_camDir.x * _camDir.x + _camDir.z * _camDir.z) || 1;
      camFx = _camDir.x / fLen;
      camFz = _camDir.z / fLen;
      camRightX = -camFz;
      camRightZ = camFx;
      const items = this.biome.interactables;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.collected) continue;
        const rx = it.position.x - this.playerPos.x;
        const rz = it.position.z - this.playerPos.z;
        const distSq = rx * rx + rz * rz;
        if (distSq > 256) continue;
        const slotIdx = _minimapBlipsScratch.length;
        const blip = _minimapBlipPool[slotIdx];
        blip.dx = Math.round(((rx * camRightX + rz * camRightZ) / 16) * 100) / 100;
        blip.dz = Math.round((-(rx * camFx + rz * camFz) / 16) * 100) / 100;
        blip.kind = it.kind;
        _minimapBlipsScratch.push(blip);
        if (_minimapBlipsScratch.length >= 14) break;
      }
    }

    const guideMode = this.saveState.guideMode ?? 'full';
    let edgeArrow: EdgeArrow | null = null;
    let targetDistance: number | null = null;
    let targetBearingRad: number | null = null;
    let targetKind: WorldInteractable['kind'] | null = null;

    if (
      guideMode !== 'off' &&
      this.biome &&
      this.activeWpTarget &&
      this.screenState === 'playing' &&
      !this.isTun &&
      !this.isPhotoMode
    ) {
      const t = this.activeWpTarget;
      targetKind = t.kind;
      const dtx = t.x - this.playerPos.x;
      const dtz = t.z - this.playerPos.z;
      targetDistance = Math.round(Math.sqrt(dtx * dtx + dtz * dtz));
      if (targetDistance >= 1) {
        const fwdDot = dtx * camFx + dtz * camFz;
        const rightDot = dtx * camRightX + dtz * camRightZ;
        targetBearingRad = Math.round(Math.atan2(rightDot, fwdDot) * 10) / 10;
      }
      const gy = this.biome.groundHeightAt(t.x, t.z);
      _v1.set(t.x, gy + 1.15, t.z);
      _v1.project(this.camera);
      const isBehind = _v1.z > 1;
      const ndcX = isBehind ? -_v1.x : _v1.x;
      const ndcY = isBehind ? -Math.max(0.45, Math.abs(_v1.y)) : _v1.y;
      const isOnScreen =
        !isBehind && _v1.z >= -1 && Math.abs(ndcX) <= 0.92 && Math.abs(ndcY) <= 0.92;
      _edgeArrowNdcScratch.x = ndcX;
      _edgeArrowNdcScratch.y = ndcY;
      const arrow = computeEdgeArrow(_edgeArrowNdcScratch, isOnScreen, _edgeArrowOut);
      if (arrow.visible) {
        arrow.x = Math.round(arrow.x * 100) / 100;
        arrow.y = Math.round(arrow.y * 100) / 100;
        arrow.angleRad = Math.round(arrow.angleRad * 20) / 20;
        edgeArrow = arrow;
      }
    }

    const moistureInt = Math.round(this.saveState.moisture);
    const energyInt = Math.round(this.saveState.chewingEnergy);
    const calmSec = Math.ceil(this.saveState.calmBuffSeconds);
    const waterSenseActive = this.waterSenseTimer > 0;
    const waterAngle = nearestWater ? Math.round(nearestWater.angle * 100) / 100 : null;
    const waterDist = nearestWater ? Math.round(nearestWater.dist * 10) / 10 : null;
    const evapRatio = Math.round(this.ch3EvapClock * 100) / 100;
    const patienceActive =
      this.saveState.chapter === 5 &&
      !this.saveState.puzzles.ch5PatienceDone &&
      this.patienceTimer > 0.2;
    const patiencePct = patienceActive ? Math.round((this.patienceTimer / 6.0) * 100) : 0;
    const chapProgRaw = getChapterProgressRatio(this.saveState);
    const chapProg = Math.round(chapProgRaw * 100) / 100;

    const qhPct = Math.round(this.quietHourProgress * 100);
    const dropsCnt = this.saveState.puzzles.ch5ThreeDropsPlaced
      ? 3
      : (this.saveState.puzzles.ch5DroppedCoords?.length ?? 0);
    const baronGustActive = this.baronGustActiveTimer > 0;

    const blipsChanged = haveMinimapBlipsChanged(this.cachedMinimapBlips, _minimapBlipsScratch);
    const promptPosChanged = !areWorldPromptPositionsEqual(this.cachedWorldPromptPos, worldPromptPos);
    const edgeArrowChanged = !areEdgeArrowsEqual(this.cachedEdgeArrow, edgeArrow);
    const nearbyChanged =
      (this.cachedNearbyPrompt?.id ?? null) !== (nearby?.id ?? null) ||
      (this.cachedNearbyPrompt?.labelKey ?? null) !== (nearby?.labelKey ?? null);

    const prevHud = this.lastHudSnapshot;
    const scalarsChanged =
      force ||
      prevHud === null ||
      prevHud.moisture !== moistureInt ||
      prevHud.chewingEnergy !== energyInt ||
      prevHud.isTun !== this.isTun ||
      prevHud.isJelly !== this.isJelly ||
      prevHud.waterSenseActive !== waterSenseActive ||
      prevHud.nearestWaterAngle !== waterAngle ||
      prevHud.nearestWaterDist !== waterDist ||
      prevHud.weather !== this.weather ||
      prevHud.weatherFront !== this.weatherFront ||
      prevHud.chaoticEraActive !== this.chaoticEraActive ||
      prevHud.sunRisesSoFar !== this.sunRisesSoFar ||
      this.lastHudQhPct !== qhPct ||
      prevHud.susyaDropsCount !== dropsCnt ||
      prevHud.legsCount !== this.saveState.legsCount ||
      prevHud.calmBuffSeconds !== calmSec ||
      prevHud.baronGustWarning !== this.baronGustWarning ||
      prevHud.baronGustActive !== baronGustActive ||
      this.lastHudEvapRatio !== evapRatio ||
      prevHud.fridgeLampOn !== this.fridgeLampOn ||
      prevHud.hoveredLabel !== this.hoveredItemLabel ||
      prevHud.deviceInputMode !== this.deviceInputMode ||
      prevHud.patienceActive !== patienceActive ||
      this.lastHudPatiencePct !== patiencePct ||
      prevHud.isMoving !== isMoving ||
      this.lastHudChapProg !== chapProg ||
      prevHud.microClimate !== this.currentMicroClimate ||
      prevHud.inThermalUpdraft !== this.inThermalUpdraft ||
      prevHud.frostChillActive !== this.frostChillActive ||
      prevHud.guideMode !== guideMode ||
      prevHud.targetDistance !== targetDistance ||
      prevHud.targetBearingRad !== targetBearingRad ||
      prevHud.targetKind !== targetKind;

    if (scalarsChanged || blipsChanged || promptPosChanged || edgeArrowChanged || nearbyChanged) {
      this.lastHudQhPct = qhPct;
      this.lastHudEvapRatio = evapRatio;
      this.lastHudPatiencePct = patiencePct;
      this.lastHudChapProg = chapProg;

      if (nearbyChanged) {
        this.cachedNearbyPrompt = nearby
          ? { id: nearby.id, labelKey: nearby.labelKey, kind: nearby.kind }
          : null;
      }
      if (promptPosChanged) {
        this.cachedWorldPromptPos = worldPromptPos
          ? { x: worldPromptPos.x, y: worldPromptPos.y, visible: true }
          : null;
      }
      if (edgeArrowChanged) {
        this.cachedEdgeArrow = edgeArrow
          ? { visible: true, x: edgeArrow.x, y: edgeArrow.y, angleRad: edgeArrow.angleRad }
          : null;
      }
      if (blipsChanged) {
        this.minimapBlipFlip = !this.minimapBlipFlip;
        const slotPool = this.minimapBlipFlip ? this.minimapBlipSlotA : this.minimapBlipSlotB;
        const outArr = this.minimapBlipFlip ? this.minimapBlipOutA : this.minimapBlipOutB;
        outArr.length = _minimapBlipsScratch.length;
        for (let i = 0; i < _minimapBlipsScratch.length; i++) {
          const src = _minimapBlipsScratch[i];
          const dst = slotPool[i];
          dst.dx = src.dx;
          dst.dz = src.dz;
          dst.kind = src.kind;
          outArr[i] = dst;
        }
        this.cachedMinimapBlips = outArr;
      }

      const snapshot: HudSnapshot = {
        moisture: moistureInt,
        chewingEnergy: energyInt,
        isTun: this.isTun,
        isJelly: this.isJelly,
        waterSenseActive,
        nearestWaterAngle: waterAngle,
        nearestWaterDist: waterDist,
        weather: this.weather,
        weatherFront: this.weatherFront,
        chaoticEraActive: this.chaoticEraActive,
        sunRisesSoFar: this.sunRisesSoFar,
        quietHourProgress: this.quietHourProgress,
        susyaDropsCount: dropsCnt,
        legsCount: this.saveState.legsCount,
        calmBuffSeconds: calmSec,
        baronGustWarning: this.baronGustWarning,
        baronGustActive,
        ch3EvaporationRatio: this.ch3EvapClock,
        fridgeLampOn: this.fridgeLampOn,
        nearbyPrompt: this.cachedNearbyPrompt,
        hoveredLabel: this.hoveredItemLabel,
        worldPromptPos: this.cachedWorldPromptPos,
        minimapBlips: this.cachedMinimapBlips,
        deviceInputMode: this.deviceInputMode,
        patienceActive,
        patienceProgress: this.patienceTimer / 6.0,
        isMoving,
        chapterProgress: chapProgRaw,
        inThermalUpdraft: this.inThermalUpdraft,
        frostChillActive: this.frostChillActive,
        microClimate: this.currentMicroClimate,
        guideMode,
        edgeArrow: this.cachedEdgeArrow,
        targetDistance,
        targetBearingRad,
        targetKind,
      };
      this.lastHudSnapshot = snapshot;
      this.callbacks.onResourceSync(this.saveState.moisture, this.saveState.chewingEnergy);
      this.callbacks.onHudUpdate(snapshot);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('scroll', this.onWindowScroll);
    window.visualViewport?.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onWindowBlur);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.controls.dispose();

    if (this.biome) this.biome.dispose();
    this.tikhon?.dispose();
    this.cachedSemyonItem = null;
    this.cachedClogItem = null;
    this.cachedNpcItems.length = 0;
    this.arrivedTargetIds.clear();
    this.whisperedNpcs.clear();
    this.keysHeld.clear();
    if (this.keyLight.shadow.map) {
      this.keyLight.shadow.map.dispose();
      this.keyLight.shadow.map = null;
    }
    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }
    this.footprintPool?.dispose();
    this.mats?.dispose();
    disposeNatureAssetCaches();
    disposePropAssetCaches();
    textureAssetCache.clearRuntimeCaches();
    this.particleMesh.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.rippleMesh.dispose();
    this.rippleMesh.geometry.dispose();
    (this.rippleMesh.material as THREE.Material).dispose();
    this.fireflyMesh.dispose();
    this.fireflyMesh.geometry.dispose();
    (this.fireflyMesh.material as THREE.Material).dispose();
    if (this.lightShaftsMesh) {
      this.lightShaftsMesh.dispose();
      this.lightShaftsMesh.geometry.dispose();
      (this.lightShaftsMesh.material as THREE.Material).dispose();
      this.lightShaftsMesh = null;
    }
    this.weatherFxMesh.dispose();
    this.weatherFxMesh.geometry.dispose();
    (this.weatherFxMesh.material as THREE.Material).dispose();
    if (this.waypointTrailMesh) {
      this.waypointTrailMesh.dispose();
      this.waypointTrailMesh.geometry.dispose();
      (this.waypointTrailMesh.material as THREE.Material).dispose();
    }
    if (this.guideMarkerMesh) {
      this.guideMarkerMesh.geometry.dispose();
      (this.guideMarkerMesh.material as THREE.Material).dispose();
    }
    if (this.targetRingMesh) {
      this.targetRingMesh.geometry.dispose();
      (this.targetRingMesh.material as THREE.Material).dispose();
    }
    this.dewJetMesh.dispose();
    this.dewJetMesh.geometry.dispose();
    (this.dewJetMesh.material as THREE.Material).dispose();
    this.dewBoltMesh.dispose();
    this.dewBoltMesh.geometry.dispose();
    (this.dewBoltMesh.material as THREE.Material).dispose();
    if (this.ambientMotesMesh) {
      this.ambientMotesMesh.dispose();
      this.ambientMotesMesh.geometry.dispose();
      (this.ambientMotesMesh.material as THREE.Material).dispose();
    }
    this.senseRing.geometry.dispose();
    (this.senseRing.material as THREE.Material).dispose();
    this.senseWaveRing.geometry.dispose();
    (this.senseWaveRing.material as THREE.Material).dispose();
    this.senseArrow.geometry.dispose();
    (this.senseArrow.material as THREE.Material).dispose();
    for (let i = 0; i < this.quietHourRings.length; i++) {
      const r = this.quietHourRings[i];
      r.geometry.dispose();
      (r.material as THREE.Material).dispose();
    }
    if (this.composer) {
      this.disposeComposerPasses(this.composer);
      this.composer = null;
    }
    this.bloomPass = null;
    this.vignettePass = null;
    this.scene.clear();
    this.renderer.renderLists?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

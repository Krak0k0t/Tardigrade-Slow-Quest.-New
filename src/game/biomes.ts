import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LORE_PLAQUES, MICRO_RELICS } from '../data/chaptersData';
import {
  ActionGesture,
  computeSeededSpotOffset,
  DEW_BOUNCE_PADS,
  isInteractableDone,
  SUSYA_SILL_POS,
  THERMAL_UPDRAFT_COLUMNS,
} from './gameLogic';
import { MaterialBank } from './materials';
import {
  animateNpcModel,
  animateSusyaModel,
  createAmbientMicroFauna,
  createNpcModel,
  createSusyaModel,
  NpcKind,
} from './models';
import { writeInstanceTRS } from './cameraMath';
import { ChapterId, GameSaveState, GraphicsQuality, InteractableKind } from './types';
import { buildNatureField } from './assets/NatureAssets';
import { buildArchitectureAssets } from './assets/ArchitectureAssets';
import { buildPropAndTechAssets } from './assets/PropAndTechAssets';
import {
  buildDewSanctuaryAsset,
  buildFeatherLandmarks,
  buildGlowMushroomCluster,
} from './assets/GlowEffectsAssets';

export const WORLD_PLAYABLE_LIMIT = 128;

function toNonIndexedPart(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  if (!g.getAttribute('uv')) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }
  return g;
}

function toMergedNormalizedPart(raw: THREE.BufferGeometry, disposeRaw = true): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (disposeRaw) raw.dispose();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  if (!g.getAttribute('uv')) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }
  if (g.getAttribute('tangent')) g.deleteAttribute('tangent');
  if (g.getAttribute('color')) g.deleteAttribute('color');
  return g;
}

const RELIC_BUBBLE_SPOTS: readonly [number, number, number, number][] = [
  [0.24, 0.8, 0.14, 1.0],
  [0.14, 0.86, 0.05, 0.7],
  [-0.22, 0.72, -0.14, 0.85],
];

const CLOG_SHARD_SPOTS: readonly [number, number, number][] = [
  [0.64, 0.34, 0.25],
  [-0.58, 0.42, -0.3],
  [0.12, 0.72, -0.45],
];

const CH1_RILL_COORDS: readonly [number, number][] = [
  [2.8, -1.8],
  [4.5, -6.2],
  [0.5, -10.5],
];

const CH2_BRIDGE_COORDS: readonly [number, number][] = [
  [-2.2, -5.5],
  [1.2, -8.5],
  [0.0, -12.0],
];

const CH7_RILL_COORDS: readonly [number, number][] = [
  [-2.8, -6.2],
  [3.2, -9.8],
  [-1.2, -14.5],
];

const CH9_VANE_COORDS: readonly [number, number][] = [
  [0.0, -5.0],
  [-7.0, -12.0],
  [7.0, -12.0],
];

const CH9_CUP_OFFSETS: readonly [number, number][] = [
  [0.75, 0],
  [-0.75, 0],
  [0, 0.75],
  [0, -0.75],
];

const CH11_DAM_COORDS: readonly [number, number][] = [
  [-3.5, -5.5],
  [3.2, -10.5],
  [-2.8, -16.0],
];

const CH12_HEARTH_COORDS: readonly [number, number][] = [
  [-6.0, 1.5],
  [6.2, -8.5],
  [0.0, -16.5],
];

const CH12_LENS_COORDS: readonly [number, number][] = [
  [-4.8, -5.0],
  [5.2, -9.5],
  [0.0, -13.5],
];

const CH13_VALVE_COORDS: readonly [number, number][] = [
  [-6.0, -10.0],
  [6.0, -10.0],
  [0.0, -16.5],
];

const MIST_COORDS: readonly [number, number][] = [
  [-8.5, -4.5],
  [9.2, -7.2],
  [-4.5, -18.0],
  [7.8, 5.5],
  [-19.5, -14.0],
  [20.5, -15.5],
  [-31.0, -24.0],
  [32.0, -22.0],
  [-46.0, -34.0],
  [48.0, -32.0],
  [-50.0, 18.0],
  [52.0, 22.0],
  [-72.0, -52.0],
  [74.0, -48.0],
  [-78.0, 42.0],
  [80.0, 38.0],
  [-96.0, -74.0],
  [98.0, -70.0],
  [-102.0, 62.0],
  [104.0, 58.0],
];

const WEB_COORDS: readonly [number, number, number][] = [
  [-8.5, -5.5, 0.5],
  [9.2, -7.8, -0.7],
  [-4.8, -13.5, 0.15],
  [-18.5, -16.5, 0.9],
  [17.8, -14.2, -0.4],
  [-32.5, 22.0, 0.35],
  [34.5, -25.0, -0.55],
];

const DROP_COORDS: readonly [number, number][] = [
  [-5.5, 2.5],
  [6.2, -3.5],
  [-3.0, -9.5],
  [-17.5, -12.5],
  [18.2, -14.8],
  [-34.0, 24.5],
  [36.5, -26.0],
  [-64.0, -42.0],
  [66.0, 38.0],
];

const ALGAE_COORDS: readonly [number, number][] = [
  [4.2, 3.8],
  [-7.5, -4.5],
  [15.8, 7.2],
  [-16.4, 8.5],
  [-38.0, -28.0],
  [38.0, 20.0],
  [-68.0, 34.0],
  [62.0, -48.0],
];

const DUST_COORDS: readonly [number, number][] = [
  [8.2, 2.0],
  [-8.5, -7.2],
  [16.5, -20.5],
  [-15.5, -21.0],
  [32.5, -38.0],
  [-36.5, 32.0],
  [58.0, -56.0],
  [-62.0, -52.0],
];

const SPIDERWEB_NODE_COORDS: readonly [number, number, number][] = [
  [0, 1.7, 0.02],
  [-0.78, 1.48, 0.02],
  [0.78, 1.48, 0.02],
  [-0.42, 0.95, 0.02],
  [0.42, 0.95, 0.02],
];

interface SharedSpiderwebGeos {
  mergedTwigs: THREE.BufferGeometry;
  mergedSilk: THREE.BufferGeometry;
  mergedNodes: THREE.BufferGeometry;
}

function createSharedSpiderwebGeos(disposables: { dispose: () => void }[]): SharedSpiderwebGeos {
  const radialCount = 7;
  const radius = 2.2;

  const twigParts: THREE.BufferGeometry[] = [];
  for (let s = -1; s <= 1; s += 2) {
    const tGeo = new THREE.CylinderGeometry(0.045, 0.085, 2.9, 6);
    tGeo.rotateZ(s * 0.18);
    tGeo.translate(s * 1.55, 1.38, 0);
    twigParts.push(toNonIndexedPart(tGeo));

    // Forked outer side-twig spur supporting upper web anchor
    const forkGeo = new THREE.CylinderGeometry(0.024, 0.042, 0.95, 5);
    forkGeo.rotateZ(s * 0.68);
    forkGeo.translate(s * 1.72, 2.28, 0.08 * s);
    twigParts.push(toNonIndexedPart(forkGeo));
  }
  const mergedTwigs = mergeGeometries(twigParts, false);
  for (let i = 0; i < twigParts.length; i++) twigParts[i].dispose();

  const silkParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < radialCount; i++) {
    const ang = (i / radialCount) * Math.PI * 0.9 - Math.PI * 0.45;
    const strand = new THREE.CylinderGeometry(0.013, 0.013, radius, 5);
    strand.rotateZ(-ang);
    strand.translate(Math.sin(ang) * radius * 0.5, 1.15 + Math.cos(ang) * radius * 0.5, 0);
    silkParts.push(toNonIndexedPart(strand));
  }
  // 4 concentric spiral silk rings + anchor silk wraps around twigs
  for (let ring = 0; ring < 4; ring++) {
    const r = 0.42 + ring * 0.41;
    const arc = new THREE.TorusGeometry(r, 0.012, 5, 18, Math.PI * 0.85);
    arc.rotateZ(Math.PI * 0.075);
    arc.translate(0, 1.15, 0);
    silkParts.push(toNonIndexedPart(arc));
  }
  for (let s = -1; s <= 1; s += 2) {
    const wrap = new THREE.TorusGeometry(0.068, 0.016, 5, 10);
    wrap.rotateX(Math.PI / 2);
    wrap.rotateZ(s * 0.18);
    wrap.translate(s * 1.44, 1.98, 0);
    silkParts.push(toNonIndexedPart(wrap));
  }
  const mergedSilk = mergeGeometries(silkParts, false);
  for (let i = 0; i < silkParts.length; i++) silkParts[i].dispose();

  const nodeGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const centerGemGeo = new THREE.OctahedronGeometry(0.145, 0);
  const nodeParts: THREE.BufferGeometry[] = [];
  for (let idx = 0; idx < SPIDERWEB_NODE_COORDS.length; idx++) {
    const [nx, ny, nz] = SPIDERWEB_NODE_COORDS[idx];
    const part = toNonIndexedPart((idx === 0 ? centerGemGeo : nodeGeo).clone());
    const sc = idx === 0 ? 1.24 : 0.88 + (idx % 2) * 0.2;
    part.scale(sc, sc, sc);
    part.translate(nx, ny, nz);
    nodeParts.push(part);
  }
  nodeGeo.dispose();
  centerGemGeo.dispose();
  const mergedNodes = mergeGeometries(nodeParts, false);
  for (let i = 0; i < nodeParts.length; i++) nodeParts[i].dispose();

  disposables.push(mergedTwigs, mergedSilk, mergedNodes);
  return { mergedTwigs, mergedSilk, mergedNodes };
}

function createSpiderwebGroup(
  geos: SharedSpiderwebGeos,
  silkMat: THREE.Material,
  rootMat: THREE.Material,
  nodeMat: THREE.Material
): THREE.Group {
  const web = new THREE.Group();
  web.add(
    new THREE.Mesh(geos.mergedTwigs, rootMat),
    new THREE.Mesh(geos.mergedSilk, silkMat),
    new THREE.Mesh(geos.mergedNodes, nodeMat)
  );
  return web;
}

function createNocturnalSkyDome(skyHex: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(420, 24, 16);
  const horizonCol = new THREE.Color(skyHex).lerp(new THREE.Color(0x163954), 0.42);
  const zenithCol = new THREE.Color(skyHex).lerp(new THREE.Color(0x091628), 0.65);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uHorizon: { value: horizonCol },
      uZenith: { value: zenithCol },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uHorizon;
      uniform vec3 uZenith;
      varying vec3 vWorldPos;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(max(h, 0.0001), 0.58));
        vec3 moonDir = normalize(vec3(0.0, 0.18, -1.0));
        float moonDot = max(0.0001, dot(normalize(vec3(dir.x, dir.y * 0.7, dir.z)), moonDir));
        float moonAura = pow(moonDot, 5.0);
        col += vec3(0.08, 0.22, 0.34) * moonAura;
        float disc = smoothstep(0.994, 0.9965, dot(dir, moonDir));
        float cutout = smoothstep(0.992, 0.9955, dot(dir, normalize(moonDir + vec3(0.036, 0.022, 0.0))));
        float crescent = clamp(disc - cutout * 0.92, 0.0, 1.0);
        col += vec3(0.65, 0.88, 1.0) * crescent * 0.55;
        float veilBand = smoothstep(0.55, 0.0, abs(dir.y - (0.28 + sin(dir.x * 2.4 + dir.z * 1.9) * 0.14))) * smoothstep(0.02, 0.26, h);
        col += mix(vec3(0.03, 0.08, 0.13), vec3(0.04, 0.14, 0.16), smoothstep(-0.5, 0.5, dir.x)) * veilBand * 0.72;
        vec2 grid = floor(dir.xz / max(0.18, dir.y + 0.28) * 26.0);
        float star = step(0.991, hash(grid)) * smoothstep(0.10, 0.65, h);
        col += vec3(0.55, 0.80, 1.0) * star * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(geo, mat);
  dome.renderOrder = -10;
  return dome;
}

export interface WorldInteractable {
  id: string;
  kind: InteractableKind;
  labelKey: string;
  position: THREE.Vector3;
  radius: number;
  mesh: THREE.Object3D;
  collected?: boolean;
  npcKind?: NpcKind;
  puzzleTag?: string;
  relicId?: string;
  loreDiaryKey?: string;
  glowMaterials?: THREE.MeshStandardMaterial[];
  baseEmissive?: number;
}

export interface BuiltBiome {
  group: THREE.Group;
  interactables: WorldInteractable[];
  waterSources: THREE.Vector3[];
  spawnPoint: THREE.Vector3;
  exitPoint: THREE.Vector3;
  exitBeacon: THREE.Object3D;
  exitCoreMat: THREE.MeshStandardMaterial;
  exitSatellites: THREE.Group;
  sanctuaryLight: THREE.PointLight;
  exitSkyBeam: THREE.Mesh;
  exitBeamMat: THREE.MeshBasicMaterial;
  exitPulseRing: THREE.Mesh;
  exitRingMat: THREE.MeshBasicMaterial;
  mistPlanes: THREE.Mesh[];
  skyColor: number;
  fogDensity: number;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSky: number;
  hemiGround: number;
  swayMode: 'none' | 'dog_walk' | 'current';
  groundHeightAt: (x: number, z: number) => number;
  syncPuzzleVisuals: (saveState: GameSaveState) => void;
  update: (
    time: number,
    playerPos?: THREE.Vector3,
    speakingPos?: { x: number; y: number; z: number } | null,
    playerAction?: ActionGesture,
    chaoticEraActive?: boolean
  ) => void;
  dispose: () => void;
}

export function buildBiome(
  chapter: ChapterId,
  mats: MaterialBank,
  quality: GraphicsQuality,
  worldSeed = 0
): BuiltBiome {
  const group = new THREE.Group();
  const interactables: WorldInteractable[] = [];
  const waterSources: THREE.Vector3[] = [];
  const disposables: { dispose: () => void }[] = [];

  const densityScale =
    quality === 'low' ? 0.35 : quality === 'balanced' ? 0.6 : quality === 'high' ? 0.9 : 1.0;

  const configs: Record<
    ChapterId,
    {
      sky: number;
      fog: number;
      key: number;
      keyInt: number;
      hemiS: number;
      hemiG: number;
      sway: BuiltBiome['swayMode'];
    }
  > = {
    1: { sky: 0x08131d, fog: 0.022, key: 0xaad4ff, keyInt: 2.55, hemiS: 0x26486e, hemiG: 0x070e0c, sway: 'none' },
    2: { sky: 0x071320, fog: 0.023, key: 0x93c5fd, keyInt: 2.45, hemiS: 0x1d4d73, hemiG: 0x060c14, sway: 'current' },
    3: { sky: 0x061521, fog: 0.021, key: 0xbae6fd, keyInt: 2.5, hemiS: 0x1e4e68, hemiG: 0x051017, sway: 'current' },
    4: { sky: 0x130e17, fog: 0.023, key: 0xd8c7ff, keyInt: 2.35, hemiS: 0x4b3869, hemiG: 0x140b08, sway: 'dog_walk' },
    5: { sky: 0x0a0d16, fog: 0.025, key: 0xbfd7ff, keyInt: 2.1, hemiS: 0x2a3b59, hemiG: 0x09080c, sway: 'none' },
    6: { sky: 0x08181c, fog: 0.019, key: 0xc7f0ff, keyInt: 2.65, hemiS: 0x295f66, hemiG: 0x071511, sway: 'none' },
    7: { sky: 0x06101a, fog: 0.024, key: 0x7dd3fc, keyInt: 2.35, hemiS: 0x164e63, hemiG: 0x06110e, sway: 'current' },
    8: { sky: 0x0a0d22, fog: 0.022, key: 0x67e8f9, keyInt: 2.45, hemiS: 0x312e81, hemiG: 0x08131d, sway: 'none' },
    9: { sky: 0x0b1a2e, fog: 0.017, key: 0xdbeafe, keyInt: 2.7, hemiS: 0x3b82f6, hemiG: 0x0f172a, sway: 'none' },
    10: { sky: 0x070d24, fog: 0.016, key: 0xc7d2fe, keyInt: 2.65, hemiS: 0x4338ca, hemiG: 0x0b1024, sway: 'none' },
    11: { sky: 0x18100c, fog: 0.021, key: 0xfdba74, keyInt: 2.5, hemiS: 0x7c2d12, hemiG: 0x140c06, sway: 'current' },
    12: { sky: 0x091926, fog: 0.018, key: 0xe0f2fe, keyInt: 2.68, hemiS: 0x38bdf8, hemiG: 0x0c192c, sway: 'none' },
    13: { sky: 0x140e0b, fog: 0.021, key: 0xfcd34d, keyInt: 2.45, hemiS: 0x78350f, hemiG: 0x120906, sway: 'none' },
    14: { sky: 0x0f1b2b, fog: 0.015, key: 0xfef08a, keyInt: 2.8, hemiS: 0x60a5fa, hemiG: 0x101c16, sway: 'none' },
  };
  const cfg = configs[chapter];

  const groundHeightAt = (x: number, z: number): number => {
    const rSq = x * x + z * z;
    let outerUndulation = 0;
    let rimRidge = 0;
    let r = 0;
    if (rSq > 784) {
      r = Math.sqrt(rSq);
      const outerBlend = Math.min(1, (r - 28) / 22);
      outerUndulation =
        (Math.sin(x * 0.085) * Math.cos(z * 0.085) * 1.15 + Math.sin(r * 0.09) * 0.55) * outerBlend;
      if (r > 106) {
        const rimT = Math.min(1, (r - 106) / 26);
        rimRidge = rimT * rimT * (3 - 2 * rimT) * (2.6 + Math.sin(Math.atan2(z, x) * 5) * 0.65);
      }
    }
    if (chapter === 1 || chapter === 6 || chapter === 8) {
      return (
        Math.sin(x * 0.16) * 0.44 +
        Math.cos(z * 0.18) * 0.38 +
        Math.sin((x + z) * 0.09) * 0.24 +
        outerUndulation +
        rimRidge
      );
    }
    if (chapter === 2 || chapter === 7) {
      return (
        Math.min(3.4, x * x * (chapter === 7 ? 0.006 : 0.0085)) +
        Math.sin(z * 0.15) * 0.22 +
        outerUndulation * 0.35 +
        rimRidge * 0.55
      );
    }
    if (chapter === 4 || chapter === 9 || chapter === 10) {
      return Math.cos(x * 0.09) * 0.46 + Math.sin(z * 0.12) * 0.3 + outerUndulation * 0.75 + rimRidge * 0.8;
    }
    if (chapter === 11) {
      const canalDist = Math.abs(x + Math.sin(z * 0.14) * 5.0);
      const trough = Math.min(1.6, Math.max(0, canalDist - 4.2) * 0.16);
      return trough + Math.sin(z * 0.15) * 0.18 + outerUndulation * 0.45 + rimRidge * 0.65;
    }
    if (r === 0 && rSq > 49) r = Math.sqrt(rSq);
    const radial = r > 7 ? (r - 7) * 0.03 : 0;
    return Math.sin(x * 0.22) * Math.cos(z * 0.22) * Math.min(0.45, radial) + outerUndulation * 0.45 + rimRidge * 0.7;
  };

  // --- GROUND TERRAIN (520x520 expanded horizon mesh with calibrated PBR + Normal Maps) ---
  const terrainSegs = quality === 'low' ? 96 : quality === 'balanced' ? 120 : 144;
  const terrainGeo = new THREE.PlaneGeometry(520, 520, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();
  disposables.push(terrainGeo);

  let groundMat: THREE.MeshStandardMaterial;
  if (chapter === 1 || chapter === 6 || chapter === 7 || chapter === 8 || chapter === 11) {
    groundMat = new THREE.MeshStandardMaterial({
      color:
        chapter === 6
          ? 0xbef2dc
          : chapter === 7
            ? 0xa5d8cf
            : chapter === 8
              ? 0xa5b4fc
              : chapter === 11
                ? 0xd4a373
                : 0xcde7dc,
      map: mats.mossAlbedo,
      normalMap: mats.mossNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      bumpMap: mats.mossBump,
      bumpScale: 0.14,
      ...(mats.useDisplacementMap
        ? {
            displacementMap: mats.groundDisp,
            displacementScale: 0.28,
            displacementBias: -0.14,
          }
        : {}),
      roughnessMap: mats.groundRoughness,
      roughness: 0.9,
      metalness: 0.02,
    });
  } else if (chapter === 2 || chapter === 9 || chapter === 10) {
    groundMat = new THREE.MeshStandardMaterial({
      color: chapter === 9 ? 0xbfd7ea : chapter === 10 ? 0xa5b4fc : 0xb8cbd9,
      map: mats.gutterMetalAlbedo,
      normalMap: mats.metalNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: chapter === 2 ? 0.44 : 0.36,
      metalness: 0.52,
    });
  } else if (chapter === 3 || chapter === 12) {
    groundMat = new THREE.MeshStandardMaterial({
      color: chapter === 12 ? 0xcfe9f7 : 0x0f3b4c,
      roughness: chapter === 12 ? 0.28 : 0.22,
      metalness: 0.12,
      normalMap: chapter === 12 ? mats.rockNormal : mats.mossNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });
  } else if (chapter === 4) {
    groundMat = new THREE.MeshStandardMaterial({
      color: 0xdcc8b8,
      map: mats.furAlbedo,
      normalMap: mats.furNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      ...(mats.useDisplacementMap
        ? {
            displacementMap: mats.groundDisp,
            displacementScale: 0.22,
          }
        : {}),
      roughness: 0.92,
      metalness: 0.02,
    });
  } else {
    groundMat = new THREE.MeshStandardMaterial({
      color: chapter === 14 ? 0xfef3c7 : chapter === 13 ? 0xe7d3c2 : 0xcbd5e1,
      map: mats.kitchenFloorAlbedo,
      normalMap: mats.brickNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.72,
      metalness: 0.06,
    });
  }
  if (chapter === 1 || chapter === 4 || chapter === 6 || chapter === 11 || chapter === 14) {
    mats.applyTerrainDappleShader(groundMat, 'canopy');
  } else if (chapter === 2 || chapter === 3 || chapter === 7 || chapter === 8 || chapter === 10) {
    mats.applyTerrainDappleShader(groundMat, 'caustic');
  }
  disposables.push(groundMat);

  const ground = new THREE.Mesh(terrainGeo, groundMat);
  ground.receiveShadow = true;
  ground.updateMatrix();
  ground.matrixAutoUpdate = false;
  group.add(ground);

  // --- MODULAR DOMAIN ASSET PIPELINES ---
  const nature = buildNatureField({ chapter, densityScale, mats, groundHeightAt });
  disposables.push(...nature.disposables);
  group.add(nature.group);

  const architecture = buildArchitectureAssets({ chapter, densityScale, mats, groundHeightAt });
  disposables.push(...architecture.disposables);
  group.add(architecture.group);

  const propsAndTech = buildPropAndTechAssets({ chapter, mats, groundHeightAt });
  disposables.push(...propsAndTech.disposables);
  group.add(propsAndTech.group);

  const feathers = buildFeatherLandmarks({ chapter, mats, groundHeightAt });
  disposables.push(...feathers.disposables);
  group.add(feathers.group);

  const ambientFauna = createAmbientMicroFauna({ chapter, mats, groundHeightAt });
  disposables.push(ambientFauna);
  group.add(ambientFauna.group);

  if (chapter === 4) {
    const collarGeo = new THREE.TorusGeometry(44, 2.8, 12, 54, Math.PI);
    const collarMat = new THREE.MeshPhysicalMaterial({
      color: 0x6b1d1d,
      roughness: 0.65,
      sheen: 0.7,
      normalMap: mats.fabricNormal,
    });
    const collarGrp = new THREE.Group();
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collarGrp.add(collar);

    const buckleGeo = new THREE.TorusGeometry(3.8, 0.48, 8, 20);
    const rivetGeo = new THREE.CylinderGeometry(0.58, 0.66, 0.42, 10);
    const brassRivetMat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      metalness: 0.86,
      roughness: 0.26,
    });
    const buckle = new THREE.Mesh(buckleGeo, mats.brushedMetalMat);
    buckle.position.set(0, 44, 0);
    buckle.rotation.y = Math.PI / 2;
    collarGrp.add(buckle);

    for (let r = 0; r < 5; r++) {
      const ang = 0.45 + (r / 4) * (Math.PI - 0.9);
      const rivet = new THREE.Mesh(rivetGeo, brassRivetMat);
      rivet.position.set(Math.cos(ang) * 44, Math.sin(ang) * 44, 2.8);
      rivet.rotation.x = Math.PI / 2;
      collarGrp.add(rivet);
    }

    collarGrp.position.set(0, 1.8, -38);
    collarGrp.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
    disposables.push(collarGeo, collarMat, buckleGeo, rivetGeo, brassRivetMat);
    group.add(collarGrp);
  }

  // --- DISTANT HORIZON SILHOUETTE PILLARS (Single InstancedMesh ring framing the 128m perimeter) ---
  const shaft = new THREE.CylinderGeometry(1.1, 2.25, 10.6, 7);
  const plinth = new THREE.CylinderGeometry(2.45, 2.85, 1.4, 7);
  plinth.translate(0, -5.2, 0);
  const capRing = new THREE.CylinderGeometry(1.48, 1.15, 0.9, 7);
  capRing.translate(0, 5.45, 0);
  const pillarParts = [toNonIndexedPart(shaft), toNonIndexedPart(plinth), toNonIndexedPart(capRing)];
  const pillarGeo = mergeGeometries(pillarParts, false);
  for (let k = 0; k < pillarParts.length; k++) pillarParts[k].dispose();
  const pillarMat = new THREE.MeshStandardMaterial({
    color: chapter === 2 ? 0x26394a : chapter === 4 ? 0x3b2a26 : 0x162b26,
    roughness: 0.9,
    metalness: chapter === 2 ? 0.35 : 0.05,
    normalMap: mats.rockNormal,
  });
  const pillarCount = 24;
  const horizonPillars = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCount);
  const pDummy = new THREE.Object3D();
  for (let i = 0; i < pillarCount; i++) {
    const ang = (i / pillarCount) * Math.PI * 2 + chapter * 0.21;
    const rad = 114 + (i % 3) * 11;
    const px = Math.cos(ang) * rad;
    const pz = Math.sin(ang) * rad;
    const hScale = 0.72 + ((i * 7 + chapter) % 5) * 0.22;
    pDummy.position.set(px, groundHeightAt(px, pz) + 4.4 * hScale, pz);
    pDummy.rotation.set(((i % 3) - 1) * 0.06, ang * 0.7, ((i % 2) - 0.5) * 0.07);
    pDummy.scale.set(0.85 + (i % 3) * 0.28, hScale, 0.85 + ((i + 1) % 3) * 0.24);
    pDummy.updateMatrix();
    horizonPillars.setMatrixAt(i, pDummy.matrix);
  }
  horizonPillars.instanceMatrix.needsUpdate = true;
  horizonPillars.updateMatrix();
  horizonPillars.matrixAutoUpdate = false;
  disposables.push(horizonPillars, pillarGeo, pillarMat);
  group.add(horizonPillars);

  // --- NOCTURNAL SKY DOME & DRIFTING GROUND MIST ---
  const skyDome = createNocturnalSkyDome(cfg.sky);
  skyDome.updateMatrix();
  skyDome.matrixAutoUpdate = false;
  disposables.push(skyDome.geometry, skyDome.material as THREE.Material);
  group.add(skyDome);

  const mistGeo = new THREE.PlaneGeometry(11.5, 11.5);
  mistGeo.rotateX(-Math.PI / 2);
  disposables.push(mistGeo);
  const mistPlanes: THREE.Mesh[] = [];
  for (let i = 0; i < MIST_COORDS.length; i++) {
    const [mx, mz] = MIST_COORDS[i];
    const m = new THREE.Mesh(mistGeo, mats.mistMat);
    const baseY = groundHeightAt(mx, mz) + 0.18;
    m.userData.baseY = baseY;
    m.position.set(mx, baseY, mz);
    group.add(m);
    mistPlanes.push(m);
  }

  // --- INTERACTIVE GLOWING SPIDERWEBS / DEWY SILK NODES ---
  const sharedWebGeos = createSharedSpiderwebGeos(disposables);
  for (let idx = 0; idx < WEB_COORDS.length; idx++) {
    const [wx, wz, rotY] = WEB_COORDS[idx];
    const nodeMat = mats.webNodeMat.clone();
    disposables.push(nodeMat);
    const web = createSpiderwebGroup(sharedWebGeos, mats.silkMat, mats.rootMat, nodeMat);
    const wy = groundHeightAt(wx, wz);
    web.position.set(wx, wy, wz);
    web.rotation.y = rotY;
    group.add(web);
    interactables.push({
      id: `webnode_ch${chapter}_${idx + 1}`,
      kind: 'webnode',
      labelKey: 'webNodePrompt',
      position: new THREE.Vector3(wx, wy, wz),
      radius: 2.6,
      mesh: web,
      glowMaterials: [nodeMat],
      baseEmissive: 1.45,
    });
  }

  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: mats.contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  disposables.push(shadowGeo, shadowMat);

  const createContactShadow = (radius: number): THREE.Mesh => {
    const m = new THREE.Mesh(shadowGeo, shadowMat);
    m.scale.set(radius * 2, 1, radius * 2);
    m.position.y = 0.025;
    m.renderOrder = -1;
    return m;
  };

  // Shared sculptural geometries for collectibles (reduces geometry buffer allocations)
  const dropProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.38, 0.04),
    new THREE.Vector2(0.45, 0.22),
    new THREE.Vector2(0.37, 0.44),
    new THREE.Vector2(0.18, 0.66),
    new THREE.Vector2(0.0, 0.78),
  ];
  const sharedDropGeo = new THREE.LatheGeometry(dropProfile, 18);
  const sharedDropMeniscusGeo = new THREE.TorusGeometry(0.41, 0.032, 6, 18);
  sharedDropMeniscusGeo.rotateX(Math.PI / 2);

  const alLobe1 = new THREE.SphereGeometry(0.31, 12, 10);
  const alLobe2 = new THREE.SphereGeometry(0.22, 10, 8);
  alLobe2.translate(0.24, -0.06, 0.16);
  const alLobe3 = new THREE.SphereGeometry(0.2, 10, 8);
  alLobe3.translate(-0.22, 0.09, -0.14);
  const alParts = [toNonIndexedPart(alLobe1), toNonIndexedPart(alLobe2), toNonIndexedPart(alLobe3)];
  const sharedAlgaeGeo = mergeGeometries(alParts, false);
  for (let k = 0; k < alParts.length; k++) alParts[k].dispose();

  const dPrism = new THREE.OctahedronGeometry(0.26, 0);
  dPrism.scale(0.85, 1.35, 0.85);
  const dRingA = new THREE.TorusGeometry(0.32, 0.022, 6, 18);
  dRingA.rotateX(Math.PI / 3);
  const dRingB = new THREE.TorusGeometry(0.26, 0.018, 6, 16);
  dRingB.rotateY(Math.PI / 3);
  const dParts = [toNonIndexedPart(dPrism), toNonIndexedPart(dRingA), toNonIndexedPart(dRingB)];
  const sharedDustGeo = mergeGeometries(dParts, false);
  for (let k = 0; k < dParts.length; k++) dParts[k].dispose();

  disposables.push(sharedDropGeo, sharedDropMeniscusGeo, sharedAlgaeGeo, sharedDustGeo);

  const npcEntries: { kind: NpcKind; mesh: THREE.Group; item?: WorldInteractable }[] = [];

  // --- HELPER TO ADD INTERACTABLES FLUSH ON GROUND ---
  const addDroplet = (id: string, x: number, z: number) => {
    const y = groundHeightAt(x, z);
    const g = new THREE.Group();
    const dropMat = mats.waterMat.clone();
    disposables.push(dropMat);
    const shadow = createContactShadow(0.68);
    const meniscus = new THREE.Mesh(sharedDropMeniscusGeo, dropMat);
    meniscus.position.y = 0.05;
    const sphere = new THREE.Mesh(sharedDropGeo, dropMat);
    sphere.position.y = 0.06;
    sphere.castShadow = true;
    g.add(shadow, meniscus, sphere);
    g.position.set(x, y, z);
    group.add(g);
    waterSources.push(new THREE.Vector3(x, y, z));
    interactables.push({
      id,
      kind: 'droplet',
      labelKey: 'prompt_droplet',
      position: new THREE.Vector3(x, y, z),
      radius: 2.1,
      mesh: g,
      glowMaterials: [dropMat],
      baseEmissive: 1.35,
    });
  };

  const addAlgae = (id: string, x: number, z: number) => {
    const y = groundHeightAt(x, z);
    const g = new THREE.Group();
    const alMat = mats.algaeMat.clone();
    disposables.push(alMat);
    const shadow = createContactShadow(0.62);
    const cell = new THREE.Mesh(sharedAlgaeGeo, alMat);
    cell.position.y = 0.42;
    cell.castShadow = true;
    g.add(shadow, cell);
    g.position.set(x, y, z);
    group.add(g);
    interactables.push({
      id,
      kind: 'algae',
      labelKey: 'prompt_algae',
      position: new THREE.Vector3(x, y, z),
      radius: 2.0,
      mesh: g,
      glowMaterials: [alMat],
      baseEmissive: 0.95,
    });
  };

  const addDust = (id: string, x: number, z: number) => {
    const y = groundHeightAt(x, z);
    const g = new THREE.Group();
    const dMat = mats.dustMat.clone();
    disposables.push(dMat);
    const shadow = createContactShadow(0.52);
    const speck = new THREE.Mesh(sharedDustGeo, dMat);
    speck.position.y = 0.56;
    g.add(shadow, speck);
    g.position.set(x, y, z);
    group.add(g);
    interactables.push({
      id,
      kind: 'dust',
      labelKey: 'prompt_dust',
      position: new THREE.Vector3(x, y, z),
      radius: 2.0,
      mesh: g,
      glowMaterials: [dMat],
      baseEmissive: 1.45,
    });
  };

  const addNpc = (
    id: string,
    npcKind: NonNullable<WorldInteractable['npcKind']>,
    labelKey: string,
    x: number,
    z: number,
    isShop = false
  ) => {
    const y = groundHeightAt(x, z);
    const model = createNpcModel(npcKind, mats, disposables);
    model.position.set(x, y, z);
    group.add(model);
    const item: WorldInteractable = {
      id,
      kind: isShop ? 'shop' : 'npc',
      npcKind,
      labelKey,
      position: new THREE.Vector3(x, y, z),
      radius: 2.8,
      mesh: model,
    };
    interactables.push(item);
    npcEntries.push({ kind: npcKind, mesh: model, item });
  };

  // --- BIOLUMINESCENT MUSHROOM CLUSTERS & SPORE FAIRY-RINGS ---
  const bellCapPoints = [
    new THREE.Vector2(0.0, 0.36),
    new THREE.Vector2(0.18, 0.33),
    new THREE.Vector2(0.34, 0.2),
    new THREE.Vector2(0.42, 0.04),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.08, 0.04),
  ];
  const mushroomCapGeo = new THREE.LatheGeometry(bellCapPoints, 16);
  const mushroomStemGeo = new THREE.CylinderGeometry(0.055, 0.09, 0.65, 8);
  const sporeBudGeo = new THREE.SphereGeometry(0.065, 8, 8);
  const sharedCushionGeo = new THREE.SphereGeometry(0.55, 12, 8);
  const sharedAnnulusGeo = new THREE.TorusGeometry(0.082, 0.018, 6, 12);
  sharedAnnulusGeo.rotateX(Math.PI / 2);
  const sharedGillGeo = new THREE.ConeGeometry(0.32, 0.14, 14, 1, true);
  const sporeRingParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 7; s++) {
    const ang = (s / 7) * Math.PI * 2 + 0.3;
    const rad = 0.68 + (s % 2) * 0.14;
    const sc = 0.75 + (s % 3) * 0.22;
    const part = sporeBudGeo.clone();
    part.scale(sc, sc, sc);
    part.translate(Math.cos(ang) * rad, 0.09 + (s % 2) * 0.05, Math.sin(ang) * rad);
    sporeRingParts.push(part);
  }
  const sharedSporeRingGeo = mergeGeometries(sporeRingParts);
  for (let k = 0; k < sporeRingParts.length; k++) sporeRingParts[k].dispose();
  disposables.push(
    mushroomCapGeo,
    mushroomStemGeo,
    sporeBudGeo,
    sharedCushionGeo,
    sharedAnnulusGeo,
    sharedGillGeo,
    sharedSporeRingGeo
  );

  const addPuzzleNode = (
    id: string,
    puzzleTag: string,
    labelKey: string,
    x: number,
    z: number,
    colorHex: number
  ) => {
    const y = groundHeightAt(x, z);
    const cluster = buildGlowMushroomCluster({
      x,
      y,
      z,
      colorHex,
      mats,
      mushroomCapGeo,
      mushroomStemGeo,
      sporeBudGeo,
      contactShadow: createContactShadow(1.15),
      sharedCushionGeo,
      sharedSporeRingGeo,
      sharedAnnulusGeo,
      sharedGillGeo,
    });
    disposables.push(...cluster.disposables);
    group.add(cluster.group);
    interactables.push({
      id,
      kind: 'puzzle',
      puzzleTag,
      labelKey,
      position: new THREE.Vector3(x, y, z),
      radius: 2.6,
      mesh: cluster.group,
      glowMaterials: [cluster.capGlowMat],
      baseEmissive: 1.42,
    });
  };

  // --- POPULATE PER CHAPTER (Inner onboarding + expanded outer world rings + run-to-run seed offsets) ---
  for (let idx = 0; idx < DROP_COORDS.length; idx++) {
    const [bx, bz] = DROP_COORDS[idx];
    const off = computeSeededSpotOffset(worldSeed, chapter, idx + 1);
    addDroplet(`drop_ch${chapter}_${idx + 1}`, bx + off.dx, bz + off.dz);
  }

  for (let idx = 0; idx < ALGAE_COORDS.length; idx++) {
    const [bx, bz] = ALGAE_COORDS[idx];
    const off = computeSeededSpotOffset(worldSeed, chapter, 20 + idx);
    addAlgae(`algae_ch${chapter}_${idx + 1}`, bx + off.dx, bz + off.dz);
  }

  for (let idx = 0; idx < DUST_COORDS.length; idx++) {
    const [bx, bz] = DUST_COORDS[idx];
    const off = computeSeededSpotOffset(worldSeed, chapter, 40 + idx);
    addDust(`dust_ch${chapter}_${idx + 1}`, bx + off.dx, bz + off.dz);
  }

  if (chapter === 1) {
    addNpc('npc_bubble', 'bubble', 'Talk to Bubble', -4.2, -2.5);
    addPuzzleNode('puz_ch1_chan1', 'ch1_channel', 'Dig Moss Channel (1)', 2.8, -1.8, 0x38bdf8);
    addPuzzleNode('puz_ch1_chan2', 'ch1_channel', 'Dig Moss Channel (2)', 4.5, -6.2, 0x38bdf8);
    addPuzzleNode('puz_ch1_chan3', 'ch1_channel', 'Dig Moss Channel (3)', 0.5, -10.5, 0x38bdf8);
    addPuzzleNode('puz_ch1_recipe', 'ch1_recipe', 'Read Elders’ Greenhouse Note', -6.5, -11.0, 0xfbbf24);
  } else if (chapter === 2) {
    addNpc('npc_umo_2', 'umo', 'Snail Umo’s Shop', -5.0, 1.5, true);
    addNpc('npc_lucy_2', 'lucy', 'Guide Droplet Lucy to Shade', 5.2, 1.5);
    addPuzzleNode('puz_ch2_fib1', 'ch2_fiber', 'Place Capillary Fiber (1)', -2.2, -5.5, 0x38bdf8);
    addPuzzleNode('puz_ch2_fib2', 'ch2_fiber', 'Place Capillary Fiber (2)', 1.2, -8.5, 0x38bdf8);
    addPuzzleNode('puz_ch2_fib3', 'ch2_fiber', 'Bridge Siphon Rim (3)', 0.0, -12.0, 0x38bdf8);
  } else if (chapter === 3) {
    addNpc('npc_umo_3', 'umo', 'Snail Umo’s Shop', -6.2, 2.0, true);
    addNpc('npc_dunya', 'dunya', 'Calm Frantic Daphnia Dunya', 4.8, -2.0);
    addPuzzleNode('puz_ch3_del1', 'ch3_delivery', 'Cilia-Express Delivery 1', -4.5, -5.8, 0xfde047);
    addPuzzleNode('puz_ch3_del2', 'ch3_delivery', 'Cilia-Express Delivery 2', 6.5, -7.0, 0xfde047);
    addPuzzleNode('puz_ch3_del3', 'ch3_delivery', 'Cilia-Express Delivery 3', -1.5, -11.5, 0xfde047);
    addPuzzleNode('puz_ch3_del4', 'ch3_delivery', 'Cilia-Express Delivery 4', -11.5, -15.5, 0xfde047);
    addPuzzleNode('puz_ch3_del5', 'ch3_delivery', 'Cilia-Express Delivery 5', 11.0, -14.0, 0xfde047);
    addPuzzleNode('puz_ch3_calm', 'ch3_calm_daphnia', 'Teach Tun Rest to Daphnia', 3.5, -10.5, 0x67e8f9);
  } else if (chapter === 4) {
    addNpc('npc_fleas', 'fleas', 'Negotiate with Flea Collective', -5.2, -3.0);
    addNpc('npc_gosha_4', 'gosha', 'Lavender Basin & Gosha', 5.8, -9.5);
    addPuzzleNode('puz_ch4_scent1', 'ch4_scent', 'Mark Fur Scent Point (1)', 3.5, 1.2, 0xfb923c);
    addPuzzleNode('puz_ch4_scent2', 'ch4_scent', 'Mark Fur Scent Point (2)', -3.5, -7.5, 0xfb923c);
    addPuzzleNode('puz_ch4_scent3', 'ch4_scent', 'Mark Collar Ridge (3)', 0.5, -12.5, 0xfb923c);
  } else if (chapter === 5) {
    addNpc('npc_semyon', 'semyon', 'Sit Still with Tick Semyon', -4.5, -4.0);
    addNpc('npc_gosha_5', 'gosha', 'Barter Stories with Gosha II', 4.2, -10.5);
    addPuzzleNode('puz_ch5_trap', 'ch5_trap', 'Build Condenser Drip Trap', 5.0, -2.2, 0x38bdf8);

    // Optional Side-Zone: "Sushi Sill" ("Подоконник Суши") & The Dried Guest
    const susyaModel = createSusyaModel(mats, disposables);
    const sy = groundHeightAt(SUSYA_SILL_POS.x, SUSYA_SILL_POS.z);
    susyaModel.position.set(SUSYA_SILL_POS.x, sy, SUSYA_SILL_POS.z);
    group.add(susyaModel);
    const susyaItem: WorldInteractable = {
      id: 'npc_sushen',
      kind: 'npc',
      npcKind: 'sushen',
      labelKey: 'susyaPrompt',
      position: new THREE.Vector3(SUSYA_SILL_POS.x, sy, SUSYA_SILL_POS.z),
      radius: 3.1,
      mesh: susyaModel,
    };
    interactables.push(susyaItem);
    npcEntries.push({ kind: 'sushen', mesh: susyaModel, item: susyaItem });

    addPuzzleNode('puz_ch5_chaotic1', 'ch5_chaotic', 'Endure Chaotic Flare (1)', 10.8, -15.0, 0xf59e0b);
    addPuzzleNode('puz_ch5_chaotic2', 'ch5_chaotic', 'Endure Chaotic Flare (2)', 13.9, -14.4, 0xf59e0b);
    addPuzzleNode('puz_ch5_chaotic3', 'ch5_chaotic', 'Endure Chaotic Flare (3)', 11.6, -18.2, 0xf59e0b);
    addPuzzleNode('puz_ch5_drops_n', 'ch5_drops', 'Place Dew Drop (North)', SUSYA_SILL_POS.x, SUSYA_SILL_POS.z + 2.2, 0x38bdf8);
    addPuzzleNode('puz_ch5_drops_sw', 'ch5_drops', 'Place Dew Drop (South-West)', SUSYA_SILL_POS.x - 1.9, SUSYA_SILL_POS.z - 1.1, 0x38bdf8);
    addPuzzleNode('puz_ch5_drops_se', 'ch5_drops', 'Place Dew Drop (South-East)', SUSYA_SILL_POS.x + 1.9, SUSYA_SILL_POS.z - 1.1, 0x38bdf8);
    addPuzzleNode('puz_ch5_drops_near', 'ch5_drops', 'Place Dew Drop (Beside Bundle)', SUSYA_SILL_POS.x + 0.72, SUSYA_SILL_POS.z + 0.65, 0x7dd3fc);
  } else if (chapter === 6) {
    addNpc('npc_elder', 'elder', 'Awaken Elder Tikhon', -5.5, -9.0);
    addPuzzleNode('puz_ch6_pipe', 'ch6_pipe', 'Climb to Humidifier Pipe', 2.5, -4.5, 0x34d399);
    addPuzzleNode('puz_ch6_ladder', 'ch6_ladder', 'Weave Capillary Ladder', 4.5, -8.5, 0x38bdf8);
    addPuzzleNode('puz_ch6_clog', 'ch6_clog', 'Clear Dust Clog in Tun Barrel', 1.0, -12.5, 0xfbbf24);
  } else if (chapter === 7) {
    addNpc('npc_bubble_7', 'bubble', 'Bubble & Spore Lantern', -4.2, -2.5);
    addPuzzleNode('puz_ch7_stream1', 'ch7_stream', 'Unclog Root Stream (1)', -2.8, -6.2, 0x38bdf8);
    addPuzzleNode('puz_ch7_stream2', 'ch7_stream', 'Unclog Root Stream (2)', 3.2, -9.8, 0x38bdf8);
    addPuzzleNode('puz_ch7_stream3', 'ch7_stream', 'Unclog Root Stream (3)', -1.2, -14.5, 0x38bdf8);
    addPuzzleNode('puz_ch7_soil', 'ch7_soil', 'Read Soil Stratum Note', 5.8, -4.5, 0xfbbf24);
  } else if (chapter === 8) {
    addPuzzleNode('puz_ch8_spore1', 'ch8_spore', 'Awaken Mycelium Node (1)', -4.8, -5.0, 0x22d3ee);
    addPuzzleNode('puz_ch8_spore2', 'ch8_spore', 'Awaken Mycelium Node (2)', 5.0, -8.5, 0x22d3ee);
    addPuzzleNode('puz_ch8_spore3', 'ch8_spore', 'Awaken Mycelium Node (3)', -1.5, -13.0, 0x34d399);
    addPuzzleNode('puz_ch8_worm', 'ch8_worm', 'Cross Patriarch Earthworm Bridge', 0.0, -18.5, 0xfbbf24);
  } else if (chapter === 9) {
    addNpc('npc_gosha_9', 'gosha', 'Inspect Gosha’s Roof Map', -5.8, 1.8);
    addPuzzleNode('puz_ch9_vane1', 'ch9_vane', 'Align Brass Weathervane (1)', 0.0, -5.0, 0xfbbf24);
    addPuzzleNode('puz_ch9_vane2', 'ch9_vane', 'Align Brass Weathervane (2)', -7.0, -12.0, 0xfbbf24);
    addPuzzleNode('puz_ch9_vane3', 'ch9_vane', 'Align Brass Weathervane (3)', 7.0, -12.0, 0xfbbf24);
  } else if (chapter === 10) {
    addNpc('npc_umo_10', 'umo', 'Snail Umo’s Roof Shop', -6.0, 2.0, true);
    addNpc('npc_sushen_10', 'sushen', 'Greet Trisolaran Star-Scout', 6.5, -17.5);
    addPuzzleNode('puz_ch10_prism1', 'ch10_prism', 'Align Dew Prism (1)', -6.0, -7.0, 0x67e8f9);
    addPuzzleNode('puz_ch10_prism2', 'ch10_prism', 'Align Dew Prism (2)', 6.0, -12.0, 0x67e8f9);
    addPuzzleNode('puz_ch10_prism3', 'ch10_prism', 'Align Dew Prism (3)', 0.0, -17.0, 0x67e8f9);
    addPuzzleNode('puz_ch10_bridge', 'ch10_bridge', 'Weave Star-Silk Bridge', -1.8, -12.0, 0xfde047);
  } else if (chapter === 11) {
    addPuzzleNode('puz_ch11_dam1', 'ch11_dam', 'Clear Leaf Dam (1)', -3.5, -5.5, 0xfb923c);
    addPuzzleNode('puz_ch11_dam2', 'ch11_dam', 'Clear Leaf Dam (2)', 3.2, -10.5, 0xfb923c);
    addPuzzleNode('puz_ch11_dam3', 'ch11_dam', 'Clear Leaf Dam (3)', -2.8, -16.0, 0xfb923c);
    addPuzzleNode('puz_ch11_pollen', 'ch11_pollen', 'Collect Seasonal Pollen', 7.5, -4.0, 0xfde047);
  } else if (chapter === 12) {
    addNpc('npc_elder_12', 'elder', 'Elder Tikhon at Spring Thaw', 0.0, -17.5);
    addPuzzleNode('puz_ch12_lens1', 'ch12_lens', 'Melt Ice Lens (1)', -4.8, -5.0, 0x67e8f9);
    addPuzzleNode('puz_ch12_lens2', 'ch12_lens', 'Melt Ice Lens (2)', 5.2, -9.5, 0x67e8f9);
    addPuzzleNode('puz_ch12_lens3', 'ch12_lens', 'Melt Ice Lens (3)', 0.0, -13.5, 0x38bdf8);
  } else if (chapter === 13) {
    addPuzzleNode('puz_ch13_siphon1', 'ch13_siphon', 'Tune Copper Siphon Valve (1)', -6.0, -10.0, 0xf59e0b);
    addPuzzleNode('puz_ch13_siphon2', 'ch13_siphon', 'Tune Copper Siphon Valve (2)', 6.0, -10.0, 0xf59e0b);
    addPuzzleNode('puz_ch13_siphon3', 'ch13_siphon', 'Tune Copper Siphon Valve (3)', 0.0, -16.5, 0xf59e0b);
    addPuzzleNode('puz_ch13_note1', 'ch13_note', 'Read Stove Note (1)', -4.5, -3.5, 0x38bdf8);
    addPuzzleNode('puz_ch13_note2', 'ch13_note', 'Read Stove Note (2)', 4.5, -14.5, 0x38bdf8);
  } else {
    addNpc('npc_umo_14', 'umo', 'Snail Umo’s Finale Shop', -7.0, 1.5, true);
    addNpc('npc_sushen_14', 'sushen', 'Awaken Susya’s Colony', 0.0, -19.0);
    addPuzzleNode('puz_ch14_beacon1', 'ch14_beacon', 'Align Sun Beacon (1)', -6.5, -6.0, 0xfde047);
    addPuzzleNode('puz_ch14_beacon2', 'ch14_beacon', 'Align Sun Beacon (2)', 6.5, -6.0, 0xfde047);
    addPuzzleNode('puz_ch14_beacon3', 'ch14_beacon', 'Align Sun Beacon (3)', 0.0, -15.5, 0xfde047);
    addPuzzleNode('puz_ch14_phase', 'ch14_phase', 'Toggle Three-Sun Era Phase', 0.0, -10.5, 0x38bdf8);
  }

  // --- HUMAN-WORLD MICRO-RELIC (14 Custom Sculpted Diorama Relics, 1 per Chapter) ---
  const chapterRelic = MICRO_RELICS.find((r) => r.chapter === chapter);
  if (chapterRelic) {
    const ry = groundHeightAt(chapterRelic.x, chapterRelic.z);
    const relicGroup = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(0.58, 0.042, 8, 24);
    ringGeo.rotateX(Math.PI / 2);
    const haloMat = new THREE.MeshStandardMaterial({
      color: chapterRelic.colorHex,
      emissive: chapterRelic.colorHex,
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.45,
    });
    disposables.push(ringGeo, haloMat);

    const ring = new THREE.Mesh(ringGeo, haloMat);
    ring.position.y = 0.14;
    relicGroup.add(createContactShadow(0.88), ring);

    if (chapterRelic.id === 'relic_eyelash') {
      // Curved glossy obsidian human eyelash with bulbous follicle root, gold ferrule & clinging dew pearl
      const lashCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.46, 0.48, 0),
        new THREE.Vector3(-0.14, 0.68, 0.04),
        new THREE.Vector3(0.22, 0.78, 0.02),
        new THREE.Vector3(0.52, 0.62, -0.04),
      ]);
      const lashGeo = new THREE.TubeGeometry(lashCurve, 18, 0.055, 8, false);
      const rootGeo = new THREE.SphereGeometry(0.085, 10, 8);
      const ferruleGeo = new THREE.CylinderGeometry(0.072, 0.068, 0.09, 10);
      ferruleGeo.rotateZ(Math.PI / 2 - 0.55);
      const tipPearlGeo = new THREE.SphereGeometry(0.058, 10, 8);
      const lashMat = new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        emissive: 0x0284c7,
        emissiveIntensity: 0.38,
        roughness: 0.14,
        clearcoat: 1.0,
        sheen: 0.4,
      });
      const ferruleMat = new THREE.MeshStandardMaterial({
        color: 0xfcd34d,
        metalness: 0.88,
        roughness: 0.24,
      });
      disposables.push(lashGeo, rootGeo, ferruleGeo, tipPearlGeo, lashMat, ferruleMat);
      const lash = new THREE.Mesh(lashGeo, lashMat);
      const rootOrb = new THREE.Mesh(rootGeo, lashMat);
      rootOrb.position.set(-0.46, 0.48, 0);
      const ferrule = new THREE.Mesh(ferruleGeo, ferruleMat);
      ferrule.position.set(-0.37, 0.54, 0.015);
      const tipPearl = new THREE.Mesh(tipPearlGeo, mats.waterMat);
      tipPearl.position.set(0.53, 0.61, -0.04);
      lash.castShadow = true;
      relicGroup.add(lash, rootOrb, ferrule, tipPearl);
    } else if (chapterRelic.id === 'relic_receipt') {
      // Torn curled parchment corner of paper receipt with thermal header stripe & line rule
      const paperGeo = new THREE.PlaneGeometry(0.76, 0.64, 5, 5);
      const pp = paperGeo.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const x = pp.getX(i);
        const y = pp.getY(i);
        pp.setZ(i, Math.sin(x * 3.8) * 0.09 + Math.pow(y, 2) * 0.16);
      }
      paperGeo.computeVertexNormals();
      const inkGeo = new THREE.PlaneGeometry(0.56, 0.055);
      const paperMat = new THREE.MeshPhysicalMaterial({
        color: 0xfef3c7,
        map: mats.parchmentAlbedo,
        emissive: 0xd97706,
        emissiveIntensity: 0.28,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      const inkMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.85,
      });
      disposables.push(paperGeo, inkGeo, paperMat, inkMat);
      const sheet = new THREE.Mesh(paperGeo, paperMat);
      sheet.position.y = 0.64;
      sheet.rotation.set(-0.38, 0.2, 0.22);
      sheet.castShadow = true;
      const barTop = new THREE.Mesh(inkGeo, inkMat);
      barTop.position.set(0, 0.16, 0.032);
      const barBot = new THREE.Mesh(inkGeo, inkMat);
      barBot.scale.set(0.72, 0.7, 1);
      barBot.position.set(-0.06, -0.08, 0.024);
      sheet.add(barTop, barBot);
      relicGroup.add(sheet);
    } else if (chapterRelic.id === 'relic_poppy') {
      // Sculpted kidney-bean poppy seed monolith with indigo sheen & carved hilum collar
      const seedGeo = new THREE.SphereGeometry(0.38, 20, 16);
      const sp = seedGeo.attributes.position;
      for (let i = 0; i < sp.count; i++) {
        const x = sp.getX(i);
        const y = sp.getY(i);
        const z = sp.getZ(i);
        const bend = Math.cos(x * 3.5) * 0.08;
        sp.setXYZ(i, x * 1.28, y * 0.88 + bend, z * 0.78);
      }
      seedGeo.computeVertexNormals();
      const hilumGeo = new THREE.TorusGeometry(0.11, 0.026, 6, 14);
      const seedMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.42,
        roughness: 0.28,
        clearcoat: 0.82,
        normalMap: mats.rockNormal,
        normalScale: new THREE.Vector2(1.1, 1.1),
      });
      const hilumMat = new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        roughness: 0.55,
      });
      disposables.push(seedGeo, hilumGeo, seedMat, hilumMat);
      const seed = new THREE.Mesh(seedGeo, seedMat);
      seed.position.y = 0.64;
      seed.castShadow = true;
      const hilum = new THREE.Mesh(hilumGeo, hilumMat);
      hilum.position.set(0.05, 0.52, 0.27);
      hilum.rotation.x = 0.45;
      relicGroup.add(seed, hilum);
    } else if (chapterRelic.id === 'relic_soap') {
      // Translucent crystalline lavender soap shard + perched iridescent foam bubble trio
      const soapGeo = new THREE.CylinderGeometry(0.36, 0.42, 0.24, 6);
      const bubbleGeo = new THREE.SphereGeometry(0.085, 10, 8);
      const soapMat = new THREE.MeshPhysicalMaterial({
        color: 0xe9d5ff,
        emissive: 0x9333ea,
        emissiveIntensity: 0.48,
        roughness: 0.22,
        clearcoat: 0.88,
        transmission: mats.isSoftwareGl ? 0 : 0.45,
        thickness: 0.45,
        transparent: true,
        opacity: 0.9,
      });
      disposables.push(soapGeo, bubbleGeo, soapMat);
      const soap = new THREE.Mesh(soapGeo, soapMat);
      soap.position.y = 0.64;
      soap.rotation.set(0.38, 0.4, -0.25);
      soap.scale.set(1.25, 0.8, 0.9);
      soap.castShadow = true;
      relicGroup.add(soap);
      const soapBubbleParts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < RELIC_BUBBLE_SPOTS.length; i++) {
        const [bx, by, bz, sc] = RELIC_BUBBLE_SPOTS[i];
        const part = toMergedNormalizedPart(bubbleGeo, false);
        part.scale(sc, sc, sc);
        part.translate(bx, by, bz);
        soapBubbleParts.push(part);
      }
      const mergedBubblesGeo = mergeGeometries(soapBubbleParts, false);
      for (let k = 0; k < soapBubbleParts.length; k++) soapBubbleParts[k].dispose();
      disposables.push(mergedBubblesGeo);
      relicGroup.add(new THREE.Mesh(mergedBubblesGeo, mats.waterMat));
    } else if (chapterRelic.id === 'relic_wire') {
      // Coiled 4-turn helical copper wire spring with brass terminal ferrules
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const ang = t * Math.PI * 2 * 4;
        pts.push(new THREE.Vector3(Math.cos(ang) * 0.26, 0.42 + t * 0.45, Math.sin(ang) * 0.26));
      }
      const coilGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.045, 8, false);
      const ferruleGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.1, 8);
      ferruleGeo.rotateX(Math.PI / 2);
      const copperMat = new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.42,
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.72,
      });
      disposables.push(coilGeo, ferruleGeo, copperMat);
      const coil = new THREE.Mesh(coilGeo, copperMat);
      coil.castShadow = true;
      const fBot = new THREE.Mesh(ferruleGeo, mats.brushedMetalMat);
      fBot.position.set(0.26, 0.42, 0);
      const fTop = new THREE.Mesh(ferruleGeo, mats.brushedMetalMat);
      fTop.position.set(0.26, 0.87, 0);
      relicGroup.add(coil, fBot, fTop);
    } else if (chapterRelic.id === 'relic_tag') {
      // Chapter 6: Stamped brass botanical plaque with punched eyelet ring, embossed leaf & corner rivets
      const tagGeo = new THREE.BoxGeometry(0.76, 0.46, 0.06);
      const eyeletGeo = new THREE.TorusGeometry(0.08, 0.025, 8, 16);
      const leafStampGeo = new THREE.ConeGeometry(0.085, 0.22, 4);
      leafStampGeo.scale(0.65, 1, 0.22);
      leafStampGeo.rotateZ(-0.7);
      const studGeo = new THREE.SphereGeometry(0.024, 6, 6);
      const brassMat = new THREE.MeshPhysicalMaterial({
        color: 0xfcd34d,
        emissive: 0xb45309,
        emissiveIntensity: 0.36,
        metalness: 0.86,
        roughness: 0.22,
        clearcoat: 0.75,
        normalMap: mats.metalNormal,
      });
      disposables.push(tagGeo, eyeletGeo, leafStampGeo, studGeo, brassMat);
      const plaque = new THREE.Mesh(tagGeo, brassMat);
      plaque.position.y = 0.65;
      plaque.rotation.set(0.28, 0.3, -0.18);
      plaque.castShadow = true;
      const stamp = new THREE.Mesh(leafStampGeo, mats.brushedMetalMat);
      stamp.position.set(0, 0, 0.036);
      plaque.add(stamp);
      const studParts: THREE.BufferGeometry[] = [];
      for (const sx of [-0.31, 0.31]) {
        const studPart = toMergedNormalizedPart(studGeo, false);
        studPart.translate(sx, -0.16, 0.035);
        studParts.push(studPart);
      }
      const mergedStudsGeo = mergeGeometries(studParts, false);
      for (let k = 0; k < studParts.length; k++) studParts[k].dispose();
      disposables.push(mergedStudsGeo);
      plaque.add(new THREE.Mesh(mergedStudsGeo, mats.brushedMetalMat));
      const eyelet = new THREE.Mesh(eyeletGeo, brassMat);
      eyelet.position.set(0.38, 0.84, 0.04);
      relicGroup.add(plaque, eyelet);
    } else if (chapterRelic.id === 'relic_ch7') {
      // Ch7: Translucent golden-amber resin bead trapping an ancient fern spore
      const amberGeo = new THREE.DodecahedronGeometry(0.34, 1);
      const sporeGeo = new THREE.OctahedronGeometry(0.11, 0);
      const amberMat = new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.55,
        roughness: 0.14,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.86,
      });
      disposables.push(amberGeo, sporeGeo, amberMat);
      const amber = new THREE.Mesh(amberGeo, amberMat);
      amber.position.y = 0.66;
      amber.scale.set(1.15, 0.92, 0.96);
      const coreSpore = new THREE.Mesh(sporeGeo, mats.rootMat);
      coreSpore.position.y = 0.66;
      relicGroup.add(amber, coreSpore);
    } else if (chapterRelic.id === 'relic_ch8') {
      // Ch8: Glazed porcelain pot shard threaded with luminous cyan hyphae
      const shardGeo = new THREE.ConeGeometry(0.38, 0.65, 3);
      shardGeo.scale(1.2, 0.9, 0.25);
      const laceGeo = new THREE.TorusGeometry(0.24, 0.024, 6, 18);
      const laceMat = new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.2,
      });
      disposables.push(shardGeo, laceGeo, laceMat);
      const shard = new THREE.Mesh(shardGeo, mats.ceramicGlazeMat);
      shard.position.y = 0.64;
      shard.rotation.set(0.25, 0.3, -0.2);
      const lace = new THREE.Mesh(laceGeo, laceMat);
      lace.position.y = 0.64;
      lace.rotation.x = 0.4;
      relicGroup.add(shard, lace);
    } else if (chapterRelic.id === 'relic_ch9') {
      // Ch9: Curved silver swallow featherlet with glossy quill
      const plumeGeo = new THREE.PlaneGeometry(0.36, 0.84, 3, 6);
      const pp = plumeGeo.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const y = pp.getY(i);
        pp.setZ(i, Math.pow(y, 2) * 0.18);
      }
      plumeGeo.computeVertexNormals();
      const plumeMat = new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.3,
        roughness: 0.28,
        sheen: 0.9,
        side: THREE.DoubleSide,
      });
      disposables.push(plumeGeo, plumeMat);
      const plume = new THREE.Mesh(plumeGeo, plumeMat);
      plume.position.y = 0.68;
      plume.rotation.set(-0.6, 0.4, 0.25);
      relicGroup.add(plume);
    } else if (chapterRelic.id === 'relic_ch10') {
      // Ch10: Faceted chandelier crystal prism drop
      const prismGeo = new THREE.OctahedronGeometry(0.32, 0);
      prismGeo.scale(0.75, 1.45, 0.75);
      const bailGeo = new THREE.TorusGeometry(0.08, 0.02, 6, 12);
      const prismMat = new THREE.MeshPhysicalMaterial({
        color: 0xc7d2fe,
        emissive: 0x6366f1,
        emissiveIntensity: 0.55,
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.88,
      });
      disposables.push(prismGeo, bailGeo, prismMat);
      const prism = new THREE.Mesh(prismGeo, prismMat);
      prism.position.y = 0.72;
      const bail = new THREE.Mesh(bailGeo, mats.brushedMetalMat);
      bail.position.y = 1.15;
      relicGroup.add(prism, bail);
    } else if (chapterRelic.id === 'relic_ch11') {
      // Ch11: Golden pressed maple samara wing seed
      const nutGeo = new THREE.SphereGeometry(0.16, 10, 8);
      const wingGeo = new THREE.BoxGeometry(0.68, 0.03, 0.24);
      const mapleMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xc2410c,
        emissiveIntensity: 0.35,
        roughness: 0.65,
      });
      disposables.push(nutGeo, wingGeo, mapleMat);
      const nut = new THREE.Mesh(nutGeo, mats.woodMat);
      nut.position.set(-0.22, 0.62, 0);
      const wing = new THREE.Mesh(wingGeo, mapleMat);
      wing.position.set(0.12, 0.68, 0);
      wing.rotation.z = 0.22;
      relicGroup.add(nut, wing);
    } else if (chapterRelic.id === 'relic_ch12') {
      // Ch12: Four-hole pewter winter coat button dusted with emerald frost moss
      const discGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20);
      const holeGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8);
      const pewterMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.26,
        metalness: 0.78,
        roughness: 0.32,
      });
      disposables.push(discGeo, holeGeo, pewterMat);
      const disc = new THREE.Mesh(discGeo, pewterMat);
      disc.position.y = 0.66;
      disc.rotation.set(0.5, 0.2, 0.25);
      const holeParts: THREE.BufferGeometry[] = [];
      for (const [hx, hz] of [
        [-0.1, -0.1],
        [0.1, -0.1],
        [-0.1, 0.1],
        [0.1, 0.1],
      ]) {
        const hp = toMergedNormalizedPart(holeGeo, false);
        hp.translate(hx, 0, hz);
        holeParts.push(hp);
      }
      const mergedHolesGeo = mergeGeometries(holeParts, false);
      for (let k = 0; k < holeParts.length; k++) holeParts[k].dispose();
      disposables.push(mergedHolesGeo);
      disc.add(new THREE.Mesh(mergedHolesGeo, mats.mattePlasticMat));
      relicGroup.add(disc);
    } else if (chapterRelic.id === 'relic_ch13') {
      // Ch13: Gleaming copper-brass teakettle rivet stud
      const domeGeo = new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const shankGeo = new THREE.CylinderGeometry(0.12, 0.11, 0.26, 12);
      const rivetMat = new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        metalness: 0.9,
        roughness: 0.18,
      });
      disposables.push(domeGeo, shankGeo, rivetMat);
      const dome = new THREE.Mesh(domeGeo, rivetMat);
      dome.position.y = 0.72;
      const shank = new THREE.Mesh(shankGeo, rivetMat);
      shank.position.y = 0.58;
      relicGroup.add(dome, shank);
    } else {
      // Ch14: Nested Three-Sun brass watchmaker balance astrolabe rings
      const rOuterGeo = new THREE.TorusGeometry(0.38, 0.036, 8, 24);
      const rMidGeo = new THREE.TorusGeometry(0.26, 0.028, 8, 20);
      const sunCoreGeo = new THREE.SphereGeometry(0.11, 12, 10);
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xd97706,
        emissiveIntensity: 0.75,
        metalness: 0.88,
        roughness: 0.2,
      });
      disposables.push(rOuterGeo, rMidGeo, sunCoreGeo, goldMat);
      const rOuter = new THREE.Mesh(rOuterGeo, goldMat);
      rOuter.position.y = 0.72;
      rOuter.rotation.x = 0.45;
      const rMid = new THREE.Mesh(rMidGeo, goldMat);
      rMid.position.y = 0.72;
      rMid.rotation.y = 0.85;
      const sunCore = new THREE.Mesh(sunCoreGeo, goldMat);
      sunCore.position.y = 0.72;
      relicGroup.add(rOuter, rMid, sunCore);
    }

    relicGroup.position.set(chapterRelic.x, ry, chapterRelic.z);
    group.add(relicGroup);
    interactables.push({
      id: `relic_ch${chapter}`,
      kind: 'relic',
      relicId: chapterRelic.id,
      labelKey: 'relicPrompt',
      position: new THREE.Vector3(chapterRelic.x, ry, chapterRelic.z),
      radius: 2.3,
      mesh: relicGroup,
      glowMaterials: [haloMat],
      baseEmissive: 1.35,
    });
  }

  // --- MOSS MEMORY PLAQUES (12 Hidden Perimeter Lore Plaques, 2 per Chapter) ---
  const chapterPlaques = LORE_PLAQUES.filter((lp) => lp.chapter === chapter);
  if (chapterPlaques.length > 0) {
    const steleShape = new THREE.Shape();
    steleShape.moveTo(-0.38, -0.34);
    steleShape.lineTo(0.38, -0.34);
    steleShape.lineTo(0.41, 0.18);
    steleShape.quadraticCurveTo(0.39, 0.34, 0, 0.39);
    steleShape.quadraticCurveTo(-0.39, 0.34, -0.41, 0.18);
    steleShape.closePath();
    const slabGeo = new THREE.ExtrudeGeometry(steleShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.025,
      bevelThickness: 0.026,
    });
    slabGeo.translate(0, 0, -0.055);

    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(-0.49, 0.14);
    hoodShape.quadraticCurveTo(0, 0.44, 0.49, 0.14);
    hoodShape.lineTo(0.44, 0.24);
    hoodShape.quadraticCurveTo(0, 0.52, -0.44, 0.24);
    hoodShape.closePath();
    const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.17,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.018,
      bevelThickness: 0.02,
    });
    hoodGeo.translate(0, 0, -0.085);

    const plinthProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.70, 0.0),
      new THREE.Vector2(0.72, 0.055),
      new THREE.Vector2(0.62, 0.095),
      new THREE.Vector2(0.56, 0.155),
      new THREE.Vector2(0.60, 0.195),
      new THREE.Vector2(0.53, 0.235),
      new THREE.Vector2(0.001, 0.235),
    ];
    const plinthGeo = new THREE.LatheGeometry(plinthProfile, 12);

    const runeGeo = new THREE.TorusGeometry(0.21, 0.032, 8, 20);
    const innerRuneGeo = new THREE.TorusGeometry(0.13, 0.018, 6, 16);
    innerRuneGeo.translate(0, 0, 0.005);
    const gemGeo = new THREE.OctahedronGeometry(0.085, 0);
    gemGeo.translate(0, 0, 0.013);
    const emblemParts = [
      toMergedNormalizedPart(runeGeo),
      toMergedNormalizedPart(innerRuneGeo),
      toMergedNormalizedPart(gemGeo),
    ];
    const mergedEmblemGeo = mergeGeometries(emblemParts, false);
    for (let i = 0; i < emblemParts.length; i++) emblemParts[i].dispose();
    disposables.push(slabGeo, hoodGeo, plinthGeo, mergedEmblemGeo);

    for (let idx = 0; idx < chapterPlaques.length; idx++) {
      const plaque = chapterPlaques[idx];
      const ly = groundHeightAt(plaque.x, plaque.z);
      const loreGroup = new THREE.Group();
      const runeMat = new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x14b8a6,
        emissiveIntensity: 1.15,
        roughness: 0.24,
        metalness: 0.35,
      });
      disposables.push(runeMat);

      const plinth = new THREE.Mesh(plinthGeo, mats.mossPlaqueMat);
      plinth.position.y = 0;
      plinth.castShadow = true;
      plinth.receiveShadow = true;

      const rotY = idx === 0 ? 0.36 : -0.42;
      const slab = new THREE.Mesh(slabGeo, mats.mossPlaqueMat);
      slab.position.set(0, 0.56, 0);
      slab.rotation.set(-0.22, rotY, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;

      const hood = new THREE.Mesh(hoodGeo, mats.pebbleMat);
      hood.position.set(0, 0.05, 0.01);
      hood.castShadow = true;
      slab.add(hood);

      const emblem = new THREE.Mesh(mergedEmblemGeo, runeMat);
      emblem.position.set(0, 0.58, 0.088);
      emblem.rotation.set(-0.22, rotY, 0);

      const plaqueContactShadow = createContactShadow(0.88);
      loreGroup.add(plaqueContactShadow, plinth, slab, emblem);
      const staticLoreChildren: THREE.Object3D[] = [plaqueContactShadow, plinth, slab, hood, emblem];
      for (let k = 0; k < staticLoreChildren.length; k++) {
        staticLoreChildren[k].updateMatrix();
        staticLoreChildren[k].matrixAutoUpdate = false;
      }
      loreGroup.position.set(plaque.x, ly, plaque.z);
      loreGroup.updateMatrix();
      group.add(loreGroup);

      interactables.push({
        id: plaque.id,
        kind: 'lore',
        labelKey: 'lorePrompt',
        loreDiaryKey: plaque.diaryKey,
        position: new THREE.Vector3(plaque.x, ly, plaque.z),
        radius: 2.35,
        mesh: loreGroup,
        glowMaterials: [runeMat],
        baseEmissive: 1.15,
      });
    }
  }

  // --- DYNAMIC 3D PUZZLE REVEALS & INTERACTIVE TRAVERSAL ZONES ---
  const ch1Rills: THREE.Object3D[] = [];
  const ch2Bridges: THREE.Object3D[] = [];
  let ch5CondenserReveal: THREE.Group | null = null;
  let susyaSillHaloMat: THREE.MeshBasicMaterial | null = null;
  let susyaDeployed = false;
  const ch5DroppedDewMeshes: THREE.Mesh[] = [];
  let ch6LadderReveal: THREE.Group | null = null;
  let ch6ClogRock: THREE.Object3D | null = null;
  let ch6LucyModel: THREE.Group | null = null;

  const updraftRings: { x: number; baseY: number; z: number; phase: number }[] = [];
  let updraftRingInst: THREE.InstancedMesh | null = null;
  const updraftCols = THERMAL_UPDRAFT_COLUMNS[chapter];
  if (updraftCols && updraftCols.length > 0) {
    const colCylGeo = new THREE.CylinderGeometry(2.6, 2.2, 6.8, 18, 1, true);
    const colRingGeo = new THREE.TorusGeometry(2.1, 0.065, 8, 28);
    colRingGeo.rotateX(Math.PI / 2);
    const colMat = new THREE.MeshBasicMaterial({
      color: chapter === 13 ? 0xfb923c : 0x7dd3fc,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: chapter === 13 ? 0xfde047 : 0xbae6fd,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const colInst = new THREE.InstancedMesh(colCylGeo, colMat, updraftCols.length);
    updraftRingInst = new THREE.InstancedMesh(colRingGeo, ringMat, updraftCols.length * 2);
    const colArr = colInst.instanceMatrix.array as Float32Array;
    const ringArr = updraftRingInst.instanceMatrix.array as Float32Array;
    for (let i = 0; i < updraftCols.length; i++) {
      const [ux, uz] = updraftCols[i];
      const uy = groundHeightAt(ux, uz);
      writeInstanceTRS(colArr, i, ux, uy + 3.4, uz, 1, 1, 1);
      for (let r = 0; r < 2; r++) {
        const idx = i * 2 + r;
        const baseY = uy + 0.35;
        writeInstanceTRS(ringArr, idx, ux, baseY + 2.6, uz, 1, 1, 1);
        updraftRings.push({ x: ux, baseY, z: uz, phase: i * 1.1 + r * 0.5 });
      }
    }
    colInst.instanceMatrix.needsUpdate = true;
    colInst.computeBoundingSphere();
    colInst.updateMatrix();
    colInst.matrixAutoUpdate = false;
    updraftRingInst.instanceMatrix.needsUpdate = true;
    updraftRingInst.computeBoundingSphere();
    if (updraftRingInst.boundingSphere) updraftRingInst.boundingSphere.radius += 3.5;
    updraftRingInst.updateMatrix();
    updraftRingInst.matrixAutoUpdate = false;
    disposables.push(colCylGeo, colRingGeo, colMat, ringMat, colInst, updraftRingInst);
    group.add(colInst, updraftRingInst);
  }

  const bouncePadCols = DEW_BOUNCE_PADS[chapter];
  if (bouncePadCols && bouncePadCols.length > 0) {
    // Sculpted hydrostatic dew meniscus bounce cushion (LatheGeometry with subtle 8-fold capillary ripple)
    const padProfile = [
      new THREE.Vector2(0.001, 0.08),
      new THREE.Vector2(1.42, 0.08),
      new THREE.Vector2(1.56, 0.24),
      new THREE.Vector2(1.44, 0.44),
      new THREE.Vector2(1.06, 0.62),
      new THREE.Vector2(0.55, 0.72),
      new THREE.Vector2(0.001, 0.75),
    ];
    const padDomeGeo = new THREE.LatheGeometry(padProfile, 32);
    const pdPos = padDomeGeo.attributes.position;
    for (let v = 0; v < pdPos.count; v++) {
      const vx = pdPos.getX(v);
      const vy = pdPos.getY(v);
      const vz = pdPos.getZ(v);
      const ang = Math.atan2(vz, vx);
      const ripple = 1 + Math.cos(ang * 8) * 0.025 * Math.min(1, vy * 2.2);
      pdPos.setXYZ(v, vx * ripple, vy, vz * ripple);
    }
    padDomeGeo.computeVertexNormals();

    // Sculpted 6-lobed botanical calyx cradle + turned basal collar ring
    const calyxParts: THREE.BufferGeometry[] = [];
    const cradleProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(1.52, 0.0),
      new THREE.Vector2(1.78, 0.09),
      new THREE.Vector2(1.74, 0.24),
      new THREE.Vector2(1.46, 0.22),
      new THREE.Vector2(1.38, 0.09),
      new THREE.Vector2(0.001, 0.07),
    ];
    calyxParts.push(toMergedNormalizedPart(new THREE.LatheGeometry(cradleProfile, 24)));

    const sepalShape = new THREE.Shape();
    sepalShape.moveTo(-0.34, 0.0);
    sepalShape.quadraticCurveTo(-0.46, 0.36, 0.0, 0.78);
    sepalShape.quadraticCurveTo(0.46, 0.36, 0.34, 0.0);
    sepalShape.closePath();
    const rawSepal = new THREE.ExtrudeGeometry(sepalShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2;
      const sp = toMergedNormalizedPart(rawSepal, false);
      sp.rotateX(-1.12);
      sp.rotateY(-ang);
      sp.translate(Math.cos(ang) * 1.48, 0.14, Math.sin(ang) * 1.48);
      calyxParts.push(sp);
    }
    rawSepal.dispose();
    const padRimGeo = mergeGeometries(calyxParts, false);
    for (let k = 0; k < calyxParts.length; k++) calyxParts[k].dispose();

    const padMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.86,
    });
    const calyxMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      emissive: 0x0d9488,
      emissiveIntensity: 0.32,
      roughness: 0.56,
      metalness: 0.15,
      normalMap: mats.leafNormal,
    });
    const padInst = new THREE.InstancedMesh(padDomeGeo, padMat, bouncePadCols.length);
    const rimInst = new THREE.InstancedMesh(padRimGeo, calyxMat, bouncePadCols.length);
    const padArr = padInst.instanceMatrix.array as Float32Array;
    const rimArr = rimInst.instanceMatrix.array as Float32Array;
    for (let i = 0; i < bouncePadCols.length; i++) {
      const [px, pz] = bouncePadCols[i];
      const py = groundHeightAt(px, pz);
      writeInstanceTRS(padArr, i, px, py + 0.02, pz, 1, 1, 1);
      writeInstanceTRS(rimArr, i, px, py + 0.0, pz, 1, 1, 1);
    }
    padInst.instanceMatrix.needsUpdate = true;
    padInst.computeBoundingSphere();
    padInst.updateMatrix();
    padInst.matrixAutoUpdate = false;
    rimInst.instanceMatrix.needsUpdate = true;
    rimInst.computeBoundingSphere();
    rimInst.castShadow = true;
    rimInst.receiveShadow = true;
    rimInst.updateMatrix();
    rimInst.matrixAutoUpdate = false;
    disposables.push(padDomeGeo, padRimGeo, padMat, calyxMat, padInst, rimInst);
    group.add(rimInst, padInst);
  }

  const ch7Rills: THREE.Object3D[] = [];
  let ch8WormBridge: THREE.Group | null = null;
  const ch9VaneSpinners: { mesh: THREE.Object3D; aligned: boolean }[] = [];
  let ch10StarBridgeReveal: THREE.Group | null = null;
  const ch11DamClusters: THREE.Object3D[] = [];
  const ch12IceLenses: THREE.Object3D[] = [];
  const ch13ValveIndicators: THREE.Mesh[] = [];
  let ch14AstrolabeRig: THREE.Group | null = null;
  let ch14PhaseStable = false;

  if (chapter === 1) {
    const rillBeadGeo = new THREE.SphereGeometry(0.14, 8, 8);
    for (let i = 0; i < CH1_RILL_COORDS.length; i++) {
      const [cx, cz] = CH1_RILL_COORDS[i];
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, groundHeightAt(cx, cz) + 0.14, cz),
        new THREE.Vector3(cx * 0.45, groundHeightAt(cx * 0.45, (cz - 23.8) * 0.5) + 0.14, (cz - 23.8) * 0.5),
        new THREE.Vector3(0, groundHeightAt(0, -23.8) + 0.14, -23.8),
      ]);
      const rillParts: THREE.BufferGeometry[] = [
        toMergedNormalizedPart(new THREE.TubeGeometry(curve, 20, 0.13, 6, false)),
      ];
      for (const bt of [0.22, 0.5, 0.78]) {
        const bp = curve.getPoint(bt);
        const bead = toMergedNormalizedPart(rillBeadGeo, false);
        bead.translate(bp.x, bp.y + 0.04, bp.z);
        rillParts.push(bead);
      }
      const mergedRillGeo = mergeGeometries(rillParts, false);
      for (let k = 0; k < rillParts.length; k++) rillParts[k].dispose();
      disposables.push(mergedRillGeo);

      const rillMesh = new THREE.Mesh(mergedRillGeo, mats.waterMat);
      rillMesh.visible = false;
      rillMesh.updateMatrix();
      rillMesh.matrixAutoUpdate = false;
      group.add(rillMesh);
      ch1Rills.push(rillMesh);
    }
    rillBeadGeo.dispose();
  } else if (chapter === 2) {
    const lashingGeo = new THREE.TorusGeometry(0.145, 0.028, 6, 12);
    lashingGeo.rotateY(Math.PI / 2);
    const lashParts: THREE.BufferGeometry[] = [];
    for (const lx of [-2.1, 0, 2.1]) {
      const p = toMergedNormalizedPart(lashingGeo, false);
      p.translate(lx, 0, 0);
      lashParts.push(p);
    }
    lashingGeo.dispose();
    const mergedLashingsGeo = mergeGeometries(lashParts, false);
    for (let k = 0; k < lashParts.length; k++) lashParts[k].dispose();
    const bGeo = new THREE.CylinderGeometry(0.11, 0.11, 5.2, 8);
    bGeo.rotateZ(Math.PI / 2);
    disposables.push(mergedLashingsGeo, bGeo);

    for (let i = 0; i < CH2_BRIDGE_COORDS.length; i++) {
      const [bx, bz] = CH2_BRIDGE_COORDS[i];
      const bridgeGrp = new THREE.Group();
      bridgeGrp.add(new THREE.Mesh(bGeo, mats.silkMat), new THREE.Mesh(mergedLashingsGeo, mats.rootMat));
      bridgeGrp.position.set(bx * 0.5, groundHeightAt(bx, bz) + 0.28, bz);
      bridgeGrp.visible = false;
      bridgeGrp.traverse((o) => {
        o.updateMatrix();
        o.matrixAutoUpdate = false;
      });
      group.add(bridgeGrp);
      ch2Bridges.push(bridgeGrp);
    }
  } else if (chapter === 5) {
    ch5CondenserReveal = new THREE.Group();
    const dishGeo = new THREE.CylinderGeometry(0.95, 0.7, 0.26, 16);
    const lipGeo = new THREE.TorusGeometry(0.96, 0.045, 8, 22);
    lipGeo.rotateX(Math.PI / 2);
    lipGeo.translate(0, 0.13, 0);
    const legGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.42, 6);
    const bodyParts: THREE.BufferGeometry[] = [
      toMergedNormalizedPart(dishGeo),
      toMergedNormalizedPart(lipGeo),
    ];
    for (let li = 0; li < 3; li++) {
      const la = (li / 3) * Math.PI * 2;
      const legPart = toMergedNormalizedPart(legGeo, false);
      legPart.translate(Math.cos(la) * 0.65, -0.18, Math.sin(la) * 0.65);
      bodyParts.push(legPart);
    }
    legGeo.dispose();
    const condenserBodyGeo = mergeGeometries(bodyParts, false);
    for (let k = 0; k < bodyParts.length; k++) bodyParts[k].dispose();
    const poolGeo = new THREE.CylinderGeometry(0.82, 0.82, 0.08, 16);
    disposables.push(condenserBodyGeo, poolGeo);
    const condenserBody = new THREE.Mesh(condenserBodyGeo, mats.brushedMetalMat);
    const pool = new THREE.Mesh(poolGeo, mats.waterMat);
    pool.position.y = 0.14;
    ch5CondenserReveal.add(condenserBody, pool);
    ch5CondenserReveal.position.set(5.0, groundHeightAt(5.0, -2.2) + 0.15, -2.2);
    ch5CondenserReveal.visible = false;
    ch5CondenserReveal.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
    group.add(ch5CondenserReveal);

    // Sushi Sill sunlit porcelain ledge, carved bevel trim & Chaotic Era ground halo
    const sillY = groundHeightAt(SUSYA_SILL_POS.x, SUSYA_SILL_POS.z);
    const sillBasePart = toMergedNormalizedPart(new THREE.BoxGeometry(6.8, 0.24, 7.2));
    const sillTrimPart = toMergedNormalizedPart(new THREE.BoxGeometry(7.08, 0.12, 7.48));
    sillTrimPart.translate(0, -0.1, 0);
    const sillMergedGeo = mergeGeometries([sillBasePart, sillTrimPart], false);
    sillBasePart.dispose();
    sillTrimPart.dispose();

    const sillMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6dcc8,
      emissive: 0x451a03,
      emissiveIntensity: 0.12,
      roughness: 0.55,
      clearcoat: 0.35,
    });
    const haloPart = toMergedNormalizedPart(new THREE.RingGeometry(1.1, 3.1, 36));
    haloPart.rotateX(-Math.PI / 2);
    const triSunPart = toMergedNormalizedPart(new THREE.RingGeometry(0.76, 0.84, 36));
    triSunPart.rotateX(-Math.PI / 2);
    triSunPart.translate(0, 0.01, 0);
    const sillHaloGeo = mergeGeometries([haloPart, triSunPart], false);
    haloPart.dispose();
    triSunPart.dispose();

    susyaSillHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffc04d,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const dropLatheBody = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.24, 0.03),
        new THREE.Vector2(0.27, 0.16),
        new THREE.Vector2(0.21, 0.31),
        new THREE.Vector2(0.095, 0.45),
        new THREE.Vector2(0.0, 0.53),
      ],
      18
    );
    const dropMeniscus = new THREE.CylinderGeometry(0.22, 0.31, 0.045, 18);
    dropMeniscus.translate(0, 0.022, 0);
    const dropParts = [
      dropLatheBody.index ? dropLatheBody.toNonIndexed() : dropLatheBody.clone(),
      dropMeniscus.index ? dropMeniscus.toNonIndexed() : dropMeniscus.clone(),
    ];
    for (let k = 0; k < dropParts.length; k++) dropParts[k].deleteAttribute('color');
    const dropSphereGeo = mergeGeometries(dropParts, false);
    dropLatheBody.dispose();
    dropMeniscus.dispose();
    for (let k = 0; k < dropParts.length; k++) dropParts[k].dispose();
    disposables.push(sillMergedGeo, sillMat, sillHaloGeo, susyaSillHaloMat, dropSphereGeo);

    const sillMesh = new THREE.Mesh(sillMergedGeo, sillMat);
    sillMesh.position.set(SUSYA_SILL_POS.x - 0.1, sillY - 0.08, SUSYA_SILL_POS.z + 0.6);
    sillMesh.receiveShadow = true;
    sillMesh.updateMatrix();
    sillMesh.matrixAutoUpdate = false;

    const haloMesh = new THREE.Mesh(sillHaloGeo, susyaSillHaloMat);
    haloMesh.position.set(SUSYA_SILL_POS.x, sillY + 0.08, SUSYA_SILL_POS.z);
    haloMesh.updateMatrix();
    haloMesh.matrixAutoUpdate = false;
    group.add(sillMesh, haloMesh);

    for (let i = 0; i < 3; i++) {
      const dm = new THREE.Mesh(dropSphereGeo, mats.waterMat);
      dm.visible = false;
      dm.castShadow = true;
      dm.matrixAutoUpdate = false;
      group.add(dm);
      ch5DroppedDewMeshes.push(dm);
    }
  } else if (chapter === 6) {
    ch6LadderReveal = new THREE.Group();
    // Contoured organic twig rungs with bark knot swellings and notched tips
    const rungGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.74),
        new THREE.Vector2(0.048, -0.70),
        new THREE.Vector2(0.068, -0.58),
        new THREE.Vector2(0.056, -0.28),
        new THREE.Vector2(0.066, 0.0),
        new THREE.Vector2(0.056, 0.28),
        new THREE.Vector2(0.068, 0.58),
        new THREE.Vector2(0.048, 0.70),
        new THREE.Vector2(0.0, 0.74),
      ],
      10
    );
    rungGeo.rotateZ(Math.PI / 2);

    // Crisscross helical silk lashing binding rung-to-rail joints
    const lashCurveA = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.09, -0.08, -0.09),
      new THREE.Vector3(0.0, 0.09, -0.095),
      new THREE.Vector3(0.095, 0.06, 0.09),
      new THREE.Vector3(0.0, -0.095, 0.095),
      new THREE.Vector3(-0.09, -0.08, -0.09),
    ]);
    const lashCurveB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.09, -0.08, -0.09),
      new THREE.Vector3(0.0, 0.095, -0.09),
      new THREE.Vector3(-0.095, 0.06, 0.09),
      new THREE.Vector3(0.0, -0.09, 0.095),
      new THREE.Vector3(0.09, -0.08, -0.09),
    ]);
    const lashA = new THREE.TubeGeometry(lashCurveA, 16, 0.022, 6, true);
    const lashB = new THREE.TubeGeometry(lashCurveB, 16, 0.022, 6, true);
    const lashGeo = mergeGeometries([lashA, lashB], false);
    lashA.dispose();
    lashB.dispose();

    const baseY = groundHeightAt(4.2, -8.5);
    const railCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.52, baseY + 0.15, -8.35),
      new THREE.Vector3(3.52, baseY + 2.65, -10.35),
    ]);
    const railCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.88, baseY + 0.15, -8.35),
      new THREE.Vector3(4.88, baseY + 2.65, -10.35),
    ]);
    const railGeoL = new THREE.TubeGeometry(railCurveL, 8, 0.068, 8, false);
    const railGeoR = new THREE.TubeGeometry(railCurveR, 8, 0.068, 8, false);
    const railsParts = [toMergedNormalizedPart(railGeoL), toMergedNormalizedPart(railGeoR)];
    const railsGeo = mergeGeometries(railsParts, false);
    for (let k = 0; k < railsParts.length; k++) railsParts[k].dispose();

    const lashInst = new THREE.InstancedMesh(lashGeo, mats.silkMat, 12);
    const lDummy = new THREE.Object3D();
    const rungParts: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 6; r++) {
      const ry = baseY + 0.25 + r * 0.45;
      const rz = -8.5 - r * 0.35;
      const rungPart = toMergedNormalizedPart(rungGeo, false);
      rungPart.translate(4.2, ry, rz);
      rungParts.push(rungPart);

      lDummy.position.set(3.54, ry, rz);
      lDummy.rotation.set(0.68, 0.12, 0.08);
      lDummy.updateMatrix();
      lashInst.setMatrixAt(r * 2, lDummy.matrix);

      lDummy.position.set(4.86, ry, rz);
      lDummy.rotation.set(0.68, -0.12, -0.08);
      lDummy.updateMatrix();
      lashInst.setMatrixAt(r * 2 + 1, lDummy.matrix);
    }
    rungGeo.dispose();
    const mergedRungsGeo = mergeGeometries(rungParts, false);
    for (let k = 0; k < rungParts.length; k++) rungParts[k].dispose();

    lashInst.instanceMatrix.needsUpdate = true;
    lashInst.computeBoundingSphere();
    disposables.push(mergedRungsGeo, lashGeo, lashInst, railsGeo);
    ch6LadderReveal.add(
      new THREE.Mesh(railsGeo, mats.silkMat),
      new THREE.Mesh(mergedRungsGeo, mats.rootMat),
      lashInst
    );
    ch6LadderReveal.visible = false;
    ch6LadderReveal.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
    group.add(ch6LadderReveal);

    const clogGeo = new THREE.DodecahedronGeometry(0.95, 1);
    const clogShardGeo = new THREE.OctahedronGeometry(0.28, 0);
    const clogMat = new THREE.MeshStandardMaterial({
      color: 0x78716c,
      roughness: 0.94,
      normalMap: mats.furNormal,
    });
    disposables.push(clogGeo, clogShardGeo, clogMat);
    const clogGroup = new THREE.Group();
    const clogCore = new THREE.Mesh(clogGeo, clogMat);
    clogCore.castShadow = true;
    clogGroup.add(clogCore);
    const clogShardParts: THREE.BufferGeometry[] = [];
    for (let si = 0; si < CLOG_SHARD_SPOTS.length; si++) {
      const [sx, sy, sz] = CLOG_SHARD_SPOTS[si];
      const shardPart = toMergedNormalizedPart(clogShardGeo, false);
      shardPart.rotateZ(0.3);
      shardPart.rotateY(si * 1.1);
      shardPart.rotateX(si * 0.8);
      shardPart.translate(sx, sy, sz);
      clogShardParts.push(shardPart);
    }
    const mergedClogShardsGeo = mergeGeometries(clogShardParts, false);
    for (let k = 0; k < clogShardParts.length; k++) clogShardParts[k].dispose();
    disposables.push(mergedClogShardsGeo);
    clogGroup.add(new THREE.Mesh(mergedClogShardsGeo, mats.pebbleMat));
    clogGroup.position.set(1.0, groundHeightAt(1.0, -12.5) + 0.85, -12.5);
    clogGroup.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    ch6ClogRock = clogGroup;
    group.add(ch6ClogRock);

    ch6LucyModel = createNpcModel('lucy', mats, disposables);
    ch6LucyModel.position.set(-1.6, groundHeightAt(-1.6, -13.6), -13.6);
    ch6LucyModel.visible = false;
    group.add(ch6LucyModel);
  } else if (chapter === 7) {
    for (let i = 0; i < CH7_RILL_COORDS.length; i++) {
      const [cx, cz] = CH7_RILL_COORDS[i];
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, groundHeightAt(cx, cz) + 0.16, cz),
        new THREE.Vector3(cx * 0.4, groundHeightAt(cx * 0.4, (cz - 22) * 0.5) + 0.16, (cz - 22) * 0.5),
        new THREE.Vector3(0, groundHeightAt(0, -23.5) + 0.16, -23.5),
      ]);
      const rillGeo = new THREE.TubeGeometry(curve, 18, 0.15, 6, false);
      disposables.push(rillGeo);
      const rillMesh = new THREE.Mesh(rillGeo, mats.waterMat);
      rillMesh.visible = false;
      rillMesh.updateMatrix();
      rillMesh.matrixAutoUpdate = false;
      group.add(rillMesh);
      ch7Rills.push(rillMesh);
    }
  } else if (chapter === 8) {
    ch8WormBridge = new THREE.Group();
    const wormStartY = groundHeightAt(0.15, -15.6) + 0.22;
    const wormEndY = groundHeightAt(-0.15, -23.8) + 0.22;
    const wormMidY = Math.max(wormStartY, wormEndY, groundHeightAt(0, -19.7)) + 1.08;
    const wormCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.16, wormStartY - 0.12, -15.4),
      new THREE.Vector3(-0.32, (wormStartY + wormMidY) * 0.52, -17.5),
      new THREE.Vector3(0.36, wormMidY, -19.7),
      new THREE.Vector3(-0.28, (wormEndY + wormMidY) * 0.52, -21.9),
      new THREE.Vector3(-0.14, wormEndY - 0.12, -24.0),
    ]);

    // Parametric 28-ring metameric annelid TubeGeometry with tapered prostomium/pygidium & furrow grooves
    const radialSegs = 18;
    const tubularSegs = 84;
    const frames = wormCurve.computeFrenetFrames(tubularSegs, false);
    const points = wormCurve.getSpacedPoints(tubularSegs);
    const vertCount = (tubularSegs + 1) * (radialSegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];
    const _wNormal = new THREE.Vector3();
    const _wBinormal = new THREE.Vector3();
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const center = points[i];
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const endTaper = Math.sin(Math.min(1, Math.max(0.02, t)) * Math.PI);
      const radiusBase = 0.24 + 0.44 * Math.pow(endTaper, 0.48);
      const clitellumSwell = Math.exp(-Math.pow((t - 0.34) / 0.08, 2)) * 0.11;
      const segGroove = Math.abs(Math.sin(t * Math.PI * 26)) * 0.068 * endTaper;
      const rRing = radiusBase + clitellumSwell + segGroove;

      for (let j = 0; j <= radialSegs; j++) {
        const u = j / radialSegs;
        const theta = u * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        // Slightly flatten ventral sole for walkability while arching dorsal ridge
        const vScale = sin < 0 ? 0.72 : 0.92;
        const hScale = 1.18;
        _wNormal.copy(N).multiplyScalar(cos * rRing * hScale);
        _wBinormal.copy(B).multiplyScalar(sin * rRing * vScale);
        const idx = i * (radialSegs + 1) + j;
        positions[idx * 3] = center.x + _wNormal.x + _wBinormal.x;
        positions[idx * 3 + 1] = center.y + _wNormal.y + _wBinormal.y;
        positions[idx * 3 + 2] = center.z + _wNormal.z + _wBinormal.z;
        uvs[idx * 2] = t * 6.0;
        uvs[idx * 2 + 1] = u;
      }
    }
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * (radialSegs + 1) + j;
        const b = (i + 1) * (radialSegs + 1) + j;
        const c = (i + 1) * (radialSegs + 1) + (j + 1);
        const d = i * (radialSegs + 1) + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }
    const wormBodyGeo = new THREE.BufferGeometry();
    wormBodyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    wormBodyGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    wormBodyGeo.setIndex(indices);
    wormBodyGeo.computeVertexNormals();

    const wormMat = new THREE.MeshPhysicalMaterial({
      color: 0xc26a4a,
      roughness: 0.36,
      clearcoat: 0.68,
      clearcoatRoughness: 0.22,
      normalMap: mats.cuticleNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });

    // Sculpted LatheGeometry glandular clitellum saddle band oriented on the worm spine
    const clitellumProfile = [
      new THREE.Vector2(0.56, -0.58),
      new THREE.Vector2(0.76, -0.34),
      new THREE.Vector2(0.81, 0.0),
      new THREE.Vector2(0.75, 0.34),
      new THREE.Vector2(0.56, 0.58),
    ];
    const clitellumGeo = new THREE.LatheGeometry(clitellumProfile, 22);
    clitellumGeo.rotateX(Math.PI / 2);
    clitellumGeo.scale(1.18, 0.86, 1.0);
    clitellumGeo.computeVertexNormals();
    const clitellumMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      emissive: 0x78350f,
      emissiveIntensity: 0.14,
      roughness: 0.24,
      clearcoat: 0.85,
      normalMap: mats.cuticleNormal,
    });
    const clitPos = wormCurve.getPointAt(0.34);
    const clitTan = wormCurve.getTangentAt(0.34);
    const clitMesh = new THREE.Mesh(clitellumGeo, clitellumMat);
    clitMesh.position.copy(clitPos);
    clitMesh.lookAt(clitPos.x + clitTan.x, clitPos.y + clitTan.y, clitPos.z + clitTan.z);

    // Peat-soil entry & exit anchor mounds grounding both bridgeheads into terrain
    const moundGeo = new THREE.SphereGeometry(0.92, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    moundGeo.scale(1.2, 0.55, 1.25);
    const moundStart = toMergedNormalizedPart(moundGeo, false);
    moundStart.translate(0.16, groundHeightAt(0.16, -15.4) - 0.05, -15.4);
    const moundEnd = toMergedNormalizedPart(moundGeo, true);
    moundEnd.translate(-0.14, groundHeightAt(-0.14, -24.0) - 0.05, -24.0);
    const anchorMoundsGeo = mergeGeometries([moundStart, moundEnd], false);
    moundStart.dispose();
    moundEnd.dispose();
    const anchorMoundsMesh = new THREE.Mesh(anchorMoundsGeo, mats.pebbleMat);

    // 48 chitinous setae bristles along the annelid flanks in 1 InstancedMesh draw call
    const setaeCount = 48;
    const setaeGeo = new THREE.ConeGeometry(0.036, 0.24, 5);
    setaeGeo.translate(0, 0.1, 0);
    const setaeMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.42,
      metalness: 0.25,
    });
    const setaeInst = new THREE.InstancedMesh(setaeGeo, setaeMat, setaeCount);
    const sDummy = new THREE.Object3D();
    for (let b = 0; b < 24; b++) {
      const t = 0.08 + (b / 23) * 0.84;
      const p = wormCurve.getPointAt(t);
      const tan = wormCurve.getTangentAt(t);
      const rad = 0.62 * Math.pow(Math.sin(t * Math.PI), 0.48) + 0.16;
      for (let side = 0; side < 2; side++) {
        const sSign = side === 0 ? -1 : 1;
        sDummy.position.set(p.x + sSign * rad * 1.02, p.y + 0.06, p.z);
        sDummy.rotation.set(-0.35 + tan.y * 0.4, 0, -sSign * 1.15);
        sDummy.scale.setScalar(0.8 + Math.sin(t * Math.PI) * 0.38);
        sDummy.updateMatrix();
        setaeInst.setMatrixAt(b * 2 + side, sDummy.matrix);
      }
    }
    setaeInst.instanceMatrix.needsUpdate = true;
    setaeInst.computeBoundingSphere();

    const wormMesh = new THREE.Mesh(wormBodyGeo, wormMat);
    wormMesh.castShadow = true;
    wormMesh.receiveShadow = true;
    disposables.push(
      wormBodyGeo,
      wormMat,
      clitellumGeo,
      clitellumMat,
      anchorMoundsGeo,
      setaeGeo,
      setaeMat,
      setaeInst
    );
    ch8WormBridge.add(wormMesh, clitMesh, anchorMoundsMesh, setaeInst);
    ch8WormBridge.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
    ch8WormBridge.visible = false;
    group.add(ch8WormBridge);
  } else if (chapter === 9) {
    // Turned brass mast + stone base pedestal + beveled NSEW cardinal cross brace
    const mastProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.38, 0.0),
      new THREE.Vector2(0.35, 0.14),
      new THREE.Vector2(0.24, 0.24),
      new THREE.Vector2(0.16, 0.42),
      new THREE.Vector2(0.11, 1.38),
      new THREE.Vector2(0.18, 1.48),
      new THREE.Vector2(0.12, 1.58),
      new THREE.Vector2(0.09, 2.24),
      new THREE.Vector2(0.15, 2.34),
      new THREE.Vector2(0.001, 2.42),
    ];
    const mastParts: THREE.BufferGeometry[] = [
      toMergedNormalizedPart(new THREE.LatheGeometry(mastProfile, 16)),
    ];
    const cardinalArm = new THREE.Shape();
    cardinalArm.moveTo(-0.56, -0.045);
    cardinalArm.lineTo(0.42, -0.045);
    cardinalArm.lineTo(0.62, 0);
    cardinalArm.lineTo(0.42, 0.045);
    cardinalArm.lineTo(-0.56, 0.045);
    cardinalArm.closePath();
    const cArmRaw = new THREE.ExtrudeGeometry(cardinalArm, {
      depth: 0.05,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.014,
      bevelThickness: 0.014,
    });
    for (let ca = 0; ca < 2; ca++) {
      const cArm = toMergedNormalizedPart(cArmRaw, false);
      cArm.rotateX(-Math.PI / 2);
      cArm.rotateY(ca * (Math.PI / 2));
      cArm.translate(0, 1.88, 0);
      mastParts.push(cArm);
    }
    cArmRaw.dispose();
    const mastGeo = mergeGeometries(mastParts, false);
    for (let k = 0; k < mastParts.length; k++) mastParts[k].dispose();

    // Sculpted anemometer spinner: domed brass hub + 4 swept curved arms + 4 hollow concave cups + beveled pointer vane
    const hubProfile = [
      new THREE.Vector2(0.001, -0.14),
      new THREE.Vector2(0.16, -0.11),
      new THREE.Vector2(0.19, 0.0),
      new THREE.Vector2(0.14, 0.14),
      new THREE.Vector2(0.001, 0.24),
    ];
    const spinnerParts: THREE.BufferGeometry[] = [
      toMergedNormalizedPart(new THREE.LatheGeometry(hubProfile, 14)),
    ];

    const cupProfile = [
      new THREE.Vector2(0.001, -0.02),
      new THREE.Vector2(0.16, -0.02),
      new THREE.Vector2(0.19, 0.08),
      new THREE.Vector2(0.175, 0.18),
      new THREE.Vector2(0.14, 0.18),
      new THREE.Vector2(0.125, 0.06),
      new THREE.Vector2(0.001, 0.02),
    ];
    const cupGeo = new THREE.LatheGeometry(cupProfile, 14);
    for (let ci = 0; ci < CH9_CUP_OFFSETS.length; ci++) {
      const [cx, cz] = CH9_CUP_OFFSETS[ci];
      const ang = Math.atan2(cz, cx);
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.12, 0.0, Math.sin(ang) * 0.12),
        new THREE.Vector3(cx * 0.55, 0.06, cz * 0.55),
        new THREE.Vector3(cx, 0.02, cz),
      ]);
      spinnerParts.push(toMergedNormalizedPart(new THREE.TubeGeometry(armCurve, 10, 0.036, 6, false)));
      const cupPart = toMergedNormalizedPart(cupGeo, false);
      // Orient cup opening tangentially so all 4 cups scoop airflow symmetrically
      cupPart.rotateX(Math.PI / 2);
      cupPart.rotateY(ang + Math.PI / 2);
      cupPart.translate(cx, 0.02, cz);
      spinnerParts.push(cupPart);
    }
    cupGeo.dispose();

    const vaneShape = new THREE.Shape();
    vaneShape.moveTo(-0.88, -0.14);
    vaneShape.lineTo(-0.46, -0.04);
    vaneShape.lineTo(0.56, -0.035);
    vaneShape.lineTo(0.56, -0.11);
    vaneShape.lineTo(0.92, 0.0);
    vaneShape.lineTo(0.56, 0.11);
    vaneShape.lineTo(0.56, 0.035);
    vaneShape.lineTo(-0.46, 0.04);
    vaneShape.lineTo(-0.88, 0.16);
    vaneShape.lineTo(-0.74, 0.0);
    vaneShape.closePath();
    const vaneArrow = toMergedNormalizedPart(
      new THREE.ExtrudeGeometry(vaneShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.015,
        bevelThickness: 0.015,
      })
    );
    vaneArrow.translate(0, 0.24, -0.022);
    spinnerParts.push(vaneArrow);

    const spinnerGeo = mergeGeometries(spinnerParts, false);
    for (let k = 0; k < spinnerParts.length; k++) spinnerParts[k].dispose();
    const vaneMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.88,
      roughness: 0.22,
      normalMap: mats.metalNormal,
    });
    disposables.push(mastGeo, spinnerGeo, vaneMat);
    for (let i = 0; i < CH9_VANE_COORDS.length; i++) {
      const [vx, vz] = CH9_VANE_COORDS[i];
      const vy = groundHeightAt(vx, vz);
      const base = new THREE.Mesh(mastGeo, mats.brushedMetalMat);
      base.position.set(vx, vy, vz);
      base.castShadow = true;
      base.receiveShadow = true;
      base.updateMatrix();
      base.matrixAutoUpdate = false;
      const spinner = new THREE.Mesh(spinnerGeo, vaneMat);
      spinner.position.set(vx, vy + 2.38, vz);
      spinner.castShadow = true;
      group.add(base, spinner);
      ch9VaneSpinners.push({ mesh: spinner, aligned: false });
    }
  } else if (chapter === 10) {
    // Ch10: Umo's Sculpted Cambered Star-Silk Bridge — beveled arched deck, side curb rails, transverse cleats, 4-point star runes & crystal lantern stanchions
    ch10StarBridgeReveal = new THREE.Group();
    const deckYAt = (zPos: number) => {
      const u = (zPos + 16.5) / 5.75; // -1 at south approach (-22.25), +1 at north (-10.75)
      const arch = (1 - u * u) * 0.42;
      return groundHeightAt(0, zPos) + 0.24 + arch;
    };

    // Beveled arched bridge deck plank built as side-profile ExtrudeGeometry rotated across bridge width
    const archDeckShape = new THREE.Shape();
    const deckSteps = 16;
    for (let i = 0; i <= deckSteps; i++) {
      const zPos = -22.25 + (i / deckSteps) * 11.5;
      const topY = deckYAt(zPos);
      if (i === 0) archDeckShape.moveTo(zPos, topY);
      else archDeckShape.lineTo(zPos, topY);
    }
    for (let i = deckSteps; i >= 0; i--) {
      const zPos = -22.25 + (i / deckSteps) * 11.5;
      archDeckShape.lineTo(zPos, deckYAt(zPos) - 0.16);
    }
    archDeckShape.closePath();
    const rawArchDeck = new THREE.ExtrudeGeometry(archDeckShape, {
      depth: 1.56,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    rawArchDeck.translate(0, 0, -0.78);
    rawArchDeck.rotateY(-Math.PI / 2);

    const bridgeMat = new THREE.MeshPhysicalMaterial({
      color: 0xc7d2fe,
      emissive: 0x6366f1,
      emissiveIntensity: 0.58,
      roughness: 0.14,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.88,
    });

    // Brass-and-starlight bridge trim: side curb rails + 8 transverse cleats + 3 beveled 4-point star inlays + 6 lantern stanchions
    const trimParts: THREE.BufferGeometry[] = [];
    const curbShape = new THREE.Shape();
    for (let i = 0; i <= deckSteps; i++) {
      const zPos = -22.25 + (i / deckSteps) * 11.5;
      const ty = deckYAt(zPos) + 0.12;
      if (i === 0) curbShape.moveTo(zPos, ty);
      else curbShape.lineTo(zPos, ty);
    }
    for (let i = deckSteps; i >= 0; i--) {
      const zPos = -22.25 + (i / deckSteps) * 11.5;
      curbShape.lineTo(zPos, deckYAt(zPos) - 0.04);
    }
    curbShape.closePath();
    const rawCurb = new THREE.ExtrudeGeometry(curbShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    rawCurb.translate(0, 0, -0.06);
    rawCurb.rotateY(-Math.PI / 2);
    for (let side = -1; side <= 1; side += 2) {
      const cp = toMergedNormalizedPart(rawCurb, false);
      cp.translate(side * 0.82, 0, 0);
      trimParts.push(cp);
    }
    rawCurb.dispose();

    // 8 transverse star-silk binding ribs across the deck
    const cleatGeo = new THREE.BoxGeometry(1.66, 0.07, 0.16);
    for (let c = 0; c < 8; c++) {
      const cz = -21.4 + (c / 7) * 9.8;
      const cl = toMergedNormalizedPart(cleatGeo, false);
      cl.translate(0, deckYAt(cz) + 0.03, cz);
      trimParts.push(cl);
    }
    cleatGeo.dispose();

    // 3 inlaid 4-point beveled star medallions down the centerline
    const runeStarShape = new THREE.Shape();
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const rad = p % 2 === 0 ? 0.42 : 0.16;
      if (p === 0) runeStarShape.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else runeStarShape.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    runeStarShape.closePath();
    const rawRuneStar = new THREE.ExtrudeGeometry(runeStarShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.015,
      bevelThickness: 0.015,
    });
    rawRuneStar.rotateX(-Math.PI / 2);
    for (let r = 0; r < 3; r++) {
      const rz = -20.0 + r * 3.5;
      const sp = toMergedNormalizedPart(rawRuneStar, false);
      sp.translate(0, deckYAt(rz) + 0.05, rz);
      trimParts.push(sp);
    }
    rawRuneStar.dispose();

    // 6 sculpted crystal lantern stanchions (turned base socket + faceted prism + orbital ring)
    const socketProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.15, 0.12),
      new THREE.Vector2(0.08, 0.32),
      new THREE.Vector2(0.14, 0.42),
      new THREE.Vector2(0.001, 0.44),
    ];
    const socketPart = toMergedNormalizedPart(new THREE.LatheGeometry(socketProfile, 12));
    const prismPart = toMergedNormalizedPart(new THREE.OctahedronGeometry(0.20, 0));
    prismPart.scale(0.85, 1.35, 0.85);
    prismPart.translate(0, 0.66, 0);
    const haloPart = toMergedNormalizedPart(new THREE.TorusGeometry(0.27, 0.03, 6, 16));
    haloPart.rotateX(Math.PI * 0.32);
    haloPart.translate(0, 0.66, 0);
    const rawLantern = mergeGeometries([socketPart, prismPart, haloPart], false);
    socketPart.dispose();
    prismPart.dispose();
    haloPart.dispose();

    for (let i = 0; i < 6; i++) {
      const lz = -12.0 - Math.floor(i / 2) * 4.5;
      const lx = i % 2 === 0 ? -0.84 : 0.84;
      const lp = toMergedNormalizedPart(rawLantern, false);
      lp.translate(lx, deckYAt(lz) + 0.06, lz);
      trimParts.push(lp);
    }
    rawLantern.dispose();

    const bridgeTrimGeo = mergeGeometries(trimParts, false);
    for (let k = 0; k < trimParts.length; k++) trimParts[k].dispose();

    const bridgeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.72,
      metalness: 0.84,
      roughness: 0.22,
      normalMap: mats.metalNormal,
    });

    disposables.push(rawArchDeck, bridgeMat, bridgeTrimGeo, bridgeTrimMat);
    const bridgeMesh = new THREE.Mesh(rawArchDeck, bridgeMat);
    bridgeMesh.castShadow = true;
    bridgeMesh.receiveShadow = true;
    bridgeMesh.updateMatrix();
    bridgeMesh.matrixAutoUpdate = false;
    const trimMesh = new THREE.Mesh(bridgeTrimGeo, bridgeTrimMat);
    trimMesh.castShadow = true;
    trimMesh.updateMatrix();
    trimMesh.matrixAutoUpdate = false;
    ch10StarBridgeReveal.add(bridgeMesh, trimMesh);
    ch10StarBridgeReveal.visible = false;
    ch10StarBridgeReveal.updateMatrix();
    ch10StarBridgeReveal.matrixAutoUpdate = false;
    group.add(ch10StarBridgeReveal);
  } else if (chapter === 11) {
    const logGeo = new THREE.CylinderGeometry(0.22, 0.24, 3.6, 8);
    logGeo.rotateZ(Math.PI / 2);
    const damParts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const p = toMergedNormalizedPart(logGeo, false);
      p.rotateY((k - 1) * 0.35);
      p.translate((k - 1) * 0.4, 0.22 + (k % 2) * 0.18, (k - 1) * 0.24);
      damParts.push(p);
    }
    logGeo.dispose();
    const damClusterGeo = mergeGeometries(damParts, false);
    for (let k = 0; k < damParts.length; k++) damParts[k].dispose();
    const damLeafMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.82,
      normalMap: mats.barkNormal,
    });
    disposables.push(damClusterGeo, damLeafMat);
    for (let i = 0; i < CH11_DAM_COORDS.length; i++) {
      const [dx, dz] = CH11_DAM_COORDS[i];
      const damMesh = new THREE.Mesh(damClusterGeo, damLeafMat);
      damMesh.position.set(dx, groundHeightAt(dx, dz), dz);
      damMesh.updateMatrix();
      damMesh.matrixAutoUpdate = false;
      group.add(damMesh);
      ch11DamClusters.push(damMesh);
    }
  } else if (chapter === 12) {
    // Warm mossy hearth circles matching MICRO_DEW_ZONES[12] + 3 sculpted meniscus melting ice lenses with internal frost crystals
    const hearthRingGeo = new THREE.RingGeometry(2.6, 3.1, 28);
    hearthRingGeo.rotateX(-Math.PI / 2);
    const hearthMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Biconcave optical ice meniscus profile seated flush on terrain
    const lensProfile = [
      new THREE.Vector2(0.001, 0.02),
      new THREE.Vector2(1.24, 0.02),
      new THREE.Vector2(1.28, 0.16),
      new THREE.Vector2(1.16, 0.38),
      new THREE.Vector2(0.92, 0.56),
      new THREE.Vector2(0.55, 0.48),
      new THREE.Vector2(0.24, 0.36),
      new THREE.Vector2(0.001, 0.32),
    ];
    const lensGeo = new THREE.LatheGeometry(lensProfile, 30);
    const lPos = lensGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const vx = lPos.getX(i);
      const vy = lPos.getY(i);
      const vz = lPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const facet = 1 + Math.cos(ang * 6) * 0.045 * (vy / 0.56);
      lPos.setXYZ(i, vx * facet, vy, vz * facet);
    }
    lensGeo.computeVertexNormals();

    // Internal crystalline frost star & frosted basal collar merged into 1 geo
    const shardShape = new THREE.Shape();
    shardShape.moveTo(0, -0.05);
    shardShape.lineTo(0.86, -0.09);
    shardShape.lineTo(1.06, 0);
    shardShape.lineTo(0.86, 0.09);
    shardShape.lineTo(0, 0.05);
    shardShape.closePath();
    const rawShard = new THREE.ExtrudeGeometry(shardShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    const coreParts: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 6; s++) {
      const sp = toMergedNormalizedPart(rawShard, false);
      sp.rotateX(-Math.PI / 2);
      sp.rotateZ(0.12);
      sp.rotateY((s * Math.PI) / 3);
      sp.translate(0, 0.22, 0);
      coreParts.push(sp);
    }
    rawShard.dispose();
    const rimCollar = toMergedNormalizedPart(new THREE.TorusGeometry(1.2, 0.075, 8, 28));
    rimCollar.rotateX(Math.PI / 2);
    rimCollar.translate(0, 0.08, 0);
    coreParts.push(rimCollar);
    const frostCoreGeo = mergeGeometries(coreParts, false);
    for (let k = 0; k < coreParts.length; k++) coreParts[k].dispose();

    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x0284c7,
      emissiveIntensity: 0.34,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      ior: 1.31,
      iridescence: 0.42,
      transparent: true,
      opacity: 0.78,
      normalMap: mats.rockNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
    });
    const frostCoreMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.72,
      roughness: 0.2,
    });

    const hearthInst = new THREE.InstancedMesh(hearthRingGeo, hearthMat, CH12_HEARTH_COORDS.length);
    const hearthArr = hearthInst.instanceMatrix.array as Float32Array;
    for (let i = 0; i < CH12_HEARTH_COORDS.length; i++) {
      const [hx, hz] = CH12_HEARTH_COORDS[i];
      writeInstanceTRS(hearthArr, i, hx, groundHeightAt(hx, hz) + 0.09, hz, 1, 1, 1);
    }
    hearthInst.instanceMatrix.needsUpdate = true;
    hearthInst.computeBoundingSphere();
    hearthInst.updateMatrix();
    hearthInst.matrixAutoUpdate = false;
    disposables.push(
      hearthRingGeo,
      hearthMat,
      hearthInst,
      lensGeo,
      frostCoreGeo,
      lensMat,
      frostCoreMat
    );
    group.add(hearthInst);
    for (let i = 0; i < CH12_LENS_COORDS.length; i++) {
      const [lx, lz] = CH12_LENS_COORDS[i];
      const ly = groundHeightAt(lx, lz);
      const lensGrp = new THREE.Group();
      const outerMesh = new THREE.Mesh(lensGeo, lensMat);
      outerMesh.castShadow = true;
      outerMesh.receiveShadow = true;
      const coreMesh = new THREE.Mesh(frostCoreGeo, frostCoreMat);
      lensGrp.add(coreMesh, outerMesh);
      lensGrp.position.set(lx, ly + 0.02, lz);
      lensGrp.rotation.y = i * 0.78;
      lensGrp.traverse((obj) => {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      });
      group.add(lensGrp);
      ch12IceLenses.push(lensGrp);
    }
  } else if (chapter === 13) {
    // Ch13: Grounded cast-brass stove valve escutcheon housings (always visible) + beveled pointer dial & pilot ring indicators (reveal when tuned)
    const bezelParts: THREE.BufferGeometry[] = [];
    const bezelProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(1.08, 0.0),
      new THREE.Vector2(1.04, 0.12),
      new THREE.Vector2(0.84, 0.24),
      new THREE.Vector2(0.58, 0.24),
      new THREE.Vector2(0.54, 0.10),
      new THREE.Vector2(0.001, 0.08),
    ];
    bezelParts.push(toMergedNormalizedPart(new THREE.LatheGeometry(bezelProfile, 24)));
    const tickGeo = new THREE.BoxGeometry(0.08, 0.06, 0.22);
    for (let t = 0; t < 8; t++) {
      const ang = (t / 8) * Math.PI * 2;
      const tp = toMergedNormalizedPart(tickGeo, false);
      tp.rotateY(-ang + Math.PI / 2);
      tp.translate(Math.cos(ang) * 0.90, 0.19, Math.sin(ang) * 0.90);
      bezelParts.push(tp);
    }
    tickGeo.dispose();
    const valveBezelGeo = mergeGeometries(bezelParts, false);
    for (let k = 0; k < bezelParts.length; k++) bezelParts[k].dispose();

    const bezelInst = new THREE.InstancedMesh(valveBezelGeo, mats.brushedMetalMat, CH13_VALVE_COORDS.length);
    const bezelArr = bezelInst.instanceMatrix.array as Float32Array;
    for (let i = 0; i < CH13_VALVE_COORDS.length; i++) {
      const [vx, vz] = CH13_VALVE_COORDS[i];
      writeInstanceTRS(bezelArr, i, vx, groundHeightAt(vx, vz), vz, 1, 1, 1);
    }
    bezelInst.instanceMatrix.needsUpdate = true;
    bezelInst.computeBoundingSphere();
    bezelInst.castShadow = true;
    bezelInst.receiveShadow = true;
    bezelInst.updateMatrix();
    bezelInst.matrixAutoUpdate = false;

    // Tuned glowing burner knob crown + beveled pointer vane + halo collar
    const knobParts: THREE.BufferGeometry[] = [];
    const knobProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.52, 0.0),
      new THREE.Vector2(0.48, 0.22),
      new THREE.Vector2(0.38, 0.34),
      new THREE.Vector2(0.001, 0.36),
    ];
    knobParts.push(toMergedNormalizedPart(new THREE.LatheGeometry(knobProfile, 20)));
    const vaneShape = new THREE.Shape();
    vaneShape.moveTo(-0.56, -0.09);
    vaneShape.lineTo(0.44, -0.09);
    vaneShape.lineTo(0.76, 0.0);
    vaneShape.lineTo(0.44, 0.09);
    vaneShape.lineTo(-0.56, 0.09);
    vaneShape.closePath();
    const vanePart = toMergedNormalizedPart(
      new THREE.ExtrudeGeometry(vaneShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.03,
        bevelThickness: 0.03,
      })
    );
    vanePart.rotateX(-Math.PI / 2);
    vanePart.translate(0, 0.32, 0);
    knobParts.push(vanePart);

    const pilotRing = toMergedNormalizedPart(new THREE.TorusGeometry(0.76, 0.09, 8, 24));
    pilotRing.rotateX(Math.PI / 2);
    pilotRing.translate(0, 0.16, 0);
    knobParts.push(pilotRing);

    const valveDialGeo = mergeGeometries(knobParts, false);
    for (let k = 0; k < knobParts.length; k++) knobParts[k].dispose();

    const tunedMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      metalness: 0.85,
      roughness: 0.22,
    });
    disposables.push(valveBezelGeo, bezelInst, valveDialGeo, tunedMat);
    group.add(bezelInst);
    for (let i = 0; i < CH13_VALVE_COORDS.length; i++) {
      const [vx, vz] = CH13_VALVE_COORDS[i];
      const dial = new THREE.Mesh(valveDialGeo, tunedMat);
      dial.position.set(vx, groundHeightAt(vx, vz) + 0.10, vz);
      dial.rotation.y = (i - 1) * 0.48;
      dial.castShadow = true;
      dial.visible = false;
      dial.updateMatrix();
      dial.matrixAutoUpdate = false;
      group.add(dial);
      ch13ValveIndicators.push(dial);
    }
  } else if (chapter === 14) {
    const astroBaseY = groundHeightAt(0, -10.5);
    // Grounded monumental stone-and-brass astrolabe plinth & cradle yoke seated flush at terrain height
    const plinthProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(2.35, 0.0),
      new THREE.Vector2(2.25, 0.32),
      new THREE.Vector2(1.75, 0.58),
      new THREE.Vector2(1.15, 0.92),
      new THREE.Vector2(1.02, 1.48),
      new THREE.Vector2(1.38, 1.82),
      new THREE.Vector2(1.22, 2.02),
      new THREE.Vector2(0.001, 2.05),
    ];
    const plinthGeo = toMergedNormalizedPart(new THREE.LatheGeometry(plinthProfile, 16));
    const yokeParts: THREE.BufferGeometry[] = [plinthGeo];
    for (let side = -1; side <= 1; side += 2) {
      const yokeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.12, 1.85, 0),
        new THREE.Vector3(side * 3.85, 3.35, 0),
        new THREE.Vector3(side * 4.55, 6.8, 0),
      ]);
      const yokeTube = toMergedNormalizedPart(new THREE.TubeGeometry(yokeCurve, 18, 0.16, 8, false));
      yokeParts.push(yokeTube);
    }
    const plinthMergedGeo = mergeGeometries(yokeParts, false);
    for (let k = 0; k < yokeParts.length; k++) yokeParts[k].dispose();
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: 0x4b5563,
      metalness: 0.48,
      roughness: 0.42,
      clearcoat: 0.4,
      normalMap: mats.metalNormal,
    });
    const plinthMesh = new THREE.Mesh(plinthMergedGeo, plinthMat);
    plinthMesh.position.set(0, astroBaseY - 0.04, -10.5);
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    plinthMesh.updateMatrix();
    plinthMesh.matrixAutoUpdate = false;

    const studGeo = new THREE.OctahedronGeometry(0.11, 0);
    const studInst = new THREE.InstancedMesh(studGeo, mats.brushedMetalMat, 12);
    const sDummy = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      sDummy.position.set(Math.cos(ang) * 1.4, astroBaseY + 1.86, -10.5 + Math.sin(ang) * 1.4);
      sDummy.rotation.set(0, ang, 0);
      sDummy.updateMatrix();
      studInst.setMatrixAt(i, sDummy.matrix);
    }
    studInst.instanceMatrix.needsUpdate = true;
    studInst.computeBoundingSphere();
    studInst.updateMatrix();
    studInst.matrixAutoUpdate = false;
    group.add(plinthMesh, studInst);

    // Sculpted beveled ExtrudeGeometry zodiac gimbal rings + turned brass axis spindle
    ch14AstrolabeRig = new THREE.Group();
    const makeBevelRingShape = (outerR: number, innerR: number) => {
      const s = new THREE.Shape();
      s.absarc(0, 0, outerR, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
      s.holes.push(hole);
      return s;
    };
    const ringOuterGeo = new THREE.ExtrudeGeometry(makeBevelRingShape(4.32, 3.92), {
      depth: 0.24,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      curveSegments: 36,
    });
    ringOuterGeo.translate(0, 0, -0.12);
    ringOuterGeo.rotateX(Math.PI / 2);

    const ringInnerGeo = new THREE.ExtrudeGeometry(makeBevelRingShape(3.05, 2.74), {
      depth: 0.18,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      curveSegments: 30,
    });
    ringInnerGeo.translate(0, 0, -0.09);
    ringInnerGeo.rotateX(Math.PI / 3);

    const ringMeridianGeo = new THREE.TorusGeometry(2.15, 0.09, 8, 32);
    ringMeridianGeo.rotateY(Math.PI / 4);

    const spindleProfile = [
      new THREE.Vector2(0.001, -4.6),
      new THREE.Vector2(0.24, -4.3),
      new THREE.Vector2(0.11, -3.7),
      new THREE.Vector2(0.08, -0.45),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.08, 0.45),
      new THREE.Vector2(0.11, 3.7),
      new THREE.Vector2(0.24, 4.3),
      new THREE.Vector2(0.001, 4.65),
    ];
    const spindleGeo = new THREE.LatheGeometry(spindleProfile, 14);
    const notchGeo = new THREE.BoxGeometry(0.14, 0.12, 0.42);
    const astroParts: THREE.BufferGeometry[] = [
      toMergedNormalizedPart(ringOuterGeo),
      toMergedNormalizedPart(ringInnerGeo),
      toMergedNormalizedPart(ringMeridianGeo),
      toMergedNormalizedPart(spindleGeo),
    ];
    for (let d = 0; d < 12; d++) {
      const ang = (d / 12) * Math.PI * 2;
      const tick = toMergedNormalizedPart(notchGeo, false);
      tick.rotateY(-ang + Math.PI / 2);
      tick.translate(Math.cos(ang) * 4.12, 0.16, Math.sin(ang) * 4.12);
      astroParts.push(tick);
    }
    notchGeo.dispose();
    const astrolabeFrameGeo = mergeGeometries(astroParts, false);
    for (let k = 0; k < astroParts.length; k++) astroParts[k].dispose();

    const astroGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0x92400e,
      emissiveIntensity: 0.42,
      metalness: 0.9,
      roughness: 0.18,
      clearcoat: 0.72,
      normalMap: mats.metalNormal,
    });

    // Sculpted 6-ray beveled stellar corona + inner orbital halo + sphere core for each of the Three Suns
    const starShape = new THREE.Shape();
    const rays = 6;
    for (let r = 0; r < rays * 2; r++) {
      const a = (r / (rays * 2)) * Math.PI * 2;
      const rad = r % 2 === 0 ? 0.68 : 0.28;
      if (r === 0) starShape.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else starShape.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    starShape.closePath();
    const coronaGeo = toMergedNormalizedPart(
      new THREE.ExtrudeGeometry(starShape, {
        depth: 0.08,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.025,
        bevelThickness: 0.025,
      })
    );
    coronaGeo.translate(0, 0, -0.04);
    const orbCoreGeo = toMergedNormalizedPart(new THREE.SphereGeometry(0.36, 14, 12));
    const orbHaloGeo = toMergedNormalizedPart(new THREE.TorusGeometry(0.56, 0.045, 6, 20));
    const sculptedSunGeo = mergeGeometries([orbCoreGeo, coronaGeo, orbHaloGeo], false);
    orbCoreGeo.dispose();
    coronaGeo.dispose();
    orbHaloGeo.dispose();

    const sunPalette: readonly [number, number][] = [
      [0xfef08a, 0xf59e0b], // Solar Gold
      [0xfda4af, 0xe11d48], // Crimson Dwarf
      [0x7dd3fc, 0x0284c7], // Cyan Giant
    ];
    ch14AstrolabeRig.add(new THREE.Mesh(astrolabeFrameGeo, astroGoldMat));
    disposables.push(
      plinthMergedGeo,
      plinthMat,
      studGeo,
      studInst,
      astrolabeFrameGeo,
      astroGoldMat,
      sculptedSunGeo
    );
    for (let s = 0; s < 3; s++) {
      const [colHex, emHex] = sunPalette[s];
      const sunMat = new THREE.MeshStandardMaterial({
        color: colHex,
        emissive: emHex,
        emissiveIntensity: 1.55,
        metalness: 0.25,
        roughness: 0.16,
      });
      disposables.push(sunMat);
      const ang = (s / 3) * Math.PI * 2;
      const sunMesh = new THREE.Mesh(sculptedSunGeo, sunMat);
      sunMesh.position.set(Math.cos(ang) * 4.12, s === 1 ? 0.18 : s === 2 ? -0.18 : 0, Math.sin(ang) * 4.12);
      sunMesh.rotation.set(s * 0.4, -ang, 0.3);
      ch14AstrolabeRig.add(sunMesh);
    }
    ch14AstrolabeRig.position.set(0, astroBaseY + 6.8, -10.5);
    group.add(ch14AstrolabeRig);
  }

  // --- GIANT REFRACTIVE DEW-SANCTUARY EXIT ---
  const exitPoint = new THREE.Vector3(0, groundHeightAt(0, -24.5), -24.5);
  const sanctuary = buildDewSanctuaryAsset({
    exitPoint,
    mats,
    contactShadow: createContactShadow(2.5),
  });
  disposables.push(...sanctuary.disposables);
  group.add(sanctuary.exitBeacon);

  interactables.push({
    id: `exit_ch${chapter}`,
    kind: 'exit',
    labelKey: chapter === 14 ? 'Complete Journey' : 'Travel to Next Biome',
    position: exitPoint.clone(),
    radius: 2.9,
    mesh: sanctuary.exitBeacon,
    glowMaterials: [sanctuary.exitCoreMat],
    baseEmissive: 1.65,
  });

  const syncPuzzleVisuals = (saveState: GameSaveState) => {
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      if (it.kind === 'exit' || it.kind === 'shop') continue;
      if (it.kind === 'npc') {
        if (it.npcKind === 'lucy' && saveState.puzzles.ch2LucyGuided) {
          it.collected = true;
          it.mesh.visible = false;
        }
        if (it.npcKind === 'dunya' && saveState.puzzles.ch3DaphniaCalmed >= 2) {
          it.collected = true;
          it.mesh.visible = false;
        }
        continue;
      }
      if (it.puzzleTag === 'ch5_chaotic') {
        const idx = Number.parseInt(it.id.slice(15), 10) - 1;
        const done = idx < (saveState.puzzles.ch5ChaoticErasSurvived ?? 0);
        it.collected = done;
        it.mesh.visible = !done;
        continue;
      }
      if (it.puzzleTag === 'ch5_drops') {
        let alreadyHere = false;
        const coords = saveState.puzzles.ch5DroppedCoords;
        if (coords) {
          for (let ci = 0; ci < coords.length; ci++) {
            const c = coords[ci];
            const dx = c.x - it.position.x;
            const dz = c.z - it.position.z;
            if (dx * dx + dz * dz < 0.1225) {
              alreadyHere = true;
              break;
            }
          }
        }
        const done = Boolean(
          saveState.puzzles.ch5SusyaRehydrated || saveState.puzzles.ch5ThreeDropsPlaced || alreadyHere
        );
        it.collected = done;
        it.mesh.visible = !done;
        continue;
      }
      if (isInteractableDone(saveState, it.id)) {
        it.collected = true;
        it.mesh.visible = false;
      }
    }

    if (chapter === 1) {
      for (let i = 0; i < ch1Rills.length; i++) {
        ch1Rills[i].visible = i < saveState.puzzles.ch1ChannelsDug;
      }
    } else if (chapter === 2) {
      for (let i = 0; i < ch2Bridges.length; i++) {
        ch2Bridges[i].visible = i < saveState.puzzles.ch2CapillaryFibers;
      }
    } else if (chapter === 5) {
      if (ch5CondenserReveal) {
        ch5CondenserReveal.visible = saveState.puzzles.ch5CondenserTrapBuilt;
      }
      susyaDeployed = Boolean(saveState.puzzles.ch5SusyaRehydrated);
      const coords = saveState.puzzles.ch5DroppedCoords;
      for (let i = 0; i < ch5DroppedDewMeshes.length; i++) {
        const dm = ch5DroppedDewMeshes[i];
        const coord = coords ? coords[i] : undefined;
        if (coord) {
          dm.visible = true;
          dm.position.set(coord.x, groundHeightAt(coord.x, coord.z) + 0.04, coord.z);
          dm.updateMatrix();
        } else {
          dm.visible = false;
        }
      }
    } else if (chapter === 6) {
      if (ch6LadderReveal) {
        ch6LadderReveal.visible = saveState.puzzles.ch6CapillaryLadderBuilt;
      }
      if (ch6ClogRock) {
        if (saveState.puzzles.ch6ClogCleared) {
          ch6ClogRock.position.set(4.8, groundHeightAt(4.8, -13.2) + 0.65, -13.2);
          ch6ClogRock.scale.setScalar(0.75);
        }
      }
      if (ch6LucyModel) {
        ch6LucyModel.visible = Boolean(saveState.lucySaved && saveState.puzzles.ch6ClogCleared);
      }
    } else if (chapter === 7) {
      for (let i = 0; i < ch7Rills.length; i++) {
        ch7Rills[i].visible = i < (saveState.puzzles.ch7RootStreams ?? 0);
      }
    } else if (chapter === 8) {
      if (ch8WormBridge) {
        ch8WormBridge.visible = Boolean(saveState.puzzles.ch8WormBridge);
      }
    } else if (chapter === 9) {
      const vCount = saveState.puzzles.ch9Vanes ?? 0;
      for (let i = 0; i < ch9VaneSpinners.length; i++) {
        ch9VaneSpinners[i].aligned = i < vCount;
      }
    } else if (chapter === 10) {
      if (ch10StarBridgeReveal) {
        ch10StarBridgeReveal.visible = Boolean(saveState.puzzles.ch10StarBridge);
      }
    } else if (chapter === 11) {
      const dams = saveState.puzzles.ch11LeafDams ?? 0;
      for (let i = 0; i < ch11DamClusters.length; i++) {
        ch11DamClusters[i].visible = i >= dams;
      }
    } else if (chapter === 12) {
      const lenses = saveState.puzzles.ch12IceLenses ?? 0;
      for (let i = 0; i < ch12IceLenses.length; i++) {
        ch12IceLenses[i].visible = i >= lenses;
      }
    } else if (chapter === 13) {
      const valves = saveState.puzzles.ch13SiphonValves ?? 0;
      for (let i = 0; i < ch13ValveIndicators.length; i++) {
        ch13ValveIndicators[i].visible = i < valves;
      }
    } else if (chapter === 14) {
      ch14PhaseStable = Boolean(saveState.puzzles.ch14ChaoticPhase);
      susyaDeployed = Boolean(saveState.puzzles.ch14ColonyAwakened);
    }
  };

  return {
    group,
    interactables,
    waterSources,
    spawnPoint: new THREE.Vector3(0, groundHeightAt(0, 5.5), 5.5),
    exitPoint,
    exitBeacon: sanctuary.exitBeacon,
    exitCoreMat: sanctuary.exitCoreMat,
    exitSatellites: sanctuary.exitSatellites,
    sanctuaryLight: sanctuary.sanctuaryLight,
    exitSkyBeam: sanctuary.exitSkyBeam,
    exitBeamMat: sanctuary.exitBeamMat,
    exitPulseRing: sanctuary.exitPulseRing,
    exitRingMat: sanctuary.exitRingMat,
    mistPlanes,
    skyColor: cfg.sky,
    fogDensity: cfg.fog * 0.86,
    keyLightColor: cfg.key,
    keyLightIntensity: cfg.keyInt,
    hemiSky: cfg.hemiS,
    hemiGround: cfg.hemiG,
    swayMode: cfg.sway,
    groundHeightAt,
    syncPuzzleVisuals,
    update: (() => {
      const susyaOptsScratch = { eraActive: false, deployed: false, isSpeaking: false, distSq: 0 };
      const npcOptsScratch = { isSpeaking: false, playerAction: 'none' as ActionGesture };
      return (
        time: number,
        playerPos?: THREE.Vector3,
        speakingPos?: { x: number; y: number; z: number } | null,
        playerAction: ActionGesture = 'none',
        chaoticEraActive = false
      ) => {
        const fx = playerPos ? playerPos.x : 0;
        const fz = playerPos ? playerPos.z : 5.5;
        ambientFauna.update(time, fx, fz);

        if (updraftRingInst && updraftRings.length > 0) {
          const ringArr = updraftRingInst.instanceMatrix.array as Float32Array;
          for (let i = 0; i < updraftRings.length; i++) {
            const r = updraftRings[i];
            const t = (time * 0.65 + r.phase) % 1;
            const sc = 0.72 + Math.sin(t * Math.PI) * 0.36;
            writeInstanceTRS(ringArr, i, r.x, r.baseY + t * 5.2, r.z, sc, 1, sc);
          }
          updraftRingInst.instanceMatrix.needsUpdate = true;
        }

        for (let i = 0; i < ch9VaneSpinners.length; i++) {
          const v = ch9VaneSpinners[i];
          v.mesh.rotation.y += v.aligned ? 0.045 : 0.012;
        }

        if (ch14AstrolabeRig) {
          const spinRate = ch14PhaseStable ? 0.35 : 0.95;
          ch14AstrolabeRig.rotation.y = time * spinRate;
          ch14AstrolabeRig.rotation.z = Math.sin(time * (ch14PhaseStable ? 0.4 : 1.1)) * (ch14PhaseStable ? 0.08 : 0.28);
        }

        if (susyaSillHaloMat) {
          susyaSillHaloMat.opacity = chaoticEraActive
            ? 0.34 + Math.sin(time * 4.5) * 0.1
            : 0.16 + Math.sin(time * 1.4) * 0.04;
        }

        npcOptsScratch.playerAction = playerAction;
        for (let i = 0; i < npcEntries.length; i++) {
          const entry = npcEntries[i];
          if (entry.item?.collected || !entry.mesh.visible) continue;
          const dx = entry.mesh.position.x - fx;
          const dz = entry.mesh.position.z - fz;
          let isSpeaking = false;
          if (speakingPos) {
            const sdx = entry.mesh.position.x - speakingPos.x;
            const sdz = entry.mesh.position.z - speakingPos.z;
            isSpeaking = sdx * sdx + sdz * sdz < 3.4225;
          }
          if (entry.kind === 'sushen') {
            susyaOptsScratch.eraActive = chaoticEraActive;
            susyaOptsScratch.deployed = susyaDeployed;
            susyaOptsScratch.isSpeaking = isSpeaking;
            susyaOptsScratch.distSq = dx * dx + dz * dz;
            animateSusyaModel(entry.mesh, time, susyaOptsScratch);
          } else {
            npcOptsScratch.isSpeaking = isSpeaking;
            animateNpcModel(entry.mesh, entry.kind, time, dx * dx + dz * dz, playerPos, npcOptsScratch);
          }
        }
        if (ch6LucyModel && ch6LucyModel.visible) {
          const dx = ch6LucyModel.position.x - fx;
          const dz = ch6LucyModel.position.z - fz;
          let isSpeaking = false;
          if (speakingPos) {
            const sdx = ch6LucyModel.position.x - speakingPos.x;
            const sdz = ch6LucyModel.position.z - speakingPos.z;
            isSpeaking = sdx * sdx + sdz * sdz < 3.4225;
          }
          npcOptsScratch.isSpeaking = isSpeaking;
          animateNpcModel(ch6LucyModel, 'lucy', time, dx * dx + dz * dz, playerPos, npcOptsScratch);
        }
      };
    })(),
    dispose: () => {
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
    },
  };
}

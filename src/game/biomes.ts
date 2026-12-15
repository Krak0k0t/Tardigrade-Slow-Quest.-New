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
      for (const sx of [-0.31, 0.31]) {
        const stud = new THREE.Mesh(studGeo, mats.brushedMetalMat);
        stud.position.set(sx, -0.16, 0.035);
        plaque.add(stud);
      }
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
      for (const [hx, hz] of [
        [-0.1, -0.1],
        [0.1, -0.1],
        [-0.1, 0.1],
        [0.1, 0.1],
      ]) {
        const hole = new THREE.Mesh(holeGeo, mats.mattePlasticMat);
        hole.position.set(hx, 0, hz);
        disc.add(hole);
      }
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

  const updraftRings: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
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
    disposables.push(colCylGeo, colRingGeo, colMat, ringMat);
    for (let i = 0; i < updraftCols.length; i++) {
      const [ux, uz] = updraftCols[i];
      const uy = groundHeightAt(ux, uz);
      const cyl = new THREE.Mesh(colCylGeo, colMat);
      cyl.position.set(ux, uy + 3.4, uz);
      cyl.updateMatrix();
      cyl.matrixAutoUpdate = false;
      group.add(cyl);
      for (let r = 0; r < 2; r++) {
        const ring = new THREE.Mesh(colRingGeo, ringMat);
        ring.position.set(ux, uy + 0.5 + r * 2.4, uz);
        group.add(ring);
        updraftRings.push({ mesh: ring, baseY: uy + 0.35, phase: i * 1.1 + r * 0.5 });
      }
    }
  }

  const bouncePadCols = DEW_BOUNCE_PADS[chapter];
  if (bouncePadCols && bouncePadCols.length > 0) {
    const padDomeGeo = new THREE.SphereGeometry(1.45, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    padDomeGeo.scale(1.2, 0.42, 1.2);
    const padRimGeo = new THREE.TorusGeometry(1.74, 0.08, 8, 28);
    padRimGeo.rotateX(Math.PI / 2);
    const padMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.14,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.85,
    });
    disposables.push(padDomeGeo, padRimGeo, padMat);
    for (let i = 0; i < bouncePadCols.length; i++) {
      const [px, pz] = bouncePadCols[i];
      const py = groundHeightAt(px, pz);
      const pad = new THREE.Mesh(padDomeGeo, padMat);
      pad.position.set(px, py + 0.05, pz);
      pad.updateMatrix();
      pad.matrixAutoUpdate = false;
      const rim = new THREE.Mesh(padRimGeo, mats.waterMat);
      rim.position.set(px, py + 0.09, pz);
      rim.updateMatrix();
      rim.matrixAutoUpdate = false;
      group.add(pad, rim);
    }
  }

  const ch7Rills: THREE.Object3D[] = [];
  let ch8WormBridge: THREE.Group | null = null;
  const ch9VaneSpinners: { mesh: THREE.Object3D; aligned: boolean }[] = [];
  let ch10StarBridgeReveal: THREE.Group | null = null;
  const ch11DamClusters: THREE.Object3D[] = [];
  const ch12IceLenses: THREE.Mesh[] = [];
  const ch13ValveIndicators: THREE.Mesh[] = [];
  let ch14AstrolabeRig: THREE.Group | null = null;
  let ch14PhaseStable = false;

  if (chapter === 1) {
    const ch1RillCoords: readonly [number, number][] = [
      [2.8, -1.8],
      [4.5, -6.2],
      [0.5, -10.5],
    ];
    const rillBeadGeo = new THREE.SphereGeometry(0.14, 8, 8);
    for (let i = 0; i < ch1RillCoords.length; i++) {
      const [cx, cz] = ch1RillCoords[i];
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
    const ch2BridgeCoords: readonly [number, number][] = [
      [-2.2, -5.5],
      [1.2, -8.5],
      [0.0, -12.0],
    ];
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
    disposables.push(mergedLashingsGeo);

    for (let i = 0; i < ch2BridgeCoords.length; i++) {
      const [bx, bz] = ch2BridgeCoords[i];
      const bGeo = new THREE.CylinderGeometry(0.11, 0.11, 5.2, 8);
      bGeo.rotateZ(Math.PI / 2);
      disposables.push(bGeo);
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
    const sillGeo = new THREE.BoxGeometry(6.8, 0.24, 7.2);
    const sillTrimGeo = new THREE.BoxGeometry(7.08, 0.12, 7.48);
    const sillMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6dcc8,
      emissive: 0x451a03,
      emissiveIntensity: 0.12,
      roughness: 0.55,
      clearcoat: 0.35,
    });
    const haloGeo = new THREE.RingGeometry(1.1, 3.1, 36);
    haloGeo.rotateX(-Math.PI / 2);
    const triSunEtchGeo = new THREE.RingGeometry(0.76, 0.84, 36);
    triSunEtchGeo.rotateX(-Math.PI / 2);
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
    disposables.push(sillGeo, sillTrimGeo, sillMat, haloGeo, triSunEtchGeo, susyaSillHaloMat, dropSphereGeo);

    const sillMesh = new THREE.Mesh(sillGeo, sillMat);
    sillMesh.position.set(SUSYA_SILL_POS.x - 0.1, sillY - 0.08, SUSYA_SILL_POS.z + 0.6);
    sillMesh.receiveShadow = true;
    const sillTrim = new THREE.Mesh(sillTrimGeo, sillMat);
    sillTrim.position.y = -0.1;
    sillMesh.add(sillTrim);
    sillMesh.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    const haloMesh = new THREE.Mesh(haloGeo, susyaSillHaloMat);
    haloMesh.position.set(SUSYA_SILL_POS.x, sillY + 0.08, SUSYA_SILL_POS.z);
    haloMesh.updateMatrix();
    haloMesh.matrixAutoUpdate = false;
    const triEtch = new THREE.Mesh(triSunEtchGeo, susyaSillHaloMat);
    triEtch.position.set(SUSYA_SILL_POS.x, sillY + 0.09, SUSYA_SILL_POS.z);
    triEtch.updateMatrix();
    triEtch.matrixAutoUpdate = false;
    group.add(sillMesh, haloMesh, triEtch);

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
    ch6ClogRock = clogGroup;
    group.add(ch6ClogRock);

    ch6LucyModel = createNpcModel('lucy', mats, disposables);
    ch6LucyModel.position.set(-1.6, groundHeightAt(-1.6, -13.6), -13.6);
    ch6LucyModel.visible = false;
    group.add(ch6LucyModel);
  } else if (chapter === 7) {
    const ch7Coords: readonly [number, number][] = [
      [-2.8, -6.2],
      [3.2, -9.8],
      [-1.2, -14.5],
    ];
    for (let i = 0; i < ch7Coords.length; i++) {
      const [cx, cz] = ch7Coords[i];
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
    const segGeo = new THREE.SphereGeometry(0.62, 14, 10);
    const wormMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97757,
      roughness: 0.42,
      clearcoat: 0.55,
      normalMap: mats.cuticleNormal,
    });
    disposables.push(segGeo, wormMat);
    for (let s = 0; s < 10; s++) {
      const seg = new THREE.Mesh(segGeo, wormMat);
      seg.position.set(Math.sin(s * 0.45) * 0.35, 0.35 + Math.sin((s / 9) * Math.PI) * 0.8, -16 - s * 0.85);
      seg.scale.set(1.1, 0.82, 1.1);
      ch8WormBridge.add(seg);
    }
    ch8WormBridge.visible = false;
    ch8WormBridge.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    group.add(ch8WormBridge);
  } else if (chapter === 9) {
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 2.2, 8);
    const crossGeo = new THREE.BoxGeometry(1.5, 0.09, 0.12);
    const vaneCupGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const vaneMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.85,
      roughness: 0.25,
    });
    disposables.push(poleGeo, crossGeo, vaneCupGeo, vaneMat);
    const vaneCoords: readonly [number, number][] = [
      [0.0, -5.0],
      [-7.0, -12.0],
      [7.0, -12.0],
    ];
    for (let i = 0; i < vaneCoords.length; i++) {
      const [vx, vz] = vaneCoords[i];
      const vy = groundHeightAt(vx, vz);
      const base = new THREE.Mesh(poleGeo, mats.brushedMetalMat);
      base.position.set(vx, vy + 1.1, vz);
      base.updateMatrix();
      base.matrixAutoUpdate = false;
      const spinner = new THREE.Group();
      spinner.position.set(vx, vy + 2.2, vz);
      const armA = new THREE.Mesh(crossGeo, vaneMat);
      const armB = new THREE.Mesh(crossGeo, vaneMat);
      armB.rotation.y = Math.PI / 2;
      spinner.add(armA, armB);
      for (const [cx, cz] of [
        [0.75, 0],
        [-0.75, 0],
        [0, 0.75],
        [0, -0.75],
      ]) {
        const cup = new THREE.Mesh(vaneCupGeo, vaneMat);
        cup.position.set(cx, 0.04, cz);
        spinner.add(cup);
      }
      group.add(base, spinner);
      ch9VaneSpinners.push({ mesh: spinner, aligned: false });
    }
  } else if (chapter === 10) {
    ch10StarBridgeReveal = new THREE.Group();
    const beamGeo = new THREE.BoxGeometry(1.6, 0.14, 11.5);
    const orbGeo = new THREE.OctahedronGeometry(0.24, 0);
    const bridgeMat = new THREE.MeshPhysicalMaterial({
      color: 0xc7d2fe,
      emissive: 0x818cf8,
      emissiveIntensity: 0.68,
      roughness: 0.16,
      transparent: true,
      opacity: 0.84,
    });
    disposables.push(beamGeo, orbGeo, bridgeMat);
    const span = new THREE.Mesh(beamGeo, bridgeMat);
    span.position.set(0, groundHeightAt(0, -16.5) + 0.45, -16.5);
    ch10StarBridgeReveal.add(span);
    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(orbGeo, bridgeMat);
      orb.position.set(i % 2 === 0 ? -0.75 : 0.75, groundHeightAt(0, -12 - i * 2.5) + 0.85, -12 - i * 2.5);
      ch10StarBridgeReveal.add(orb);
    }
    ch10StarBridgeReveal.visible = false;
    ch10StarBridgeReveal.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    group.add(ch10StarBridgeReveal);
  } else if (chapter === 11) {
    const damCoords: readonly [number, number][] = [
      [-3.5, -5.5],
      [3.2, -10.5],
      [-2.8, -16.0],
    ];
    const logGeo = new THREE.CylinderGeometry(0.22, 0.24, 3.6, 8);
    logGeo.rotateZ(Math.PI / 2);
    const damLeafMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.82,
      normalMap: mats.barkNormal,
    });
    disposables.push(logGeo, damLeafMat);
    for (let i = 0; i < damCoords.length; i++) {
      const [dx, dz] = damCoords[i];
      const dGrp = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const piece = new THREE.Mesh(logGeo, damLeafMat);
        piece.position.set((k - 1) * 0.4, 0.22 + (k % 2) * 0.18, (k - 1) * 0.24);
        piece.rotation.y = (k - 1) * 0.35;
        dGrp.add(piece);
      }
      dGrp.position.set(dx, groundHeightAt(dx, dz), dz);
      dGrp.traverse((o) => {
        o.updateMatrix();
        o.matrixAutoUpdate = false;
      });
      group.add(dGrp);
      ch11DamClusters.push(dGrp);
    }
  } else if (chapter === 12) {
    // Warm mossy hearth circles matching MICRO_DEW_ZONES[12] + 3 sculpted melting ice lenses
    const hearthRingGeo = new THREE.RingGeometry(2.6, 3.1, 28);
    hearthRingGeo.rotateX(-Math.PI / 2);
    const hearthMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lensGeo = new THREE.OctahedronGeometry(0.95, 1);
    lensGeo.scale(1.25, 0.48, 1.25);
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.82,
    });
    disposables.push(hearthRingGeo, hearthMat, lensGeo, lensMat);
    for (const [hx, hz] of [
      [-6.0, 1.5],
      [6.2, -8.5],
      [0.0, -16.5],
    ]) {
      const ring = new THREE.Mesh(hearthRingGeo, hearthMat);
      ring.position.set(hx, groundHeightAt(hx, hz) + 0.09, hz);
      ring.updateMatrix();
      ring.matrixAutoUpdate = false;
      group.add(ring);
    }
    for (const [lx, lz] of [
      [-4.8, -5.0],
      [5.2, -9.5],
      [0.0, -13.5],
    ]) {
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(lx, groundHeightAt(lx, lz) + 0.38, lz);
      group.add(lens);
      ch12IceLenses.push(lens);
    }
  } else if (chapter === 13) {
    const capRingGeo = new THREE.TorusGeometry(0.68, 0.14, 8, 20);
    capRingGeo.rotateX(Math.PI / 2);
    const tunedMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      metalness: 0.85,
      roughness: 0.22,
    });
    disposables.push(capRingGeo, tunedMat);
    for (const [vx, vz] of [
      [-6.0, -10.0],
      [6.0, -10.0],
      [0.0, -16.5],
    ]) {
      const ring = new THREE.Mesh(capRingGeo, tunedMat);
      ring.position.set(vx, groundHeightAt(vx, vz) + 0.26, vz);
      ring.visible = false;
      ring.updateMatrix();
      ring.matrixAutoUpdate = false;
      group.add(ring);
      ch13ValveIndicators.push(ring);
    }
  } else if (chapter === 14) {
    ch14AstrolabeRig = new THREE.Group();
    const ringOuterGeo = new THREE.TorusGeometry(4.2, 0.16, 10, 42);
    const ringInnerGeo = new THREE.TorusGeometry(2.9, 0.12, 8, 36);
    const sunOrbGeo = new THREE.SphereGeometry(0.48, 14, 12);
    const astroGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      metalness: 0.88,
      roughness: 0.2,
    });
    disposables.push(ringOuterGeo, ringInnerGeo, sunOrbGeo, astroGoldMat);
    const ringA = new THREE.Mesh(ringOuterGeo, astroGoldMat);
    const ringB = new THREE.Mesh(ringInnerGeo, astroGoldMat);
    ringB.rotation.x = Math.PI / 3;
    ch14AstrolabeRig.add(ringA, ringB);
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2;
      const sun = new THREE.Mesh(sunOrbGeo, astroGoldMat);
      sun.position.set(Math.cos(ang) * 4.2, 0, Math.sin(ang) * 4.2);
      ch14AstrolabeRig.add(sun);
    }
    ch14AstrolabeRig.position.set(0, groundHeightAt(0, -10.5) + 6.8, -10.5);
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

        for (let i = 0; i < updraftRings.length; i++) {
          const r = updraftRings[i];
          const t = (time * 0.65 + r.phase) % 1;
          r.mesh.position.y = r.baseY + t * 5.2;
          const sc = 0.72 + Math.sin(t * Math.PI) * 0.36;
          r.mesh.scale.set(sc, sc, 1);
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

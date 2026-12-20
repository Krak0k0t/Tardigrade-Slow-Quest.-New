import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialBank } from '../materials';
import { ChapterId } from '../types';

export interface NatureFieldResult {
  group: THREE.Group;
  disposables: { dispose: () => void }[];
}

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

// Step 1: Stones — stratified angular mineral geometry with multi-octave ridge facets & slate-to-moss vertexColors
function createRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.72, 24, 18);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cMossRidge = new THREE.Color(0x94a3b8);
  const cMidSlate = new THREE.Color(0x475569);
  const cDeepBase = new THREE.Color(0x1e293b);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ridge = 1 - Math.abs(Math.sin(x * 3.1 + z * 2.6));
    const n1 = Math.sin(x * 3.4 + z * 2.9) * Math.cos(y * 3.1);
    const n2 = Math.sin(x * 7.2 - y * 5.4 + z * 6.1) * 0.35;
    const strata = Math.sin(y * 9.5) * 0.045;
    const disp = 0.96 + 0.18 * n1 + 0.1 * n2 + 0.11 * ridge + strata;
    const fy = y * disp * 0.54;
    pos.setXYZ(i, x * disp * 1.24, fy, z * disp);

    const hNorm = THREE.MathUtils.clamp((fy + 0.42) / 0.84, 0, 1);
    if (hNorm < 0.45) {
      tmp.lerpColors(cDeepBase, cMidSlate, hNorm / 0.45);
    } else {
      tmp.lerpColors(cMidSlate, cMossRidge, (hNorm - 0.45) / 0.55);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// Step 1: Grass blades with UVs, 7 arched volumetric blades, and vertex color gradient
function createVolumetricGrassTuftGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  const baseCol = new THREE.Color(0x1b543a);
  const midCol = new THREE.Color(0x329c6d);
  const tipCol = new THREE.Color(0x67e8f9);
  const tmpCol = new THREE.Color();

  const bladeCount = 7;
  for (let b = 0; b < bladeCount; b++) {
    const h = 0.68 + (b % 3) * 0.22 + (b === 3 ? 0.12 : 0);
    const w = 0.19 + (b % 2) * 0.05;
    const plane = new THREE.PlaneGeometry(w, h, 1, 3);
    plane.translate(0, h * 0.5, 0);

    const pos = plane.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const curlDir = b % 2 === 0 ? 1 : 0.82;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, y / h));
      const x = pos.getX(i) * (1 - t * 0.86);
      const zCurve = t * t * 0.28 * curlDir;
      pos.setXYZ(i, x, y, pos.getZ(i) + zCurve);

      if (t < 0.55) {
        tmpCol.lerpColors(baseCol, midCol, t / 0.55);
      } else {
        tmpCol.lerpColors(midCol, tipCol, (t - 0.55) / 0.45);
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    plane.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const angle = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.28;
    plane.rotateY(angle);
    plane.translate(Math.cos(angle) * 0.095, 0, Math.sin(angle) * 0.095);
    plane.computeVertexNormals();
    blades.push(plane);
  }

  const merged = mergeGeometries(blades);
  for (let i = 0; i < blades.length; i++) blades[i].dispose();
  return merged;
}

function createTwistedBranchGeometry(): THREE.BufferGeometry {
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.3, 0.04, -0.25),
    new THREE.Vector3(-0.45, 0.22, 0.18),
    new THREE.Vector3(0.45, 0.14, -0.15),
    new THREE.Vector3(1.35, 0.02, 0.28),
  ]);
  const forkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, 0.18, 0.04),
    new THREE.Vector3(0.28, 0.34, 0.44),
    new THREE.Vector3(0.68, 0.28, 0.68),
  ]);
  const mainTube = toNonIndexedPart(new THREE.TubeGeometry(mainCurve, 14, 0.11, 8, false));
  const forkTube = toNonIndexedPart(new THREE.TubeGeometry(forkCurve, 8, 0.062, 6, false));
  const merged = mergeGeometries([mainTube, forkTube], false);
  mainTube.dispose();
  forkTube.dispose();
  return merged;
}

function createFallenLeafGeometry(): THREE.BufferGeometry {
  const blade = new THREE.PlaneGeometry(0.75, 1.15, 2, 4);
  blade.rotateX(-Math.PI / 2);
  const pos = blade.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const taper = Math.max(0.15, 1 - Math.pow(z / 0.6, 2));
    const curlY = Math.pow(Math.abs(x) * 2.2, 2) * 0.08 + Math.sin(z * 3.2) * 0.05;
    pos.setXYZ(i, x * taper, curlY + 0.04, z);
  }
  blade.computeVertexNormals();

  const ribCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.045, -0.72),
    new THREE.Vector3(0, 0.065, -0.22),
    new THREE.Vector3(0, 0.06, 0.25),
    new THREE.Vector3(0, 0.045, 0.56),
  ]);
  const bladePart = toNonIndexedPart(blade);
  const ribPart = toNonIndexedPart(new THREE.TubeGeometry(ribCurve, 8, 0.018, 5, false));
  const merged = mergeGeometries([bladePart, ribPart], false);
  bladePart.dispose();
  ribPart.dispose();
  return merged;
}

function createFracturedBarkSplinterGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.14, 0.055, 1.05, 3, 2, 7);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const outerBark = new THREE.Color(0x523420);
  const ridgeHighlight = new THREE.Color(0x7c5334);
  const splitHeartwood = new THREE.Color(0xc28e54);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const zNorm = z / 0.525; // -1..1
    const absZ = Math.abs(zNorm);
    // Taper jagged fractured ends asymmetrically into sharp split points
    const splitTaper = Math.max(0.12, 1.0 - Math.pow(absZ, 1.85) * 0.88);
    const grainStep = x > 0 ? Math.sin(z * 11.5) * 0.08 : -Math.cos(z * 9.0) * 0.06;
    const nx = x * splitTaper + zNorm * zNorm * 0.032 + (absZ > 0.65 ? grainStep * 0.25 : 0);
    // Longitudinal arch curvature + dorsal bark ridge crest vs flat split underside
    const archY = (1.0 - absZ * absZ) * 0.028;
    const ridgeCrest = y > 0 ? Math.max(0, 0.024 - Math.abs(x) * 0.32) : 0;
    const furrow = y > 0 ? Math.sin(x * 38.0 + z * 2.4) * 0.008 : 0;
    const ny = (y * (0.45 + 0.55 * splitTaper)) + archY + ridgeCrest + furrow;
    const jaggedZ = z + (x > 0 ? 0.045 : -0.035) * absZ;
    pos.setXYZ(i, nx, ny, jaggedZ);

    // Heartwood fracture contrast at split tips and lower split plane
    const tipMix = THREE.MathUtils.clamp((absZ - 0.52) / 0.48, 0, 1);
    if (y < 0 || tipMix > 0.4) {
      tmp.lerpColors(outerBark, splitHeartwood, Math.max(tipMix, y < 0 ? 0.65 : 0));
    } else {
      const crestMix = THREE.MathUtils.clamp(1.0 - Math.abs(x) / 0.07, 0, 1);
      tmp.lerpColors(outerBark, ridgeHighlight, crestMix * 0.85);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const TOTEM_LOCS_CH1_6: readonly [number, number][] = [
  [-7.5, -9],
  [9.5, -11],
  [-13, 4],
  [12, 6],
  [-16, -18],
  [16, -19],
  [-25, -11],
  [25, -13],
  [-21, 14],
  [22, 12],
  [-24, -29],
  [24, -29],
  [-37, -19],
  [38, -21],
  [-34, 24],
  [35, 22],
  [-54, -28],
  [56, -24],
  [-48, 42],
  [52, 40],
  [0, -56],
];

const TOTEM_LOCS_CH2_3: readonly [number, number][] = [
  [-10.5, -6],
  [10.8, -8],
  [-13.5, -15],
  [13.5, -15],
  [-24, -12],
  [24, -12],
  [-20, -28],
  [20, -28],
  [-36, -18],
  [36, -18],
  [-52, -32],
  [52, -30],
  [-46, 36],
  [48, 34],
];

const FERN_SPOTS: readonly [number, number][] = [
  [-15.5, -5.5],
  [15.8, -6.2],
  [-14.2, 11.5],
  [14.6, 11.2],
  [-21.5, -18.5],
  [21.5, -18.5],
  [0, -28.5],
  [-34.5, -8.5],
  [35.2, -9.0],
  [-32.0, 26.5],
  [33.0, 25.0],
  [-52.0, -18.0],
  [54.0, -16.0],
  [-46.0, 44.0],
  [48.0, 42.0],
  [-74.0, -48.0],
  [76.0, -44.0],
  [-82.0, 24.0],
  [84.0, 28.0],
  [0.0, -86.0],
  [-32.0, 78.0],
  [34.0, 76.0],
];

let cachedRockTemplate: THREE.BufferGeometry | null = null;
let cachedGrassTuftTemplate: THREE.BufferGeometry | null = null;
let cachedTwistedBranchTemplate: THREE.BufferGeometry | null = null;
let cachedFallenLeafTemplate: THREE.BufferGeometry | null = null;
let cachedBarkSplinterTemplate: THREE.BufferGeometry | null = null;
let cachedMossPatchTemplate: THREE.BufferGeometry | null = null;
let cachedDewBeadTemplate: THREE.BufferGeometry | null = null;
let cachedQuartzTemplate: THREE.BufferGeometry | null = null;
let cachedMicroMushroomTemplate: THREE.BufferGeometry | null = null;
let cachedPineNeedleTemplate: THREE.BufferGeometry | null = null;
let cachedSporophyteTemplates: {
  stalkHigh: THREE.BufferGeometry;
  stalkMid: THREE.BufferGeometry;
  stalkFar: THREE.BufferGeometry;
  capHigh: THREE.BufferGeometry;
  capUrnRim: THREE.BufferGeometry;
  capMid: THREE.BufferGeometry;
  capFar: THREE.BufferGeometry;
  mergedPetalsGeo: THREE.BufferGeometry;
} | null = null;
let cachedFernTemplates: {
  mergedFrondHighGeo: THREE.BufferGeometry;
  mergedFrondMidGeo: THREE.BufferGeometry;
  cupGeo: THREE.BufferGeometry;
  lowCanopyGeo: THREE.BufferGeometry;
} | null = null;

export function disposeNatureAssetCaches(): void {
  const singles = [
    cachedRockTemplate,
    cachedGrassTuftTemplate,
    cachedTwistedBranchTemplate,
    cachedFallenLeafTemplate,
    cachedBarkSplinterTemplate,
    cachedMossPatchTemplate,
    cachedDewBeadTemplate,
    cachedQuartzTemplate,
    cachedMicroMushroomTemplate,
    cachedPineNeedleTemplate,
  ];
  for (let i = 0; i < singles.length; i++) {
    singles[i]?.dispose();
  }
  cachedRockTemplate = null;
  cachedGrassTuftTemplate = null;
  cachedTwistedBranchTemplate = null;
  cachedFallenLeafTemplate = null;
  cachedBarkSplinterTemplate = null;
  cachedMossPatchTemplate = null;
  cachedDewBeadTemplate = null;
  cachedQuartzTemplate = null;
  cachedMicroMushroomTemplate = null;
  cachedPineNeedleTemplate = null;

  if (cachedSporophyteTemplates) {
    cachedSporophyteTemplates.stalkHigh.dispose();
    cachedSporophyteTemplates.stalkMid.dispose();
    cachedSporophyteTemplates.stalkFar.dispose();
    cachedSporophyteTemplates.capHigh.dispose();
    cachedSporophyteTemplates.capUrnRim.dispose();
    cachedSporophyteTemplates.capMid.dispose();
    cachedSporophyteTemplates.capFar.dispose();
    cachedSporophyteTemplates.mergedPetalsGeo.dispose();
    cachedSporophyteTemplates = null;
  }
  if (cachedFernTemplates) {
    cachedFernTemplates.mergedFrondHighGeo.dispose();
    cachedFernTemplates.mergedFrondMidGeo.dispose();
    cachedFernTemplates.cupGeo.dispose();
    cachedFernTemplates.lowCanopyGeo.dispose();
    cachedFernTemplates = null;
  }
}

function cloneCachedMossPatchGeometry(): THREE.BufferGeometry {
  if (!cachedMossPatchTemplate) {
    const parts: THREE.BufferGeometry[] = [];
    // Sculpted primary pillow cushion with organic micro-tuft ridges and seamless rim taper
    const mainPad = toNonIndexedPart(new THREE.PlaneGeometry(2.55, 2.55, 6, 6));
    mainPad.rotateX(-Math.PI / 2);
    const mpPos = mainPad.attributes.position;
    for (let i = 0; i < mpPos.count; i++) {
      const x = mpPos.getX(i);
      const z = mpPos.getZ(i);
      const r = Math.sqrt(x * x + z * z);
      const edgeT = Math.max(0, 1 - r / 1.32);
      const hump = edgeT * edgeT * (0.21 + 0.055 * Math.sin(x * 3.8 + z * 2.9));
      mpPos.setY(i, Math.max(0, hump));
    }
    mainPad.computeVertexNormals();
    parts.push(mainPad);

    // Three offset volumetric secondary moss hummock lobes for rich layered ground silhouette
    const lobeOffsets: ReadonlyArray<readonly [number, number, number, number]> = [
      [-0.58, -0.34, 0.44, 0.14],
      [0.54, -0.28, 0.39, 0.12],
      [0.12, 0.56, 0.42, 0.13],
    ];
    for (let l = 0; l < lobeOffsets.length; l++) {
      const [lx, lz, lRad, lHeight] = lobeOffsets[l];
      const lobe = toNonIndexedPart(new THREE.SphereGeometry(lRad, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52));
      lobe.scale(1.12, lHeight / lRad, 0.96);
      lobe.translate(lx, 0.015, lz);
      lobe.computeVertexNormals();
      parts.push(lobe);
    }

    const merged = mergeGeometries(parts, false);
    for (let i = 0; i < parts.length; i++) parts[i].dispose();
    cachedMossPatchTemplate = merged;
  }
  return cachedMossPatchTemplate.clone();
}

function cloneCachedDewBeadGeometry(): THREE.BufferGeometry {
  if (!cachedBeadGeoReady()) {
    const beadDome = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.108, 0.004),
        new THREE.Vector2(0.122, 0.032),
        new THREE.Vector2(0.118, 0.078),
        new THREE.Vector2(0.094, 0.128),
        new THREE.Vector2(0.052, 0.168),
        new THREE.Vector2(0.0, 0.184),
      ],
      14
    );
    const beadMeniscus = new THREE.RingGeometry(0.095, 0.132, 14);
    beadMeniscus.rotateX(-Math.PI / 2);
    beadMeniscus.translate(0, 0.004, 0);
    const beadParts = [toNonIndexedPart(beadDome), toNonIndexedPart(beadMeniscus)];
    cachedDewBeadTemplate = mergeGeometries(beadParts, false);
    for (let k = 0; k < beadParts.length; k++) beadParts[k].dispose();
  }
  return cachedDewBeadTemplate!.clone();
}

function cachedBeadGeoReady(): boolean {
  return cachedDewBeadTemplate !== null;
}

function cloneCachedQuartzGeometry(): THREE.BufferGeometry {
  if (!cachedQuartzTemplate) {
    const qBody = new THREE.CylinderGeometry(0.11, 0.13, 0.26, 6);
    const qTip = new THREE.ConeGeometry(0.11, 0.15, 6);
    qTip.translate(0, 0.205, 0);
    const qParts = [toNonIndexedPart(qBody), toNonIndexedPart(qTip)];
    cachedQuartzTemplate = mergeGeometries(qParts, false);
    for (let k = 0; k < qParts.length; k++) qParts[k].dispose();
  }
  return cachedQuartzTemplate.clone();
}

// Step 1 & Step 8: Unified Nature Field Builder (Rocks, Alpha-layered Moss, Grass, Branches, Leaves, LOD Flora)
export function buildNatureField(params: {
  chapter: ChapterId;
  densityScale: number;
  mats: MaterialBank;
  groundHeightAt: (x: number, z: number) => number;
}): NatureFieldResult {
  const { chapter, densityScale, mats, groundHeightAt } = params;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // 1) Alpha-layered soft Moss Cushions (InstancedMesh, roughness 1.0, Normal Map, emerald/teal shades)
  if (
    chapter === 1 ||
    chapter === 3 ||
    chapter === 6 ||
    chapter === 7 ||
    chapter === 8 ||
    chapter === 12 ||
    chapter === 14
  ) {
    const mossCount = Math.floor((chapter === 12 ? 120 : 190) * densityScale);
    const mossPatchGeo = cloneCachedMossPatchGeometry();
    disposables.push(mossPatchGeo);

    const mossInst = new THREE.InstancedMesh(mossPatchGeo, mats.mossLayerMat, mossCount);
    const cEmerald = new THREE.Color(chapter === 8 ? 0x2dd4bf : chapter === 12 ? 0x4ade80 : 0x52b788);
    const cTeal = new THREE.Color(chapter === 7 || chapter === 8 ? 0x0ea5e9 : 0x38b2ac);
    for (let i = 0; i < mossCount; i++) {
      const angle = (i * 143.2 * Math.PI) / 180;
      const dist = 2.6 + ((i * 7.3) % 104);
      const mx = Math.cos(angle) * dist;
      const mz = Math.sin(angle) * dist;
      const my = groundHeightAt(mx, mz);
      const sc = 0.72 + ((i * 19) % 85) / 100;
      dummy.position.set(mx, my + 0.04 + (i % 3) * 0.02, mz);
      dummy.scale.set(sc, 1, sc);
      dummy.rotation.set(0, (i * 0.87) % (Math.PI * 2), 0);
      dummy.updateMatrix();
      mossInst.setMatrixAt(i, dummy.matrix);
      tint.lerpColors(cEmerald, cTeal, ((i * 31) % 100) / 100);
      mossInst.setColorAt(i, tint);
    }
    mossInst.instanceMatrix.needsUpdate = true;
    if (mossInst.instanceColor) mossInst.instanceColor.needsUpdate = true;
    mossInst.computeBoundingSphere();
    mossInst.receiveShadow = true;
    mossInst.updateMatrix();
    mossInst.matrixAutoUpdate = false;
    disposables.push(mossInst);
    group.add(mossInst);
  }

  // 2) Instanced Volumetric Grass / Hyphae / Autumn & Frost Tufts
  if (!cachedRockTemplate) cachedRockTemplate = createRockGeometry();
  const sharedRockGeo = cachedRockTemplate.clone();
  disposables.push(sharedRockGeo);
  const grassCount = Math.floor(
    (chapter === 1 || chapter === 4 || chapter === 6 || chapter === 11 || chapter === 14
      ? 760
      : chapter === 13
        ? 260
        : 410) * densityScale
  );
  let grassGeo = sharedRockGeo;
  if (chapter !== 5 && chapter !== 13) {
    if (!cachedGrassTuftTemplate) cachedGrassTuftTemplate = createVolumetricGrassTuftGeometry();
    grassGeo = cachedGrassTuftTemplate.clone();
    disposables.push(grassGeo);
  }
  const grassTintHex =
    chapter === 4
      ? 0xd99b66
      : chapter === 2 || chapter === 3
        ? 0xb8f2f5
        : chapter === 7 || chapter === 8
          ? 0x5eead4
          : chapter === 9 || chapter === 10
            ? 0xbae6fd
            : chapter === 11
              ? 0xfbbf24
              : chapter === 12
                ? 0xdbeafe
                : 0xffffff;
  const grassMat =
    chapter === 5 || chapter === 13 ? mats.pebbleMat : mats.createSwayingGrassMaterial(grassTintHex);

  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const cDarkGreen = new THREE.Color(
    chapter === 11 ? 0xb45309 : chapter === 12 ? 0x64748b : chapter === 7 || chapter === 8 ? 0x0f766e : 0x6da67b
  );
  const cTeal = new THREE.Color(
    chapter === 11 ? 0xf59e0b : chapter === 12 ? 0xbae6fd : chapter === 8 ? 0x67e8f9 : 0x7be0db
  );

  for (let i = 0; i < grassCount; i++) {
    const angle = (i * 137.508 * Math.PI) / 180;
    const dist = 3.2 + ((i * 6.7) % 106);
    let ix = Math.cos(angle) * dist;
    let iz = Math.sin(angle) * dist;
    const dz = iz - 5.5;
    if (ix * ix + dz * dz < 9.61) {
      ix += ix >= 0 ? 3.4 : -3.4;
      iz += 3.2;
    }
    const iy = groundHeightAt(ix, iz);
    dummy.position.set(ix, iy + (chapter === 5 || chapter === 13 ? 0.12 : 0.0), iz);
    const sc = 0.68 + ((i * 19) % 100) / 135;
    dummy.scale.set(sc, sc * (chapter === 4 ? 1.45 : 1.05), sc);
    dummy.rotation.set(Math.sin(i) * 0.14, (i * 0.73) % (Math.PI * 2), Math.cos(i) * 0.14);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);

    const mix = ((i * 29) % 100) / 100;
    tint.lerpColors(cDarkGreen, cTeal, mix);
    if (chapter === 4) tint.setRGB(0.75 + mix * 0.25, 0.54 + mix * 0.25, 0.34 + mix * 0.15);
    grassInst.setColorAt(i, tint);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  grassInst.receiveShadow = true;
  grassInst.castShadow = chapter === 5 || chapter === 13;
  disposables.push(grassInst);
  group.add(grassInst);

  // 3) RockField (InstancedMesh, Normal Map, Roughness Map, VertexColors gray -> deep blue)
  const pebbleCount = Math.floor(210 * densityScale);
  const pebbleInst = new THREE.InstancedMesh(sharedRockGeo, mats.pebbleMat, pebbleCount);
  disposables.push(pebbleInst);
  for (let i = 0; i < pebbleCount; i++) {
    const angle = (i * 97.3 * Math.PI) / 180;
    const dist = 4.2 + ((i * 9.1) % 104);
    let px = Math.cos(angle) * dist;
    let pz = Math.sin(angle) * dist;
    const dz = pz - 5.5;
    if (px * px + dz * dz < 12.96) {
      px += px >= 0 ? 3.8 : -3.8;
      pz -= 3.2;
    }
    const py = groundHeightAt(px, pz);
    const sc = 0.38 + ((i * 17) % 100) / 110;
    dummy.position.set(px, py + 0.08 * sc, pz);
    dummy.scale.set(sc * 1.15, sc * 0.82, sc);
    dummy.rotation.set(Math.sin(i) * 0.22, i * 1.1, Math.cos(i) * 0.22);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    const s = 0.72 + ((i * 23) % 32) / 100;
    tint.setRGB(s * 0.9, s * 0.95, s * 1.06);
    pebbleInst.setColorAt(i, tint);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  pebbleInst.castShadow = true;
  pebbleInst.receiveShadow = true;
  group.add(pebbleInst);

  // 4) Curved Bark Branches / Subsoil Roots (InstancedMesh, Bark Normal Map, Roughness 0.72)
  const rootCount = Math.floor(
    (chapter === 7 || chapter === 8
      ? 148
      : chapter === 1 || chapter === 6 || chapter === 2 || chapter === 11
        ? 104
        : 44) * densityScale
  );
  if (!cachedTwistedBranchTemplate) cachedTwistedBranchTemplate = createTwistedBranchGeometry();
  const rootGeo = cachedTwistedBranchTemplate.clone();
  disposables.push(rootGeo);
  const rootInst = new THREE.InstancedMesh(rootGeo, mats.rootMat, rootCount);
  disposables.push(rootInst);
  for (let i = 0; i < rootCount; i++) {
    const angle = (i * 151.7 * Math.PI) / 180;
    const dist = 6.5 + ((i * 8.4) % 90);
    let rx = Math.cos(angle) * dist;
    let rz = Math.sin(angle) * dist;
    const dz = rz - 5.5;
    if (rx * rx + dz * dz < 14.44) {
      rx += rx >= 0 ? 4.2 : -4.2;
      rz -= 3.8;
    }
    const ry = groundHeightAt(rx, rz);
    const sc = (chapter === 7 || chapter === 8 ? 1.15 : 0.8) + ((i * 13) % 85) / 100;
    dummy.position.set(rx, ry + 0.04, rz);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(Math.sin(i) * 0.06, i * 0.9, Math.cos(i) * 0.06);
    dummy.updateMatrix();
    rootInst.setMatrixAt(i, dummy.matrix);
    const s = 0.8 + ((i * 19) % 28) / 100;
    tint.setRGB(s, s * 0.9, s * 0.82);
    rootInst.setColorAt(i, tint);
  }
  rootInst.instanceMatrix.needsUpdate = true;
  if (rootInst.instanceColor) rootInst.instanceColor.needsUpdate = true;
  rootInst.computeBoundingSphere();
  rootInst.castShadow = true;
  rootInst.receiveShadow = true;
  group.add(rootInst);

  // 5) Fallen Veined Leaves (InstancedMesh) — extra golden maple leaf-fall in Chapter 11
  const leafCount = Math.floor((chapter === 11 ? 260 : chapter === 13 || chapter === 5 ? 36 : 116) * densityScale);
  if (!cachedFallenLeafTemplate) cachedFallenLeafTemplate = createFallenLeafGeometry();
  const leafGeo = cachedFallenLeafTemplate.clone();
  disposables.push(leafGeo);
  const leafInst = new THREE.InstancedMesh(leafGeo, mats.leafMat, leafCount);
  disposables.push(leafInst);
  for (let i = 0; i < leafCount; i++) {
    const angle = (i * 119.3 * Math.PI) / 180;
    const dist = 3.8 + ((i * 7.7) % 88);
    let lx = Math.cos(angle) * dist;
    let lz = Math.sin(angle) * dist;
    const dz = lz - 5.5;
    if (lx * lx + dz * dz < 11.56) {
      lx += lx >= 0 ? 3.5 : -3.5;
      lz -= 3.2;
    }
    const ly = groundHeightAt(lx, lz);
    const sc = (chapter === 11 ? 0.95 : 0.65) + ((i * 21) % 70) / 100;
    dummy.position.set(lx, ly + 0.05, lz);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(Math.sin(i) * 0.12, i * 1.35, Math.cos(i) * 0.12);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    const warm = 0.62 + ((i * 17) % 45) / 100;
    if (chapter === 11) {
      tint.setRGB(warm * 1.18, warm * (0.58 + (i % 3) * 0.15), warm * 0.22);
    } else if (chapter === 12) {
      tint.setRGB(warm * 0.72, warm * 0.84, warm * 0.95);
    } else {
      tint.setRGB(warm * 1.05, warm * 0.74, warm * 0.48);
    }
    leafInst.setColorAt(i, tint);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  leafInst.computeBoundingSphere();
  leafInst.receiveShadow = true;
  group.add(leafInst);

  // 6) 3-Tier LOD Botanical Sporophytes & Translucent-Petal Nocturnal Flowers (0 / 11 / 23)
  if (
    chapter === 1 ||
    chapter === 2 ||
    chapter === 3 ||
    chapter === 6 ||
    chapter === 7 ||
    chapter === 8 ||
    chapter === 11 ||
    chapter === 14
  ) {
    if (!cachedSporophyteTemplates) {
      const stalkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.08, 2.2, 0.04),
        new THREE.Vector3(0.28, 4.8, -0.05),
        new THREE.Vector3(0.36, 6.4, 0),
      ]);
      const stalkHigh = new THREE.TubeGeometry(stalkCurve, 14, 0.13, 8, false);
      const stalkMid = new THREE.CylinderGeometry(0.11, 0.19, 6.5, 6);
      const stalkFar = new THREE.CylinderGeometry(0.08, 0.14, 6.4, 4);
      const capHigh = new THREE.SphereGeometry(0.62, 16, 12);
      const capUrnRim = new THREE.TorusGeometry(0.42, 0.075, 8, 18);
      capUrnRim.rotateX(Math.PI / 2);
      const capMid = new THREE.SphereGeometry(0.62, 8, 6);
      const capFar = new THREE.OctahedronGeometry(0.62, 0);
      const petalGeo = new THREE.PlaneGeometry(0.78, 1.15, 2, 2);
      petalGeo.translate(0, 0.55, 0);
      const petalParts: THREE.BufferGeometry[] = [];
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2;
        const part = toNonIndexedPart(petalGeo.clone());
        part.rotateX(0.75);
        part.rotateY(ang);
        part.translate(Math.cos(ang) * 0.25, 0.12, Math.sin(ang) * 0.25);
        petalParts.push(part);
      }
      petalGeo.dispose();
      const mergedPetalsGeo = mergeGeometries(petalParts, false);
      for (let i = 0; i < petalParts.length; i++) petalParts[i].dispose();
      cachedSporophyteTemplates = {
        stalkHigh,
        stalkMid,
        stalkFar,
        capHigh,
        capUrnRim,
        capMid,
        capFar,
        mergedPetalsGeo,
      };
    }

    const stalkHigh = cachedSporophyteTemplates.stalkHigh.clone();
    const stalkMid = cachedSporophyteTemplates.stalkMid.clone();
    const stalkFar = cachedSporophyteTemplates.stalkFar.clone();
    const capHigh = cachedSporophyteTemplates.capHigh.clone();
    const capUrnRim = cachedSporophyteTemplates.capUrnRim.clone();
    const capMid = cachedSporophyteTemplates.capMid.clone();
    const capFar = cachedSporophyteTemplates.capFar.clone();
    const mergedPetalsGeo = cachedSporophyteTemplates.mergedPetalsGeo.clone();

    const isCyanBiome = chapter === 2 || chapter === 3 || chapter === 7 || chapter === 8;
    const isAutumnBiome = chapter === 11;
    const stalkMat = new THREE.MeshStandardMaterial({
      color: isCyanBiome ? 0x1d4e4f : isAutumnBiome ? 0x78350f : 0x3b6e28,
      normalMap: mats.barkNormal,
      roughness: 0.76,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: isCyanBiome ? 0x38bdf8 : isAutumnBiome ? 0xfb923c : 0xe6a145,
      emissive: chapter === 8 ? 0x22d3ee : isCyanBiome ? 0x0284c7 : 0x7c4a12,
      emissiveIntensity: chapter === 8 ? 0.95 : 0.52,
      roughness: 0.44,
    });
    disposables.push(
      stalkHigh,
      stalkMid,
      stalkFar,
      capHigh,
      capUrnRim,
      capMid,
      capFar,
      mergedPetalsGeo,
      stalkMat,
      capMat
    );

    const totemLocations =
      chapter === 1 || chapter === 6 || chapter === 7 || chapter === 8 || chapter === 14
        ? TOTEM_LOCS_CH1_6
        : TOTEM_LOCS_CH2_3;

    for (let idx = 0; idx < totemLocations.length; idx++) {
      const [lx, lz] = totemLocations[idx];
      const sy = groundHeightAt(lx, lz);
      const lod = new THREE.LOD();

      const highGrp = new THREE.Group();
      const stH = new THREE.Mesh(stalkHigh, stalkMat);
      stH.rotation.y = idx * 1.1;
      stH.castShadow = true;
      const cpH = new THREE.Mesh(capHigh, capMat);
      cpH.scale.set(1, 1.35, 1);
      cpH.position.set(0.36 * Math.cos(idx * 1.1), 6.5, -0.36 * Math.sin(idx * 1.1));
      cpH.castShadow = true;
      const urnRim = new THREE.Mesh(capUrnRim, stalkMat);
      urnRim.position.set(cpH.position.x, 7.12, cpH.position.z);
      const petalsMesh = new THREE.Mesh(mergedPetalsGeo, mats.petalMat);
      petalsMesh.rotation.y = idx * 0.4;
      highGrp.add(stH, cpH, urnRim, petalsMesh);

      const midGrp = new THREE.Group();
      const stM = new THREE.Mesh(stalkMid, stalkMat);
      stM.position.set(0, 3.25, 0);
      const cpM = new THREE.Mesh(capMid, capMat);
      cpM.scale.set(1, 1.3, 1);
      cpM.position.set(0, 6.55, 0);
      midGrp.add(stM, cpM);

      const farGrp = new THREE.Group();
      const stF = new THREE.Mesh(stalkFar, stalkMat);
      stF.position.set(0, 3.2, 0);
      const cpF = new THREE.Mesh(capFar, capMat);
      cpF.position.set(0, 6.55, 0);
      farGrp.add(stF, cpF);

      lod.addLevel(highGrp, 0);
      lod.addLevel(midGrp, 11);
      lod.addLevel(farGrp, 23);
      lod.position.set(lx, sy, lz);
      group.add(lod);
    }
  }

  // 7) Instanced Bioluminescent Ambient Micro-Mushroom Field (1 single draw call!)
  if (chapter !== 4) {
    const microCount = Math.floor(
      (chapter === 7 || chapter === 8 ? 140 : chapter === 1 || chapter === 6 ? 96 : 54) * densityScale
    );
    if (microCount > 0) {
      if (!cachedMicroMushroomTemplate) {
        const mCapProfile = [
          new THREE.Vector2(0.0, 0.24),
          new THREE.Vector2(0.11, 0.22),
          new THREE.Vector2(0.18, 0.12),
          new THREE.Vector2(0.16, 0.08),
          new THREE.Vector2(0.03, 0.10),
        ];
        const mCap = new THREE.LatheGeometry(mCapProfile, 12);
        const mStem = new THREE.CylinderGeometry(0.025, 0.038, 0.24, 6);
        mStem.translate(0, 0.12, 0);
        mCap.translate(0, 0.15, 0);
        const rawMicro = mergeGeometries([mStem, mCap]);
        mStem.dispose();
        mCap.dispose();
        rawMicro.computeVertexNormals();
        cachedMicroMushroomTemplate = rawMicro;
      }
      const microGeo = cachedMicroMushroomTemplate.clone();

      const microMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive:
          chapter === 5 || chapter === 13 ? 0x92400e : chapter === 8 ? 0x06b6d4 : 0x0e7490,
        emissiveIntensity: chapter === 8 ? 0.92 : chapter === 7 ? 0.78 : 0.55,
        roughness: 0.42,
        metalness: 0.04,
      });
      disposables.push(microGeo, microMat);

      const microInst = new THREE.InstancedMesh(microGeo, microMat, microCount);
      disposables.push(microInst);
      const colA = new THREE.Color(
        chapter === 5 || chapter === 13 ? 0xfbbf24 : chapter === 8 ? 0x22d3ee : 0x67e8f9
      );
      const colB = new THREE.Color(
        chapter === 5 || chapter === 13 ? 0xf59e0b : chapter === 8 ? 0xa78bfa : 0x34d399
      );

      for (let i = 0; i < microCount; i++) {
        const angle = (i * 127.5 * Math.PI) / 180;
        const dist = 3.5 + ((i * 5.9) % 44);
        let fx = Math.cos(angle) * dist;
        let fz = Math.sin(angle) * dist;
        const dz = fz - 5.5;
        if (fx * fx + dz * dz < 9.0) {
          fx += fx >= 0 ? 3.2 : -3.2;
          fz -= 3.0;
        }
        const fy = groundHeightAt(fx, fz);
        const sc = (chapter === 7 || chapter === 8 ? 0.88 : 0.65) + ((i * 19) % 75) / 100;
        dummy.position.set(fx, fy + 0.01, fz);
        dummy.scale.set(sc, sc * (0.85 + (i % 3) * 0.2), sc);
        dummy.rotation.set(Math.sin(i) * 0.12, i * 1.4, Math.cos(i) * 0.12);
        dummy.updateMatrix();
        microInst.setMatrixAt(i, dummy.matrix);

        tint.lerpColors(colA, colB, ((i * 23) % 100) / 100);
        microInst.setColorAt(i, tint);
      }
      microInst.instanceMatrix.needsUpdate = true;
      if (microInst.instanceColor) microInst.instanceColor.needsUpdate = true;
      microInst.computeBoundingSphere();
      microInst.receiveShadow = true;
      group.add(microInst);
    }
  }

  // 8) Biome-Authentic Instanced Micro-World Details (Pine needles, Canine Fur, Bread Crumbs, Frost Shards)
  if (chapter === 1 || chapter === 6 || chapter === 11) {
    const needleCount = Math.floor(72 * densityScale);
    if (!cachedPineNeedleTemplate) {
      const n1 = new THREE.CylinderGeometry(0.026, 0.048, 2.75, 5);
      n1.rotateZ(Math.PI / 2);
      n1.rotateY(0.11);
      n1.translate(0.12, 0, 0.14);
      const n2 = new THREE.CylinderGeometry(0.026, 0.048, 2.75, 5);
      n2.rotateZ(Math.PI / 2);
      n2.rotateY(-0.11);
      n2.translate(0.12, 0, -0.14);
      const sheath = new THREE.CylinderGeometry(0.078, 0.092, 0.36, 6);
      sheath.rotateZ(Math.PI / 2);
      sheath.translate(-1.26, 0, 0);
      const needleParts = [toNonIndexedPart(n1), toNonIndexedPart(n2), toNonIndexedPart(sheath)];
      cachedPineNeedleTemplate = mergeGeometries(needleParts, false);
      for (let k = 0; k < needleParts.length; k++) needleParts[k].dispose();
    }
    const needleGeo = cachedPineNeedleTemplate.clone();
    const needleMat = new THREE.MeshStandardMaterial({
      color: chapter === 11 ? 0x9a3412 : chapter === 6 ? 0x6b7038 : 0x7c532d,
      roughness: 0.72,
      normalMap: mats.barkNormal,
    });
    disposables.push(needleGeo, needleMat);
    const needleInst = new THREE.InstancedMesh(needleGeo, needleMat, needleCount);
    disposables.push(needleInst);
    for (let i = 0; i < needleCount; i++) {
      const ang = (i * 113.1 * Math.PI) / 180;
      const dist = 5.5 + ((i * 8.1) % 44);
      const nx = Math.cos(ang) * dist;
      const nz = Math.sin(ang) * dist;
      const ny = groundHeightAt(nx, nz);
      dummy.position.set(nx, ny + 0.09, nz);
      dummy.rotation.set(Math.sin(i) * 0.12, i * 0.78, Math.cos(i) * 0.08);
      dummy.scale.set(0.85 + (i % 4) * 0.18, 1, 1);
      dummy.updateMatrix();
      needleInst.setMatrixAt(i, dummy.matrix);
    }
    needleInst.instanceMatrix.needsUpdate = true;
    needleInst.computeBoundingSphere();
    needleInst.castShadow = false;
    needleInst.receiveShadow = true;
    group.add(needleInst);
  } else if (chapter === 4) {
    // Tall overarching keratin fur shafts & dander flakes across Baron's coat
    const hairCount = Math.floor(110 * densityScale);
    const hairCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.4, 2.8, 0.2),
      new THREE.Vector3(1.1, 5.4, 0.5),
    ]);
    const hairGeo = new THREE.TubeGeometry(hairCurve, 10, 0.14, 6, false);
    const hairMat = new THREE.MeshPhysicalMaterial({
      color: 0xc2783a,
      roughness: 0.42,
      sheen: 0.65,
      anisotropy: 0.5,
      normalMap: mats.furNormal,
    });
    disposables.push(hairGeo, hairMat);
    const hairInst = new THREE.InstancedMesh(hairGeo, hairMat, hairCount);
    disposables.push(hairInst);
    for (let i = 0; i < hairCount; i++) {
      const ang = (i * 141.7 * Math.PI) / 180;
      const dist = 6.2 + ((i * 6.9) % 42);
      const hx = Math.cos(ang) * dist;
      const hz = Math.sin(ang) * dist;
      const hy = groundHeightAt(hx, hz);
      dummy.position.set(hx, hy - 0.1, hz);
      dummy.rotation.set(Math.sin(i) * 0.18, i * 0.45, Math.cos(i) * 0.15);
      const sc = 0.8 + (i % 5) * 0.16;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      hairInst.setMatrixAt(i, dummy.matrix);
      const shade = 0.78 + (i % 4) * 0.08;
      tint.setRGB(shade * 1.05, shade * 0.85, shade * 0.65);
      hairInst.setColorAt(i, tint);
    }
    hairInst.instanceMatrix.needsUpdate = true;
    if (hairInst.instanceColor) hairInst.instanceColor.needsUpdate = true;
    hairInst.computeBoundingSphere();
    hairInst.receiveShadow = true;
    group.add(hairInst);
  } else if (chapter === 5 || chapter === 13) {
    // Porous bread-crumb boulders & drifting dust-bunny puffs inside kitchen chapters
    const crumbCount = Math.floor(42 * densityScale);
    const crumbGeo = new THREE.DodecahedronGeometry(0.46, 1);
    const crumbMat = new THREE.MeshStandardMaterial({
      color: 0xe7c88d,
      roughness: 0.92,
      normalMap: mats.barkNormal,
    });
    const pMain = new THREE.SphereGeometry(0.62, 10, 8);
    const pSide = new THREE.SphereGeometry(0.42, 8, 7);
    pSide.translate(0.44, -0.06, 0.24);
    const puffParts = [toNonIndexedPart(pMain), toNonIndexedPart(pSide)];
    const puffGeo = mergeGeometries(puffParts, false);
    for (let k = 0; k < puffParts.length; k++) puffParts[k].dispose();
    const puffMat = new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      roughness: 0.96,
      sheen: 0.85,
      normalMap: mats.furNormal,
    });
    disposables.push(crumbGeo, crumbMat, puffGeo, puffMat);

    const crumbInst = new THREE.InstancedMesh(crumbGeo, crumbMat, crumbCount);
    const puffInst = new THREE.InstancedMesh(puffGeo, puffMat, Math.floor(28 * densityScale));
    disposables.push(crumbInst, puffInst);
    for (let i = 0; i < crumbCount; i++) {
      const ang = (i * 129.4 * Math.PI) / 180;
      const dist = 5.0 + ((i * 7.8) % 40);
      const cx = Math.cos(ang) * dist;
      const cz = Math.sin(ang) * dist;
      const cy = groundHeightAt(cx, cz);
      const sc = 0.55 + (i % 5) * 0.22;
      dummy.position.set(cx, cy + 0.2 * sc, cz);
      dummy.rotation.set(i * 0.7, i * 1.2, i * 0.4);
      dummy.scale.set(sc * 1.15, sc * 0.8, sc);
      dummy.updateMatrix();
      crumbInst.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < puffInst.count; i++) {
      const ang = (i * 97.2 * Math.PI) / 180;
      const dist = 7.5 + ((i * 9.3) % 38);
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      const py = groundHeightAt(px, pz);
      const sc = 0.7 + (i % 4) * 0.25;
      dummy.position.set(px, py + 0.26 * sc, pz);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(sc * 1.35, sc * 0.68, sc * 1.1);
      dummy.updateMatrix();
      puffInst.setMatrixAt(i, dummy.matrix);
    }
    crumbInst.instanceMatrix.needsUpdate = true;
    puffInst.instanceMatrix.needsUpdate = true;
    crumbInst.computeBoundingSphere();
    puffInst.computeBoundingSphere();
    crumbInst.castShadow = true;
    crumbInst.receiveShadow = true;
    puffInst.castShadow = true;
    puffInst.receiveShadow = true;
    group.add(crumbInst, puffInst);
  } else if (chapter === 12) {
    // Hoarfrost crystal clusters along the winter border
    const frostCount = Math.floor(86 * densityScale);
    const shardGeo = new THREE.ConeGeometry(0.18, 0.82, 5);
    shardGeo.translate(0, 0.41, 0);
    const frostMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x0284c7,
      emissiveIntensity: 0.22,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.88,
    });
    disposables.push(shardGeo, frostMat);
    const frostInst = new THREE.InstancedMesh(shardGeo, frostMat, frostCount);
    disposables.push(frostInst);
    for (let i = 0; i < frostCount; i++) {
      const ang = (i * 131.5 * Math.PI) / 180;
      const dist = 4.5 + ((i * 6.9) % 48);
      const fx = Math.cos(ang) * dist;
      const fz = Math.sin(ang) * dist;
      const fy = groundHeightAt(fx, fz);
      const sc = 0.65 + (i % 5) * 0.22;
      dummy.position.set(fx, fy - 0.04, fz);
      dummy.rotation.set(Math.sin(i) * 0.28, i * 1.1, Math.cos(i) * 0.28);
      dummy.scale.set(sc, sc * (0.9 + (i % 3) * 0.25), sc);
      dummy.updateMatrix();
      frostInst.setMatrixAt(i, dummy.matrix);
    }
    frostInst.instanceMatrix.needsUpdate = true;
    frostInst.computeBoundingSphere();
    group.add(frostInst);
  }

  // 9) Instanced Glistening Micro Dew-Beads (1 draw call) & Crystalline Quartz Grains (1 draw call)
  if (
    chapter === 1 ||
    chapter === 2 ||
    chapter === 3 ||
    chapter === 6 ||
    chapter === 7 ||
    chapter === 8 ||
    chapter === 9 ||
    chapter === 10 ||
    chapter === 12 ||
    chapter === 14
  ) {
    const beadCount = Math.floor(84 * densityScale);
    if (beadCount > 0) {
      const beadGeo = cloneCachedDewBeadGeometry();
      disposables.push(beadGeo);
      const beadInst = new THREE.InstancedMesh(beadGeo, mats.waterMat, beadCount);
      disposables.push(beadInst);
      for (let i = 0; i < beadCount; i++) {
        const ang = (i * 149.2 * Math.PI) / 180;
        const dist = 3.8 + ((i * 5.7) % 36);
        const bx = Math.cos(ang) * dist;
        const bz = Math.sin(ang) * dist;
        const by = groundHeightAt(bx, bz);
        const sc = 0.55 + ((i * 13) % 70) / 100;
        dummy.position.set(bx, by + 0.02 * sc, bz);
        dummy.scale.set(sc * 1.05, sc * 0.92, sc * 1.05);
        dummy.rotation.set(0, i * 0.6, 0);
        dummy.updateMatrix();
        beadInst.setMatrixAt(i, dummy.matrix);
      }
      beadInst.instanceMatrix.needsUpdate = true;
      beadInst.computeBoundingSphere();
      group.add(beadInst);
    }
  }

  if (
    chapter === 1 ||
    chapter === 4 ||
    chapter === 5 ||
    chapter === 6 ||
    chapter === 7 ||
    chapter === 8 ||
    chapter === 10 ||
    chapter === 12 ||
    chapter === 13 ||
    chapter === 14
  ) {
    const quartzCount = Math.floor((chapter === 7 || chapter === 8 ? 105 : 68) * densityScale);
    if (quartzCount > 0) {
      const quartzGeo = cloneCachedQuartzGeometry();
      disposables.push(quartzGeo);
      const quartzInst = new THREE.InstancedMesh(quartzGeo, mats.quartzGrainMat, quartzCount);
      disposables.push(quartzInst);
      const qAmber = new THREE.Color(chapter === 7 || chapter === 8 ? 0x67e8f9 : 0xfde68a);
      const qCrystal = new THREE.Color(chapter === 8 ? 0xc4b5fd : 0xcffafe);
      for (let i = 0; i < quartzCount; i++) {
        const ang = (i * 163.4 * Math.PI) / 180;
        const dist = 4.4 + ((i * 6.8) % 38);
        const qx = Math.cos(ang) * dist;
        const qz = Math.sin(ang) * dist;
        const qy = groundHeightAt(qx, qz);
        const sc = 0.65 + ((i * 17) % 85) / 100;
        dummy.position.set(qx, qy + 0.1 * sc, qz);
        dummy.scale.set(sc * 1.15, sc * 0.78, sc);
        dummy.rotation.set(i * 0.41, i * 0.92, i * 0.27);
        dummy.updateMatrix();
        quartzInst.setMatrixAt(i, dummy.matrix);
        tint.lerpColors(qCrystal, qAmber, ((i * 29) % 100) / 100);
        quartzInst.setColorAt(i, tint);
      }
      quartzInst.instanceMatrix.needsUpdate = true;
      if (quartzInst.instanceColor) quartzInst.instanceColor.needsUpdate = true;
      quartzInst.computeBoundingSphere();
      quartzInst.castShadow = false;
      quartzInst.receiveShadow = true;
      group.add(quartzInst);
    }
  }

  // 10) 3-Tier THREE.LOD Micro-Fern & Cupped Lichen Canopy (high < 12, mid 12..24, low > 24)
  if (chapter === 1 || chapter === 3 || chapter === 6 || chapter === 11 || chapter === 14) {
    if (!cachedFernTemplates) {
      const frondCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.45, 1.35, 0),
        new THREE.Vector3(1.15, 2.05, 0),
        new THREE.Vector3(1.75, 1.72, 0),
      ]);
      const frondParts: THREE.BufferGeometry[] = [
        toNonIndexedPart(new THREE.TubeGeometry(frondCurve, 10, 0.085, 6, false)),
      ];
      for (let pi = 0; pi < 3; pi++) {
        const t = 0.36 + pi * 0.24;
        const pt = frondCurve.getPoint(t);
        const len = 0.56 - pi * 0.12;
        for (const side of [-1, 1]) {
          const pinna = new THREE.ConeGeometry(0.095, len, 4);
          pinna.scale(0.32, 1, 1);
          pinna.rotateX(side * 1.18);
          pinna.rotateZ(-0.22);
          pinna.translate(pt.x, pt.y, pt.z + side * len * 0.44);
          frondParts.push(toNonIndexedPart(pinna));
        }
      }
      const frondHigh = mergeGeometries(frondParts, false);
      for (let i = 0; i < frondParts.length; i++) frondParts[i].dispose();
      const frondMid = new THREE.ConeGeometry(0.11, 2.1, 5);
      frondMid.rotateZ(-0.62);
      frondMid.translate(0.75, 0.95, 0);

      const highRosetteParts: THREE.BufferGeometry[] = [];
      for (let a = 0; a < 6; a++) {
        const part = toNonIndexedPart(frondHigh.clone());
        part.rotateY((a / 6) * Math.PI * 2);
        highRosetteParts.push(part);
      }
      frondHigh.dispose();
      const mergedFrondHighGeo = mergeGeometries(highRosetteParts, false);
      for (let i = 0; i < highRosetteParts.length; i++) highRosetteParts[i].dispose();

      const midRosetteParts: THREE.BufferGeometry[] = [];
      for (let a = 0; a < 3; a++) {
        const part = toNonIndexedPart(frondMid.clone());
        part.rotateY((a / 3) * Math.PI * 2);
        midRosetteParts.push(part);
      }
      frondMid.dispose();
      const mergedFrondMidGeo = mergeGeometries(midRosetteParts, false);
      for (let i = 0; i < midRosetteParts.length; i++) midRosetteParts[i].dispose();

      const cupGeo = new THREE.CylinderGeometry(0.32, 0.12, 0.36, 10, 1, true);
      const lowCanopyGeo = new THREE.ConeGeometry(1.35, 2.2, 6);
      lowCanopyGeo.translate(0, 1.1, 0);
      cachedFernTemplates = {
        mergedFrondHighGeo,
        mergedFrondMidGeo,
        cupGeo,
        lowCanopyGeo,
      };
    }

    const mergedFrondHighGeo = cachedFernTemplates.mergedFrondHighGeo.clone();
    const mergedFrondMidGeo = cachedFernTemplates.mergedFrondMidGeo.clone();
    const cupGeo = cachedFernTemplates.cupGeo.clone();
    const lowCanopyGeo = cachedFernTemplates.lowCanopyGeo.clone();

    const fernMat = new THREE.MeshStandardMaterial({
      color: chapter === 3 ? 0x1d6a64 : 0x266b46,
      normalMap: mats.grassLeafNormal,
      roughness: 0.68,
      side: THREE.DoubleSide,
    });
    const lichenMat = new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x0f766e,
      emissiveIntensity: 0.34,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    disposables.push(mergedFrondHighGeo, mergedFrondMidGeo, cupGeo, lowCanopyGeo, fernMat, lichenMat);

    for (let idx = 0; idx < FERN_SPOTS.length; idx++) {
      const [fx, fz] = FERN_SPOTS[idx];
      const fy = groundHeightAt(fx, fz);
      const lod = new THREE.LOD();

      const highGrp = new THREE.Group();
      const frondsH = new THREE.Mesh(mergedFrondHighGeo, fernMat);
      frondsH.rotation.y = idx * 0.4;
      frondsH.castShadow = true;
      const cup = new THREE.Mesh(cupGeo, lichenMat);
      cup.position.y = 0.28;
      highGrp.add(frondsH, cup);

      const midGrp = new THREE.Mesh(mergedFrondMidGeo, fernMat);
      midGrp.rotation.y = idx * 0.4;

      const lowGrp = new THREE.Mesh(lowCanopyGeo, fernMat);

      lod.addLevel(highGrp, 0);
      lod.addLevel(midGrp, 12);
      lod.addLevel(lowGrp, 24);
      lod.position.set(fx, fy, fz);
      group.add(lod);
    }
  }

  // 11) Instanced Fallen Bark Splinters & Glowing Spore Pods (2 draw calls total)
  const splinterCount = Math.floor(
    (chapter === 1 || chapter === 6 || chapter === 2 ? 78 : 44) * densityScale
  );
  if (splinterCount > 0) {
    if (!cachedBarkSplinterTemplate) {
      cachedBarkSplinterTemplate = createFracturedBarkSplinterGeometry();
    }
    const barkSplinterGeo = cachedBarkSplinterTemplate.clone();
    disposables.push(barkSplinterGeo);
    const splinterInst = new THREE.InstancedMesh(barkSplinterGeo, mats.rootMat, splinterCount);
    disposables.push(splinterInst);
    for (let i = 0; i < splinterCount; i++) {
      const ang = (i * 133.7 * Math.PI) / 180;
      const dist = 4.0 + ((i * 7.4) % 78);
      let sx = Math.cos(ang) * dist;
      let sz = Math.sin(ang) * dist;
      const dz = sz - 5.5;
      if (sx * sx + dz * dz < 9.61) {
        sx += sx >= 0 ? 3.2 : -3.2;
        sz -= 2.8;
      }
      const sy = groundHeightAt(sx, sz);
      const sc = 0.68 + ((i * 19) % 72) / 100;
      dummy.position.set(sx, sy + 0.03, sz);
      dummy.rotation.set(Math.sin(i * 1.3) * 0.14, i * 1.15, Math.cos(i * 0.9) * 0.12);
      dummy.scale.set(sc, sc, sc * (0.85 + (i % 4) * 0.2));
      dummy.updateMatrix();
      splinterInst.setMatrixAt(i, dummy.matrix);
      const shade = 0.72 + ((i * 23) % 34) / 100;
      tint.setRGB(shade, shade * 0.88, shade * 0.76);
      splinterInst.setColorAt(i, tint);
    }
    splinterInst.instanceMatrix.needsUpdate = true;
    if (splinterInst.instanceColor) splinterInst.instanceColor.needsUpdate = true;
    splinterInst.computeBoundingSphere();
    splinterInst.castShadow = false;
    splinterInst.receiveShadow = true;
    group.add(splinterInst);
  }

  if (chapter !== 4) {
    const podCount = Math.floor((chapter === 1 || chapter === 6 ? 64 : 36) * densityScale);
    if (podCount > 0) {
      const podGeo = new THREE.IcosahedronGeometry(0.095, 1);
      const podMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: chapter === 5 ? 0xd97706 : 0x0ea5e9,
        emissiveIntensity: 0.68,
        roughness: 0.34,
        metalness: 0.08,
      });
      disposables.push(podGeo, podMat);
      const podInst = new THREE.InstancedMesh(podGeo, podMat, podCount);
      disposables.push(podInst);
      const cA = new THREE.Color(chapter === 5 ? 0xfbbf24 : 0x67e8f9);
      const cB = new THREE.Color(chapter === 5 ? 0xf59e0b : 0x6ee7b7);
      for (let i = 0; i < podCount; i++) {
        const ang = (i * 157.1 * Math.PI) / 180;
        const dist = 4.6 + ((i * 6.3) % 76);
        const px = Math.cos(ang) * dist;
        const pz = Math.sin(ang) * dist;
        const py = groundHeightAt(px, pz);
        const sc = 0.62 + ((i * 17) % 68) / 100;
        dummy.position.set(px, py + 0.09 * sc, pz);
        dummy.rotation.set(i * 0.5, i * 1.1, i * 0.3);
        dummy.scale.set(sc, sc * 1.18, sc);
        dummy.updateMatrix();
        podInst.setMatrixAt(i, dummy.matrix);
        tint.lerpColors(cA, cB, ((i * 31) % 100) / 100);
        podInst.setColorAt(i, tint);
      }
      podInst.instanceMatrix.needsUpdate = true;
      if (podInst.instanceColor) podInst.instanceColor.needsUpdate = true;
      podInst.computeBoundingSphere();
      podInst.receiveShadow = true;
      group.add(podInst);
    }
  }

  group.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });

  return { group, disposables };
}

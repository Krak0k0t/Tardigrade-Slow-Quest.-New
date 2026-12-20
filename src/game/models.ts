import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ActionGesture,
  computeLodTier,
  computeTikhonFaceExpression,
  computeTikhonGaitAndPose,
  computeTurnBankAndHeadLook,
  createTikhonFaceExpressionBuffer,
  createTikhonGaitPoseBuffer,
} from './gameLogic';
import {
  createMossSilkCapeMesh,
  stepVerletCape,
  syncCapeBufferGeometry,
} from './clothPhysics';
import { MaterialBank } from './materials';
import { writeInstanceTRS } from './cameraMath';
import { DorsalPattern, NpcKind } from './types';

export type { NpcKind };

export interface TikhonRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  tunGroup: THREE.Group;
  bubbleGroup: THREE.Group;
  legs: THREE.Group[]; // 8 individual legs (index 2 is 3rd leg!)
  patternGroup: THREE.Group;
  eyeLeft: THREE.Mesh;
  eyeRight: THREE.Mesh;
  ciliaLeft: THREE.Mesh;
  ciliaRight: THREE.Mesh;
  jellyShell: THREE.Mesh;
  contactShadow: THREE.Mesh;
  capeMesh: THREE.Mesh;
  setPattern: (pattern: DorsalPattern) => void;
  updateVisualState: (params: {
    time: number;
    distanceTraveled: number;
    speed: number;
    isTun: boolean;
    isJelly: boolean;
    isBubble: boolean;
    legsCount: number;
    squashY: number;
    rollSpeed: number;
    turnRate?: number;
    nearFood?: boolean;
    velY?: number;
    isGrounded?: boolean;
    justLandedIntensity?: number;
    isSpeaking?: boolean;
    isLowMoisture?: boolean;
    isGustWarning?: boolean;
    nearInteractable?: boolean;
    isSwimming?: boolean;
    actionGesture?: ActionGesture;
    actionProgress?: number;
    wetness?: number;
    windX?: number;
    windZ?: number;
    dt?: number;
    glideHolding?: boolean;
    comboStep?: number;
  }) => void;
  dispose: () => void;
}

const SHARED_CONTACT_SHADOW_GEO = new THREE.CircleGeometry(1, 24);
SHARED_CONTACT_SHADOW_GEO.rotateX(-Math.PI / 2);

const MOTHER_OF_PEARL_NORMAL_SCALE = new THREE.Vector2(0.35, 0.35);
const PATTERN_NORMAL_SCALE = new THREE.Vector2(0.3, 0.3);
const BAND_PATTERN_POSITIONS: readonly (readonly [number, number, number])[] = [
  [0, 0.99, 0.26],
  [0, 1.02, -0.06],
  [0, 0.96, -0.37],
];
const SPOT_PATTERN_POSITIONS: readonly (readonly [number, number, number])[] = [
  [-0.19, 0.94, 0.26],
  [0.19, 0.94, 0.26],
  [-0.22, 0.96, -0.06],
  [0.22, 0.96, -0.06],
  [0, 0.87, -0.42],
];
const DORSAL_PATTERN_SPECS: Record<
  Exclude<DorsalPattern, 'none' | 'mother_of_pearl'>,
  { color: number; emissive: number; emissiveIntensity: number; roughness: number; clearcoat: number }
> = {
  moss_stripes: { color: 0x4ade80, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.32, clearcoat: 0.38 },
  dew_spots: { color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.38, roughness: 0.14, clearcoat: 0.9 },
  golden_amber: { color: 0xf59e0b, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.32, clearcoat: 0.9 },
  starlight: { color: 0xc084fc, emissive: 0x7e22ce, emissiveIntensity: 0.85, roughness: 0.32, clearcoat: 0.38 },
  chaotic_era: { color: 0xffc04d, emissive: 0xd97706, emissiveIntensity: 0.58, roughness: 0.22, clearcoat: 0.9 },
  mycelium_glow: { color: 0x2dd4bf, emissive: 0x0f766e, emissiveIntensity: 0.85, roughness: 0.32, clearcoat: 0.38 },
  sky_prism: { color: 0x60a5fa, emissive: 0x2563eb, emissiveIntensity: 0.58, roughness: 0.32, clearcoat: 0.9 },
  frost_crystal: { color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.38, roughness: 0.14, clearcoat: 0.9 },
  solar_astrolabe: { color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.85, roughness: 0.22, clearcoat: 0.9 },
};

function createContactShadow(
  mats: MaterialBank,
  radius = 1.15,
  disposables?: { dispose: () => void }[]
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: mats.contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.74,
  });
  if (disposables) {
    disposables.push(mat);
  }
  const m = new THREE.Mesh(SHARED_CONTACT_SHADOW_GEO, mat);
  m.scale.setScalar(radius);
  m.position.y = 0.015;
  return m;
}

function prepareOrganicGeo<T extends THREE.BufferGeometry>(geo: T): T {
  geo.computeVertexNormals();
  return geo;
}

function sculptTergitePlateGeometry(
  rx: number,
  ry: number,
  rz: number,
  widthSegs = 30,
  heightSegs = 22
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, widthSegs, heightSegs, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Median dorsal carina keel + paired lateral armor ribs + scalloped epimeral skirt + subtle chitin tile micro-relief
    const medianRidge = Math.exp(-x * x * 12) * 0.125 * Math.max(0, y);
    const lateralRib = Math.exp(-Math.pow(Math.abs(x) - 0.56, 2) * 14) * 0.072 * Math.max(0, y);
    const transverseGroove = Math.sin(z * 4.8) * 0.026 * Math.max(0, y);
    const microTessellation = Math.cos(x * 16) * Math.sin(z * 14) * 0.008 * Math.max(0, y);
    const skirtFlare = (1 - Math.min(1, y * 1.4)) * 0.068;
    const nx = x * rx * (1 + skirtFlare);
    const ny = (y + medianRidge + lateralRib + transverseGroove + microTessellation) * ry;
    const nz = z * rz;
    pos.setXYZ(i, nx, ny, nz);
  }
  return prepareOrganicGeo(geo);
}

function sculptDunyaCarapaceGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.52, 28, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / 0.52;
    const ny = y / 0.52;
    const nz = z / 0.52;
    // Bivalved cladoceran silhouette: pinched ventral gape, rostral beak snout, dorsal carapace arch & hexagonal cell relief
    const ventralCleft = ny < -0.15 && nz > -0.65 ? Math.exp(-nx * nx * 24) * 0.065 * (-ny - 0.15) : 0;
    const rostrum = ny > 0.35 && nz > 0.38 ? Math.exp(-nx * nx * 10) * 0.16 * (nz - 0.38) : 0;
    const reticulation = Math.sin(ny * 26) * Math.cos(nz * 22) * 0.0085;
    const outX = x * (0.64 + (ny > 0 ? 0.04 : -0.05)) + (x >= 0 ? 1 : -1) * reticulation * 0.5;
    const outY = y * 1.24 - rostrum * 0.22 + ventralCleft;
    const outZ = z * 1.06 + rostrum + (ny < -0.55 ? -0.08 : 0);
    pos.setXYZ(i, outX, outY, outZ);
  }
  return prepareOrganicGeo(geo);
}

/**
 * Sculpts an asymmetric concave armored insect elytron shell with lateral epipleuron rim & humeral taper.
 */
function sculptGoshaElytronGeometry(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.42, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nz = Math.max(-1, Math.min(1, z / 0.42));
    const taper = nz < 0 ? 1 - Math.pow(-nz, 1.55) * 0.62 : 1 - Math.pow(nz, 1.8) * 0.22;
    const arch = Math.sin(((nz + 1) * 0.5) * Math.PI) * 0.055;
    const suturalRim = Math.abs(x) < 0.09 ? 0.025 : 0;
    const epipleuron = x * side > 0.22 ? -0.028 : 0;
    pos.setXYZ(i, x * 0.66 * taper, y * 0.52 + arch + suturalRim + epipleuron, z * 1.9);
  }
  return prepareOrganicGeo(geo);
}

/**
 * Sculpts a cambered translucent membranous hindwing with rounded distal tip and pleated anal fold.
 */
function sculptGoshaInnerWingGeometry(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.4, 1.14, 8, 12);
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (0.57 - z) / 1.14)); // 0 at wing root (+z), 1 at caudal wingtip (-z)
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI) * (1.06 - t * 0.14);
    const camberY = Math.sin(t * Math.PI) * 0.045 - Math.abs(x) * 0.09;
    const sweepX = side * t * t * 0.09;
    pos.setXYZ(i, x * (0.35 + widthProfile * 0.72) + sweepX, camberY, z);
  }
  return prepareOrganicGeo(geo);
}

/**
 * Builds an articulated 2-segment chelate pedipalp for Dust Mite Semyon.
 */
function sculptSemyonPedipalpGeo(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.015, -0.022, 0.045),
    new THREE.Vector3(0.008, -0.045, 0.095),
  ]);
  const shaft = toGeoMergePart(new THREE.TubeGeometry(curve, 7, 0.014, 6, false));
  const clawA = toGeoMergePart(new THREE.ConeGeometry(0.011, 0.048, 5));
  clawA.rotateX(Math.PI * 0.52);
  clawA.rotateY(0.24);
  clawA.translate(0.016, -0.048, 0.116);
  const clawB = toGeoMergePart(new THREE.ConeGeometry(0.009, 0.042, 5));
  clawB.rotateX(Math.PI * 0.48);
  clawB.rotateY(-0.22);
  clawB.translate(-0.002, -0.052, 0.114);
  return prepareOrganicGeo(mergeNormalizedParts([shaft, clawA, clawB]));
}

/**
 * Builds a feathered plumose dorsal bristle (curved shaft + fine sensory lateral barbules).
 */
function sculptSemyonPlumoseBristleGeo(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.28, 0),
    new THREE.Vector3(0.018, 0.0, 0.012),
    new THREE.Vector3(-0.014, 0.28, -0.018),
  ]);
  const parts: THREE.BufferGeometry[] = [
    toGeoMergePart(new THREE.TubeGeometry(curve, 10, 0.011, 6, false)),
  ];
  const barbProto = new THREE.ConeGeometry(0.0055, 0.068, 4);
  for (let b = 0; b < 6; b++) {
    const t = -0.1 + b * 0.068;
    const side = b % 2 === 0 ? -1 : 1;
    const barb = toGeoMergePart(barbProto, false);
    barb.rotateZ(side * -0.92);
    barb.rotateX(0.25);
    barb.translate(side * 0.024, t, 0);
    parts.push(barb);
  }
  barbProto.dispose();
  return prepareOrganicGeo(mergeNormalizedParts(parts));
}

/**
 * Generates an authentic 3.25-whorl logarithmic helical gastropod shell for Snail Umo.
 */
function createSnailShellGeometry(): THREE.BufferGeometry {
  const turns = 3.25;
  const steps = 96;
  const radialSegs = 16;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];

  const cApex = new THREE.Color(0x5c341d);
  const cMid = new THREE.Color(0xb7794a);
  const cLip = new THREE.Color(0xf3dec2);
  const tmpCol = new THREE.Color();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const theta = t * Math.PI * 2 * turns;
    const growth = Math.pow(t, 1.52);
    const spiralR = 0.03 + 0.34 * growth;
    const tubeR = 0.018 + 0.185 * growth;
    const cx = Math.cos(theta) * spiralR;
    const cz = Math.sin(theta) * spiralR;
    const cy = 0.24 * (1 - t * 0.85) - 0.06 * growth;

    const tangentX = -Math.sin(theta);
    const tangentZ = Math.cos(theta);
    const radialX = Math.cos(theta);
    const radialZ = Math.sin(theta);

    for (let j = 0; j <= radialSegs; j++) {
      const phi = (j / radialSegs) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      // Slight spiral ridge & keel along whorl equator
      const rib = 1 + Math.cos(phi * 2) * 0.06 + Math.sin(theta * 14) * 0.018;
      const r = tubeR * rib;

      const nx = radialX * cosP + tangentX * 0.08 * sinP;
      const ny = sinP;
      const nz = radialZ * cosP + tangentZ * 0.08 * sinP;
      const px = cx + radialX * cosP * r;
      const py = cy + sinP * r * 1.06;
      const pz = cz + radialZ * cosP * r;

      positions.push(px, py, pz);
      normals.push(nx, ny, nz);
      uvs.push(t * 4, j / radialSegs);

      // Authentic banded spiral pigmentation
      const band = 0.5 + 0.5 * Math.cos(phi * 3.0 + theta * 0.5);
      tmpCol.lerpColors(cApex, cMid, Math.min(1, t * 1.25));
      tmpCol.lerp(cLip, band * 0.42 + (t > 0.9 ? (t - 0.9) * 5.0 : 0));
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return prepareOrganicGeo(geo);
}

/**
 * Builds a feathered multi-blade rotifer ciliated corona wheel with InstancedMesh blades and optional shared geometries.
 */
function buildCoronaWheel(
  radius: number,
  ringMat: THREE.Material,
  bladeMat: THREE.Material,
  bladeCount = 10,
  sharedGeos?: { ringGeo: THREE.BufferGeometry; bladeGeo: THREE.BufferGeometry }
): THREE.Mesh {
  const ringGeo = sharedGeos?.ringGeo ?? prepareOrganicGeo(new THREE.TorusGeometry(radius, radius * 0.2, 8, 22));
  const bladeGeo = sharedGeos?.bladeGeo ?? new THREE.BoxGeometry(radius * 0.16, radius * 0.62, radius * 0.06);
  const wheel = new THREE.Mesh(ringGeo, ringMat);
  const bladesInst = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
  const bladeDummy = new THREE.Object3D();
  for (let i = 0; i < bladeCount; i++) {
    const ang = (i / bladeCount) * Math.PI * 2;
    bladeDummy.position.set(Math.cos(ang) * (radius * 1.18), Math.sin(ang) * (radius * 1.18), 0);
    bladeDummy.rotation.set(0, 0, ang - Math.PI / 2 + 0.35);
    bladeDummy.updateMatrix();
    bladesInst.setMatrixAt(i, bladeDummy.matrix);
  }
  bladesInst.instanceMatrix.needsUpdate = true;
  bladesInst.computeBoundingSphere();
  wheel.add(bladesInst);
  return wheel;
}

export function createTikhonRig(mats: MaterialBank): TikhonRig {
  const root = new THREE.Group();

  const contactShadow = createContactShadow(mats, 1.42);
  root.add(contactShadow);

  // --- 1. TIKHON NORMAL FORM (Hyper-detailed Macro-Photographic Tardigrade) ---
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft hydrated sub-cuticle epidermis (warm SSS attenuation + mottled albedo + micro-scratches)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xf7e1c6),
    map: mats.cuticleAlbedo,
    emissive: new THREE.Color(0x2d1a0d),
    emissiveIntensity: 0.15,
    roughness: 0.54,
    roughnessMap: mats.cuticleRoughness,
    metalness: 0.01,
    transmission: mats.isSoftwareGl ? 0 : 0.28,
    thickness: 1.08,
    attenuationColor: new THREE.Color(0xffaf8e),
    attenuationDistance: 1.45,
    ior: 1.38,
    sheen: 0.96,
    sheenColor: new THREE.Color(0xffe8cc),
    sheenRoughness: 0.52,
    clearcoat: 0.44,
    clearcoatRoughness: 0.22,
    clearcoatNormalMap: mats.cuticleNormal,
    clearcoatNormalScale: new THREE.Vector2(0.58, 0.58),
    normalMap: mats.cuticleNormal,
    normalScale: new THREE.Vector2(0.72, 0.72),
    bumpMap: mats.cuticleBump,
    bumpScale: 0.032,
  });
  mats.applyBioRimShader(skinMat, 'tikhon-skin', 0x67e8f9, 0.26);

  // Harder dorsal chitinous tergite armor shields (glossy micro-scratched contrast vs bellows)
  const carapaceMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe1bd86),
    map: mats.cuticleAlbedo,
    emissive: new THREE.Color(0x261509),
    emissiveIntensity: 0.13,
    roughness: 0.24,
    roughnessMap: mats.cuticleRoughness,
    metalness: 0.05,
    clearcoat: 0.94,
    clearcoatRoughness: 0.12,
    clearcoatNormalMap: mats.cuticleNormal,
    clearcoatNormalScale: new THREE.Vector2(0.88, 0.88),
    iridescence: 0.52,
    iridescenceIOR: 1.41,
    iridescenceThicknessMinimum: 140,
    iridescenceThicknessMaximum: 440,
    sheen: 0.56,
    sheenColor: new THREE.Color(0xfef3c7),
    normalMap: mats.cuticleNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    bumpMap: mats.cuticleBump,
    bumpScale: 0.04,
  });
  mats.applyBioRimShader(carapaceMat, 'tikhon-carapace', 0xbae6fd, 0.3);

  // Deep matte inter-segmental bellows folds, coxa cuffs & sockets
  const foldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x957758),
    emissive: new THREE.Color(0x1a0f07),
    emissiveIntensity: 0.08,
    roughness: 0.88,
    roughnessMap: mats.cuticleRoughness,
    metalness: 0.01,
    sheen: 0.74,
    sheenColor: new THREE.Color(0xe6ccb2),
    sheenRoughness: 0.74,
    normalMap: mats.cuticleNormal,
    normalScale: new THREE.Vector2(0.94, 0.94),
  });

  // Translucent dark-amber sclerotized chitin for curved claws & buccal rim
  const clawMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x402a1a),
    roughness: 0.16,
    roughnessMap: mats.cuticleRoughness,
    metalness: 0.18,
    clearcoat: 0.88,
    clearcoatRoughness: 0.1,
    ior: 1.46,
    normalMap: mats.cuticleNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });

  const clawTipMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x8a5229),
    emissive: new THREE.Color(0x291506),
    emissiveIntensity: 0.16,
    roughness: 0.12,
    clearcoat: 0.96,
    clearcoatRoughness: 0.06,
    ior: 1.5,
  });

  const setaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xf2dcc0),
    roughness: 0.38,
    metalness: 0.06,
  });

  // Glistening clinging micro-dew beads on dorsal armor
  const cuticleDewMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xdcf4ff),
    emissive: new THREE.Color(0x0c4a6e),
    emissiveIntensity: 0.25,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 1.333,
    transparent: true,
    opacity: 0.82,
  });

  // 1A) Continuous Sculpted Tardigrade Torso Core (44-segment Lathe + organic rib/belly sculpting)
  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.92),
    new THREE.Vector2(0.16, -0.88),
    new THREE.Vector2(0.35, -0.78),
    new THREE.Vector2(0.46, -0.62),
    new THREE.Vector2(0.41, -0.46),
    new THREE.Vector2(0.56, -0.25),
    new THREE.Vector2(0.50, -0.02),
    new THREE.Vector2(0.57, 0.21),
    new THREE.Vector2(0.48, 0.41),
    new THREE.Vector2(0.46, 0.58),
    new THREE.Vector2(0.38, 0.74),
    new THREE.Vector2(0.24, 0.87),
    new THREE.Vector2(0.12, 0.94),
    new THREE.Vector2(0.001, 0.97),
  ];
  const torsoCoreGeo = new THREE.LatheGeometry(torsoProfile, 44);
  torsoCoreGeo.rotateX(Math.PI / 2);
  const tPos = torsoCoreGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i);
    const vy = tPos.getY(i);
    const vz = tPos.getZ(i);
    const flankRib = Math.sin(vz * 13.5) * 0.018 * Math.abs(vx);
    const flatBelly = vy < 0 ? vy * 0.72 : vy * 0.9;
    tPos.setXYZ(i, vx * (1 + flankRib), flatBelly, vz);
  }
  prepareOrganicGeo(torsoCoreGeo);
  const torsoCore = new THREE.Mesh(torsoCoreGeo, skinMat);
  torsoCore.position.set(0, 0.47, 0);
  torsoCore.castShadow = true;
  torsoCore.receiveShadow = true;
  bodyGroup.add(torsoCore);

  // Internal anatomical depth visible in subsurface backlighting:
  // lobed emerald algal midgut + storage globules + muscular pharyngeal bulb
  const midgutMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x2f7554),
    emissive: new THREE.Color(0x133f2b),
    emissiveIntensity: 0.42,
    roughness: 0.55,
    transparent: true,
    opacity: 0.76,
  });
  const midgutGeo = prepareOrganicGeo(new THREE.CapsuleGeometry(0.18, 0.72, 8, 12));
  midgutGeo.rotateX(Math.PI / 2);
  const midgut = new THREE.Mesh(midgutGeo, midgutMat);
  midgut.position.set(0, 0.48, -0.1);
  bodyGroup.add(midgut);

  const lipidGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const lipidMat = new THREE.MeshStandardMaterial({
    color: 0xfcd34d,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.68,
  });
  const lipidGlobules: THREE.Mesh[] = [];
  const lipidCoords: readonly (readonly [number, number, number])[] = [
    [-0.14, 0.48, 0.14],
    [0.15, 0.5, -0.05],
    [-0.12, 0.46, -0.32],
    [0.13, 0.49, -0.46],
  ];
  for (let i = 0; i < lipidCoords.length; i++) {
    const [lx, ly, lz] = lipidCoords[i];
    const g = new THREE.Mesh(lipidGeo, lipidMat);
    g.position.set(lx, ly, lz);
    bodyGroup.add(g);
    lipidGlobules.push(g);
  }

  const bulbGeo = new THREE.SphereGeometry(0.12, 14, 10);
  const pharyngealBulb = new THREE.Mesh(
    bulbGeo,
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xb0744e),
      emissive: new THREE.Color(0x45220d),
      emissiveIntensity: 0.28,
      roughness: 0.42,
    })
  );
  pharyngealBulb.scale.set(0.95, 0.9, 1.28);
  pharyngealBulb.position.set(0, 0.47, 0.55);
  bodyGroup.add(pharyngealBulb);

  // 1B) 4 Articulated Overlapping Chitinous Tergite Armor Shields + Beveled Lips
  const tergiteSpecs = [
    { z: 0.26, y: 0.68, rx: 0.55, ry: 0.29, rz: 0.26, tilt: 0.09 },
    { z: -0.06, y: 0.70, rx: 0.57, ry: 0.30, rz: 0.26, tilt: 0.04 },
    { z: -0.37, y: 0.66, rx: 0.52, ry: 0.28, rz: 0.25, tilt: -0.04 },
    { z: -0.67, y: 0.57, rx: 0.42, ry: 0.24, rz: 0.26, tilt: -0.18 },
  ];
  const shieldLipGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.96, 0.075, 10, 32));
  const carinaStudGeo = prepareOrganicGeo(new THREE.OctahedronGeometry(0.036, 0));
  const tergitePivots: { grp: THREE.Group; baseY: number; baseTilt: number }[] = [];
  for (let tIdx = 0; tIdx < tergiteSpecs.length; tIdx++) {
    const t = tergiteSpecs[tIdx];
    const plateGrp = new THREE.Group();
    plateGrp.position.set(0, t.y, t.z);
    plateGrp.rotation.x = t.tilt;

    const plateGeo = sculptTergitePlateGeometry(t.rx, t.ry, t.rz);
    const plate = new THREE.Mesh(plateGeo, carapaceMat);
    plate.castShadow = true;
    plate.receiveShadow = true;
    plateGrp.add(plate);

    // Sculpted median dorsal carina keel crest + twin lateral chamfer rivets
    const keelStud = new THREE.Mesh(carinaStudGeo, clawTipMat);
    keelStud.scale.set(0.75, 0.58, 1.55);
    keelStud.position.set(0, t.ry * 1.08, 0);
    plateGrp.add(keelStud);

    if (tIdx < 3) {
      for (let side = -1; side <= 1; side += 2) {
        const rivet = new THREE.Mesh(carinaStudGeo, foldMat);
        rivet.scale.set(0.42, 0.36, 0.42);
        rivet.position.set(side * t.rx * 0.62, t.ry * 0.72, 0.02);
        plateGrp.add(rivet);
      }
    }

    const lip = new THREE.Mesh(shieldLipGeo, foldMat);
    lip.rotation.x = Math.PI / 2;
    lip.scale.set(t.rx * 1.01, t.rz * 1.01, 0.58);
    lip.position.y = -0.02;
    lip.receiveShadow = true;
    plateGrp.add(lip);

    bodyGroup.add(plateGrp);
    tergitePivots.push({ grp: plateGrp, baseY: t.y, baseTilt: t.tilt });
  }

  const mergeDummy = new THREE.Object3D();

  // Clinging micro-dew beads sparkling along dorsal armor plates (merged into 1 draw call)
  const dewDropDome = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.025, 0.002),
      new THREE.Vector2(0.029, 0.011),
      new THREE.Vector2(0.026, 0.023),
      new THREE.Vector2(0.016, 0.032),
      new THREE.Vector2(0.0, 0.036),
    ],
    12
  );
  const dewMeniscus = new THREE.RingGeometry(0.022, 0.033, 12);
  dewMeniscus.rotateX(-Math.PI / 2);
  dewMeniscus.translate(0, 0.002, 0);
  const dewDropNonIdx = dewDropDome.index ? dewDropDome.toNonIndexed() : dewDropDome.clone();
  dewDropDome.dispose();
  if (!dewDropNonIdx.getAttribute('normal')) dewDropNonIdx.computeVertexNormals();
  const dewMenNonIdx = dewMeniscus.index ? dewMeniscus.toNonIndexed() : dewMeniscus.clone();
  dewMeniscus.dispose();
  if (!dewMenNonIdx.getAttribute('normal')) dewMenNonIdx.computeVertexNormals();
  const dewBeadGeo = mergeGeometries([dewDropNonIdx, dewMenNonIdx], false);
  dewDropNonIdx.dispose();
  dewMenNonIdx.dispose();
  const dewPositions: readonly [number, number, number, number][] = [
    [-0.16, 0.94, 0.22, 1.15],
    [0.21, 0.89, 0.05, 0.9],
    [-0.25, 0.89, -0.14, 1.25],
    [0.14, 0.92, -0.36, 1.0],
    [-0.08, 0.84, -0.58, 0.85],
    [0.26, 0.82, -0.26, 0.78],
  ];
  const dewParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < dewPositions.length; i++) {
    const [dx, dy, dz, sc] = dewPositions[i];
    const part = toGeoMergePart(dewBeadGeo, false);
    mergeDummy.position.set(dx, dy, dz);
    mergeDummy.rotation.set(0, 0, 0);
    mergeDummy.scale.set(sc, sc * 0.85, sc);
    mergeDummy.updateMatrix();
    part.applyMatrix4(mergeDummy.matrix);
    dewParts.push(part);
  }
  dewBeadGeo.dispose();
  const mergedDewMesh = new THREE.Mesh(mergeNormalizedParts(dewParts), cuticleDewMat);
  mergedDewMesh.matrixAutoUpdate = false;
  mergedDewMesh.updateMatrix();
  bodyGroup.add(mergedDewMesh);

  // 1B-2) Paired Lateral Epimeral Flank Armor Flaps + Pauldrons + Tubercles (merged into 1 carapace draw call)
  const staticCarapaceParts: THREE.BufferGeometry[] = [];
  const flankFlapGeo = prepareOrganicGeo(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI));
  const flankFlapSpecs = [
    { z: 0.44, y: 0.45, sx: 0.55, sy: 0.82, sz: 1.15 },
    { z: 0.06, y: 0.47, sx: 0.62, sy: 0.92, sz: 1.24 },
    { z: -0.34, y: 0.45, sx: 0.58, sy: 0.86, sz: 1.18 },
    { z: -0.70, y: 0.40, sx: 0.46, sy: 0.74, sz: 1.02 },
  ];
  for (let i = 0; i < flankFlapSpecs.length; i++) {
    const fl = flankFlapSpecs[i];
    for (let side = -1; side <= 1; side += 2) {
      const part = toGeoMergePart(flankFlapGeo, false);
      mergeDummy.position.set(side * 0.44, fl.y, fl.z);
      mergeDummy.rotation.set(0, side > 0 ? Math.PI / 2 : -Math.PI / 2, side * -0.18);
      mergeDummy.scale.set(fl.sz, fl.sy, fl.sx);
      mergeDummy.updateMatrix();
      part.applyMatrix4(mergeDummy.matrix);
      staticCarapaceParts.push(part);
    }
  }
  flankFlapGeo.dispose();

  const glideMembraneMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x99f6e4),
    emissive: new THREE.Color(0x0f766e),
    emissiveIntensity: 0.34,
    roughness: 0.14,
    clearcoat: 0.92,
    iridescence: 0.65,
    iridescenceIOR: 1.38,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  });
  const glideWingGeo = new THREE.PlaneGeometry(0.62, 0.88, 6, 4);
  const gwPos = glideWingGeo.attributes.position;
  for (let i = 0; i < gwPos.count; i++) {
    const x = gwPos.getX(i);
    const y = gwPos.getY(i);
    const u = (x + 0.31) / 0.62;
    const taper = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI * 0.88 + 0.12);
    const arch = Math.sin(u * Math.PI) * 0.065;
    gwPos.setXYZ(i, x + 0.31, arch, y * (0.45 + taper * 0.55));
  }
  prepareOrganicGeo(glideWingGeo);
  const wingRibGeo = prepareOrganicGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.62, 6));
  wingRibGeo.rotateZ(Math.PI / 2);
  const pauldronGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.18, 0.048, 8, 20, Math.PI * 1.15));
  const glideWingPivots: { grp: THREE.Group; side: -1 | 1 }[] = [];
  for (let side = -1; side <= 1; side += 2) {
    const pauldronPart = toGeoMergePart(pauldronGeo, false);
    mergeDummy.position.set(side * 0.44, 0.56, 0.36);
    mergeDummy.rotation.set(0.35, side * -0.45, side * 0.68);
    mergeDummy.scale.set(1, 1, 1);
    mergeDummy.updateMatrix();
    pauldronPart.applyMatrix4(mergeDummy.matrix);
    staticCarapaceParts.push(pauldronPart);

    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.46, 0.62, -0.02);
    const wing = new THREE.Mesh(glideWingGeo, glideMembraneMat);
    if (side < 0) wing.scale.x = -1;
    wing.rotation.x = 0.14;
    const ribA = new THREE.Mesh(wingRibGeo, foldMat);
    ribA.position.set(side * 0.30, 0.02, -0.08);
    ribA.rotation.y = side * -0.18;
    const ribB = new THREE.Mesh(wingRibGeo, foldMat);
    ribB.position.set(side * 0.28, 0.015, 0.12);
    ribB.rotation.y = side * 0.15;
    wingPivot.add(wing, ribA, ribB);
    wingPivot.scale.set(0.08, 0.4, 0.45);
    wingPivot.visible = false;
    bodyGroup.add(wingPivot);
    glideWingPivots.push({ grp: wingPivot, side: side as -1 | 1 });
  }
  pauldronGeo.dispose();

  // 1C) 4 Double-Pleated Inter-Segmental Accordion Bellows Rings + Ventral Sternite Pads (merged into 1 foldMat draw call)
  const staticFoldParts: THREE.BufferGeometry[] = [];
  const bellowsGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.45, 0.056, 12, 32));
  const bellowsSpecs = [
    { z: 0.43, sx: 0.98, sy: 0.78 },
    { z: 0.11, sx: 1.08, sy: 0.84 },
    { z: -0.21, sx: 1.07, sy: 0.83 },
    { z: -0.52, sx: 0.94, sy: 0.77 },
  ];
  for (let i = 0; i < bellowsSpecs.length; i++) {
    const b = bellowsSpecs[i];
    const part = toGeoMergePart(bellowsGeo, false);
    mergeDummy.position.set(0, 0.46, b.z);
    mergeDummy.rotation.set(0, 0, 0);
    mergeDummy.scale.set(b.sx, b.sy, 0.88);
    mergeDummy.updateMatrix();
    part.applyMatrix4(mergeDummy.matrix);
    staticFoldParts.push(part);
  }
  bellowsGeo.dispose();

  // Dorsal tactile chitinous tubercles & tapered micro-bristles (sensory setae)
  const tubercleGeo = new THREE.SphereGeometry(0.034, 10, 8);
  const tubercleCoords: readonly (readonly [number, number, number])[] = [
    [-0.24, 0.88, 0.28],
    [0.24, 0.88, 0.28],
    [-0.27, 0.90, -0.06],
    [0.27, 0.90, -0.06],
    [-0.23, 0.86, -0.37],
    [0.23, 0.86, -0.37],
    [-0.16, 0.77, -0.66],
    [0.16, 0.77, -0.66],
  ];
  for (let i = 0; i < tubercleCoords.length; i++) {
    const [tx, ty, tz] = tubercleCoords[i];
    const part = toGeoMergePart(tubercleGeo, false);
    mergeDummy.position.set(tx, ty, tz);
    mergeDummy.rotation.set(0, 0, 0);
    mergeDummy.scale.set(1.2, 0.65, 1.2);
    mergeDummy.updateMatrix();
    part.applyMatrix4(mergeDummy.matrix);
    staticCarapaceParts.push(part);
  }
  tubercleGeo.dispose();

  const mergedStaticCarapace = new THREE.Mesh(
    mergeNormalizedParts(staticCarapaceParts),
    carapaceMat
  );
  mergedStaticCarapace.castShadow = true;
  mergedStaticCarapace.receiveShadow = true;
  mergedStaticCarapace.matrixAutoUpdate = false;
  mergedStaticCarapace.updateMatrix();
  bodyGroup.add(mergedStaticCarapace);

  const dorsalSetae: THREE.Mesh[] = [];
  const setaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.022, 0.072, -0.034),
    new THREE.Vector3(0.038, 0.135, -0.095),
  ]);
  const setaGeo = prepareOrganicGeo(new THREE.TubeGeometry(setaCurve, 7, 0.0085, 5, false));
  const setaSpecs = [
    { x: -0.28, y: 0.78, z: 0.42, side: -1 },
    { x: 0.28, y: 0.78, z: 0.42, side: 1 },
    { x: -0.35, y: 0.76, z: -0.18, side: -1 },
    { x: 0.35, y: 0.76, z: -0.18, side: 1 },
    { x: -0.22, y: 0.66, z: -0.76, side: -1 },
    { x: 0.22, y: 0.66, z: -0.76, side: 1 },
  ];
  for (let i = 0; i < setaSpecs.length; i++) {
    const s = setaSpecs[i];
    const seta = new THREE.Mesh(setaGeo, setaMat);
    seta.position.set(s.x, s.y, s.z);
    if (s.side < 0) seta.scale.x = -1;
    bodyGroup.add(seta);
    dorsalSetae.push(seta);
  }

  // Dense cuticle tactile micro-bristles (sensory setae) along tergite rims, flanks & collar (1 InstancedMesh draw call)
  const microBristleProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.009, 0.006),
    new THREE.Vector2(0.0065, 0.042),
    new THREE.Vector2(0.003, 0.086),
    new THREE.Vector2(0.0, 0.105),
  ];
  const microBristleGeo = prepareOrganicGeo(new THREE.LatheGeometry(microBristleProfile, 6));
  const microBristleCount = 56;
  const microBristleMesh = new THREE.InstancedMesh(microBristleGeo, setaMat, microBristleCount);
  microBristleMesh.castShadow = false;
  let bIdx = 0;
  const bRingZ = [0.34, 0.18, 0.02, -0.14, -0.30, -0.46, -0.62];
  for (let r = 0; r < bRingZ.length; r++) {
    const bz = bRingZ[r];
    const rowWidth = 0.44 - Math.abs(bz + 0.12) * 0.24;
    for (let s = 0; s < 8 && bIdx < microBristleCount; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const tier = Math.floor(s / 2); // 0=upper dorsal flank, 1=mid lateral rim, 2=lower epimeral edge, 3=near collar
      const angOff = tier * 0.34 + 0.28;
      const bx = side * (rowWidth * Math.sin(angOff + 0.45));
      const by = 0.64 + Math.cos(angOff) * 0.24 - tier * 0.05;
      mergeDummy.position.set(bx, by, bz + (tier % 2 === 0 ? 0.04 : -0.04));
      mergeDummy.rotation.set(-0.36 - tier * 0.08, side * 0.22, -side * (0.48 + tier * 0.24));
      const bScale = 0.72 + ((r * 3 + s) % 5) * 0.09;
      mergeDummy.scale.set(bScale, bScale * (1.05 - tier * 0.08), bScale);
      mergeDummy.updateMatrix();
      microBristleMesh.setMatrixAt(bIdx++, mergeDummy.matrix);
    }
  }
  microBristleMesh.instanceMatrix.needsUpdate = true;
  microBristleMesh.computeBoundingSphere();
  bodyGroup.add(microBristleMesh);

  const sterniteGeo = prepareOrganicGeo(new THREE.SphereGeometry(0.27, 14, 10));
  const sterniteZ = [0.26, -0.06, -0.38, -0.65];
  for (let idx = 0; idx < sterniteZ.length; idx++) {
    const part = toGeoMergePart(sterniteGeo, false);
    const sc = idx === 3 ? 0.85 : 1.0;
    mergeDummy.position.set(0, 0.16, sterniteZ[idx]);
    mergeDummy.rotation.set(0, 0, 0);
    mergeDummy.scale.set(1.16 * sc, 0.32, 0.76 * sc);
    mergeDummy.updateMatrix();
    part.applyMatrix4(mergeDummy.matrix);
    staticFoldParts.push(part);
  }
  sterniteGeo.dispose();

  const mergedStaticFold = new THREE.Mesh(mergeNormalizedParts(staticFoldParts), foldMat);
  mergedStaticFold.castShadow = true;
  mergedStaticFold.receiveShadow = true;
  mergedStaticFold.matrixAutoUpdate = false;
  mergedStaticFold.updateMatrix();
  bodyGroup.add(mergedStaticFold);

  // 1D) Articulated Cervical Neck & Head Group (Neck collar, Cephalic shield, palps, turning head look, eyelids, proboscis & cirri)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.5, 0.52);
  bodyGroup.add(neckPivot);

  const neckCollar = new THREE.Mesh(
    prepareOrganicGeo(new THREE.TorusGeometry(0.37, 0.052, 10, 26)),
    foldMat
  );
  neckCollar.position.set(0, 0.0, 0.02);
  neckCollar.scale.set(1.02, 0.84, 0.9);
  neckPivot.add(neckCollar);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.0, 0.04);
  neckPivot.add(headGroup);

  const headShieldGeo = sculptTergitePlateGeometry(0.46, 0.26, 0.30);
  const headShield = new THREE.Mesh(headShieldGeo, carapaceMat);
  headShield.position.set(0, 0.12, 0.03);
  headShield.rotation.x = 0.18;
  headShield.castShadow = true;
  headShield.receiveShadow = true;
  headGroup.add(headShield);

  const headLip = new THREE.Mesh(shieldLipGeo, foldMat);
  headLip.rotation.set(Math.PI / 2 + 0.18, 0, 0);
  headLip.scale.set(0.465, 0.303, 0.58);
  headLip.position.set(0, 0.10, 0.03);
  headGroup.add(headLip);

  const proboscisGroup = new THREE.Group();
  proboscisGroup.position.set(0, -0.07, 0.32);
  headGroup.add(proboscisGroup);

  const snoutProfile = [
    new THREE.Vector2(0.19, 0.0),
    new THREE.Vector2(0.17, 0.05),
    new THREE.Vector2(0.145, 0.095),
    new THREE.Vector2(0.155, 0.135),
    new THREE.Vector2(0.125, 0.185),
    new THREE.Vector2(0.135, 0.215),
    new THREE.Vector2(0.092, 0.255),
    new THREE.Vector2(0.058, 0.265),
  ];
  const snoutGeo = prepareOrganicGeo(new THREE.LatheGeometry(snoutProfile, 26));
  snoutGeo.rotateX(Math.PI / 2);
  const snout = new THREE.Mesh(snoutGeo, foldMat);
  snout.castShadow = true;
  snout.receiveShadow = true;
  proboscisGroup.add(snout);

  const lipGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.092, 0.022, 12, 24));
  const lip = new THREE.Mesh(lipGeo, clawMat);
  lip.position.set(0, 0, 0.244);
  lip.castShadow = true;
  lip.receiveShadow = true;
  proboscisGroup.add(lip);

  // Articulated upper & lower buccal lips for realistic speech & feeding animation
  const lipArcGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.088, 0.022, 10, 18, Math.PI));
  const upperLipPivot = new THREE.Group();
  upperLipPivot.position.set(0, 0.015, 0.252);
  const upperLipMesh = new THREE.Mesh(lipArcGeo, clawTipMat);
  upperLipMesh.castShadow = true;
  upperLipPivot.add(upperLipMesh);
  proboscisGroup.add(upperLipPivot);

  const lowerLipPivot = new THREE.Group();
  lowerLipPivot.position.set(0, -0.015, 0.252);
  const lowerLipMesh = new THREE.Mesh(lipArcGeo, clawTipMat);
  lowerLipMesh.rotation.z = Math.PI;
  lowerLipMesh.castShadow = true;
  lowerLipPivot.add(lowerLipMesh);
  proboscisGroup.add(lowerLipPivot);

  const pharynxCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e130c, roughness: 0.65 })
  );
  pharynxCore.position.set(0, 0, 0.21);
  proboscisGroup.add(pharynxCore);

  const styletGeo = new THREE.ConeGeometry(0.016, 0.115, 7);
  styletGeo.rotateX(Math.PI / 2);
  const styletMeshes: THREE.Mesh[] = [];
  const styletOffsets = [-0.028, 0.028];
  for (let i = 0; i < styletOffsets.length; i++) {
    const sx = styletOffsets[i];
    const st = new THREE.Mesh(styletGeo, mats.brushedMetalMat);
    st.position.set(sx, 0, 0.255);
    st.rotation.y = sx < 0 ? 0.12 : -0.12;
    st.castShadow = true;
    proboscisGroup.add(st);
    styletMeshes.push(st);
  }

  const styletCollar = new THREE.Mesh(
    prepareOrganicGeo(new THREE.TorusGeometry(0.056, 0.015, 8, 18)),
    clawTipMat
  );
  styletCollar.position.set(0, 0, 0.235);
  styletCollar.castShadow = true;
  proboscisGroup.add(styletCollar);

  const papillaGeo = new THREE.SphereGeometry(0.020, 10, 8);
  const papillaPivots: { pivot: THREE.Group; ang: number }[] = [];
  for (let p = 0; p < 8; p++) {
    const ang = (p / 8) * Math.PI * 2;
    const papPivot = new THREE.Group();
    papPivot.position.set(Math.cos(ang) * 0.072, Math.sin(ang) * 0.072, 0.244);
    papPivot.rotation.z = ang;
    const pap = new THREE.Mesh(papillaGeo, skinMat);
    pap.scale.set(1.02, 0.92, 1.32);
    pap.position.set(0.016, 0, 0.014);
    pap.castShadow = true;
    papPivot.add(pap);
    proboscisGroup.add(papPivot);
    papillaPivots.push({ pivot: papPivot, ang });
  }

  // Articulated labial sensory palps flanking proboscis for micro-manipulation & sensing
  const palpPivots: { pivot: THREE.Group; side: -1 | 1 }[] = [];
  const palpCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.055, -0.018, 0.075),
    new THREE.Vector3(0.032, 0.014, 0.145),
  ]);
  const palpGeo = prepareOrganicGeo(new THREE.TubeGeometry(palpCurve, 8, 0.013, 6, false));
  const palpTipGeo = new THREE.SphereGeometry(0.017, 7, 6);
  for (let side = -1; side <= 1; side += 2) {
    const pPivot = new THREE.Group();
    pPivot.position.set(side * 0.15, -0.09, 0.34);
    const palpMesh = new THREE.Mesh(palpGeo, skinMat);
    if (side < 0) palpMesh.scale.x = -1;
    const palpTip = new THREE.Mesh(palpTipGeo, clawTipMat);
    palpTip.position.set(side * 0.032, 0.014, 0.145);
    pPivot.add(palpMesh, palpTip);
    headGroup.add(pPivot);
    palpPivots.push({ pivot: pPivot, side: side as -1 | 1 });
  }

  // Paired cephalic sensory cirri + clavae feelers
  const cirri: THREE.Mesh[] = [];
  const cirrusCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.075, 0.045, 0.055),
    new THREE.Vector3(0.155, 0.105, 0.02),
    new THREE.Vector3(0.195, 0.135, -0.02),
  ]);
  const cirrusGeo = prepareOrganicGeo(new THREE.TubeGeometry(cirrusCurve, 10, 0.015, 6, false));
  const clavaGeo = new THREE.SphereGeometry(0.022, 8, 8);
  for (let side = -1; side <= 1; side += 2) {
    const cirrus = new THREE.Mesh(cirrusGeo, skinMat);
    cirrus.position.set(side * 0.34, -0.01, 0.23);
    if (side < 0) cirrus.scale.x = -1;
    cirrus.castShadow = true;
    const clava = new THREE.Mesh(clavaGeo, clawTipMat);
    clava.position.set(0.195, 0.135, -0.02);
    cirrus.add(clava);
    headGroup.add(cirrus);
    cirri.push(cirrus);
  }

  // Caudal counterweight clasper shield for aquatic balance & agile leaps (sculpted keel plate + beveled lip + clasp lobes)
  const caudalPivot = new THREE.Group();
  caudalPivot.position.set(0, 0.43, -0.86);
  const caudalShieldGeo = sculptTergitePlateGeometry(0.25, 0.145, 0.21, 24, 16);
  const caudalShield = new THREE.Mesh(caudalShieldGeo, carapaceMat);
  caudalShield.rotation.x = -0.24;
  caudalShield.castShadow = true;
  caudalShield.receiveShadow = true;
  caudalPivot.add(caudalShield);

  const caudalLip = new THREE.Mesh(shieldLipGeo, foldMat);
  caudalLip.rotation.set(Math.PI / 2 - 0.24, 0, 0);
  caudalLip.scale.set(0.255, 0.214, 0.56);
  caudalLip.position.set(0, -0.014, 0);
  caudalLip.castShadow = true;
  caudalPivot.add(caudalLip);

  const caudalCrest = new THREE.Mesh(carinaStudGeo, clawTipMat);
  caudalCrest.scale.set(0.62, 0.52, 1.38);
  caudalCrest.position.set(0, 0.148, -0.02);
  caudalCrest.castShadow = true;
  caudalPivot.add(caudalCrest);

  const claspCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0.04),
    new THREE.Vector3(0.055, -0.025, -0.045),
    new THREE.Vector3(0.032, -0.068, -0.145),
  ]);
  const claspGeo = prepareOrganicGeo(new THREE.TubeGeometry(claspCurve, 8, 0.024, 7, false));
  for (let side = -1; side <= 1; side += 2) {
    const clasp = new THREE.Mesh(claspGeo, clawTipMat);
    clasp.position.set(side * 0.115, -0.015, -0.06);
    if (side < 0) clasp.scale.x = -1;
    clasp.castShadow = true;
    caudalPivot.add(clasp);
  }
  bodyGroup.add(caudalPivot);

  // 1E) Recessed Cinematic Ocelli Eyes + Gaze Tracking Pivots + Articulated Brows & Cheeks
  const eyeSocketRimGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.122, 0.028, 12, 24));
  const eyeCorneaGeo = new THREE.SphereGeometry(0.116, 20, 16);
  const eyelidGeo = new THREE.SphereGeometry(0.123, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46);
  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x0a1014),
    roughness: 0.02,
    metalness: 0.03,
    ior: 1.54,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });
  const irisGeo = new THREE.CircleGeometry(0.068, 20);
  const irisLimbalGeo = new THREE.RingGeometry(0.062, 0.072, 20);
  const irisMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    map: mats.eyeIrisTex,
    emissive: new THREE.Color(0x164e63),
    emissiveIntensity: 0.28,
    roughness: 0.16,
  });
  const glintGeo = new THREE.SphereGeometry(0.030, 10, 8);
  const glintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.95,
    roughness: 0.12,
  });
  const browRidgeGeo = prepareOrganicGeo(new THREE.CapsuleGeometry(0.032, 0.14, 6, 10));
  const cheekLobeGeo = prepareOrganicGeo(new THREE.SphereGeometry(0.125, 12, 10));
  const tearMeniscusGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.118, 0.011, 8, 22, Math.PI));
  const corneaLensDomeGeo = new THREE.SphereGeometry(0.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
  corneaLensDomeGeo.rotateX(Math.PI / 2);
  const corneaLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef9ff,
    roughness: 0.01,
    metalness: 0.0,
    ior: 1.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    transmission: mats.isSoftwareGl ? 0 : 0.74,
    thickness: 0.16,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const eyelids: THREE.Mesh[] = [];
  const browPivots: { mesh: THREE.Mesh; side: -1 | 1; baseY: number }[] = [];
  const cheekMeshes: THREE.Mesh[] = [];
  const eyeGazePivots: THREE.Group[] = [];

  const pupilGeo = new THREE.CircleGeometry(0.032, 16);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x03070b });
  const pupilMeshes: THREE.Mesh[] = [];

  const buildEye = (side: -1 | 1) => {
    const socket = new THREE.Mesh(eyeSocketRimGeo, foldMat);
    socket.position.set(side * 0.225, 0.135, 0.282);
    socket.rotation.set(-0.22, side * 0.35, 0);
    socket.castShadow = true;
    headGroup.add(socket);

    const meniscus = new THREE.Mesh(tearMeniscusGeo, cuticleDewMat);
    meniscus.position.set(side * 0.225, 0.122, 0.292);
    meniscus.rotation.set(-0.22, side * 0.35, Math.PI);
    headGroup.add(meniscus);

    const brow = new THREE.Mesh(browRidgeGeo, carapaceMat);
    brow.position.set(side * 0.23, 0.255, 0.26);
    brow.rotation.set(0.18, side * 0.28, Math.PI / 2 - side * 0.22);
    brow.castShadow = true;
    headGroup.add(brow);
    browPivots.push({ mesh: brow, side, baseY: 0.255 });

    const cheek = new THREE.Mesh(cheekLobeGeo, skinMat);
    cheek.position.set(side * 0.285, -0.02, 0.23);
    cheek.scale.set(0.88, 0.72, 1.05);
    cheek.castShadow = true;
    headGroup.add(cheek);
    cheekMeshes.push(cheek);

    const gazePivot = new THREE.Group();
    gazePivot.position.set(side * 0.23, 0.135, 0.298);
    headGroup.add(gazePivot);
    eyeGazePivots.push(gazePivot);

    const eye = new THREE.Mesh(eyeCorneaGeo, eyeMat);
    eye.castShadow = true;

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(side * 0.012, 0.008, 0.09);
    eye.add(iris);

    const irisLimbal = new THREE.Mesh(irisLimbalGeo, pupilMat);
    irisLimbal.position.set(side * 0.012, 0.008, 0.092);
    eye.add(irisLimbal);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(side * 0.012, 0.008, 0.094);
    eye.add(pupil);
    pupilMeshes.push(pupil);

    const corneaLens = new THREE.Mesh(corneaLensDomeGeo, corneaLensMat);
    corneaLens.position.set(side * 0.008, 0.004, 0.016);
    eye.add(corneaLens);

    const glintMain = new THREE.Mesh(glintGeo, glintMat);
    glintMain.position.set(-0.034, 0.044, 0.098);
    eye.add(glintMain);

    const glintSub = new THREE.Mesh(glintGeo, glintMat);
    glintSub.scale.setScalar(0.45);
    glintSub.position.set(0.032, -0.028, 0.10);
    eye.add(glintSub);

    const lid = new THREE.Mesh(eyelidGeo, skinMat);
    lid.position.set(side * 0.23, 0.135, 0.298);
    lid.rotation.x = -1.18;
    headGroup.add(lid);
    eyelids.push(lid);

    gazePivot.add(eye);
    return eye;
  };

  const eyeLeft = buildEye(-1);
  const eyeRight = buildEye(1);

  // 1F) 8 Hierarchical Multi-Joint Articulated Legs (Hip -> Femur -> Knee/Tibia -> Ankle/Foot -> 4 Articulated Claw-Digits)
  // (Index 2 = 3rd left leg detaches in Ch4 & regenerates in Ch5!)
  const legs: THREE.Group[] = [];
  interface LegJointRefs {
    side: -1 | 1;
    isRear: boolean;
    hipPivot: THREE.Group;
    femurPivot: THREE.Group;
    tibiaPivot: THREE.Group;
    footPivot: THREE.Group;
    clawPivots: { grp: THREE.Group; distalGrp: THREE.Group; fanSign: number; baseYaw: number }[];
    slashRibbon?: THREE.Mesh;
  }
  const legJoints: LegJointRefs[] = [];

  const coxaCuffGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.135, 0.042, 10, 18));
  const thighGuardGeo = prepareOrganicGeo(new THREE.SphereGeometry(0.115, 12, 8, 0, Math.PI));
  const femurGeo = prepareOrganicGeo(new THREE.CapsuleGeometry(0.118, 0.13, 10, 14));
  const kneeRingGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.10, 0.026, 8, 16));
  const tibiaGeo = prepareOrganicGeo(new THREE.CapsuleGeometry(0.088, 0.13, 10, 14));
  const footPadGeo = prepareOrganicGeo(new THREE.SphereGeometry(0.096, 14, 10));
  const tendonBridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.01, -0.01),
    new THREE.Vector3(0.048, -0.062, 0.0),
    new THREE.Vector3(0.068, -0.105, 0.012),
  ]);
  const tendonBridgeGeo = prepareOrganicGeo(new THREE.TubeGeometry(tendonBridgeCurve, 8, 0.022, 6, false));
  const tarsalShieldGeo = prepareOrganicGeo(new THREE.SphereGeometry(0.084, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.5));

  const clawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.024, 0.038),
    new THREE.Vector3(0, -0.056, 0.068),
  ]);
  const curvedClawGeo = prepareOrganicGeo(new THREE.TubeGeometry(clawCurve, 7, 0.017, 7, false));
  const distalKnuckleGeo = new THREE.SphereGeometry(0.016, 7, 6);
  const clawTipGeo = prepareOrganicGeo(new THREE.ConeGeometry(0.016, 0.058, 7));
  const clawCollarGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.022, 0.008, 6, 12));
  const secondarySpurGeo = prepareOrganicGeo(new THREE.ConeGeometry(0.011, 0.042, 6));
  const slashRibbonGeo = new THREE.TorusGeometry(0.46, 0.036, 8, 20, Math.PI * 0.92);
  const slashRibbonMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const legCoords: { x: number; z: number; side: -1 | 1 }[] = [
    { x: -0.47, z: 0.44, side: -1 },
    { x: 0.47, z: 0.44, side: 1 },
    { x: -0.54, z: 0.04, side: -1 }, // Index 2 -> 3rd leg!
    { x: 0.54, z: 0.04, side: 1 },
    { x: -0.51, z: -0.35, side: -1 },
    { x: 0.51, z: -0.35, side: 1 },
    { x: -0.36, z: -0.80, side: -1 },
    { x: 0.36, z: -0.80, side: 1 },
  ];

  for (let idx = 0; idx < legCoords.length; idx++) {
    const lc = legCoords[idx];
    const isRear = idx >= 6;
    const legPivot = new THREE.Group();
    legPivot.position.set(lc.x, 0.32, lc.z);

    const cuff = new THREE.Mesh(coxaCuffGeo, foldMat);
    cuff.rotation.set(Math.PI * 0.42, 0, lc.side * 0.35);
    cuff.position.set(lc.side * 0.02, -0.015, 0);
    cuff.castShadow = true;
    cuff.receiveShadow = true;
    legPivot.add(cuff);

    const femurPivot = new THREE.Group();
    femurPivot.position.set(lc.side * 0.04, -0.03, 0);
    legPivot.add(femurPivot);

    const thighGuard = new THREE.Mesh(thighGuardGeo, carapaceMat);
    thighGuard.position.set(lc.side * 0.04, -0.02, 0);
    thighGuard.rotation.set(0, lc.side > 0 ? Math.PI / 2 : -Math.PI / 2, lc.side * -0.42);
    thighGuard.scale.set(0.95, 0.65, 1.05);
    thighGuard.castShadow = true;
    femurPivot.add(thighGuard);

    const femur = new THREE.Mesh(femurGeo, skinMat);
    femur.rotation.z = lc.side * 0.48;
    femur.rotation.x = isRear ? -0.26 : 0.08;
    femur.position.set(lc.side * 0.035, -0.055, 0);
    femur.castShadow = true;
    femur.receiveShadow = true;
    femurPivot.add(femur);

    const tendon = new THREE.Mesh(tendonBridgeGeo, foldMat);
    if (lc.side < 0) tendon.scale.x = -1;
    tendon.castShadow = true;
    femurPivot.add(tendon);

    const tibiaPivot = new THREE.Group();
    tibiaPivot.position.set(lc.side * 0.07, -0.105, isRear ? -0.01 : 0.01);
    femurPivot.add(tibiaPivot);

    const knee = new THREE.Mesh(kneeRingGeo, foldMat);
    knee.rotation.set(Math.PI * 0.46, 0, lc.side * 0.3);
    knee.castShadow = true;
    tibiaPivot.add(knee);

    const tibia = new THREE.Mesh(tibiaGeo, carapaceMat);
    tibia.rotation.z = lc.side * 0.24;
    tibia.rotation.x = isRear ? -0.18 : 0.05;
    tibia.position.set(lc.side * 0.02, -0.04, isRear ? -0.01 : 0.01);
    tibia.castShadow = true;
    tibia.receiveShadow = true;
    tibiaPivot.add(tibia);

    const footPivot = new THREE.Group();
    footPivot.position.set(lc.side * 0.045, -0.105, isRear ? -0.025 : 0.025);
    tibiaPivot.add(footPivot);

    const foot = new THREE.Mesh(footPadGeo, foldMat);
    foot.scale.set(1.06, 0.68, 1.18);
    foot.castShadow = true;
    foot.receiveShadow = true;
    footPivot.add(foot);

    const tarsalShield = new THREE.Mesh(tarsalShieldGeo, carapaceMat);
    tarsalShield.position.set(0, 0.026, isRear ? -0.01 : 0.015);
    tarsalShield.scale.set(1.12, 0.68, 1.18);
    tarsalShield.castShadow = true;
    footPivot.add(tarsalShield);

    let slashRibbon: THREE.Mesh | undefined;
    if (idx < 2) {
      slashRibbon = new THREE.Mesh(slashRibbonGeo, slashRibbonMat);
      slashRibbon.position.set(0, -0.04, 0.08);
      slashRibbon.rotation.set(Math.PI * 0.35, lc.side * 0.4, 0);
      slashRibbon.visible = false;
      footPivot.add(slashRibbon);
    }

    const clawPivots: { grp: THREE.Group; distalGrp: THREE.Group; fanSign: number; baseYaw: number }[] = [];
    const clawOffsets = [-1.5, -0.5, 0.5, 1.5];
    for (let c = 0; c < clawOffsets.length; c++) {
      const cOff = clawOffsets[c];
      const clawGrp = new THREE.Group();
      const baseYaw = cOff * 0.24 + (isRear ? Math.PI : 0);
      clawGrp.position.set(cOff * 0.035, -0.005, isRear ? 0.005 : 0.012);
      clawGrp.rotation.y = baseYaw;

      const collar = new THREE.Mesh(clawCollarGeo, foldMat);
      collar.rotation.x = Math.PI / 2;
      clawGrp.add(collar);

      const shaft = new THREE.Mesh(curvedClawGeo, clawMat);
      clawGrp.add(shaft);

      const spur = new THREE.Mesh(secondarySpurGeo, clawTipMat);
      spur.position.set(0, -0.022, 0.046);
      spur.rotation.x = Math.PI * 0.38;
      clawGrp.add(spur);

      // Articulated 2nd-phalanx distal finger-claw joint
      const distalGrp = new THREE.Group();
      distalGrp.position.set(0, -0.056, 0.068);
      const knuckle = new THREE.Mesh(distalKnuckleGeo, foldMat);
      const tip = new THREE.Mesh(clawTipGeo, clawTipMat);
      tip.position.set(0, -0.028, 0.022);
      tip.rotation.x = Math.PI * 0.72;
      distalGrp.add(knuckle, tip);
      clawGrp.add(distalGrp);

      footPivot.add(clawGrp);
      clawPivots.push({ grp: clawGrp, distalGrp, fanSign: cOff / 1.5, baseYaw });
    }

    bodyGroup.add(legPivot);
    legs.push(legPivot);
    legJoints.push({
      side: lc.side,
      isRear,
      hipPivot: legPivot,
      femurPivot,
      tibiaPivot,
      footPivot,
      clawPivots,
      slashRibbon,
    });
  }

  // 1G) Sculpted Dorsal Patterns (Snail Umo cosmetics + 6/6 Relic Master Mother-of-Pearl)
  const patternGroup = new THREE.Group();
  bodyGroup.add(patternGroup);
  const patternDotGeo = new THREE.SphereGeometry(0.085, 14, 10);
  let activePattern: DorsalPattern | null = null;
  let activePatternGeo: THREE.BufferGeometry | null = null;

  const setPattern = (pattern: DorsalPattern) => {
    if (pattern === activePattern) return;
    activePattern = pattern;

    const disposedMats = new Set<THREE.Material>();
    while (patternGroup.children.length > 0) {
      const child = patternGroup.children.pop()!;
      if (child instanceof THREE.Mesh) {
        if (Array.isArray(child.material)) {
          for (let i = 0; i < child.material.length; i++) {
            const m = child.material[i];
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        } else if (child.material && !disposedMats.has(child.material)) {
          disposedMats.add(child.material);
          child.material.dispose();
        }
      }
    }
    if (activePatternGeo) {
      activePatternGeo.dispose();
      activePatternGeo = null;
    }
    if (pattern === 'none') return;

    let pMat: THREE.MeshPhysicalMaterial;
    if (pattern === 'mother_of_pearl') {
      pMat = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        emissive: 0x0e7490,
        emissiveIntensity: 0.32,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        iridescence: 1.0,
        iridescenceIOR: 1.44,
        iridescenceThicknessMinimum: 180,
        iridescenceThicknessMaximum: 560,
        normalMap: mats.cuticleNormal,
        normalScale: MOTHER_OF_PEARL_NORMAL_SCALE,
      });
    } else {
      const spec = DORSAL_PATTERN_SPECS[pattern];
      pMat = new THREE.MeshPhysicalMaterial({
        color: spec.color,
        emissive: spec.emissive,
        emissiveIntensity: spec.emissiveIntensity,
        roughness: spec.roughness,
        clearcoat: spec.clearcoat,
        normalMap: mats.cuticleNormal,
        normalScale: PATTERN_NORMAL_SCALE,
      });
    }

    const isBandPattern =
      pattern === 'moss_stripes' ||
      pattern === 'mother_of_pearl' ||
      pattern === 'chaotic_era' ||
      pattern === 'solar_astrolabe';
    const positions = isBandPattern ? BAND_PATTERN_POSITIONS : SPOT_PATTERN_POSITIONS;
    const sx =
      pattern === 'moss_stripes'
        ? 2.8
        : pattern === 'mother_of_pearl' || pattern === 'solar_astrolabe'
          ? 3.2
          : 1.05;
    const sz = pattern === 'mother_of_pearl' || pattern === 'solar_astrolabe' ? 1.45 : 0.85;
    const dotParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < positions.length; i++) {
      const [x, y, z] = positions[i];
      const part = toGeoMergePart(patternDotGeo, false);
      part.scale(sx, 0.34, sz);
      part.translate(x, y, z);
      dotParts.push(part);
    }
    activePatternGeo = mergeNormalizedParts(dotParts);
    const mergedPatternMesh = new THREE.Mesh(activePatternGeo, pMat);
    mergedPatternMesh.castShadow = true;
    mergedPatternMesh.receiveShadow = true;
    patternGroup.add(mergedPatternMesh);
  };

  // 1H) Woven Moss-Silk Verlet Cape draped smoothly from anterior tergite collar
  const capeObj = createMossSilkCapeMesh(mats);
  bodyGroup.add(capeObj.mesh);

  // --- 2. SCULPTED FLUTED TUN ANABIOSIS BARREL FORM ---
  const tunGroup = new THREE.Group();
  tunGroup.visible = false;
  root.add(tunGroup);

  const tunMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xdcb16a),
    map: mats.cuticleAlbedo,
    emissive: new THREE.Color(0x92400e),
    emissiveIntensity: 0.28,
    roughness: 0.38,
    roughnessMap: mats.cuticleRoughness,
    metalness: 0.08,
    clearcoat: 0.84,
    clearcoatRoughness: 0.14,
    clearcoatNormalMap: mats.cuticleNormal,
    iridescence: 0.46,
    iridescenceIOR: 1.4,
    sheen: 0.82,
    sheenColor: new THREE.Color(0xfde68a),
    normalMap: mats.cuticleNormal,
    normalScale: new THREE.Vector2(0.88, 0.88),
    bumpMap: mats.cuticleBump,
    bumpScale: 0.06,
  });
  mats.applyBioRimShader(tunMat, 'tikhon-tun', 0xfcd34d, 0.3);

  const tunProfile = [
    new THREE.Vector2(0.001, -0.64),
    new THREE.Vector2(0.26, -0.58),
    new THREE.Vector2(0.49, -0.37),
    new THREE.Vector2(0.45, -0.22),
    new THREE.Vector2(0.57, -0.05),
    new THREE.Vector2(0.57, 0.08),
    new THREE.Vector2(0.45, 0.24),
    new THREE.Vector2(0.49, 0.39),
    new THREE.Vector2(0.26, 0.58),
    new THREE.Vector2(0.001, 0.64),
  ];
  const tunCoreGeo = new THREE.LatheGeometry(tunProfile, 40);
  tunCoreGeo.rotateX(Math.PI / 2);
  const tunPos = tunCoreGeo.attributes.position;
  for (let i = 0; i < tunPos.count; i++) {
    const x = tunPos.getX(i);
    const y = tunPos.getY(i);
    const z = tunPos.getZ(i);
    const ang = Math.atan2(y, x);
    const flute = 1 + Math.cos(ang * 8) * 0.054 * (1 - Math.min(1, Math.abs(z) / 0.65));
    tunPos.setXYZ(i, x * flute, y * flute, z);
  }
  prepareOrganicGeo(tunCoreGeo);
  const barrelCore = new THREE.Mesh(tunCoreGeo, tunMat);
  barrelCore.scale.set(0.96, 0.86, 1.0);
  barrelCore.position.y = 0.48;
  barrelCore.castShadow = true;
  barrelCore.receiveShadow = true;
  tunGroup.add(barrelCore);

  const tunRingGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.48, 0.048, 10, 28));
  const tunGoldSeamGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.515, 0.015, 8, 28));
  const tunEmberMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.15,
    roughness: 0.16,
  });
  const tunRingZ = [-0.24, 0.02, 0.25];
  for (let i = 0; i < tunRingZ.length; i++) {
    const z = tunRingZ[i];
    const r = new THREE.Mesh(tunRingGeo, foldMat);
    r.position.set(0, 0.48, z);
    r.scale.set(1.0, 0.9, 1.0);
    r.castShadow = true;
    r.receiveShadow = true;
    const seam = new THREE.Mesh(tunGoldSeamGeo, mats.brushedMetalMat);
    seam.position.set(0, 0.48, z);
    seam.scale.set(0.98, 0.88, 1.0);
    tunGroup.add(r, seam);
  }

  // Sculpted dorsal chitin crest studs along barrel spine
  const tunSpineStudGeo = prepareOrganicGeo(new THREE.OctahedronGeometry(0.052, 0));
  const tunStudZ = [-0.32, -0.08, 0.14, 0.34];
  for (let sIdx = 0; sIdx < tunStudZ.length; sIdx++) {
    const sz = tunStudZ[sIdx];
    const stud = new THREE.Mesh(tunSpineStudGeo, clawTipMat);
    stud.scale.set(0.75, 0.55, 1.45);
    stud.position.set(0, sIdx === 0 || sIdx === 3 ? 0.91 : 0.965, sz);
    tunGroup.add(stud);
  }

  // Anterior & posterior rosette sphincter puckers + glowing cryptobiosis anabiosis seals
  const sealGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.135, 0.032, 8, 18));
  const sealEmberGeo = new THREE.SphereGeometry(0.072, 10, 8);
  const sealZ = [-0.60, 0.60];
  for (let i = 0; i < sealZ.length; i++) {
    const sz = sealZ[i];
    const seal = new THREE.Mesh(sealGeo, foldMat);
    seal.position.set(0, 0.48, sz);
    const ember = new THREE.Mesh(sealEmberGeo, tunEmberMat);
    ember.position.set(0, 0.48, sz * 1.01);
    ember.scale.set(1, 1, 0.45);
    tunGroup.add(seal, ember);
  }

  const tunBuds: THREE.Mesh[] = [];
  const tunBudGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const tunLatchGeo = prepareOrganicGeo(new THREE.CylinderGeometry(0.028, 0.036, 0.04, 6));
  const tunBudCoords: readonly (readonly [number, number, number])[] = [
    [-0.34, 0.22, 0.28],
    [0.34, 0.22, 0.28],
    [-0.38, 0.22, 0.04],
    [0.38, 0.22, 0.04],
    [-0.34, 0.22, -0.22],
    [0.34, 0.22, -0.22],
    [-0.22, 0.22, -0.44],
    [0.22, 0.22, -0.44],
  ];
  for (let i = 0; i < tunBudCoords.length; i++) {
    const [bx, by, bz] = tunBudCoords[i];
    const bud = new THREE.Mesh(tunBudGeo, clawMat);
    bud.position.set(bx, by, bz);
    bud.castShadow = true;
    const latch = new THREE.Mesh(tunLatchGeo, mats.brushedMetalMat);
    latch.position.set(bx * 0.96, by + 0.045, bz);
    tunGroup.add(bud, latch);
    tunBuds.push(bud);
  }

  // --- 3. BUBBLE THE ROTIFER (NG+ Playable Character, 6-fluted crystal lorica + internal trophi + hubcap corona wheels) ---
  const bubbleGroup = new THREE.Group();
  bubbleGroup.visible = false;
  root.add(bubbleGroup);

  const rotiferMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x7be0d6),
    emissive: new THREE.Color(0x134e4a),
    emissiveIntensity: 0.28,
    roughness: 0.1,
    roughnessMap: mats.cuticleRoughness,
    clearcoat: 0.98,
    clearcoatRoughness: 0.05,
    ior: 1.36,
    iridescence: 0.45,
    iridescenceIOR: 1.38,
    transmission: mats.isSoftwareGl ? 0 : 0.48,
    thickness: 0.78,
    attenuationColor: new THREE.Color(0x2dd4bf),
    transparent: true,
    opacity: 0.9,
  });
  mats.applyBioRimShader(rotiferMat, 'tikhon-bubble', 0x67e8f9, 0.34);

  const rotProfile = [
    new THREE.Vector2(0.001, -0.68),
    new THREE.Vector2(0.11, -0.45),
    new THREE.Vector2(0.32, -0.15),
    new THREE.Vector2(0.39, 0.18),
    new THREE.Vector2(0.35, 0.48),
    new THREE.Vector2(0.24, 0.62),
    new THREE.Vector2(0.001, 0.66),
  ];
  const rotGeo = new THREE.LatheGeometry(rotProfile, 30);
  rotGeo.rotateX(Math.PI / 2);
  const rPos = rotGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const y = rPos.getY(i);
    const z = rPos.getZ(i);
    const ang = Math.atan2(y, x);
    const flute = 1 + Math.cos(ang * 6) * 0.055 * (1 - Math.min(1, Math.abs(z) / 0.68));
    rPos.setXYZ(i, x * flute, y * flute, z);
  }
  prepareOrganicGeo(rotGeo);
  const rotBody = new THREE.Mesh(rotGeo, rotiferMat);
  rotBody.position.y = 0.52;
  rotBody.castShadow = true;
  rotBody.receiveShadow = true;
  bubbleGroup.add(rotBody);

  // Beveled trochal collar cuff framing anterior rim of Bubble's crystal lorica
  const rotCollar = new THREE.Mesh(
    prepareOrganicGeo(new THREE.TorusGeometry(0.30, 0.036, 10, 24)),
    rotiferMat
  );
  rotCollar.position.set(0, 0.52, 0.54);
  bubbleGroup.add(rotCollar);

  const mastaxCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 14, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.72,
      roughness: 0.24,
    })
  );
  mastaxCore.position.set(0, 0.52, 0.15);
  const mastaxHalo = new THREE.Mesh(
    prepareOrganicGeo(new THREE.TorusGeometry(0.21, 0.018, 6, 18)),
    tunEmberMat
  );
  mastaxHalo.rotation.x = Math.PI * 0.35;
  mastaxCore.add(mastaxHalo);
  bubbleGroup.add(mastaxCore);

  const ciliaMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.65,
    roughness: 0.22,
  });
  const bubbleWheelGeos = {
    ringGeo: prepareOrganicGeo(new THREE.TorusGeometry(0.18, 0.18 * 0.2, 8, 22)),
    bladeGeo: new THREE.BoxGeometry(0.18 * 0.16, 0.18 * 0.62, 0.18 * 0.06),
  };
  const wheelHubGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const ciliaLeft = buildCoronaWheel(0.18, ciliaMat, ciliaMat, 10, bubbleWheelGeos);
  ciliaLeft.add(new THREE.Mesh(wheelHubGeo, mats.brushedMetalMat));
  ciliaLeft.position.set(-0.2, 0.56, 0.66);
  ciliaLeft.castShadow = true;
  bubbleGroup.add(ciliaLeft);

  const ciliaRight = buildCoronaWheel(0.18, ciliaMat, ciliaMat, 10, bubbleWheelGeos);
  ciliaRight.add(new THREE.Mesh(wheelHubGeo, mats.brushedMetalMat));
  ciliaRight.position.set(0.2, 0.56, 0.66);
  ciliaRight.castShadow = true;
  bubbleGroup.add(ciliaRight);

  // Ruby eyespots + micro-lids on Bubble the Rotifer for vivid facial life
  const bubbleEyeGeo = new THREE.SphereGeometry(0.038, 10, 8);
  const bubbleLidGeo = new THREE.SphereGeometry(0.042, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.48);
  const bubbleEyeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    emissive: 0x9f1239,
    emissiveIntensity: 0.48,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const bubbleLids: THREE.Mesh[] = [];
  for (let side = -1; side <= 1; side += 2) {
    const ex = side * 0.11;
    const bEye = new THREE.Mesh(bubbleEyeGeo, bubbleEyeMat);
    bEye.position.set(ex, 0.64, 0.56);
    const bLid = new THREE.Mesh(bubbleLidGeo, rotiferMat);
    bLid.position.copy(bEye.position);
    bLid.rotation.x = -1.1;
    bubbleGroup.add(bEye, bLid);
    bubbleLids.push(bLid);
  }

  // Articulated caudal pedalium foot & twin forked toes
  const bubblePedalPivot = new THREE.Group();
  bubblePedalPivot.position.set(0, 0.40, -0.58);
  bubbleGroup.add(bubblePedalPivot);

  const pedalSegGeo = prepareOrganicGeo(new THREE.CylinderGeometry(0.065, 0.085, 0.28, 10));
  const pedalSeg = new THREE.Mesh(pedalSegGeo, rotiferMat);
  pedalSeg.rotation.x = Math.PI * 0.65;
  pedalSeg.position.set(0, -0.06, -0.10);
  bubblePedalPivot.add(pedalSeg);
  const toeGeo = new THREE.ConeGeometry(0.025, 0.14, 7);
  for (let side = -1; side <= 1; side += 2) {
    const tx = side * 0.045;
    const toe = new THREE.Mesh(toeGeo, ciliaMat);
    toe.position.set(tx, -0.24, -0.24);
    toe.rotation.x = -Math.PI * 0.72;
    bubblePedalPivot.add(toe);
  }

  // --- 4. HYDRO-JELLY CRYPTOBIOSIS AURA (Sculpted Membrane + Caustic Equator Ring + Counter-Orbiting Spores) ---
  const jellyGeo = new THREE.SphereGeometry(1.08, 28, 20);
  const jPos = jellyGeo.attributes.position;
  for (let i = 0; i < jPos.count; i++) {
    const x = jPos.getX(i);
    const y = jPos.getY(i);
    const z = jPos.getZ(i);
    const ang = Math.atan2(z, x);
    const ripple = 1 + Math.cos(ang * 6) * 0.035 + Math.sin(y * 5.0) * 0.028;
    jPos.setXYZ(i, x * ripple, y * (0.94 + ripple * 0.06), z * ripple);
  }
  prepareOrganicGeo(jellyGeo);

  const jellyShell = new THREE.Mesh(
    jellyGeo,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x5eead4),
      emissive: new THREE.Color(0x0f766e),
      emissiveIntensity: 0.48,
      roughness: 0.05,
      ior: 1.333,
      iridescence: 0.65,
      iridescenceIOR: 1.38,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  jellyShell.position.y = 0.55;
  jellyShell.visible = false;

  const jellyEquatorMat = new THREE.MeshBasicMaterial({
    color: 0x99f6e4,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const jellyEquatorRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.024, 8, 36),
    jellyEquatorMat
  );
  jellyEquatorRing.rotation.x = Math.PI / 2;
  jellyShell.add(jellyEquatorRing);

  const microBubbleGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const microBubbleMat = new THREE.MeshStandardMaterial({
    color: 0xccfbf1,
    emissive: 0x2dd4bf,
    emissiveIntensity: 0.95,
    transparent: true,
    opacity: 0.78,
  });
  const jellyMicroBubbles: THREE.Mesh[] = [];
  for (let b = 0; b < 6; b++) {
    const ang = (b / 6) * Math.PI * 2;
    const mb = new THREE.Mesh(microBubbleGeo, b % 2 === 0 ? microBubbleMat : tunEmberMat);
    mb.position.set(Math.cos(ang) * 0.94, (b % 2 === 0 ? 1 : -1) * 0.28, Math.sin(ang) * 0.94);
    jellyShell.add(mb);
    jellyMicroBubbles.push(mb);
  }
  root.add(jellyShell);

  const gaitScratch = createTikhonGaitPoseBuffer();
  const faceScratch = createTikhonFaceExpressionBuffer();
  const turnKinScratch = { bankRoll: 0, headYaw: 0, headPitch: 0 };
  const gaitParamsScratch: Parameters<typeof computeTikhonGaitAndPose>[0] = {
    time: 0,
    distanceTraveled: 0,
    speed: 0,
    velY: 0,
    isGrounded: true,
    justLandedIntensity: 0,
    isTun: false,
    isSwimming: false,
    isJelly: false,
    turnRate: 0,
    nearFood: false,
    nearInteractable: false,
    actionGesture: 'none',
    actionProgress: 0,
    glideHolding: false,
    comboStep: 0,
    legsCount: 8,
  };
  const faceParamsScratch: Parameters<typeof computeTikhonFaceExpression>[0] = {
    time: 0,
    speed: 0,
    turnRate: 0,
    isSpeaking: false,
    nearFood: false,
    nearInteractable: false,
    isLowMoisture: false,
    isGustWarning: false,
    isSwimming: false,
    isTun: false,
    actionGesture: 'none',
    actionProgress: 0,
  };
  const capeParamsScratch: Parameters<typeof stepVerletCape>[1] = {
    dt: 0.016,
    time: 0,
    speed: 0,
    turnRate: 0,
    velY: 0,
    isGrounded: true,
    wetness: 0.35,
    windX: 0,
    windZ: 0,
    flourishWeight: 0,
    sprayWeight: 0,
    glideWeight: 0,
    swimWeight: 0,
  };

  const updateVisualState: TikhonRig['updateVisualState'] = ({
    time,
    distanceTraveled,
    speed,
    isTun,
    isJelly,
    isBubble,
    legsCount,
    squashY,
    rollSpeed,
    turnRate = 0,
    nearFood = false,
    velY = 0,
    isGrounded = true,
    justLandedIntensity = 0,
    isSpeaking = false,
    isLowMoisture = false,
    isGustWarning = false,
    nearInteractable = false,
    isSwimming = false,
    actionGesture = 'none',
    actionProgress = 0,
    wetness = 0.35,
    windX = 0,
    windZ = 0,
    dt = 0.016,
    glideHolding = false,
    comboStep = 0,
  }) => {
    bodyGroup.visible = !isTun && !isBubble;
    tunGroup.visible = isTun;
    bubbleGroup.visible = !isTun && isBubble;
    jellyShell.visible = isJelly;
    capeObj.mesh.visible = !isTun && !isBubble;

    // Live wetness cuticle luster + tactile flourish/spray emissive flash
    skinMat.clearcoat = 0.38 + wetness * 0.56;
    skinMat.roughness = 0.56 - wetness * 0.28;
    const actionFlash =
      actionGesture === 'flourish'
        ? Math.sin(actionProgress * Math.PI) * 0.16
        : actionGesture === 'spray'
          ? Math.sin(actionProgress * Math.PI) * 0.12
          : 0;
    skinMat.emissiveIntensity = 0.15 + actionFlash;
    carapaceMat.emissiveIntensity = 0.13 + actionFlash * 1.15;
    carapaceMat.clearcoat = 0.72 + wetness * 0.28;

    if (squashY === 1) {
      root.scale.set(1, 1, 1);
    } else {
      const invXZ = 1 / Math.sqrt(Math.max(0.5, squashY));
      root.scale.set(invXZ, squashY, invXZ);
    }
    const contactShadowMat = contactShadow.material as THREE.MeshBasicMaterial;
    contactShadow.scale.setScalar((1 + justLandedIntensity * 0.22 - (isGrounded ? 0 : 0.14)) * 1.42);
    contactShadowMat.opacity = isGrounded ? 0.72 + justLandedIntensity * 0.12 : 0.44;

    if (isTun) {
      tunGroup.rotation.x += rollSpeed;
      tunGroup.rotation.z = THREE.MathUtils.damp(tunGroup.rotation.z, -turnRate * 0.06, 10, dt);
      tunGroup.position.y = Math.abs(Math.sin(time * 4)) * (speed > 0.2 ? 0.08 : 0);
      tunMat.emissiveIntensity = 0.26 + Math.sin(time * 3.1) * 0.1 + (speed > 0.2 ? 0.14 : 0);
      tunEmberMat.emissiveIntensity = 1.05 + Math.sin(time * 4.4) * 0.32;
      for (let idx = 0; idx < tunBuds.length; idx++) {
        tunBuds[idx].scale.setScalar(0.95 + Math.sin(time * 2.4 + idx) * 0.08);
      }
    } else if (isBubble) {
      const talkBoost = isSpeaking ? 1.55 : 1.0;
      const flourishSpin = actionGesture === 'flourish' ? 2.1 : 1.0;
      ciliaLeft.rotation.z = time * 14 * talkBoost * flourishSpin;
      ciliaRight.rotation.z = -time * 14 * talkBoost * flourishSpin;
      ciliaLeft.rotation.x = Math.sin(time * 4.2) * 0.12 + turnRate * 0.04;
      ciliaRight.rotation.x = Math.cos(time * 4.2) * 0.12 + turnRate * 0.04;
      mastaxCore.scale.setScalar(1 + Math.sin(time * (isSpeaking ? 13 : 7)) * (isSpeaking ? 0.18 : 0.12));
      mastaxHalo.rotation.z = time * 2.4;
      const bCycle = (time * 0.42) % 1;
      const bLidPitch = bCycle > 0.94 ? 0.15 : -1.1;
      for (let i = 0; i < bubbleLids.length; i++) {
        bubbleLids[i].rotation.x = bLidPitch;
      }
      bubbleGroup.position.y =
        Math.sin(time * (isSwimming ? 5.2 : 4)) * 0.06 +
        (actionGesture === 'flourish' ? Math.sin(actionProgress * Math.PI) * 0.14 : 0);
      bubbleGroup.rotation.z = THREE.MathUtils.damp(bubbleGroup.rotation.z, -turnRate * 0.045, 9, dt);
      bubblePedalPivot.rotation.x = Math.sin(time * 6.5) * 0.18 + (isGrounded ? 0 : 0.24);
      bubblePedalPivot.rotation.y = Math.sin(time * 4.2) * 0.22 - turnRate * 0.08;
    } else {
      gaitParamsScratch.time = time;
      gaitParamsScratch.distanceTraveled = distanceTraveled;
      gaitParamsScratch.speed = speed;
      gaitParamsScratch.velY = velY;
      gaitParamsScratch.isGrounded = isGrounded;
      gaitParamsScratch.justLandedIntensity = justLandedIntensity;
      gaitParamsScratch.isTun = isTun;
      gaitParamsScratch.isSwimming = isSwimming;
      gaitParamsScratch.isJelly = isJelly;
      gaitParamsScratch.turnRate = turnRate;
      gaitParamsScratch.nearFood = nearFood;
      gaitParamsScratch.nearInteractable = nearInteractable;
      gaitParamsScratch.actionGesture = actionGesture;
      gaitParamsScratch.actionProgress = actionProgress;
      gaitParamsScratch.glideHolding = glideHolding;
      gaitParamsScratch.comboStep = comboStep;
      gaitParamsScratch.legsCount = legsCount;
      const gait = computeTikhonGaitAndPose(gaitParamsScratch, gaitScratch);

      faceParamsScratch.time = time;
      faceParamsScratch.speed = speed;
      faceParamsScratch.turnRate = turnRate;
      faceParamsScratch.isSpeaking = isSpeaking;
      faceParamsScratch.nearFood = nearFood;
      faceParamsScratch.nearInteractable = nearInteractable;
      faceParamsScratch.isLowMoisture = isLowMoisture;
      faceParamsScratch.isGustWarning = isGustWarning;
      faceParamsScratch.isSwimming = isSwimming;
      faceParamsScratch.isTun = isTun;
      faceParamsScratch.actionGesture = actionGesture;
      faceParamsScratch.actionProgress = actionProgress;
      const face = computeTikhonFaceExpression(faceParamsScratch, faceScratch);

      const t10 = 1 - Math.exp(-10 * dt);
      const t12 = 1 - Math.exp(-12 * dt);
      const t14 = 1 - Math.exp(-14 * dt);
      const t16 = 1 - Math.exp(-16 * dt);
      const t18 = 1 - Math.exp(-18 * dt);
      const t20 = 1 - Math.exp(-20 * dt);
      const t22 = 1 - Math.exp(-22 * dt);
      const breath = Math.sin(time * 2.15);
      const breathExpand = 1 + breath * 0.026 + face.cheekPuff * 0.18 + gait.sprayWeight * 0.04;
      bodyGroup.scale.set(breathExpand, 1 - breath * 0.015 - justLandedIntensity * 0.08, breathExpand);
      midgutMat.emissiveIntensity = 0.34 + (isLowMoisture ? -0.14 : 0.08) + wetness * 0.16;
      bodyGroup.position.y += (gait.comHeave - bodyGroup.position.y) * t18;
      bodyGroup.position.z += (gait.sprayWeight * -0.055 + gait.flourishWeight * 0.085 - bodyGroup.position.z) * t16;

      // Turn banking + pitch lean + swim/glide/spray/flourish body pitch & S-wave
      bodyGroup.rotation.z += (gait.bodyRoll - bodyGroup.rotation.z) * t12;
      bodyGroup.rotation.x += (gait.bodyPitch - bodyGroup.rotation.x) * t12;
      const comboSign = comboStep % 3 === 1 ? -1 : 1;
      const targetBodyYaw =
        gait.swimWeight * Math.sin(time * 5.2) * 0.08 +
        gait.flourishWeight * Math.sin(actionProgress * Math.PI * 2) * 0.34 * comboSign;
      bodyGroup.rotation.y += (targetBodyYaw - bodyGroup.rotation.y) * t14;

      for (let idx = 0; idx < tergitePivots.length; idx++) {
        const tp = tergitePivots[idx];
        const pelvisWeight = idx >= 2 ? 1 : -0.35;
        const targetRot =
          tp.baseTilt + gait.dorsalWave[idx] + gait.pelvisPitchLag * pelvisWeight - gait.glideWeight * 0.07;
        tp.grp.rotation.x += (targetRot - tp.grp.rotation.x) * t14;
        tp.grp.rotation.y += (gait.dorsalTwist[idx] - tp.grp.rotation.y) * t14;
        tp.grp.position.x += (gait.dorsalSway[idx] - tp.grp.position.x) * t14;
        tp.grp.position.y =
          tp.baseY + gait.dorsalWave[idx] * 0.12 + gait.glideWeight * 0.025 - justLandedIntensity * 0.035;
      }

      // Deploy lateral glide wing membranes with aerodynamic bank-aileron & dive pitch twist
      const wingOpenAmt = Math.max(0, Math.min(1, gait.glideWeight * 1.15));
      const wingVisible = wingOpenAmt > 0.04;
      const wingFlap = wingVisible ? Math.sin(time * 11.5) * 0.12 * wingOpenAmt : 0;
      const wingPitchTrim = wingVisible ? Math.max(-0.24, Math.min(0.24, -velY * 0.045)) : 0;
      const wingBankRoll = wingVisible ? Math.max(-0.22, Math.min(0.22, turnRate * 0.045)) : 0;
      for (let i = 0; i < glideWingPivots.length; i++) {
        const gw = glideWingPivots[i];
        gw.grp.visible = wingVisible;
        if (wingVisible) {
          gw.grp.scale.set(0.15 + wingOpenAmt * 0.92, 0.5 + wingOpenAmt * 0.5, 0.5 + wingOpenAmt * 0.55);
          gw.grp.rotation.z = gw.side * (0.18 + wingOpenAmt * 0.22 + wingFlap) - wingBankRoll;
          gw.grp.rotation.x = wingPitchTrim;
          gw.grp.rotation.y = gw.side * wingPitchTrim * 0.35;
        }
      }

      const caudalTurnTarget = Math.max(-0.34, Math.min(0.34, -turnRate * (0.055 + gait.swimWeight * 0.05)));
      const caudalYawTarget =
        Math.sin(time * (gait.swimWeight > 0.2 ? 6.4 : 2.1) - 1.1) * (0.06 + gait.swimWeight * 0.28) + caudalTurnTarget;
      const caudalSwimFlukePitch = gait.swimWeight * Math.sin(time * 6.4 - 1.4) * 0.16;
      caudalPivot.rotation.y += (caudalYawTarget - caudalPivot.rotation.y) * t12;
      caudalPivot.rotation.x += (gait.glideWeight * 0.26 - gait.swimWeight * 0.08 + caudalSwimFlukePitch + gait.pelvisPitchLag * 0.85 - caudalPivot.rotation.x) * t12;
      caudalPivot.rotation.z += (gait.glideWeight * -turnRate * 0.09 - gait.bodyRoll * 0.38 - caudalPivot.rotation.z) * t12;

      // Cervical neck stabilization + turning head anticipation + horizon stabilization + micromimic expressions
      const kin = computeTurnBankAndHeadLook(turnRate, speed, turnKinScratch);
      neckPivot.rotation.y += (kin.headYaw * 0.52 - neckPivot.rotation.y) * t14;
      neckPivot.rotation.x += (-gait.bodyPitch * 0.46 + gait.sprayWeight * -0.14 - neckPivot.rotation.x) * t12;
      headGroup.rotation.y += (kin.headYaw * 0.72 + (isSpeaking ? Math.sin(time * 3.1) * 0.08 : 0) - headGroup.rotation.y) * t12;
      headGroup.rotation.x += (kin.headPitch + face.snoutPitch - justLandedIntensity * 0.09 - headGroup.rotation.x) * t12;
      const curiosityCant = nearInteractable || nearFood ? Math.sin(time * 1.9) * 0.042 : 0;
      headGroup.rotation.z += (face.browRoll * 0.45 + gait.headRoll + curiosityCant - headGroup.rotation.z) * t10;

      const curiousBrowSkew = nearInteractable ? 0.018 : 0;
      for (let i = 0; i < browPivots.length; i++) {
        const bp = browPivots[i];
        const browYTarget = bp.baseY + face.browPitch * -0.022 + (bp.side > 0 ? curiousBrowSkew : -curiousBrowSkew * 0.4);
        bp.mesh.position.y += (browYTarget - bp.mesh.position.y) * t14;
        bp.mesh.rotation.x += (0.18 + face.browPitch - bp.mesh.rotation.x) * t14;
        const browZTarget = Math.PI / 2 - bp.side * (0.22 - face.browPitch * 0.85) + face.browRoll;
        bp.mesh.rotation.z += (browZTarget - bp.mesh.rotation.z) * t14;
      }

      const cheekS = 1 + face.cheekPuff * 1.4;
      const cheekY = 0.72 * (1 + face.cheekPuff * 0.6);
      for (let i = 0; i < cheekMeshes.length; i++) {
        cheekMeshes[i].scale.set(0.88 * cheekS, cheekY, 1.05 * cheekS);
      }

      eyeGazePivots[0].rotation.y += (face.eyeYawLeft - eyeGazePivots[0].rotation.y) * t16;
      eyeGazePivots[1].rotation.y += (face.eyeYawRight - eyeGazePivots[1].rotation.y) * t16;
      eyeGazePivots[0].rotation.x += (face.eyePitch - eyeGazePivots[0].rotation.x) * t16;
      eyeGazePivots[1].rotation.x += (face.eyePitch - eyeGazePivots[1].rotation.x) * t16;

      const squintClamp = Math.max(0.18, face.blinkScale - face.cheekPuff * 0.14);
      eyeLeft.scale.y = squintClamp;
      eyeRight.scale.y = squintClamp;
      irisMat.emissiveIntensity =
        0.24 + (face.pupilDilation - 0.85) * 0.35 + (isSpeaking ? 0.08 : 0);
      for (let i = 0; i < pupilMeshes.length; i++) {
        pupilMeshes[i].scale.setScalar(face.pupilDilation);
      }
      const lidRotX = -1.18 + (1 - Math.min(1, squintClamp)) * 1.38;
      for (let i = 0; i < eyelids.length; i++) {
        eyelids[i].rotation.x = lidRotX;
      }

      // Buccal mouth proboscis, articulated upper & lower lips, 8 papillae, palps & stylets
      const probZTarget = 0.32 + (nearFood ? 0.048 : isSpeaking ? 0.024 : 0) + face.mouthOpen * 0.018 + gait.sprayWeight * 0.032;
      proboscisGroup.position.z += (probZTarget - proboscisGroup.position.z) * t12;
      proboscisGroup.rotation.x = face.snoutPitch * 0.65;
      lip.scale.setScalar(1 + face.mouthOpen * 0.24);
      upperLipPivot.rotation.x += (-face.upperLipLift * 0.85 - upperLipPivot.rotation.x) * t16;
      lowerLipPivot.rotation.x += (face.lowerLipDrop * 0.92 - lowerLipPivot.rotation.x) * t16;
      for (let pIdx = 0; pIdx < papillaPivots.length; pIdx++) {
        const pp = papillaPivots[pIdx];
        const wave = face.mouthOpen * (0.32 + Math.sin(time * 9 + pIdx * 0.8) * 0.08);
        pp.pivot.rotation.y = Math.cos(pp.ang) * wave;
        pp.pivot.rotation.x = -Math.sin(pp.ang) * wave;
      }
      const palpFreq = isSpeaking || nearFood ? 8.5 : 3.2;
      for (let idx = 0; idx < palpPivots.length; idx++) {
        const pp = palpPivots[idx];
        const palpWave = Math.sin(time * palpFreq + idx * 1.4);
        pp.pivot.rotation.y = pp.side * (0.08 + face.mouthOpen * 0.25 + palpWave * 0.12);
        pp.pivot.rotation.x = face.snoutPitch * 0.5 + palpWave * 0.14;
      }
      const styletActiveMul = nearFood || isSpeaking || gait.flourishWeight > 0.1 ? 1 : 0.2;
      const styletYawFade = 1 - gait.flourishWeight * 0.75;
      for (let idx = 0; idx < styletMeshes.length; idx++) {
        const st = styletMeshes[idx];
        const recip = Math.sin(time * 12 + idx * Math.PI) * 0.012 * styletActiveMul;
        st.position.z = 0.248 + face.styletExtend * 0.052 + recip;
        st.rotation.y = (idx === 0 ? 0.12 : -0.12) * styletYawFade;
      }

      const bulbFreq = isSpeaking || gait.sprayWeight > 0.1 ? 12 : 4.5;
      pharyngealBulb.scale.set(
        0.95 + Math.sin(time * bulbFreq) * (0.06 + gait.sprayWeight * 0.12),
        0.9 + Math.cos(time * bulbFreq) * (0.05 + gait.sprayWeight * 0.12),
        1.28
      );
      for (let idx = 0; idx < lipidGlobules.length; idx++) {
        lipidGlobules[idx].position.y = 0.48 + Math.sin(time * 1.8 + idx * 1.4) * 0.018;
      }

      // Sensory cirri & dorsal setae reacting to wind/glide/motion/dialogue
      const excitedMul = isGustWarning || gait.glideWeight > 0.2 ? 2.1 : isSpeaking ? 1.45 : 1.0;
      const clampedExcited = Math.min(1.8, excitedMul);
      for (let idx = 0; idx < cirri.length; idx++) {
        const c = cirri[idx];
        const side = idx === 0 ? -1 : 1;
        c.rotation.z =
          Math.sin(time * 3.4 * excitedMul + idx * 1.4) * 0.11 * clampedExcited -
          side * gait.glideWeight * 0.35;
        c.rotation.x = Math.cos(time * 2.5 + idx) * 0.07 + face.snoutPitch * 0.4 - gait.glideWeight * 0.18;
      }
      for (let idx = 0; idx < dorsalSetae.length; idx++) {
        dorsalSetae[idx].rotation.x = Math.sin(time * 2.4 * excitedMul + idx) * 0.075 - gait.glideWeight * 0.22;
      }

      // 8 Hierarchical Multi-Joint Legs + 4 Dual-Phalanx Finger-Claws per Foot + Fencing Blade Glints!
      const fingerWaveFreq = gait.flourishWeight > 0.1 ? 11.5 : 6.5;
      const missingLeftMidLeg = legsCount < 8;
      if (gait.flourishWeight > 0.08) {
        slashRibbonMat.opacity = Math.min(0.95, gait.flourishWeight * 1.15);
      }
      for (let i = 0; i < legJoints.length; i++) {
        const lj = legJoints[i];
        lj.hipPivot.visible = !(i === 2 && missingLeftMidLeg);
        if (!lj.hipPivot.visible) continue;

        const lf = gait.legFrames[i];
        const dirSign = lj.isRear ? -1 : 1;
        const injuryBrace = missingLeftMidLeg && (i === 0 || i === 4) ? 0.095 : 0;
        const pairLoadWeight = 0.85 + Math.floor(i / 2) * 0.12;
        const landLoad = justLandedIntensity * pairLoadWeight;

        lj.hipPivot.rotation.x += (lf.hipSwing * dirSign - lj.hipPivot.rotation.x) * t18;
        lj.hipPivot.position.y =
          0.32 + Math.max(0, lf.femurLift) * 0.045 - landLoad * 0.032;

        lj.femurPivot.rotation.z += (lj.side * (-lf.femurLift * 0.62 - injuryBrace + landLoad * 0.14) - lj.femurPivot.rotation.z) * t18;
        lj.tibiaPivot.rotation.x += ((lf.kneeBend + landLoad * 0.28) * dirSign * 0.68 - lj.tibiaPivot.rotation.x) * t18;
        lj.footPivot.rotation.x += ((lf.anklePitch - landLoad * 0.2) * dirSign - lj.footPivot.rotation.x) * t18;
        lj.footPivot.rotation.z += (lf.wristRoll - lj.footPivot.rotation.z) * t18;

        if (lj.slashRibbon) {
          lj.slashRibbon.visible = gait.flourishWeight > 0.08;
          if (lj.slashRibbon.visible) {
            lj.slashRibbon.rotation.x = Math.PI * 0.35 + Math.sin(actionProgress * Math.PI) * 0.28;
            lj.slashRibbon.rotation.z = actionProgress * Math.PI * 1.9 * lj.side;
            lj.slashRibbon.scale.setScalar(1.05 + gait.flourishWeight * 0.72);
          }
        }

        const fingerWaveAmp = lf.foreProbe !== 0 ? 0.22 : gait.swimWeight > 0.2 ? 0.14 : 0.025;
        const clawPivots = lj.clawPivots;
        for (let cIdx = 0; cIdx < clawPivots.length; cIdx++) {
          const cp = clawPivots[cIdx];
          const digitStagger = cIdx * 0.65;
          const fingerPhase = Math.sin(time * fingerWaveFreq + i * 0.9 + digitStagger) * fingerWaveAmp;
          const waveOffset = Math.sin(digitStagger + time * 3.5) * lf.fingerWave * 0.45;
          const yawTarget = cp.baseYaw + cp.fanSign * (lf.clawSpread + justLandedIntensity * 0.18);
          cp.grp.rotation.y += (yawTarget - cp.grp.rotation.y) * t20;
          const pitchTarget = lf.clawGrip - lf.clawSpread * 0.48 + fingerPhase + waveOffset;
          cp.grp.rotation.x += (pitchTarget - cp.grp.rotation.x) * t20;
          const distalTarget = lf.clawCurlDistal * 0.85 + Math.cos(digitStagger + time * 4.2) * lf.fingerWave * 0.35;
          cp.distalGrp.rotation.x += (distalTarget - cp.distalGrp.rotation.x) * t22;
        }
      }

      // Step Verlet Moss-Silk Cape simulation (Zero-GC in-place vertex update)
      if (dt > 0.0001) {
        capeParamsScratch.dt = dt;
        capeParamsScratch.time = time;
        capeParamsScratch.speed = speed;
        capeParamsScratch.turnRate = turnRate;
        capeParamsScratch.velY = velY;
        capeParamsScratch.isGrounded = isGrounded;
        capeParamsScratch.wetness = wetness;
        capeParamsScratch.windX = windX + (isGustWarning ? Math.sin(time * 7.5) * 3.8 : 0);
        capeParamsScratch.windZ = windZ + (isGustWarning ? -2.8 : 0);
        capeParamsScratch.flourishWeight = gait.flourishWeight;
        capeParamsScratch.sprayWeight = gait.sprayWeight;
        capeParamsScratch.glideWeight = gait.glideWeight;
        capeParamsScratch.swimWeight = gait.swimWeight;
        stepVerletCape(capeObj.state, capeParamsScratch);
        syncCapeBufferGeometry(capeObj.state, capeObj.geometry);
        const targetCapeRough = 0.62 - wetness * 0.34;
        if (Math.abs(capeObj.material.roughness - targetCapeRough) > 0.005) {
          capeObj.material.roughness = targetCapeRough;
          capeObj.material.clearcoat = 0.24 + wetness * 0.62;
          capeObj.material.sheenRoughness = 0.34 - wetness * 0.16;
        }
      }
    }

    if (isJelly) {
      const pulse = 1 + Math.sin(time * 5) * 0.045;
      jellyShell.scale.set(pulse, pulse * (1 + Math.cos(time * 3.4) * 0.02), pulse);
      jellyShell.rotation.y = time * 1.1;
      jellyShell.rotation.z = Math.sin(time * 2.3) * 0.06;
      jellyEquatorRing.rotation.z = -time * 1.9;
      jellyEquatorMat.opacity = 0.34 + Math.sin(time * 4.2) * 0.12;
      for (let idx = 0; idx < jellyMicroBubbles.length; idx++) {
        jellyMicroBubbles[idx].position.y =
          (idx % 2 === 0 ? 1 : -1) * 0.28 + Math.sin(time * 3.2 + idx * 1.3) * 0.12;
        jellyMicroBubbles[idx].scale.setScalar(0.9 + Math.cos(time * 4.1 + idx) * 0.16);
      }
    }
  };

  const dispose = () => {
    setPattern('none');
    patternDotGeo.dispose();
    capeObj.dispose();
    bodyGroup.remove(capeObj.mesh);
    const sharedMats = getSharedMatSet(mats);
    const seen = new Set<{ dispose: () => void }>();
    root.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        obj.dispose();
      }
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !NPC_SHARED_GEO_SET.has(obj.geometry) && !seen.has(obj.geometry)) {
          seen.add(obj.geometry);
          obj.geometry.dispose();
        }
        const m = obj.material;
        if (Array.isArray(m)) {
          for (let i = 0; i < m.length; i++) {
            const sub = m[i];
            if (sub && !sharedMats.has(sub) && !seen.has(sub)) {
              seen.add(sub);
              sub.dispose();
            }
          }
        } else if (m && !sharedMats.has(m) && !seen.has(m)) {
          seen.add(m);
          m.dispose();
        }
      }
    });
  };

  return {
    root,
    bodyGroup,
    tunGroup,
    bubbleGroup,
    legs,
    patternGroup,
    eyeLeft,
    eyeRight,
    ciliaLeft,
    ciliaRight,
    jellyShell,
    contactShadow,
    capeMesh: capeObj.mesh,
    setPattern,
    updateVisualState,
    dispose,
  };
}

export interface FootprintPool {
  mesh: THREE.InstancedMesh;
  stamp: (x: number, y: number, z: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createFootprintPool(mats: MaterialBank): FootprintPool {
  const count = 24;
  const padParts: THREE.BufferGeometry[] = [];
  const mainPad = new THREE.PlaneGeometry(0.32, 0.34);
  mainPad.rotateX(-Math.PI / 2);
  mainPad.translate(0, 0, -0.05);
  padParts.push(mainPad);
  for (let c = 0; c < 4; c++) {
    const ang = (c - 1.5) * 0.42;
    const claw = new THREE.PlaneGeometry(0.11, 0.19);
    claw.rotateX(-Math.PI / 2);
    claw.rotateY(-ang);
    claw.translate(Math.sin(ang) * 0.16, 0.002, Math.cos(ang) * 0.17);
    padParts.push(claw);
  }
  const geo = mergeGeometries(padParts);
  for (let i = 0; i < padParts.length; i++) padParts[i].dispose();
  const mesh = new THREE.InstancedMesh(geo, mats.footprintMat, count);
  mesh.frustumCulled = false;

  const slots = Array.from({ length: count }, () => ({
    x: 0,
    y: -50,
    z: 0,
    life: 0,
    wasAlive: false,
  }));
  let cursor = 0;
  const fArr = mesh.instanceMatrix.array;

  for (let i = 0; i < count; i++) {
    writeInstanceTRS(fArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
  }
  mesh.instanceMatrix.needsUpdate = true;

  return {
    mesh,
    stamp: (x: number, y: number, z: number) => {
      const s = slots[cursor];
      cursor = (cursor + 1) % count;
      s.x = x;
      s.y = y + 0.03;
      s.z = z;
      s.life = 2.6;
      s.wasAlive = true;
    },
    update: (dt: number) => {
      let dirty = false;
      for (let i = 0; i < count; i++) {
        const s = slots[i];
        if (s.life > 0) {
          s.life = Math.max(0, s.life - dt);
          const norm = s.life / 2.6;
          const sc = Math.max(0.001, norm * (1.25 - norm * 0.25));
          writeInstanceTRS(fArr, i, s.x, s.y, s.z, sc, sc, sc);
          s.wasAlive = true;
          dirty = true;
        } else if (s.wasAlive) {
          s.wasAlive = false;
          writeInstanceTRS(fArr, i, 0, -50, 0, 0.001, 0.001, 0.001);
          dirty = true;
        }
      }
      if (dirty) mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      mesh.dispose();
      geo.dispose();
    },
  };
}

const NPC_SHARED_GEOS = {
  contactShadow: SHARED_CONTACT_SHADOW_GEO,
  eyeSmall: new THREE.SphereGeometry(0.036, 10, 8),
  eyeMed: new THREE.SphereGeometry(0.068, 12, 10),
  eyeLarge: new THREE.SphereGeometry(0.088, 12, 10),
  glint: new THREE.SphereGeometry(0.02, 8, 8),
  lidSmall: new THREE.SphereGeometry(0.04, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
  lidMed: new THREE.SphereGeometry(0.073, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  lidLarge: new THREE.SphereGeometry(0.094, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  browCaps: new THREE.CapsuleGeometry(0.018, 0.085, 6, 8),
  mouthArc: new THREE.TorusGeometry(0.058, 0.012, 6, 12, Math.PI),
  palpTiny: new THREE.CapsuleGeometry(0.012, 0.055, 4, 6),
  irisDisc: new THREE.CircleGeometry(1, 14),
};
const NPC_SHARED_GEO_SET = new Set<THREE.BufferGeometry>([
  ...Object.values(NPC_SHARED_GEOS),
  SHARED_CONTACT_SHADOW_GEO,
]);
const SHARED_MATS_CACHE = new WeakMap<MaterialBank, Set<THREE.Material>>();

function getSharedMatSet(mats: MaterialBank): Set<THREE.Material> {
  let cached = SHARED_MATS_CACHE.get(mats);
  if (cached) return cached;
  cached = new Set<THREE.Material>();
  const vals = Object.values(mats);
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i];
    if (v instanceof THREE.Material) cached.add(v);
  }
  SHARED_MATS_CACHE.set(mats, cached);
  return cached;
}

function toGeoMergePart(raw: THREE.BufferGeometry, disposeRaw = true): THREE.BufferGeometry {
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

function mergeNormalizedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  return merged;
}

function collectOwnedObjectDisposables(
  root: THREE.Object3D,
  mats: MaterialBank,
  disposables: { dispose: () => void }[]
): void {
  const sharedMats = getSharedMatSet(mats);
  const seen = new Set<{ dispose: () => void }>();
  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh && !seen.has(obj)) {
      seen.add(obj);
      disposables.push(obj);
    }
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry && !NPC_SHARED_GEO_SET.has(obj.geometry) && !seen.has(obj.geometry)) {
        seen.add(obj.geometry);
        disposables.push(obj.geometry);
      }
      const m = obj.material;
      if (Array.isArray(m)) {
        for (let i = 0; i < m.length; i++) {
          const sub = m[i];
          if (sub && !sharedMats.has(sub) && !seen.has(sub)) {
            seen.add(sub);
            disposables.push(sub);
          }
        }
      } else if (m && !sharedMats.has(m) && !seen.has(m)) {
        seen.add(m);
        disposables.push(m);
      }
    }
  });
}

interface NpcAnimRig {
  bodyRoot: THREE.Group;
  head?: THREE.Object3D;
  spinCrownA?: THREE.Object3D;
  spinCrownB?: THREE.Object3D;
  pedalium?: THREE.Object3D;
  mastax?: THREE.Object3D;
  mastaxJaws?: { mesh: THREE.Object3D; side: -1 | 1 }[];
  antLeft?: THREE.Object3D;
  antRight?: THREE.Object3D;
  antLeftElbow?: THREE.Object3D;
  antRightElbow?: THREE.Object3D;
  feelers?: THREE.Object3D[];
  lantern?: THREE.Object3D;
  monocleChain?: THREE.Object3D;
  meniscus?: THREE.Object3D;
  meniscusOuter?: THREE.Object3D;
  mouthFlap?: THREE.Object3D;
  palps?: { mesh: THREE.Object3D; side: -1 | 1; baseRotX: number; baseRotZ: number }[];
  lids?: THREE.Object3D[];
  brows?: { mesh: THREE.Object3D; side: -1 | 1; baseRotZ: number; baseY: number }[];
  thoracicLimbs?: THREE.Object3D[];
  miteLegs?: THREE.Object3D[];
  bristles?: { mesh: THREE.Object3D; baseRotZ: number }[];
  elytra?: THREE.Object3D[];
  innerWings?: THREE.Object3D[];
  cerci?: THREE.Object3D[];
  goshaLegs?: { hip: THREE.Object3D; tibia: THREE.Object3D; baseRotX: number; side: number; row: number }[];
  fleas?: {
    grp: THREE.Group;
    femurs: THREE.Object3D[];
    tibias: THREE.Object3D[];
    lids: THREE.Object3D[];
    palps: THREE.Object3D[];
    head: THREE.Object3D;
    baseY: number;
  }[];
  haloPearls?: THREE.Object3D;
  bubbleWaistHalo?: THREE.Object3D;
  lucyCoreRing?: THREE.Object3D;
  dunyaPlumes?: THREE.Object3D[];
  elderStaff?: THREE.Object3D;
  npcEyes?: THREE.Object3D[];
  elderEyes?: THREE.Object3D[];
  elderBrows?: { mesh: THREE.Object3D; side: -1 | 1 }[];
  elderPlates?: { mesh: THREE.Object3D; baseY: number }[];
  elderSnout?: THREE.Object3D;
  elderSpores?: THREE.Object3D[];
  elderCirri?: { mesh: THREE.Object3D; side: -1 | 1; baseRotZ: number }[];
  elderLegs?: {
    hip: THREE.Object3D;
    tibia: THREE.Object3D;
    foot: THREE.Object3D;
    side: -1 | 1;
    row: number;
    baseHipZ: number;
  }[];
  umoShell?: THREE.Object3D;
  umoFoot?: THREE.Object3D;
  semyonScroll?: THREE.Object3D;
  semyonQuill?: THREE.Object3D;
  lastAnimTime?: number;
  crownPhase?: number;
  crownSpeed?: number;
  haloPhase?: number;
  lanternVelZ?: number;
  lanternAngleZ?: number;
}

/**
 * Hyper-detailed, realistic, cinematic 3D procedural NPC models + live per-frame rig references.
 */
interface SusyaRig {
  dryBundle: THREE.Group;
  deployedForm: THREE.Group;
  orbitSuns: THREE.Mesh[];
  orbiterGroup: THREE.Group;
  armillaryRings?: THREE.Mesh[];
  sealWax?: THREE.Mesh;
  head?: THREE.Mesh;
  sleeves?: { mesh: THREE.Mesh; side: -1 | 1 }[];
}

export function createSusyaModel(
  mats: MaterialBank,
  disposables: { dispose: () => void }[] = []
): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(mats, 1.1, disposables));

  // State 1: Dehydrated pleated chrysalis parchment scroll ("Сушёный гость") w/ tri-solar brass wax seal
  const dryBundle = new THREE.Group();
  const scrollGeo = prepareOrganicGeo(new THREE.CylinderGeometry(0.23, 0.26, 0.92, 18, 4));
  scrollGeo.rotateZ(Math.PI * 0.48);
  const foldGeo = prepareOrganicGeo(new THREE.TorusGeometry(0.255, 0.042, 8, 22));
  foldGeo.rotateY(Math.PI / 2);
  const flareEndGeo = prepareOrganicGeo(new THREE.ConeGeometry(0.24, 0.19, 14, 1, true));
  flareEndGeo.rotateZ(Math.PI / 2);
  const tieGeo = new THREE.TorusGeometry(0.272, 0.022, 6, 20);
  tieGeo.rotateY(Math.PI / 2);

  const dryMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9ba82,
    map: mats.parchmentAlbedo,
    emissive: 0x78350f,
    emissiveIntensity: 0.16,
    roughness: 0.84,
    normalMap: mats.furNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    side: THREE.DoubleSide,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x92400e,
    emissiveIntensity: 0.34,
    metalness: 0.72,
    roughness: 0.28,
  });
  const waxMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.28,
    roughness: 0.32,
    clearcoat: 0.78,
  });

  const scrollPart = toGeoMergePart(scrollGeo);
  scrollPart.scale(1, 0.72, 1.12);
  scrollPart.translate(0, 0.28, 0);
  const dryParts: THREE.BufferGeometry[] = [scrollPart];
  for (let side = -1; side <= 1; side += 2) {
    const endCap = toGeoMergePart(foldGeo, false);
    endCap.scale(0.88, 0.88, 0.88);
    endCap.translate(side * 0.36, 0.28, 0);
    const pleat = toGeoMergePart(flareEndGeo, false);
    pleat.scale(1, 0.72, 1.06);
    if (side < 0) pleat.rotateY(Math.PI);
    pleat.translate(side * 0.48, 0.28, 0);
    dryParts.push(endCap, pleat);
  }
  foldGeo.dispose();
  flareEndGeo.dispose();
  const mergedDryScrollGeo = mergeGeometries(dryParts, false);
  for (let i = 0; i < dryParts.length; i++) dryParts[i].dispose();

  const scrollMesh = new THREE.Mesh(mergedDryScrollGeo, dryMat);
  scrollMesh.castShadow = true;
  scrollMesh.receiveShadow = true;
  dryBundle.add(scrollMesh);

  const tieParts: THREE.BufferGeometry[] = [];
  for (const tx of [-0.14, 0.14]) {
    const band = toGeoMergePart(tieGeo, false);
    band.translate(tx, 0.28, 0);
    tieParts.push(band);
  }
  tieGeo.dispose();
  const mergedBandsGeo = mergeGeometries(tieParts, false);
  for (let i = 0; i < tieParts.length; i++) tieParts[i].dispose();
  dryBundle.add(new THREE.Mesh(mergedBandsGeo, tieMat));

  // Crimson wax medallion + tri-solar brass stamp on center ribbon
  const sealWax = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.036, 14), waxMat);
  sealWax.position.set(0, 0.455, 0.04);
  sealWax.rotation.x = 0.16;
  const sealGlyph = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 6, 14), tieMat);
  sealGlyph.rotation.x = Math.PI / 2;
  sealGlyph.position.y = 0.02;
  sealWax.add(sealGlyph);
  dryBundle.add(sealWax);

  // Tiny sleeping eyes sketched onto parchment
  const markMat = new THREE.MeshBasicMaterial({ color: 0x3b2612 });
  const markParts: THREE.BufferGeometry[] = [];
  for (const ex of [-0.08, 0.08]) {
    const dash = toGeoMergePart(NPC_SHARED_GEOS.browCaps, false);
    dash.scale(0.65, 0.65, 0.65);
    dash.rotateZ(Math.PI / 2);
    dash.translate(ex, 0.42, 0.22);
    markParts.push(dash);
  }
  const mergedMarksGeo = mergeGeometries(markParts, false);
  for (let i = 0; i < markParts.length; i++) markParts[i].dispose();
  dryBundle.add(new THREE.Mesh(mergedMarksGeo, markMat));
  g.add(dryBundle);

  // State 2: Rehydrated luminescent Trisolaran jade sage + 3-body bronze/gold/cyan armillary orbiter
  const deployedForm = new THREE.Group();
  deployedForm.visible = false;

  const jadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x5eead4,
    emissive: 0x0f766e,
    emissiveIntensity: 0.42,
    roughness: 0.14,
    clearcoat: 0.95,
    transmission: mats.isSoftwareGl ? 0 : 0.48,
    thickness: 0.65,
    transparent: true,
    opacity: 0.9,
  });
  mats.applyBioRimShader(jadeMat, 'npc-sushen', 0xffc04d, 0.38);

  const robeProfile = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.38, 0.03),
    new THREE.Vector2(0.32, 0.26),
    new THREE.Vector2(0.24, 0.56),
    new THREE.Vector2(0.19, 0.84),
    new THREE.Vector2(0.001, 0.86),
  ];
  const torsoGeo = prepareOrganicGeo(new THREE.LatheGeometry(robeProfile, 20));
  const headGeo = new THREE.SphereGeometry(0.22, 16, 14);
  const collarGeo = new THREE.TorusGeometry(0.24, 0.038, 8, 22);
  collarGeo.rotateX(Math.PI / 2);
  const hemRingGeo = new THREE.TorusGeometry(0.36, 0.022, 6, 24);
  hemRingGeo.rotateX(Math.PI / 2);
  const armillaryGeo = new THREE.TorusGeometry(0.36, 0.012, 6, 32);
  const sunGeo = new THREE.SphereGeometry(0.068, 12, 10);
  const sunMatAmber = new THREE.MeshStandardMaterial({
    color: 0xffc04d,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const sunMatCyan = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 1.25,
    roughness: 0.18,
  });
  const sunMatCrimson = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    emissive: 0xe11d48,
    emissiveIntensity: 1.32,
    roughness: 0.2,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.15,
  });

  const torso = new THREE.Mesh(torsoGeo, jadeMat);
  torso.position.y = 0.06;
  torso.castShadow = true;
  const hemTrim = new THREE.Mesh(hemRingGeo, tieMat);
  hemTrim.position.y = 0.09;
  const collar = new THREE.Mesh(collarGeo, tieMat);
  collar.position.y = 0.85;
  const collarPendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), sunMatAmber);
  collarPendant.position.set(0, 0.81, 0.23);
  collarPendant.scale.set(0.85, 1.3, 0.6);

  const head = new THREE.Mesh(headGeo, jadeMat);
  head.position.y = 1.09;
  head.scale.set(0.95, 1.15, 0.92);
  head.castShadow = true;
  const sageCrown = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 6, 20), tieMat);
  sageCrown.rotation.x = Math.PI / 2 - 0.15;
  sageCrown.position.y = 0.15;
  head.add(sageCrown);

  for (let side = -1; side <= 1; side += 2) {
    const eye = new THREE.Mesh(NPC_SHARED_GEOS.eyeSmall, eyeMat);
    eye.position.set(side * 0.075, 0.02, 0.185);
    head.add(eye);
  }

  const sleeveGeo = new THREE.CylinderGeometry(0.058, 0.155, 0.58, 12);
  const cuffGeo = new THREE.TorusGeometry(0.145, 0.015, 6, 16);
  cuffGeo.rotateX(Math.PI / 2);
  const sleeves: { mesh: THREE.Mesh; side: -1 | 1 }[] = [];
  for (let side = -1; side <= 1; side += 2) {
    const sleeve = new THREE.Mesh(sleeveGeo, jadeMat);
    sleeve.position.set(side * 0.30, 0.58, 0.04);
    sleeve.rotation.z = side * 0.42;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(cuffGeo, tieMat);
    cuff.position.y = -0.26;
    sleeve.add(cuff);
    deployedForm.add(sleeve);
    sleeves.push({ mesh: sleeve, side: side as -1 | 1 });
  }

  const orbiterGroup = new THREE.Group();
  orbiterGroup.position.set(0, 1.52, 0);
  const armillaryRings: THREE.Mesh[] = [];
  const ringRots: readonly [number, number, number][] = [
    [0.4, 0, 0],
    [-0.55, 0.65, 0.35],
  ];
  for (let idx = 0; idx < ringRots.length; idx++) {
    const [rx, ry, rz] = ringRots[idx];
    const ring = new THREE.Mesh(armillaryGeo, tieMat);
    ring.rotation.set(rx, ry, rz);
    ring.scale.setScalar(idx === 0 ? 1.0 : 0.86);
    orbiterGroup.add(ring);
    armillaryRings.push(ring);
  }

  const orbitSuns: THREE.Mesh[] = [];
  const sunMats = [sunMatAmber, sunMatCrimson, sunMatCyan];
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const orb = new THREE.Mesh(sunGeo, sunMats[i]);
    orb.scale.setScalar(i === 1 ? 0.88 : 1.0);
    orb.position.set(Math.cos(ang) * 0.36, Math.sin(ang * 2) * 0.06, Math.sin(ang) * 0.36);
    orbiterGroup.add(orb);
    orbitSuns.push(orb);
  }

  deployedForm.add(torso, hemTrim, collar, collarPendant, head, orbiterGroup);
  g.add(deployedForm);

  collectOwnedObjectDisposables(g, mats, disposables);

  g.userData.susyaRig = {
    dryBundle,
    deployedForm,
    orbitSuns,
    orbiterGroup,
    armillaryRings,
    sealWax,
    head,
    sleeves,
  } satisfies SusyaRig;
  return g;
}

export function animateSusyaModel(
  model: THREE.Group,
  time: number,
  opts: { eraActive: boolean; deployed: boolean; isSpeaking?: boolean; distSq?: number }
) {
  const rig = model.userData.susyaRig as SusyaRig | undefined;
  if (!rig) return;
  rig.dryBundle.visible = !opts.deployed;
  rig.deployedForm.visible = opts.deployed;
  if (opts.distSq !== undefined && opts.distSq > 625 && time > 0) return;

  if (!opts.deployed) {
    const shiver = opts.eraActive ? Math.sin(time * 26) * 0.025 : 0;
    rig.dryBundle.position.x = shiver;
    rig.dryBundle.rotation.x = opts.eraActive ? Math.sin(time * 18) * 0.04 : Math.sin(time * 1.1) * 0.015;
    rig.dryBundle.rotation.z = opts.isSpeaking ? Math.sin(time * 7) * 0.05 : Math.sin(time * 1.4) * 0.015;
    rig.dryBundle.scale.setScalar(1 + Math.sin(time * 2.2) * 0.018);
    if (rig.sealWax) {
      rig.sealWax.scale.setScalar(1 + Math.sin(time * (opts.eraActive ? 10 : 2.8)) * (opts.eraActive ? 0.14 : 0.04));
    }
  } else {
    const hover = Math.sin(time * (opts.isSpeaking ? 3.8 : 2.1)) * 0.07;
    rig.deployedForm.position.y = 0.08 + hover;
    rig.deployedForm.rotation.z = Math.sin(time * 1.15) * 0.032;
    rig.orbiterGroup.rotation.y = time * (opts.eraActive ? 2.4 : 1.15);
    rig.orbiterGroup.rotation.x = Math.sin(time * 0.9) * 0.28;
    if (rig.armillaryRings) {
      rig.armillaryRings[0].rotation.z = time * (opts.eraActive ? 1.85 : 0.55);
      rig.armillaryRings[1].rotation.x = -0.55 + Math.sin(time * (opts.eraActive ? 2.6 : 0.85)) * 0.45;
    }
    if (rig.head) {
      rig.head.rotation.y = Math.sin(time * (opts.isSpeaking ? 2.4 : 0.9)) * 0.14;
      rig.head.rotation.x = opts.isSpeaking ? Math.sin(time * 6.2) * 0.075 : 0;
    }
    if (rig.sleeves) {
      for (let i = 0; i < rig.sleeves.length; i++) {
        const s = rig.sleeves[i];
        s.mesh.rotation.z =
          s.side * (0.42 + Math.sin(time * (opts.isSpeaking ? 4.8 : 1.8) + i) * (opts.isSpeaking ? 0.14 : 0.05));
      }
    }
    for (let i = 0; i < rig.orbitSuns.length; i++) {
      const a = (i / 3) * Math.PI * 2 + time * (opts.eraActive ? 2.2 : 1.4);
      const radial = 0.35 + Math.sin(a * 1.3 + i) * 0.04;
      rig.orbitSuns[i].position.set(
        Math.cos(a) * radial,
        Math.sin(a * 1.7) * 0.1,
        Math.sin(a) * radial
      );
    }
  }
}

export function createNpcModel(
  kind: NpcKind,
  mats: MaterialBank,
  disposables?: { dispose: () => void }[]
): THREE.Group {
  if (kind === 'sushen') {
    return createSusyaModel(mats, disposables);
  }
  const g = new THREE.Group();
  g.add(createContactShadow(mats, kind === 'elder' ? 1.38 : 1.1));

  const bodyRoot = new THREE.Group();
  g.add(bodyRoot);

  const animRefs: NpcAnimRig = { bodyRoot };

  if (kind === 'bubble') {
    // Rotifer Bubble: fluted translucent chalice lorica, pulsing mastax + twin chewing jaws,
    // ruby eye-spots w/ blinking lids, twin counter-rotating 10-blade ciliary crowns, 3-segment pedalium foot
    const loricaMat = new THREE.MeshPhysicalMaterial({
      color: 0x7be8f6,
      emissive: 0x0e7490,
      emissiveIntensity: 0.22,
      roughness: 0.09,
      clearcoat: 0.98,
      clearcoatRoughness: 0.05,
      ior: 1.36,
      transmission: mats.isSoftwareGl ? 0 : 0.46,
      thickness: 0.74,
      attenuationColor: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0.88,
    });
    mats.applyBioRimShader(loricaMat, 'npc-bubble', 0x7dd3fc, 0.36);

    const loricaProfile = [
      new THREE.Vector2(0.001, -0.58),
      new THREE.Vector2(0.11, -0.45),
      new THREE.Vector2(0.28, -0.18),
      new THREE.Vector2(0.42, 0.14),
      new THREE.Vector2(0.40, 0.44),
      new THREE.Vector2(0.45, 0.56),
      new THREE.Vector2(0.32, 0.62),
      new THREE.Vector2(0.001, 0.64),
    ];
    const loricaGeo = new THREE.LatheGeometry(loricaProfile, 30);
    const lPos = loricaGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const x = lPos.getX(i);
      const z = lPos.getZ(i);
      const y = lPos.getY(i);
      const ang = Math.atan2(z, x);
      const flute = 1 + Math.cos(ang * 6) * 0.055 * (1 - Math.abs(y) * 0.6);
      lPos.setXYZ(i, x * flute, y, z * flute);
    }
    prepareOrganicGeo(loricaGeo);
    const body = new THREE.Mesh(loricaGeo, loricaMat);
    body.position.y = 0.82;
    body.castShadow = true;
    bodyRoot.add(body);

    const collar = new THREE.Mesh(
      prepareOrganicGeo(new THREE.TorusGeometry(0.42, 0.045, 10, 26)),
      loricaMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.34;
    bodyRoot.add(collar);

    // Gilded filigree collar ring & 6 fluted crest pearls around Bubble's chalice lip
    const brassFiligree = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.015, 6, 28), mats.brushedMetalMat);
    brassFiligree.rotation.x = Math.PI / 2;
    brassFiligree.position.y = 1.335;
    bodyRoot.add(brassFiligree);
    const rivetGeo = new THREE.SphereGeometry(0.022, 8, 6);
    for (let r = 0; r < 6; r++) {
      const ang = (r / 6) * Math.PI * 2;
      const pearlRivet = new THREE.Mesh(rivetGeo, mats.webNodeMat);
      pearlRivet.position.set(Math.cos(ang) * 0.44, 1.33, Math.sin(ang) * 0.44);
      bodyRoot.add(pearlRivet);
    }

    const mastax = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 14, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.72,
        roughness: 0.25,
      })
    );
    mastax.position.set(0, 0.92, 0.05);
    bodyRoot.add(mastax);
    animRefs.mastax = mastax;

    // Articulated internal mastax trophi (twin chewing jaws) visible inside translucent lorica
    const jawMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const mastaxJaws: { mesh: THREE.Object3D; side: -1 | 1 }[] = [];
    for (let j = 0; j < 2; j++) {
      const side: -1 | 1 = j === 0 ? -1 : 1;
      const jaw = new THREE.Mesh(NPC_SHARED_GEOS.palpTiny, jawMat);
      jaw.position.set(side * 0.075, 0.98, 0.14);
      jaw.rotation.set(0.3, 0, side * 0.55);
      bodyRoot.add(jaw);
      mastaxJaws.push({ mesh: jaw, side });
    }
    animRefs.mastaxJaws = mastaxJaws;

    const stomach = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 0.24, 6, 10),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x065f46,
        emissiveIntensity: 0.42,
        roughness: 0.5,
      })
    );
    stomach.position.set(0, 0.68, -0.02);
    bodyRoot.add(stomach);

    // Paired rotifer ruby eyespots + glints + soft translucent lids on anterior collar
    const bEyeMat = new THREE.MeshPhysicalMaterial({
      color: 0x991b1b,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const bGlintMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const bubbleLids: THREE.Object3D[] = [];
    for (let e = 0; e < 2; e++) {
      const side = e === 0 ? -1 : 1;
      const eye = new THREE.Mesh(NPC_SHARED_GEOS.eyeSmall, bEyeMat);
      eye.position.set(side * 0.14, 1.26, 0.37);
      const glint = new THREE.Mesh(NPC_SHARED_GEOS.glint, bGlintMat);
      glint.scale.setScalar(0.65);
      glint.position.set(-0.01, 0.014, 0.028);
      eye.add(glint);
      const lid = new THREE.Mesh(NPC_SHARED_GEOS.lidSmall, loricaMat);
      lid.position.copy(eye.position);
      lid.rotation.x = -0.35;
      bodyRoot.add(eye, lid);
      bubbleLids.push(lid);
    }
    animRefs.lids = bubbleLids;

    // Twin counter-rotating trochal corona wheels w/ brass hub bezels
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });
    const npcCrownGeos = {
      ringGeo: prepareOrganicGeo(new THREE.TorusGeometry(0.24, 0.24 * 0.2, 8, 22)),
      bladeGeo: new THREE.BoxGeometry(0.24 * 0.16, 0.24 * 0.62, 0.24 * 0.06),
    };
    const crownHubGeo = new THREE.CylinderGeometry(0.052, 0.064, 0.05, 10);
    crownHubGeo.rotateX(Math.PI / 2);

    const crownA = buildCoronaWheel(0.24, crownMat, crownMat, 10, npcCrownGeos);
    crownA.rotation.x = Math.PI / 2;
    crownA.position.set(-0.22, 1.44, 0.08);
    crownA.name = 'spinCrown';
    crownA.add(new THREE.Mesh(crownHubGeo, mats.brushedMetalMat));
    bodyRoot.add(crownA);
    animRefs.spinCrownA = crownA;

    const crownB = buildCoronaWheel(0.24, crownMat, crownMat, 10, npcCrownGeos);
    crownB.rotation.x = Math.PI / 2;
    crownB.position.set(0.22, 1.44, 0.08);
    crownB.name = 'spinCrownB';
    crownB.add(new THREE.Mesh(crownHubGeo, mats.brushedMetalMat));
    bodyRoot.add(crownB);
    animRefs.spinCrownB = crownB;

    // Floating mist-pearl orbital waist halo around Bubble's goblet
    const waistHalo = new THREE.Group();
    waistHalo.position.y = 0.76;
    const microBeadGeo = new THREE.OctahedronGeometry(0.038, 0);
    for (let h = 0; h < 4; h++) {
      const ang = (h / 4) * Math.PI * 2;
      const bead = new THREE.Mesh(microBeadGeo, mats.webNodeMat);
      bead.position.set(Math.cos(ang) * 0.56, Math.sin(h * 1.7) * 0.08, Math.sin(ang) * 0.56);
      waistHalo.add(bead);
    }
    bodyRoot.add(waistHalo);
    animRefs.bubbleWaistHalo = waistHalo;

    // Articulated 3-segment pedalium foot + twin adhesive toes
    const pedalGrp = new THREE.Group();
    pedalGrp.position.set(0, 0.34, -0.02);
    bodyRoot.add(pedalGrp);
    animRefs.pedalium = pedalGrp;

    const footGeo = prepareOrganicGeo(new THREE.CylinderGeometry(0.065, 0.09, 0.24, 10));
    for (let s = 0; s < 2; s++) {
      const seg = new THREE.Mesh(footGeo, loricaMat);
      seg.position.set(0, -0.06 - s * 0.14, -0.04 - s * 0.08);
      seg.rotation.x = 0.35 + s * 0.25;
      pedalGrp.add(seg);
    }
    const toeGeo = new THREE.ConeGeometry(0.028, 0.16, 8);
    for (let t = 0; t < 2; t++) {
      const tx = t === 0 ? -0.055 : 0.055;
      const toe = new THREE.Mesh(toeGeo, crownMat);
      toe.position.set(tx, -0.28, -0.18);
      toe.rotation.x = -Math.PI * 0.78;
      pedalGrp.add(toe);
    }
  } else if (kind === 'umo') {
    // Snail Umo: True 3.25-whorl logarithmic helical shell + ruffled muscular foot + 4 eye/sensory stalks
    // + cornea glints & blinking eye-lids + animated radula mouth + satchel & swinging lantern
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xc2ad8d,
      roughness: 0.6,
      sheen: 0.76,
      sheenColor: new THREE.Color(0xfde68a),
      clearcoat: 0.46,
      clearcoatRoughness: 0.22,
      normalMap: mats.cuticleNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
    });
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.3,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
      iridescence: 0.45,
      iridescenceIOR: 1.4,
      normalMap: mats.cuticleNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
    });
    const leatherClaspMat = new THREE.MeshPhysicalMaterial({
      color: 0x5c341d,
      roughness: 0.54,
      roughnessMap: mats.rustRoughness,
      clearcoat: 0.38,
      normalMap: mats.barkNormal,
    });
    const eyeBulbMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a0f18,
      roughness: 0.04,
      clearcoat: 1.0,
    });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });

    const footProfile = [
      new THREE.Vector2(0.001, -0.78),
      new THREE.Vector2(0.18, -0.64),
      new THREE.Vector2(0.34, -0.28),
      new THREE.Vector2(0.38, 0.12),
      new THREE.Vector2(0.34, 0.52),
      new THREE.Vector2(0.24, 0.74),
      new THREE.Vector2(0.001, 0.84),
    ];
    const footGeo = new THREE.LatheGeometry(footProfile, 30);
    footGeo.rotateX(Math.PI / 2);
    const uFootPos = footGeo.attributes.position;
    for (let i = 0; i < uFootPos.count; i++) {
      const fx = uFootPos.getX(i);
      const fy = uFootPos.getY(i);
      const fz = uFootPos.getZ(i);
      const edgeRim = Math.min(1, Math.sqrt(fx * fx + fz * fz * 0.25) / 0.34);
      const wave = fy < 0.08 ? Math.sin(fz * 13.0) * 0.028 * edgeRim : 0;
      uFootPos.setXYZ(i, fx * (1 + wave * 0.5), fy + wave, fz);
    }
    prepareOrganicGeo(footGeo);
    const foot = new THREE.Mesh(footGeo, bodyMat);
    foot.scale.set(1.06, 0.56, 1.0);
    foot.position.set(0, 0.19, 0.05);
    foot.castShadow = true;
    foot.receiveShadow = true;
    bodyRoot.add(foot);
    animRefs.umoFoot = foot;

    const mucusRimCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0.04, 0.86),
        new THREE.Vector3(0.36, 0.035, 0.52),
        new THREE.Vector3(0.42, 0.03, 0.05),
        new THREE.Vector3(0.34, 0.032, -0.45),
        new THREE.Vector3(0, 0.038, -0.74),
        new THREE.Vector3(-0.34, 0.032, -0.45),
        new THREE.Vector3(-0.42, 0.03, 0.05),
        new THREE.Vector3(-0.36, 0.035, 0.52),
      ],
      true
    );
    const mucusRimGeo = prepareOrganicGeo(new THREE.TubeGeometry(mucusRimCurve, 32, 0.032, 8, true));
    const mucusRimMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6dcc8,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.72,
    });
    const mucusRim = new THREE.Mesh(mucusRimGeo, mucusRimMat);
    bodyRoot.add(mucusRim);

    const mantle = new THREE.Mesh(
      prepareOrganicGeo(new THREE.TorusGeometry(0.28, 0.06, 10, 22)),
      bodyMat
    );
    mantle.position.set(0, 0.48, 0.12);
    mantle.rotation.x = 0.52;
    bodyRoot.add(mantle);

    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.34, 0.62);
    bodyRoot.add(headGrp);
    animRefs.head = headGrp;

    const headDome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), bodyMat);
    headDome.scale.set(0.95, 0.85, 1.1);
    headGrp.add(headDome);

    // Sculpted anatomical radula odontophore & oral lip fold on ventral head
    const radulaShape = new THREE.Shape();
    radulaShape.moveTo(-0.072, 0.015);
    radulaShape.quadraticCurveTo(0, -0.058, 0.072, 0.015);
    radulaShape.quadraticCurveTo(0, -0.012, -0.072, 0.015);
    const radulaGeo = prepareOrganicGeo(
      new THREE.ExtrudeGeometry(radulaShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.01,
        bevelThickness: 0.012,
      })
    );
    radulaGeo.translate(0, 0, -0.022);
    const mouthFlap = new THREE.Mesh(radulaGeo, leatherClaspMat);
    mouthFlap.position.set(0, -0.052, 0.215);
    mouthFlap.rotation.set(0.22, 0, 0);
    headGrp.add(mouthFlap);
    animRefs.mouthFlap = mouthFlap;

    const upperStalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, 0.24, 0.12),
      new THREE.Vector3(0.13, 0.42, 0.16),
    ]);
    const upperStalkGeo = prepareOrganicGeo(new THREE.TubeGeometry(upperStalkCurve, 10, 0.028, 8, false));
    const eyecupCollarGeo = prepareOrganicGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.026, -0.045),
          new THREE.Vector2(0.036, -0.02),
          new THREE.Vector2(0.056, 0.008),
          new THREE.Vector2(0.048, 0.02),
        ],
        14
      )
    );
    const eyeSphereGeo = new THREE.SphereGeometry(0.052, 12, 10);
    const eyeLidGeo = new THREE.SphereGeometry(0.058, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const umoIrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mats.eyeIrisGoldTex,
      emissive: 0x78350f,
      emissiveIntensity: 0.24,
      roughness: 0.18,
    });
    const feelerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05, -0.06, 0.09),
      new THREE.Vector3(0.09, -0.09, 0.18),
    ]);
    const feelerGeo = prepareOrganicGeo(new THREE.TubeGeometry(feelerCurve, 7, 0.016, 6, false));
    const feelers: THREE.Object3D[] = [];
    const umoLids: THREE.Object3D[] = [];
    const umoEyes: THREE.Object3D[] = [];
    for (let side = -1; side <= 1; side += 2) {
      const stalk = new THREE.Mesh(upperStalkGeo, bodyMat);
      stalk.position.set(side * 0.09, 0.12, 0.08);
      if (side < 0) stalk.scale.x = -1;
      const eyecup = new THREE.Mesh(eyecupCollarGeo, bodyMat);
      eyecup.position.set(0.125, 0.40, 0.155);
      eyecup.rotation.set(0.28, 0, -0.22);
      const bulb = new THREE.Mesh(eyeSphereGeo, eyeBulbMat);
      bulb.position.set(0.13, 0.42, 0.16);
      const uIris = new THREE.Mesh(NPC_SHARED_GEOS.irisDisc, umoIrisMat);
      uIris.scale.setScalar(0.028);
      uIris.position.set(0.004, 0.002, 0.044);
      bulb.add(uIris);
      const glint = new THREE.Mesh(NPC_SHARED_GEOS.glint, glintMat);
      glint.scale.setScalar(0.75);
      glint.position.set(-0.015 * side, 0.02, 0.046);
      bulb.add(glint);
      const lid = new THREE.Mesh(eyeLidGeo, bodyMat);
      lid.position.copy(bulb.position);
      lid.rotation.x = -0.5;
      stalk.add(eyecup, bulb, lid);
      headGrp.add(stalk);
      umoEyes.push(bulb);
      umoLids.push(lid);
      if (side < 0) animRefs.antLeft = stalk;
      else animRefs.antRight = stalk;

      const feeler = new THREE.Mesh(feelerGeo, bodyMat);
      feeler.position.set(side * 0.11, -0.05, 0.16);
      if (side < 0) feeler.scale.x = -1;
      headGrp.add(feeler);
      feelers.push(feeler);
    }
    animRefs.feelers = feelers;
    animRefs.lids = umoLids;
    animRefs.npcEyes = umoEyes;

    const shell = new THREE.Mesh(createSnailShellGeometry(), shellMat);
    shell.position.set(0, 0.72, -0.14);
    shell.rotation.set(0.15, 0.4, Math.PI / 2 - 0.18);
    shell.scale.setScalar(1.38);
    shell.castShadow = true;
    shell.receiveShadow = true;
    bodyRoot.add(shell);
    animRefs.umoShell = shell;

    // Sculpted iridescent peristome aperture lip bezel on snail shell opening
    const shellLip = new THREE.Mesh(
      prepareOrganicGeo(new THREE.TorusGeometry(0.24, 0.028, 8, 20)),
      mats.brushedMetalMat
    );
    shellLip.position.set(-0.08, 0.56, 0.15);
    shellLip.rotation.set(0.28, 0.55, 0);
    bodyRoot.add(shellLip);

    const packShape = new THREE.Shape();
    packShape.moveTo(-0.15, -0.10);
    packShape.lineTo(0.15, -0.10);
    packShape.quadraticCurveTo(0.18, -0.10, 0.18, -0.06);
    packShape.lineTo(0.17, 0.08);
    packShape.quadraticCurveTo(0.16, 0.11, 0.12, 0.11);
    packShape.lineTo(-0.12, 0.11);
    packShape.quadraticCurveTo(-0.16, 0.11, -0.17, 0.08);
    packShape.lineTo(-0.18, -0.06);
    packShape.quadraticCurveTo(-0.18, -0.10, -0.15, -0.10);
    const packGeo = prepareOrganicGeo(
      new THREE.ExtrudeGeometry(packShape, {
        depth: 0.28,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.032,
        bevelThickness: 0.036,
      })
    );
    packGeo.translate(0, 0, -0.14);
    const pack = new THREE.Mesh(packGeo, mats.fabricMat);
    pack.position.set(0.42, 0.62, -0.12);
    pack.rotation.z = -0.18;
    pack.castShadow = true;

    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.14, 0.035);
    flapShape.lineTo(0.16, 0.035);
    flapShape.quadraticCurveTo(0.20, 0.03, 0.21, -0.02);
    flapShape.lineTo(0.20, -0.11);
    flapShape.quadraticCurveTo(0.08, -0.14, -0.14, -0.05);
    flapShape.closePath();
    const flapGeo = prepareOrganicGeo(
      new THREE.ExtrudeGeometry(flapShape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.015,
        bevelThickness: 0.018,
      })
    );
    flapGeo.translate(0, 0, -0.11);
    const clasp = new THREE.Mesh(flapGeo, leatherClaspMat);
    clasp.position.set(0.43, 0.72, -0.12);
    clasp.rotation.z = -0.18;
    clasp.castShadow = true;

    const packRivetGeo = new THREE.SphereGeometry(0.018, 6, 6);
    for (let r = 0; r < 2; r++) {
      const rz = r === 0 ? -0.12 : 0.12;
      const stud = new THREE.Mesh(packRivetGeo, mats.brushedMetalMat);
      stud.position.set(0.17, -0.01, rz);
      clasp.add(stud);
    }

    const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), mats.brushedMetalMat);
    buckle.position.set(0.63, 0.65, -0.12);
    buckle.rotation.y = Math.PI / 2;
    // Leather harness belt + brass strap rivet securing merchant pack
    const harnessStrap = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.018, 6, 22), leatherClaspMat);
    harnessStrap.position.set(0.06, 0.56, 0.02);
    harnessStrap.rotation.set(Math.PI / 2 - 0.22, 0.24, 0.12);
    bodyRoot.add(pack, clasp, buckle, harnessStrap);

    // Curved brass lantern crook arm & caged merchant lantern w/ LatheGeometry chimney & cupola cap
    const crookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.06, 0.64, 0.08),
      new THREE.Vector3(-0.26, 0.88, 0.15),
      new THREE.Vector3(-0.39, 0.94, 0.18),
    ]);
    const crookArm = new THREE.Mesh(
      new THREE.TubeGeometry(crookCurve, 10, 0.018, 7, false),
      mats.brushedMetalMat
    );
    bodyRoot.add(crookArm);

    const lanternPivot = new THREE.Group();
    lanternPivot.position.set(-0.39, 0.92, 0.18);
    const hook = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, 0.14, 6),
      mats.brushedMetalMat
    );
    hook.position.y = -0.07;
    const lanternGlassProfile = [
      new THREE.Vector2(0.001, -0.095),
      new THREE.Vector2(0.068, -0.09),
      new THREE.Vector2(0.092, -0.045),
      new THREE.Vector2(0.104, 0.0),
      new THREE.Vector2(0.090, 0.05),
      new THREE.Vector2(0.062, 0.092),
      new THREE.Vector2(0.001, 0.098),
    ];
    const lanternGlass = new THREE.Mesh(
      new THREE.LatheGeometry(lanternGlassProfile, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.55,
        roughness: 0.14,
      })
    );
    lanternGlass.position.y = -0.24;
    const lanternCageRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.112, 0.009, 6, 16),
      mats.brushedMetalMat
    );
    lanternCageRing.rotation.x = Math.PI / 2;
    lanternCageRing.position.y = -0.24;
    const lanternBaseCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.074, 0.011, 6, 14),
      mats.brushedMetalMat
    );
    lanternBaseCollar.rotation.x = Math.PI / 2;
    lanternBaseCollar.position.y = -0.33;
    const lanternCageV = new THREE.Mesh(
      new THREE.TorusGeometry(0.110, 0.008, 6, 16),
      mats.brushedMetalMat
    );
    lanternCageV.position.y = -0.24;
    const lanternCageV2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.110, 0.008, 6, 16),
      mats.brushedMetalMat
    );
    lanternCageV2.rotation.y = Math.PI / 2;
    lanternCageV2.position.y = -0.24;

    const lanternCapProfile = [
      new THREE.Vector2(0.001, 0.075),
      new THREE.Vector2(0.025, 0.062),
      new THREE.Vector2(0.078, 0.024),
      new THREE.Vector2(0.122, 0.0),
      new THREE.Vector2(0.095, -0.014),
      new THREE.Vector2(0.001, -0.014),
    ];
    const lanternCap = new THREE.Mesh(
      new THREE.LatheGeometry(lanternCapProfile, 12),
      mats.brushedMetalMat
    );
    lanternCap.position.y = -0.142;

    const lanternFinialProfile = [
      new THREE.Vector2(0.001, -0.065),
      new THREE.Vector2(0.024, -0.028),
      new THREE.Vector2(0.038, 0.0),
      new THREE.Vector2(0.001, 0.006),
    ];
    const lanternFinial = new THREE.Mesh(
      new THREE.LatheGeometry(lanternFinialProfile, 10),
      mats.brushedMetalMat
    );
    lanternFinial.position.y = -0.34;
    lanternPivot.add(
      hook,
      lanternCap,
      lanternGlass,
      lanternCageRing,
      lanternBaseCollar,
      lanternCageV,
      lanternCageV2,
      lanternFinial
    );
    bodyRoot.add(lanternPivot);
    animRefs.lantern = lanternPivot;
  } else if (kind === 'lucy') {
    // Droplet Lucy: Sculpted living water-teardrop spirit with double concentric surface-tension meniscus,
    // glowing inner nucleus, curved blinking eyelids, worried water-brows, trembling lip arc & halo beads
    const dropProfile = [
      new THREE.Vector2(0.001, 0.02),
      new THREE.Vector2(0.44, 0.05),
      new THREE.Vector2(0.56, 0.24),
      new THREE.Vector2(0.52, 0.56),
      new THREE.Vector2(0.36, 0.92),
      new THREE.Vector2(0.16, 1.18),
      new THREE.Vector2(0.04, 1.32),
      new THREE.Vector2(0.001, 1.36),
    ];
    const dropGeo = prepareOrganicGeo(new THREE.LatheGeometry(dropProfile, 30));
    const drop = new THREE.Mesh(dropGeo, mats.lucyMat);
    drop.castShadow = true;
    bodyRoot.add(drop);

    const meniscus = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.032, 8, 24),
      mats.webNodeMat
    );
    meniscus.rotation.x = Math.PI / 2;
    meniscus.position.y = 0.04;
    const meniscusOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.018, 6, 28),
      mats.webNodeMat
    );
    meniscusOuter.rotation.x = Math.PI / 2;
    meniscusOuter.position.y = 0.025;
    bodyRoot.add(meniscus, meniscusOuter);
    animRefs.meniscus = meniscus;
    animRefs.meniscusOuter = meniscusOuter;

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xe0f7ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.35,
        roughness: 0.12,
      })
    );
    core.position.y = 0.48;
    bodyRoot.add(core);
    animRefs.mastax = core;

    // Inner refractive surface-tension mantle shell + twisted bi-helical caustic vortex ribbon inside Lucy
    const innerMantleGeo = prepareOrganicGeo(new THREE.LatheGeometry(dropProfile, 22));
    innerMantleGeo.scale(0.82, 0.84, 0.82);
    const innerMantleMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.65,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    mats.applyBioCausticShader(innerMantleMat, 'lucy-inner-mantle-v1', 1.15);
    const innerMantle = new THREE.Mesh(innerMantleGeo, innerMantleMat);
    innerMantle.position.y = 0.06;
    bodyRoot.add(innerMantle);

    const causticCollarProfile = [
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.55, 0.028),
      new THREE.Vector2(0.68, 0.012),
      new THREE.Vector2(0.76, 0.036),
      new THREE.Vector2(0.82, 0.005),
      new THREE.Vector2(0.42, 0.0),
    ];
    const causticCollar = new THREE.Mesh(
      prepareOrganicGeo(new THREE.LatheGeometry(causticCollarProfile, 26)),
      innerMantleMat
    );
    causticCollar.position.y = 0.018;
    bodyRoot.add(causticCollar);

    const lucyVortexCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.32, -0.1, 0),
      new THREE.Vector3(0, 0.08, 0.34),
      new THREE.Vector3(-0.32, 0.14, 0),
      new THREE.Vector3(0, -0.08, -0.34),
      new THREE.Vector3(0.32, -0.1, 0),
    ]);
    const coreRing = new THREE.Mesh(
      new THREE.TubeGeometry(lucyVortexCurve, 28, 0.015, 6, true),
      mats.webNodeMat
    );
    coreRing.position.y = 0.48;
    coreRing.rotation.set(0.48, 0.2, 0);
    bodyRoot.add(coreRing);
    animRefs.lucyCoreRing = coreRing;

    const tipCrown = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.014, 6, 16),
      mats.webNodeMat
    );
    tipCrown.rotation.x = Math.PI / 2;
    tipCrown.position.y = 1.18;
    bodyRoot.add(tipCrown);

    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: 0x082f49,
      roughness: 0.05,
      clearcoat: 1.0,
    });
    const glintMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.95,
    });
    const lucyIrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mats.eyeIrisCyanTex,
      emissive: 0x0e7490,
      emissiveIntensity: 0.34,
      roughness: 0.14,
    });
    const lucyEyes: THREE.Object3D[] = [];
    const lucyLids: THREE.Object3D[] = [];
    const lucyBrows: { mesh: THREE.Object3D; side: -1 | 1; baseRotZ: number; baseY: number }[] = [];
    for (let e = 0; e < 2; e++) {
      const side: -1 | 1 = e === 0 ? -1 : 1;
      const eye = new THREE.Mesh(NPC_SHARED_GEOS.eyeLarge, eyeMat);
      eye.scale.setScalar(0.92);
      eye.position.set(side * 0.17, 0.56, 0.44);
      const lIris = new THREE.Mesh(NPC_SHARED_GEOS.irisDisc, lucyIrisMat);
      lIris.scale.setScalar(0.046);
      lIris.position.set(side * 0.008, 0.005, 0.068);
      eye.add(lIris);
      const glint = new THREE.Mesh(NPC_SHARED_GEOS.glint, glintMat);
      glint.position.set(-0.02, 0.03, 0.072);
      eye.add(glint);
      const lid = new THREE.Mesh(NPC_SHARED_GEOS.lidLarge, mats.lucyMat);
      lid.scale.setScalar(0.92);
      lid.position.copy(eye.position);
      lid.rotation.x = -0.45;
      const brow = new THREE.Mesh(NPC_SHARED_GEOS.browCaps, mats.webNodeMat);
      const browRotZ = Math.PI / 2 + side * 0.28;
      brow.position.set(side * 0.17, 0.68, 0.43);
      brow.rotation.set(0.18, 0, browRotZ);
      bodyRoot.add(eye, lid, brow);
      lucyEyes.push(eye);
      lucyLids.push(lid);
      lucyBrows.push({ mesh: brow, side, baseRotZ: browRotZ, baseY: 0.68 });
    }
    animRefs.npcEyes = lucyEyes;
    animRefs.lids = lucyLids;
    animRefs.brows = lucyBrows;

    const lip = new THREE.Mesh(NPC_SHARED_GEOS.mouthArc, mats.webNodeMat);
    lip.position.set(0, 0.42, 0.48);
    lip.rotation.set(Math.PI + 0.1, 0, 0);
    bodyRoot.add(lip);
    animRefs.mouthFlap = lip;

    const haloGrp = new THREE.Group();
    haloGrp.position.y = 0.72;
    const pearlDropGeo = prepareOrganicGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.001, -0.055),
          new THREE.Vector2(0.042, -0.02),
          new THREE.Vector2(0.038, 0.022),
          new THREE.Vector2(0.015, 0.062),
          new THREE.Vector2(0.001, 0.085),
        ],
        10
      )
    );
    const pearlInst = new THREE.InstancedMesh(pearlDropGeo, mats.webNodeMat, 12);
    const lucyDummy = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rad = 0.66 + (i % 2) * 0.09;
      lucyDummy.position.set(Math.cos(a) * rad, Math.sin(i * 1.9) * 0.18, Math.sin(a) * rad);
      lucyDummy.rotation.set(0.18 * Math.sin(i), a, 0.14 * Math.cos(i));
      lucyDummy.scale.setScalar(i % 3 === 0 ? 1.15 : 0.76);
      lucyDummy.updateMatrix();
      pearlInst.setMatrixAt(i, lucyDummy.matrix);
    }
    pearlInst.instanceMatrix.needsUpdate = true;
    pearlInst.computeBoundingSphere();
    haloGrp.add(pearlInst);
    bodyRoot.add(haloGrp);
    animRefs.haloPearls = haloGrp;
  } else if (kind === 'dunya') {
    // Daphnia Dunya: Bivalved translucent amber carapace, 3 brood pearls & pulsing heart,
    // compound faceted eye w/ glint & blinking lid, oral labrum, 2-segment elbowed swimming antennae
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde68a,
      emissive: 0x92400e,
      emissiveIntensity: 0.16,
      roughness: 0.14,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      ior: 1.38,
      transmission: mats.isSoftwareGl ? 0 : 0.5,
      thickness: 0.55,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });
    mats.applyBioRimShader(shellMat, 'npc-dunya', 0xfef08a, 0.3);

    const carapaceGeo = sculptDunyaCarapaceGeometry();
    const carapace = new THREE.Mesh(carapaceGeo, shellMat);
    carapace.position.set(0, 0.8, 0);
    carapace.castShadow = true;
    bodyRoot.add(carapace);

    const eggMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });

    // Sculpted dorsal bivalve ridge seam + ventral chitinous carapace margin setae (InstancedMesh, 1 draw call)
    const dorsalKeel = new THREE.Mesh(
      prepareOrganicGeo(new THREE.TorusGeometry(0.52, 0.022, 6, 24, Math.PI * 1.3)),
      eggMat
    );
    dorsalKeel.scale.set(0.55, 1.24, 1.04);
    dorsalKeel.position.set(0, 0.8, -0.04);
    dorsalKeel.rotation.set(0.25, Math.PI / 2, 0);
    bodyRoot.add(dorsalKeel);

    const carapaceSetaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.018, -0.042, -0.028),
      new THREE.Vector3(0.032, -0.088, -0.068),
    ]);
    const carapaceSetaGeo = prepareOrganicGeo(new THREE.TubeGeometry(carapaceSetaCurve, 6, 0.007, 5, false));
    const carapaceSetaInst = new THREE.InstancedMesh(carapaceSetaGeo, eggMat, 32);
    const dunyaDummy = new THREE.Object3D();
    for (let s = 0; s < 32; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const t = Math.floor(s / 2) / 15;
      const ang = -0.35 + t * 2.55;
      dunyaDummy.position.set(side * (0.16 + Math.sin(t * Math.PI) * 0.14), 0.78 - Math.cos(ang) * 0.56, Math.sin(ang) * 0.48 - 0.05);
      dunyaDummy.rotation.set(0.35 + t * 0.4, side * 0.35, -side * 0.32);
      if (side < 0) dunyaDummy.scale.set(-0.9, 0.9, 0.9);
      else dunyaDummy.scale.set(0.9, 0.9, 0.9);
      dunyaDummy.updateMatrix();
      carapaceSetaInst.setMatrixAt(s, dunyaDummy.matrix);
    }
    carapaceSetaInst.instanceMatrix.needsUpdate = true;
    carapaceSetaInst.computeBoundingSphere();
    bodyRoot.add(carapaceSetaInst);

    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), shellMat);
    crest.scale.set(0.68, 1.05, 1.18);
    crest.position.set(0, 1.24, 0.22);
    bodyRoot.add(crest);

    const spinaProfile = [
      new THREE.Vector2(0.058, 0.0),
      new THREE.Vector2(0.038, 0.18),
      new THREE.Vector2(0.018, 0.42),
      new THREE.Vector2(0.001, 0.60),
    ];
    const spina = new THREE.Mesh(prepareOrganicGeo(new THREE.LatheGeometry(spinaProfile, 10)), shellMat);
    spina.position.set(0, 0.52, -0.36);
    spina.rotation.x = -Math.PI * 0.68;
    bodyRoot.add(spina);

    // Faceted dark compound eye + 14 InstancedMesh ommatidia facets + brass bezel ring + curved blinking lid
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 12),
      new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.05, clearcoat: 1.0 })
    );
    eye.position.set(0, 1.24, 0.44);
    const ommatidiaGeo = new THREE.SphereGeometry(0.022, 6, 5);
    const ommatidiaInst = new THREE.InstancedMesh(
      ommatidiaGeo,
      new THREE.MeshPhysicalMaterial({ color: 0x1e1b4b, emissive: 0x78350f, emissiveIntensity: 0.25, roughness: 0.08, clearcoat: 1.0 }),
      14
    );
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let f = 0; f < 14; f++) {
      const fy = 1 - (f / 13) * 0.72;
      const fr = Math.sqrt(Math.max(0, 1 - fy * fy));
      const fTheta = goldenAngle * f;
      dunyaDummy.position.set(Math.cos(fTheta) * fr * 0.098, Math.sin(fTheta) * fr * 0.098, fy * 0.102);
      dunyaDummy.rotation.set(0, 0, 0);
      dunyaDummy.scale.setScalar(1.0);
      dunyaDummy.updateMatrix();
      ommatidiaInst.setMatrixAt(f, dunyaDummy.matrix);
    }
    ommatidiaInst.instanceMatrix.needsUpdate = true;
    ommatidiaInst.computeBoundingSphere();
    eye.add(ommatidiaInst);

    const eyeBezel = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 6, 18), mats.brushedMetalMat);
    eyeBezel.position.set(0, 1.24, 0.47);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const glintOffsets: readonly [number, number, number][] = [
      [-0.032, 0.035, 0.095],
      [0.03, 0.028, 0.096],
      [0, -0.02, 0.102],
    ];
    for (let gIdx = 0; gIdx < glintOffsets.length; gIdx++) {
      const [gx, gy, gz] = glintOffsets[gIdx];
      const gl = new THREE.Mesh(NPC_SHARED_GEOS.glint, glintMat);
      gl.scale.setScalar(0.65);
      gl.position.set(gx, gy, gz);
      eye.add(gl);
    }
    const eyeLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      shellMat
    );
    eyeLid.position.copy(eye.position);
    eyeLid.rotation.x = -0.48;
    bodyRoot.add(eye, eyeBezel, eyeLid);
    animRefs.lids = [eyeLid];

    const antMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42 });
    const labrum = new THREE.Mesh(NPC_SHARED_GEOS.mouthArc, antMat);
    labrum.position.set(0, 1.02, 0.44);
    labrum.rotation.set(Math.PI + 0.1, 0, 0);
    bodyRoot.add(labrum);
    animRefs.mouthFlap = labrum;

    const heart = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfca5a5,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
      })
    );
    heart.position.set(0, 0.98, 0.14);
    bodyRoot.add(heart);
    animRefs.mastax = heart;

    const eggGeo = new THREE.SphereGeometry(0.075, 10, 8);
    const eggOffsets: readonly [number, number, number][] = [
      [0, 0.9, -0.18],
      [-0.08, 0.78, -0.24],
      [0.08, 0.76, -0.14],
    ];
    for (let eIdx = 0; eIdx < eggOffsets.length; eIdx++) {
      const [ex, ey, ez] = eggOffsets[eIdx];
      const egg = new THREE.Mesh(eggGeo, eggMat);
      egg.position.set(ex, ey, ez);
      bodyRoot.add(egg);
    }

    const thoracicLimbs: THREE.Object3D[] = [];
    const limbGeo = new THREE.CylinderGeometry(0.012, 0.018, 0.26, 5);
    for (let l = 0; l < 4; l++) {
      const limb = new THREE.Mesh(limbGeo, eggMat);
      limb.position.set(0, 0.42 + l * 0.09, 0.18 - l * 0.08);
      limb.rotation.x = 0.8;
      bodyRoot.add(limb);
      thoracicLimbs.push(limb);
    }
    animRefs.thoracicLimbs = thoracicLimbs;

    // 2-segment elbowed swimming 2nd antennae w/ plumose terminal feather setae fans
    const stalkSegGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.24, 7);
    const branchCurveA = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.18, 0.16, 0.1),
      new THREE.Vector3(0.36, 0.22, -0.05),
    ]);
    const branchCurveB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.22, 0.04, 0.14),
      new THREE.Vector3(0.4, -0.08, 0.12),
    ]);
    const antGeoA = prepareOrganicGeo(new THREE.TubeGeometry(branchCurveA, 8, 0.018, 6, false));
    const antGeoB = prepareOrganicGeo(new THREE.TubeGeometry(branchCurveB, 7, 0.014, 6, false));
    const setaeFanCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.04, 0.08, -0.02),
      new THREE.Vector3(0.06, 0.18, -0.05),
    ]);
    const setaeFanGeo = prepareOrganicGeo(new THREE.TubeGeometry(setaeFanCurve, 6, 0.014, 5, false));
    const dunyaPlumes: THREE.Object3D[] = [];
    for (let side = -1; side <= 1; side += 2) {
      const antGrp = new THREE.Group();
      antGrp.position.set(side * 0.2, 1.12, 0.28);
      if (side < 0) antGrp.scale.x = -1;
      const baseSeg = new THREE.Mesh(stalkSegGeo, antMat);
      baseSeg.position.set(0.08, 0.08, 0.04);
      baseSeg.rotation.z = -0.78;
      const elbow = new THREE.Group();
      elbow.position.set(0.16, 0.16, 0.08);
      elbow.add(new THREE.Mesh(antGeoA, antMat), new THREE.Mesh(antGeoB, antMat));
      const plumeSpecs: readonly [number, number, number, number][] = [
        [0.36, 0.22, -0.05, 0.4],
        [0.4, -0.08, 0.12, -0.35],
      ];
      for (let pIdx = 0; pIdx < plumeSpecs.length; pIdx++) {
        const [px, py, pz, tilt] = plumeSpecs[pIdx];
        const plume = new THREE.Mesh(setaeFanGeo, eggMat);
        plume.position.set(px, py, pz);
        plume.rotation.set(0, 0, -Math.PI * 0.42 + tilt);
        elbow.add(plume);
        dunyaPlumes.push(plume);
      }
      antGrp.add(baseSeg, elbow);
      bodyRoot.add(antGrp);
      if (side < 0) {
        animRefs.antLeft = antGrp;
        animRefs.antLeftElbow = elbow;
      } else {
        animRefs.antRight = antGrp;
        animRefs.antRightElbow = elbow;
      }
    }
    animRefs.dunyaPlumes = dunyaPlumes;
  } else if (kind === 'semyon') {
    // Philosopher Dust Mite Semyon: Woolly hysterosoma + propodosoma + deterministic dorsal bristles +
    // 8 articulated mite legs + blinking eyes/brows + articulated chelicerae palps + brass monocle & swaying chain + scroll & quill
    const miteMat = new THREE.MeshPhysicalMaterial({
      color: 0xa8a29e,
      roughness: 0.88,
      sheen: 0.95,
      sheenColor: new THREE.Color(0xf5f5f4),
      normalMap: mats.furNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    const shieldMat = new THREE.MeshPhysicalMaterial({
      color: 0x78716c,
      roughness: 0.56,
      clearcoat: 0.35,
      normalMap: mats.cuticleNormal,
    });
    const bristleMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.45 });

    const hystero = new THREE.Mesh(prepareOrganicGeo(new THREE.SphereGeometry(0.56, 22, 16)), miteMat);
    hystero.scale.set(1.06, 0.72, 1.16);
    hystero.position.set(0, 0.5, -0.06);
    hystero.castShadow = true;
    bodyRoot.add(hystero);

    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.45, 0.56);
    bodyRoot.add(headGrp);
    animRefs.head = headGrp;

    const propo = new THREE.Mesh(prepareOrganicGeo(new THREE.SphereGeometry(0.3, 16, 12)), shieldMat);
    propo.scale.set(1.02, 0.76, 1.08);
    propo.castShadow = true;
    headGrp.add(propo);

    // Blinking eyes + wise eyebrows + articulated chelicerae/pedipalps + brass monocle w/ chain
    const sEyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.06, clearcoat: 1.0 });
    const sGlintMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const sIrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mats.eyeIrisGoldTex,
      emissive: 0x78350f,
      emissiveIntensity: 0.22,
      roughness: 0.2,
    });
    const sEyes: THREE.Object3D[] = [];
    const sLids: THREE.Object3D[] = [];
    const sBrows: { mesh: THREE.Object3D; side: -1 | 1; baseRotZ: number; baseY: number }[] = [];
    const sPalps: { mesh: THREE.Object3D; side: -1 | 1; baseRotX: number; baseRotZ: number }[] = [];
    for (let e = 0; e < 2; e++) {
      const side: -1 | 1 = e === 0 ? -1 : 1;
      const eye = new THREE.Mesh(NPC_SHARED_GEOS.eyeMed, sEyeMat);
      eye.scale.setScalar(0.75);
      eye.position.set(side * 0.16, 0.08, 0.25);
      const sIris = new THREE.Mesh(NPC_SHARED_GEOS.irisDisc, sIrisMat);
      sIris.scale.setScalar(0.036);
      sIris.position.set(side * 0.006, 0.004, 0.056);
      eye.add(sIris);
      const gl = new THREE.Mesh(NPC_SHARED_GEOS.glint, sGlintMat);
      gl.scale.setScalar(0.65);
      gl.position.set(-0.014, 0.02, 0.06);
      eye.add(gl);
      const lid = new THREE.Mesh(NPC_SHARED_GEOS.lidMed, shieldMat);
      lid.scale.setScalar(0.75);
      lid.position.copy(eye.position);
      lid.rotation.x = -0.45;
      const brow = new THREE.Mesh(NPC_SHARED_GEOS.browCaps, bristleMat);
      const baseRotZ = Math.PI / 2 - side * 0.16;
      brow.position.set(side * 0.16, 0.16, 0.24);
      brow.rotation.set(0.15, 0, baseRotZ);
      headGrp.add(eye, lid, brow);
      sEyes.push(eye);
      sLids.push(lid);
      sBrows.push({ mesh: brow, side, baseRotZ, baseY: 0.16 });

      // Articulated 2-segment chelate pedipalps flanking mouthparts
      const palpGeo = sculptSemyonPedipalpGeo();
      const palp = new THREE.Mesh(palpGeo, bristleMat);
      if (side < 0) palp.scale.x = -1;
      palp.position.set(side * 0.095, -0.05, 0.27);
      palp.rotation.set(0.28, 0, -side * 0.18);
      headGrp.add(palp);
      sPalps.push({ mesh: palp, side, baseRotX: 0.28, baseRotZ: -side * 0.18 });
    }
    animRefs.npcEyes = sEyes;
    animRefs.lids = sLids;
    animRefs.brows = sBrows;
    animRefs.palps = sPalps;

    const monocleRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.022, 8, 18),
      mats.brushedMetalMat
    );
    monocleRim.position.set(0.17, 0.09, 0.31);
    const monocleGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.13, 16),
      mats.glassPaneMat
    );
    monocleGlass.position.copy(monocleRim.position);
    const spectacleBridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.03, 0.11, 0.305),
      new THREE.Vector3(-0.01, 0.135, 0.295),
      new THREE.Vector3(-0.08, 0.11, 0.27),
    ]);
    const spectacleBridge = new THREE.Mesh(
      new THREE.TubeGeometry(spectacleBridgeCurve, 8, 0.011, 6, false),
      mats.brushedMetalMat
    );
    // Tiny scholar velvet cap & spectacle temple bridge on Semyon
    const scholarCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
      mats.fabricMat
    );
    scholarCap.position.set(0, 0.18, -0.04);
    scholarCap.rotation.x = -0.18;
    const capTassel = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.12, 6), mats.brushedMetalMat);
    capTassel.position.set(0.16, 0.24, -0.05);
    capTassel.rotation.z = -0.45;
    headGrp.add(scholarCap, capTassel, spectacleBridge);

    const chainPivot = new THREE.Group();
    chainPivot.position.set(0.28, 0.03, 0.28);
    const chainArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.009, 5, 14, Math.PI * 0.78),
      mats.brushedMetalMat
    );
    chainArc.position.set(0.05, -0.1, -0.06);
    chainArc.rotation.set(0.2, -0.4, Math.PI * 0.9);
    chainPivot.add(chainArc);
    headGrp.add(monocleRim, monocleGlass, chainPivot);
    animRefs.monocleChain = chainPivot;

    // 8 articulated mite legs w/ tarsal tips grounded cleanly around him
    const legUpperGeo = new THREE.CylinderGeometry(0.032, 0.042, 0.36, 7);
    const legLowerGeo = new THREE.CylinderGeometry(0.018, 0.028, 0.36, 6);
    const tarsusFootGeo = new THREE.SphereGeometry(0.024, 6, 6);
    const miteLegs: THREE.Object3D[] = [];
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const legGrp = new THREE.Group();
      legGrp.position.set(side * 0.44, 0.34, 0.38 - row * 0.26);
      const upper = new THREE.Mesh(legUpperGeo, shieldMat);
      upper.rotation.z = -side * 0.88;
      upper.position.set(side * 0.15, -0.05, 0);
      const lower = new THREE.Mesh(legLowerGeo, bristleMat);
      lower.rotation.z = side * 0.28;
      lower.position.set(side * 0.32, -0.22, 0);
      const pad = new THREE.Mesh(tarsusFootGeo, shieldMat);
      pad.position.set(side * 0.37, -0.38, 0);
      legGrp.add(upper, lower, pad);
      bodyRoot.add(legGrp);
      miteLegs.push(legGrp);
    }
    animRefs.miteLegs = miteLegs;

    // Feathered dorsal sensory bristles (store deterministic baseRotZ!) + 18 InstancedMesh hysterosoma setae
    const setaGeo = sculptSemyonPlumoseBristleGeo();
    const bristles: { mesh: THREE.Object3D; baseRotZ: number }[] = [];
    const bristleSpecs = [
      [-0.3, 0.78, -0.25, -0.6, 0.5],
      [0.3, 0.78, -0.25, -0.6, -0.5],
      [-0.22, 0.72, -0.58, -0.9, 0.3],
      [0.22, 0.72, -0.58, -0.9, -0.3],
    ];
    for (let b = 0; b < bristleSpecs.length; b++) {
      const spec = bristleSpecs[b];
      const br = new THREE.Mesh(setaGeo, bristleMat);
      br.position.set(spec[0], spec[1], spec[2]);
      br.rotation.set(spec[3], 0, spec[4]);
      bodyRoot.add(br);
      bristles.push({ mesh: br, baseRotZ: spec[4] });
    }
    animRefs.bristles = bristles;

    const microSetaInst = new THREE.InstancedMesh(setaGeo, bristleMat, 18);
    const semyonDummy = new THREE.Object3D();
    for (let s = 0; s < 18; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const row = Math.floor(s / 2);
      const zOff = 0.22 - row * 0.095;
      const lat = 0.34 + Math.sin((row / 8) * Math.PI) * 0.16;
      semyonDummy.position.set(side * lat, 0.62 - (row % 3) * 0.05, zOff);
      semyonDummy.rotation.set(-0.45 - row * 0.07, side * 0.32, -side * (0.58 + (row % 2) * 0.14));
      semyonDummy.scale.setScalar(0.34 + (s % 3) * 0.05);
      semyonDummy.updateMatrix();
      microSetaInst.setMatrixAt(s, semyonDummy.matrix);
    }
    microSetaInst.instanceMatrix.needsUpdate = true;
    microSetaInst.computeBoundingSphere();
    bodyRoot.add(microSetaInst);

    // Rolled parchment scroll w/ brass spindle finials, ribbon & contoured feather quill
    const scrollGrp = new THREE.Group();
    scrollGrp.rotation.set(0, 0.42, Math.PI / 2);
    scrollGrp.position.set(0.55, 0.1, 0.52);
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 14), mats.parchmentMat);
    scroll.castShadow = true;
    const rodGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.74, 8);
    const scrollRod = new THREE.Mesh(rodGeo, mats.brushedMetalMat);
    const finialGeo = new THREE.SphereGeometry(0.042, 8, 8);
    for (let f = 0; f < 2; f++) {
      const ry = f === 0 ? -0.38 : 0.38;
      const fin = new THREE.Mesh(finialGeo, mats.brushedMetalMat);
      fin.position.y = ry;
      scrollGrp.add(fin);
    }
    const scrollSeal = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.012, 6, 16), mats.rustedMetalMat);
    scrollSeal.rotation.x = Math.PI / 2;
    scrollGrp.add(scroll, scrollRod, scrollSeal);

    const quillGrp = new THREE.Group();
    quillGrp.position.set(0.72, 0.2, 0.44);
    quillGrp.rotation.set(-0.35, 0.2, -0.62);
    const quillShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.42, 6), bristleMat);
    const quillVane = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.34, 2, 4), mats.featherMat);
    quillVane.position.set(0, 0.1, 0.01);
    const quillNib = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 6), mats.brushedMetalMat);
    quillNib.rotation.x = Math.PI;
    quillNib.position.y = -0.22;
    quillGrp.add(quillShaft, quillVane, quillNib);
    bodyRoot.add(scrollGrp, quillGrp);
    animRefs.semyonScroll = scrollGrp;
    animRefs.semyonQuill = quillGrp;
  } else if (kind === 'gosha') {
    // Sleek Swimmer/Cockroach Gosha: sculpted pronotum + split glossy elytra + veined inner hindwings +
    // compound eyes w/ blinking lids + articulated labial palps + 6 hierarchical 2-segment legs + caudal cerci
    const carapaceMat = new THREE.MeshPhysicalMaterial({
      color: 0x713b20,
      roughness: 0.2,
      roughnessMap: mats.rustRoughness,
      clearcoat: 0.96,
      clearcoatRoughness: 0.08,
      iridescence: 0.38,
      iridescenceIOR: 1.42,
      anisotropy: 0.4,
      normalMap: mats.cuticleNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: 0xa1582d,
      roughness: 0.34,
      clearcoat: 0.72,
    });
    const innerWingMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef3c7,
      roughness: 0.16,
      clearcoat: 0.85,
      iridescence: 0.65,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
    });

    // Layered sculpted curved elytra w/ raised branching venation ribs & sculpted veined membranous hindwings
    const elytronVenationGeo = (() => {
      const medianCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 0.14, 0.56),
        new THREE.Vector3(0.06, 0.22, 0.12),
        new THREE.Vector3(0.03, 0.16, -0.42),
        new THREE.Vector3(0.0, 0.06, -0.72),
      ]);
      const radialCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.06, 0.21, 0.24),
        new THREE.Vector3(0.14, 0.18, -0.14),
        new THREE.Vector3(0.1, 0.1, -0.52),
      ]);
      const crossCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.03, 0.21, 0.05),
        new THREE.Vector3(0.13, 0.17, -0.02),
      ]);
      return prepareOrganicGeo(
        mergeNormalizedParts([
          toGeoMergePart(new THREE.TubeGeometry(medianCurve, 10, 0.015, 5, false)),
          toGeoMergePart(new THREE.TubeGeometry(radialCurve, 8, 0.011, 5, false)),
          toGeoMergePart(new THREE.TubeGeometry(crossCurve, 5, 0.0085, 5, false)),
        ])
      );
    })();
    const hindWingVeinGeo = (() => {
      const vCostal = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0.54),
        new THREE.Vector3(0.09, 0.052, 0.06),
        new THREE.Vector3(0.12, 0.025, -0.46),
      ]);
      const vAnal = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0.52),
        new THREE.Vector3(0.02, 0.044, -0.04),
        new THREE.Vector3(-0.02, 0.018, -0.44),
      ]);
      return prepareOrganicGeo(
        mergeNormalizedParts([
          toGeoMergePart(new THREE.TubeGeometry(vCostal, 9, 0.009, 5, false)),
          toGeoMergePart(new THREE.TubeGeometry(vAnal, 9, 0.0075, 5, false)),
        ])
      );
    })();
    const elytra: THREE.Object3D[] = [];
    const innerWings: THREE.Object3D[] = [];
    for (let w = 0; w < 2; w++) {
      const side: -1 | 1 = w === 0 ? -1 : 1;
      const elytronGrp = new THREE.Group();
      elytronGrp.position.set(side * 0.18, 0.44, -0.14);
      elytronGrp.rotation.y = side * -0.05;
      const elytron = new THREE.Mesh(sculptGoshaElytronGeometry(side), carapaceMat);
      elytron.castShadow = true;
      const rib = new THREE.Mesh(elytronVenationGeo, trimMat);
      if (side < 0) rib.scale.x = -1;
      elytronGrp.add(elytron, rib);
      bodyRoot.add(elytronGrp);
      elytra.push(elytronGrp);

      const wingGrp = new THREE.Group();
      wingGrp.position.set(side * 0.14, 0.44, -0.18);
      wingGrp.rotation.y = side * -0.08;
      const wingMembrane = new THREE.Mesh(sculptGoshaInnerWingGeometry(side), innerWingMat);
      const wingVeins = new THREE.Mesh(hindWingVeinGeo, trimMat);
      if (side < 0) wingVeins.scale.x = -1;
      wingGrp.add(wingMembrane, wingVeins);
      bodyRoot.add(wingGrp);
      innerWings.push(wingGrp);
    }
    animRefs.elytra = elytra;
    animRefs.innerWings = innerWings;

    // Triangular dorsal scutellum shield bridging pronotum and elytra suture
    const scutellum = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 3), trimMat);
    scutellum.rotation.set(-Math.PI / 2, Math.PI, 0);
    scutellum.scale.set(1.2, 1.0, 0.28);
    scutellum.position.set(0, 0.56, 0.34);
    bodyRoot.add(scutellum);

    const pronotum = new THREE.Mesh(prepareOrganicGeo(new THREE.SphereGeometry(0.38, 18, 14)), trimMat);
    pronotum.scale.set(1.18, 0.46, 0.92);
    pronotum.position.set(0, 0.48, 0.52);
    pronotum.castShadow = true;
    const pronotumCrest = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.016, 6, 20), mats.brushedMetalMat);
    pronotumCrest.rotation.x = Math.PI / 2;
    pronotumCrest.scale.set(1.16, 0.9, 1);
    pronotumCrest.position.set(0, 0.51, 0.52);
    bodyRoot.add(pronotum, pronotumCrest);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), carapaceMat);
    head.scale.set(1.05, 0.78, 0.95);
    head.position.set(0, 0.4, 0.84);
    bodyRoot.add(head);
    animRefs.head = head;

    const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.05, clearcoat: 1.0 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
    const antMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.32 });
    const gIrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mats.eyeIrisTex,
      emissive: 0x164e63,
      emissiveIntensity: 0.22,
      roughness: 0.18,
    });
    const gEyes: THREE.Object3D[] = [];
    const gLids: THREE.Object3D[] = [];
    const gPalps: { mesh: THREE.Object3D; side: -1 | 1; baseRotX: number; baseRotZ: number }[] = [];
    const goshaPalpCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.02, -0.025, 0.05),
      new THREE.Vector3(0.01, -0.04, 0.1),
    ]);
    const goshaPalpGeo = prepareOrganicGeo(
      mergeNormalizedParts([
        toGeoMergePart(new THREE.TubeGeometry(goshaPalpCurve, 6, 0.012, 5, false)),
        (() => {
          const bulb = toGeoMergePart(new THREE.SphereGeometry(0.018, 6, 6));
          bulb.translate(0.01, -0.04, 0.1);
          return bulb;
        })(),
      ])
    );
    for (let e = 0; e < 2; e++) {
      const side: -1 | 1 = e === 0 ? -1 : 1;
      const eye = new THREE.Mesh(NPC_SHARED_GEOS.eyeMed, eyeMat);
      eye.scale.setScalar(0.95);
      eye.position.set(side * 0.14, 0.04, 0.11);
      const gIris = new THREE.Mesh(NPC_SHARED_GEOS.irisDisc, gIrisMat);
      gIris.scale.setScalar(0.038);
      gIris.position.set(side * 0.006, 0.004, 0.056);
      eye.add(gIris);
      const gl = new THREE.Mesh(NPC_SHARED_GEOS.glint, glintMat);
      gl.scale.setScalar(0.7);
      gl.position.set(-0.015 * side, 0.02, 0.06);
      eye.add(gl);
      const lid = new THREE.Mesh(NPC_SHARED_GEOS.lidMed, carapaceMat);
      lid.scale.setScalar(0.95);
      lid.position.copy(eye.position);
      lid.rotation.x = -0.45;
      head.add(eye, lid);
      gEyes.push(eye);
      gLids.push(lid);

      const palp = new THREE.Mesh(goshaPalpGeo, antMat);
      if (side < 0) palp.scale.x = -1;
      palp.position.set(side * 0.08, -0.06, 0.16);
      palp.rotation.set(0.32, 0, -side * 0.24);
      head.add(palp);
      gPalps.push({ mesh: palp, side, baseRotX: 0.32, baseRotZ: -side * 0.24 });
    }
    animRefs.npcEyes = gEyes;
    animRefs.lids = gLids;
    animRefs.palps = gPalps;

    const antCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.18, 0.18, 0.42),
      new THREE.Vector3(0.42, 0.24, 0.82),
      new THREE.Vector3(0.62, 0.14, 1.08),
    ]);
    const antGeo = prepareOrganicGeo(new THREE.TubeGeometry(antCurve, 12, 0.016, 6, false));
    const antTipGeo = new THREE.SphereGeometry(0.026, 6, 6);
    for (let a = 0; a < 2; a++) {
      const side = a === 0 ? -1 : 1;
      const ant = new THREE.Mesh(antGeo, antMat);
      ant.position.set(side * 0.12, 0.45, 0.88);
      const antTip = new THREE.Mesh(antTipGeo, trimMat);
      antTip.position.set(0.62, 0.14, 1.08);
      ant.add(antTip);
      if (side < 0) ant.scale.x = -1;
      ant.castShadow = true;
      bodyRoot.add(ant);
      if (side < 0) animRefs.antLeft = ant;
      else animRefs.antRight = ant;
    }

    // 6 hierarchical 2-segment running legs (hip -> femur -> tibiaPivot w/ tarsal spurs) + deterministic baseRotX
    const femurGeo = new THREE.CylinderGeometry(0.024, 0.032, 0.28, 6);
    const tibiaWithSpursGeo = (() => {
      const parts: THREE.BufferGeometry[] = [
        toGeoMergePart(new THREE.CylinderGeometry(0.014, 0.022, 0.32, 6)),
      ];
      const spurProto = new THREE.ConeGeometry(0.008, 0.075, 4);
      for (let s = 0; s < 3; s++) {
        const spur = toGeoMergePart(spurProto, false);
        spur.rotateX(-0.95);
        spur.translate(0, -0.03 - s * 0.075, -0.028);
        parts.push(spur);
      }
      spurProto.dispose();
      return prepareOrganicGeo(mergeNormalizedParts(parts));
    })();
    const goshaLegs: NonNullable<NpcAnimRig['goshaLegs']> = [];
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const hip = new THREE.Group();
      hip.position.set(side * 0.32, 0.32, 0.38 - row * 0.42);
      const baseRotX = 0.16 - row * 0.18;
      hip.rotation.x = baseRotX;
      const femur = new THREE.Mesh(femurGeo, trimMat);
      femur.position.set(side * 0.11, -0.02, 0);
      femur.rotation.z = -side * 1.1;
      const tibia = new THREE.Group();
      tibia.position.set(side * 0.22, -0.05, 0);
      const tibiaMesh = new THREE.Mesh(tibiaWithSpursGeo, antMat);
      tibiaMesh.position.set(side * 0.05, -0.14, -row * 0.03);
      tibiaMesh.rotation.z = side * 0.35;
      tibia.add(tibiaMesh);
      hip.add(femur, tibia);
      bodyRoot.add(hip);
      goshaLegs.push({ hip, tibia, baseRotX, side, row });
    }
    animRefs.goshaLegs = goshaLegs;

    const cerci: THREE.Object3D[] = [];
    for (let c = 0; c < 2; c++) {
      const side = c === 0 ? -1 : 1;
      const cercus = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.22, 6), antMat);
      cercus.position.set(side * 0.14, 0.38, -0.92);
      cercus.rotation.set(-Math.PI * 0.56, side * 0.35, 0);
      bodyRoot.add(cercus);
      cerci.push(cercus);
    }
    animRefs.cerci = cerci;
  } else if (kind === 'fleas') {
    // Trio of Siphonaptera acrobat fleas w/ 4 tergite rings, pronotal comb, circus sash & feather crests, hierarchical resilin legs
    const fMat = new THREE.MeshPhysicalMaterial({
      color: 0x8a3412,
      roughness: 0.22,
      clearcoat: 0.94,
      clearcoatRoughness: 0.1,
      iridescence: 0.28,
      normalMap: mats.cuticleNormal,
    });
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.35 });
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.05, clearcoat: 1.0 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const fleaGroups: NonNullable<NpcAnimRig['fleas']> = [];

    const specs = [
      { x: -0.5, y: 0.08, z: 0.06, yaw: 0.38 },
      { x: 0.02, y: 0.22, z: 0.24, yaw: -0.1 },
      { x: 0.52, y: 0.04, z: -0.1, yaw: -0.45 },
    ];
    const abdomenGeo = new THREE.SphereGeometry(0.26, 14, 12);
    const fleaHeadGeo = new THREE.SphereGeometry(0.14, 12, 10);
    const segRingGeo = new THREE.TorusGeometry(0.22, 0.018, 6, 14);
    const combSpineGeo = new THREE.ConeGeometry(0.012, 0.075, 5);
    const sashGeo = new THREE.TorusGeometry(0.23, 0.026, 6, 16);
    const crestPlumeGeo = new THREE.ConeGeometry(0.045, 0.22, 5);
    const femurGeo = new THREE.CapsuleGeometry(0.035, 0.2, 6, 8);
    const tibiaGeo = new THREE.CylinderGeometry(0.014, 0.022, 0.26, 5);
    for (let spIdx = 0; spIdx < specs.length; spIdx++) {
      const sp = specs[spIdx];
      const flea = new THREE.Group();
      flea.position.set(sp.x, sp.y, sp.z);
      flea.rotation.y = sp.yaw;

      const abdomen = new THREE.Mesh(abdomenGeo, fMat);
      abdomen.scale.set(0.55, 1.08, 1.32);
      abdomen.position.set(0, 0.38, -0.05);
      abdomen.castShadow = true;
      flea.add(abdomen);

      // Acrobat livery sash & feathered crest differentiating the three performers
      const sash = new THREE.Mesh(sashGeo, spIdx === 1 ? mats.brushedMetalMat : mats.fabricMat);
      sash.scale.set(0.58, 1.08, 0.9);
      sash.position.set(0, 0.38, -0.01);
      flea.add(sash);

      const plume = new THREE.Mesh(crestPlumeGeo, mats.featherMat);
      plume.position.set(0, 0.62, 0.14);
      plume.rotation.set(-0.35 - spIdx * 0.12, 0, (spIdx - 1) * 0.28);
      flea.add(plume);

      // 4 tergite segment overlap rings
      for (let r = 0; r < 4; r++) {
        const segRing = new THREE.Mesh(segRingGeo, limbMat);
        const sFactor = 0.72 + Math.sin(((r + 0.5) / 4) * Math.PI) * 0.32;
        segRing.scale.set(0.56 * sFactor, 1.04 * sFactor, 0.85);
        segRing.position.set(0, 0.38, 0.1 - r * 0.12);
        flea.add(segRing);
      }

      // Pronotal ctenidium comb spines behind head
      for (let c = -2; c <= 2; c++) {
        const spine = new THREE.Mesh(combSpineGeo, limbMat);
        spine.position.set(c * 0.032, 0.54, 0.14);
        spine.rotation.x = -0.75;
        flea.add(spine);
      }

      const head = new THREE.Mesh(fleaHeadGeo, fMat);
      head.scale.set(0.62, 0.92, 1.15);
      head.position.set(0, 0.44, 0.25);
      flea.add(head);

      const femurs: THREE.Object3D[] = [];
      const tibias: THREE.Object3D[] = [];
      const lids: THREE.Object3D[] = [];
      const palps: THREE.Object3D[] = [];
      for (let e = 0; e < 2; e++) {
        const side = e === 0 ? -1 : 1;
        const eye = new THREE.Mesh(NPC_SHARED_GEOS.eyeSmall, eyeMat);
        eye.scale.setScalar(0.85);
        eye.position.set(side * 0.072, 0.02, 0.06);
        const gl = new THREE.Mesh(NPC_SHARED_GEOS.glint, glintMat);
        gl.scale.setScalar(0.55);
        gl.position.set(-0.008 * side, 0.012, 0.026);
        eye.add(gl);
        const lid = new THREE.Mesh(NPC_SHARED_GEOS.lidSmall, fMat);
        lid.scale.setScalar(0.85);
        lid.position.copy(eye.position);
        lid.rotation.x = -0.45;
        head.add(eye, lid);
        lids.push(lid);

        const palp = new THREE.Mesh(NPC_SHARED_GEOS.palpTiny, limbMat);
        palp.position.set(side * 0.04, -0.08, 0.11);
        palp.rotation.set(0.65, 0, -side * 0.2);
        head.add(palp);
        palps.push(palp);

        // Hierarchical resilin jumping hind legs (hip -> femur -> tibiaPivot)
        const hip = new THREE.Group();
        hip.position.set(side * 0.12, 0.28, -0.08);
        hip.rotation.set(-0.65, 0, side * 0.28);
        const femur = new THREE.Mesh(femurGeo, fMat);
        femur.position.set(0, -0.09, -0.05);
        const tibiaPivot = new THREE.Group();
        tibiaPivot.position.set(side * 0.02, -0.18, -0.08);
        const tibia = new THREE.Mesh(tibiaGeo, limbMat);
        tibia.position.set(0, -0.12, -0.04);
        tibia.rotation.x = 0.55;
        tibiaPivot.add(tibia);
        hip.add(femur, tibiaPivot);
        flea.add(hip);
        femurs.push(hip);
        tibias.push(tibiaPivot);
      }

      bodyRoot.add(flea);
      fleaGroups.push({ grp: flea, femurs, tibias, lids, palps, head, baseY: sp.y });
    }
    animRefs.fleas = fleaGroups;
  } else {
    // Elder Tikhon: Ancient moss-draped tardigrade matriarch with scarred armor plates, silver wisdom cirri,
    // articulated buccal snout & mouth papillae, blinking eyelids + mossy brows, and 8 hierarchical lobopod legs + 32 claws
    const elderSkinMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9b86c,
      emissive: 0x5c4212,
      emissiveIntensity: 0.28,
      roughness: 0.62,
      sheen: 0.85,
      sheenColor: new THREE.Color(0xfef3c7),
      transmission: mats.isSoftwareGl ? 0 : 0.16,
      thickness: 0.9,
      attenuationColor: new THREE.Color(0xfcd34d),
      normalMap: mats.cuticleNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
    });
    mats.applyBioRimShader(elderSkinMat, 'npc-elder', 0xfcd34d, 0.32);

    const armorMat = new THREE.MeshPhysicalMaterial({
      color: 0xb99148,
      roughness: 0.46,
      clearcoat: 0.68,
      clearcoatRoughness: 0.24,
      normalMap: mats.cuticleNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x4d7c0f,
      roughness: 0.95,
      normalMap: mats.mossNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    const sporeMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const cirriMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.32,
      sheen: 0.9,
      sheenColor: new THREE.Color(0xfef3c7),
    });

    const torsoGeo = prepareOrganicGeo(new THREE.CapsuleGeometry(0.5, 0.92, 12, 20));
    torsoGeo.rotateX(Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, elderSkinMat);
    torso.scale.set(1.12, 0.92, 1.0);
    torso.position.set(0, 0.52, 0);
    torso.castShadow = true;
    bodyRoot.add(torso);

    const elderPlates: { mesh: THREE.Object3D; baseY: number }[] = [];
    const elderPlateStudGeo = new THREE.SphereGeometry(0.024, 6, 6);
    const elderPlateZ = [0.44, 0.12, -0.22, -0.54];
    for (let idx = 0; idx < elderPlateZ.length; idx++) {
      const tz = elderPlateZ[idx];
      const py = 0.68 - idx * 0.02;
      const p = new THREE.Mesh(
        sculptTergitePlateGeometry(0.58 - idx * 0.03, 0.31, 0.26, 22, 14),
        armorMat
      );
      p.position.set(0, py, tz);
      p.castShadow = true;
      // Weathered brass rivets flanking Elder's dorsal tergite plates
      for (let r = 0; r < 2; r++) {
        const rx = r === 0 ? -0.24 : 0.24;
        const stud = new THREE.Mesh(elderPlateStudGeo, mats.brushedMetalMat);
        stud.position.set(rx, 0.19, 0.02);
        p.add(stud);
      }
      bodyRoot.add(p);
      elderPlates.push({ mesh: p, baseY: py });
    }
    animRefs.elderPlates = elderPlates;

    const mossCloak = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), mossMat);
    mossCloak.scale.set(1.15, 0.42, 1.38);
    mossCloak.position.set(0, 0.96, -0.14);
    mossCloak.castShadow = true;
    bodyRoot.add(mossCloak);

    // Gnarled sovereign moss-wood staff topped w/ brass cradle & amber dew crystal
    const staffPivot = new THREE.Group();
    staffPivot.position.set(0.68, 0.42, 0.64);
    staffPivot.rotation.set(0.14, 0, -0.12);
    const staffShaftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.44, 0),
      new THREE.Vector3(-0.04, 0.12, 0.03),
      new THREE.Vector3(0.03, 0.56, -0.02),
    ]);
    const staffShaft = new THREE.Mesh(new THREE.TubeGeometry(staffShaftCurve, 10, 0.032, 7, false), mats.woodMat);
    const staffCollar = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 6, 14), mats.brushedMetalMat);
    staffCollar.rotation.x = Math.PI / 2;
    staffCollar.position.set(0.03, 0.54, -0.02);
    const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), sporeMat);
    staffOrb.position.set(0.03, 0.65, -0.02);
    staffPivot.add(staffShaft, staffCollar, staffOrb);
    bodyRoot.add(staffPivot);
    animRefs.elderStaff = staffPivot;

    const elderSpores: THREE.Object3D[] = [];
    const elderSporeStalkGeo = new THREE.CylinderGeometry(0.014, 0.022, 0.28, 6);
    const elderSporeBulbGeo = new THREE.SphereGeometry(0.048, 8, 8);
    const elderSporeSpecs = [
      [-0.22, 1.12, -0.05, 0.18],
      [0.2, 1.14, -0.26, -0.2],
      [0.02, 1.16, -0.42, 0.08],
    ];
    for (let s = 0; s < elderSporeSpecs.length; s++) {
      const sp = elderSporeSpecs[s];
      const sporePivot = new THREE.Group();
      sporePivot.position.set(sp[0], sp[1] - 0.14, sp[2]);
      const stalk = new THREE.Mesh(elderSporeStalkGeo, mossMat);
      stalk.position.set(0, 0.14, 0);
      stalk.rotation.z = sp[3];
      const bulb = new THREE.Mesh(elderSporeBulbGeo, sporeMat);
      bulb.position.set(-Math.sin(sp[3]) * 0.14, 0.28, 0);
      sporePivot.add(stalk, bulb);
      bodyRoot.add(sporePivot);
      elderSpores.push(sporePivot);
    }
    animRefs.elderSpores = elderSpores;

    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.24, 14), armorMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.46, 0.95);
    bodyRoot.add(snout);
    animRefs.elderSnout = snout;

    const mouthFlap = new THREE.Mesh(NPC_SHARED_GEOS.mouthArc, armorMat);
    mouthFlap.position.set(0, 0.41, 1.07);
    mouthFlap.rotation.set(Math.PI + 0.12, 0, 0);
    bodyRoot.add(mouthFlap);
    animRefs.mouthFlap = mouthFlap;

    // 3 pairs of silver-white wisdom cirri framing Elder's face
    const cirriGeo = new THREE.ConeGeometry(0.016, 0.24, 6);
    const elderCirri: NonNullable<NpcAnimRig['elderCirri']> = [];
    const elderCirriSpecs = [
      [-1, 0.56, 0.72, 0.45],
      [1, 0.56, 0.72, -0.45],
      [-1, 0.46, 0.78, 0.7],
      [1, 0.46, 0.78, -0.7],
      [-1, 0.36, 0.74, 0.95],
      [1, 0.36, 0.74, -0.95],
    ];
    for (let c = 0; c < elderCirriSpecs.length; c++) {
      const ec = elderCirriSpecs[c];
      const side: -1 | 1 = ec[0] < 0 ? -1 : 1;
      const cirrus = new THREE.Mesh(cirriGeo, cirriMat);
      cirrus.position.set(side * 0.34, ec[1], ec[2]);
      cirrus.rotation.set(0.35, 0, ec[3]);
      bodyRoot.add(cirrus);
      elderCirri.push({ mesh: cirrus, side, baseRotZ: ec[3] });
    }
    animRefs.elderCirri = elderCirri;

    const elderEyes: THREE.Object3D[] = [];
    const elderLids: THREE.Object3D[] = [];
    const elderBrows: { mesh: THREE.Object3D; side: -1 | 1 }[] = [];
    const eEyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0a1014, roughness: 0.05, clearcoat: 1.0 });
    const eIrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mats.eyeIrisGoldTex,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    });
    const eGlintMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.9,
    });
    const browGeo = new THREE.CapsuleGeometry(0.04, 0.16, 6, 8);
    for (let e = 0; e < 2; e++) {
      const side: -1 | 1 = e === 0 ? -1 : 1;
      const eye = new THREE.Mesh(NPC_SHARED_GEOS.eyeLarge, eEyeMat);
      eye.position.set(side * 0.24, 0.66, 0.82);
      const eIris = new THREE.Mesh(NPC_SHARED_GEOS.irisDisc, eIrisMat);
      eIris.scale.setScalar(0.052);
      eIris.position.set(side * 0.008, 0.004, 0.072);
      eye.add(eIris);
      const glint = new THREE.Mesh(NPC_SHARED_GEOS.glint, eGlintMat);
      glint.scale.setScalar(1.25);
      glint.position.set(-0.025, 0.032, 0.078);
      eye.add(glint);
      const lid = new THREE.Mesh(NPC_SHARED_GEOS.lidLarge, elderSkinMat);
      lid.position.copy(eye.position);
      lid.rotation.x = -0.45;
      const brow = new THREE.Mesh(browGeo, mossMat);
      brow.position.set(side * 0.25, 0.77, 0.8);
      brow.rotation.set(0.15, side * 0.25, Math.PI / 2 - side * 0.18);
      bodyRoot.add(eye, lid, brow);
      elderEyes.push(eye);
      elderLids.push(lid);
      elderBrows.push({ mesh: brow, side });
    }
    animRefs.elderEyes = elderEyes;
    animRefs.lids = elderLids;
    animRefs.elderBrows = elderBrows;

    // 8 hierarchical elder lobopod legs (hip -> femur -> tibiaPivot -> footPivot) + merged 4-claw clusters (-24 draw calls)
    const femurGeo = new THREE.CapsuleGeometry(0.1, 0.14, 7, 10);
    const tibiaGeo = new THREE.CapsuleGeometry(0.08, 0.11, 6, 8);
    const eClawGeo = new THREE.ConeGeometry(0.02, 0.088, 6);
    const eClawMat = new THREE.MeshPhysicalMaterial({ color: 0x451a03, roughness: 0.2, clearcoat: 0.8 });
    const buildElderFootClawsGeo = (side: -1 | 1): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (let c = 0; c < 4; c++) {
        const part = toGeoMergePart(eClawGeo, false);
        const spread = (c - 1.5) * 0.024;
        part.rotateX(Math.PI * 0.72);
        part.rotateZ(-side * 0.14 + (c - 1.5) * 0.08);
        part.translate(spread + side * 0.015, -0.02, 0.03);
        parts.push(part);
      }
      return mergeNormalizedParts(parts);
    };
    const leftClawsGeo = buildElderFootClawsGeo(-1);
    const rightClawsGeo = buildElderFootClawsGeo(1);
    eClawGeo.dispose();

    const elderLegs: NonNullable<NpcAnimRig['elderLegs']> = [];
    const elderLegCoords: readonly [number, number, -1 | 1, number][] = [
      [-0.44, 0.44, -1, 0],
      [0.44, 0.44, 1, 0],
      [-0.51, 0.08, -1, 1],
      [0.51, 0.08, 1, 1],
      [-0.48, -0.28, -1, 2],
      [0.48, -0.28, 1, 2],
      [-0.34, -0.66, -1, 3],
      [0.34, -0.66, 1, 3],
    ];
    for (let i = 0; i < elderLegCoords.length; i++) {
      const [lx, lz, side, row] = elderLegCoords[i];
      const hip = new THREE.Group();
      hip.position.set(lx, 0.3, lz);
      const baseHipZ = side * 0.38;
      hip.rotation.z = baseHipZ;
      const femur = new THREE.Mesh(femurGeo, elderSkinMat);
      femur.position.set(side * 0.04, -0.06, 0);
      femur.castShadow = true;
      const tibia = new THREE.Group();
      tibia.position.set(side * 0.06, -0.15, 0);
      const tibiaMesh = new THREE.Mesh(tibiaGeo, armorMat);
      tibiaMesh.position.set(0, -0.06, 0);
      const foot = new THREE.Group();
      foot.position.set(0, -0.13, 0.03);
      foot.add(new THREE.Mesh(side < 0 ? leftClawsGeo : rightClawsGeo, eClawMat));
      tibia.add(tibiaMesh, foot);
      hip.add(femur, tibia);
      bodyRoot.add(hip);
      elderLegs.push({ hip, tibia, foot, side, row, baseHipZ });
    }
    animRefs.elderLegs = elderLegs;
  }

  g.userData.npcRig = animRefs;
  if (disposables) {
    collectOwnedObjectDisposables(g, mats, disposables);
  }
  return g;
}

/**
 * Living per-frame biomechanical NPC choreography with speaking & playerAction reactivity + 3-tier LOD throttling.
 */
export function animateNpcModel(
  mesh: THREE.Group,
  kind: NpcKind,
  time: number,
  distSq: number,
  playerPos?: THREE.Vector3,
  options?: { isSpeaking?: boolean; playerAction?: ActionGesture }
) {
  const tier = computeLodTier(distSq, 144, 484);
  if (tier === 2) return;

  if (kind === 'sushen') {
    return;
  }

  const isSpeaking = Boolean(options?.isSpeaking);
  const playerAction: ActionGesture = options?.playerAction ?? 'none';
  const refs = mesh.userData.npcRig as NpcAnimRig | undefined;
  if (!refs) return;

  const prevTime = refs.lastAnimTime ?? time;
  const rawDt = time - prevTime;
  const npcDt = rawDt > 0 && rawDt < 0.2 ? rawDt : 0.016;
  refs.lastAnimTime = time;

  // Friendly proximity head-turn / gentle orientation toward Tikhon when within ~6m (dt-damped)
  if (playerPos && distSq < 36 && kind !== 'fleas') {
    const targetYaw = Math.atan2(playerPos.x - mesh.position.x, playerPos.z - mesh.position.z);
    let diff = targetYaw - refs.bodyRoot.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnRate = isSpeaking ? 5.6 : 2.6;
    refs.bodyRoot.rotation.y += diff * (1 - Math.exp(-turnRate * npcDt));
  }

  const talkBoost = isSpeaking ? 1.55 : 1.0;
  const nearSalute = distSq < 36 && playerAction === 'flourish';
  const nearCurious = distSq < 36 && playerAction === 'spray';

  // Universal eyelid blinking w/ per-species period desync & asymmetric fast-close / gentle-open curve
  if (refs.lids && tier === 0) {
    const period =
      kind === 'elder' ? 5.2 : kind === 'umo' ? 4.4 : kind === 'semyon' ? 4.8 : kind === 'lucy' ? 3.5 : 3.9;
    const phaseOffset =
      kind === 'elder' ? 0.7 : kind === 'umo' ? 1.9 : kind === 'semyon' ? 2.6 : kind === 'dunya' ? 1.1 : 0.3;
    const mod = ((time + phaseOffset) % period + period) % period;
    const win = 0.19;
    let blinkAmt = 0;
    if (mod > period - win) {
      const bp = (mod - (period - win)) / win;
      blinkAmt =
        bp < 0.32 ? Math.sin((bp / 0.32) * (Math.PI * 0.5)) : Math.cos(((bp - 0.32) / 0.68) * (Math.PI * 0.5));
    }
    const lidPitch = -0.46 + blinkAmt * 0.85;
    for (let i = 0; i < refs.lids.length; i++) {
      refs.lids[i].rotation.x = lidPitch;
    }
  }

  // Universal NPC eye saccades & subtle player gaze tracking (dt-damped)
  const trackedEyes = refs.npcEyes ?? refs.elderEyes;
  if (trackedEyes && tier === 0) {
    const saccadeStep = Math.floor(time * 1.15);
    let gazeYaw = Math.sin(saccadeStep * 9.17 + (kind === 'umo' ? 1.3 : 0.4)) * 0.12;
    let gazePitch = Math.cos(saccadeStep * 5.43) * 0.06;
    if (playerPos && distSq < 64) {
      const targetYaw = Math.atan2(playerPos.x - mesh.position.x, playerPos.z - mesh.position.z);
      let relYaw = targetYaw - refs.bodyRoot.rotation.y;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      gazeYaw = Math.max(-0.26, Math.min(0.26, relYaw * 0.38)) + gazeYaw * 0.35;
      gazePitch += isSpeaking ? 0.06 : 0.02;
    }
    for (let i = 0; i < trackedEyes.length; i++) {
      trackedEyes[i].rotation.y = THREE.MathUtils.damp(trackedEyes[i].rotation.y, gazeYaw, 10, npcDt);
      trackedEyes[i].rotation.x = THREE.MathUtils.damp(trackedEyes[i].rotation.x, gazePitch, 10, npcDt);
    }
  }

  // Universal brows & palps reactivity when close
  if (refs.brows && tier === 0) {
    const lift = (isSpeaking ? 0.022 : 0) + (nearCurious ? 0.018 : 0);
    for (let i = 0; i < refs.brows.length; i++) {
      const br = refs.brows[i];
      br.mesh.position.y = br.baseY + lift + Math.sin(time * (isSpeaking ? 4.2 : 1.5)) * 0.008;
      br.mesh.rotation.z = br.baseRotZ + (isSpeaking ? Math.sin(time * 5.2 + i) * 0.08 : 0);
    }
  }
  if (refs.palps && tier === 0) {
    const freq = isSpeaking ? 10.5 : 2.6;
    const amp = isSpeaking ? 0.24 : 0.07;
    for (let i = 0; i < refs.palps.length; i++) {
      const p = refs.palps[i];
      p.mesh.rotation.x = p.baseRotX + Math.sin(time * freq + i * 1.4) * amp;
      p.mesh.rotation.z = p.baseRotZ + Math.cos(time * freq * 0.8 + i) * amp * 0.5;
    }
  }

  if (kind === 'bubble') {
    const excite = nearSalute || nearCurious ? 1.75 : talkBoost;
    const targetCrownSpeed = 8.5 * excite;
    refs.crownSpeed = THREE.MathUtils.damp(refs.crownSpeed ?? targetCrownSpeed, targetCrownSpeed, 5.5, npcDt);
    refs.crownPhase = (refs.crownPhase ?? time * 8.5) + refs.crownSpeed * npcDt;
    const cPhase = refs.crownPhase;
    const cWobble = Math.sin(time * 2.8) * (isSpeaking ? 0.2 : 0.08);
    if (refs.spinCrownA) {
      refs.spinCrownA.rotation.z = cPhase;
      refs.spinCrownA.rotation.y = cWobble;
    }
    if (refs.spinCrownB) {
      refs.spinCrownB.rotation.z = -cPhase;
      refs.spinCrownB.rotation.y = -cWobble;
    }
    const targetHaloSpeed = isSpeaking ? 1.85 : 0.95;
    refs.haloPhase = (refs.haloPhase ?? time * 0.95) + targetHaloSpeed * npcDt;
    if (refs.bubbleWaistHalo && tier === 0) {
      refs.bubbleWaistHalo.rotation.y = -refs.haloPhase;
      refs.bubbleWaistHalo.rotation.x = Math.sin(time * 1.45) * 0.06;
      refs.bubbleWaistHalo.position.y = 0.76 + Math.sin(time * 2.6) * 0.035;
    }
    if (refs.pedalium && tier === 0) {
      refs.pedalium.rotation.y = Math.sin(time * 3.1 - 0.35) * 0.17;
      refs.pedalium.rotation.x = Math.cos(time * 2.4 - 0.25) * 0.1;
      refs.pedalium.rotation.z = -Math.sin(time * 1.9 - 0.4) * 0.13;
    }
    if (refs.mastax && tier === 0) {
      const mFreq = isSpeaking ? 13 : 6.5;
      const mPulse = Math.sin(time * mFreq);
      const mScale = 1 + (mPulse > 0 ? mPulse * 0.18 : mPulse * 0.1) * (isSpeaking ? 1.15 : 0.85);
      refs.mastax.scale.setScalar(mScale);
    }
    if (refs.mastaxJaws && tier === 0) {
      const chewFreq = isSpeaking ? 15 : 8;
      const chew = Math.sin(time * chewFreq) * 0.36;
      const chewPitch = Math.cos(time * chewFreq - 0.3) * 0.18;
      for (let i = 0; i < refs.mastaxJaws.length; i++) {
        const j = refs.mastaxJaws[i];
        j.mesh.rotation.z = j.side * (0.55 + chew);
        j.mesh.rotation.x = 0.3 + chewPitch;
      }
    }
    const bob = Math.sin(time * (isSpeaking ? 3.8 : 2.4));
    refs.bodyRoot.position.y = bob * (isSpeaking ? 0.09 : 0.06);
    refs.bodyRoot.rotation.z = Math.sin(time * 1.9) * (isSpeaking ? 0.065 : 0.035);
    refs.bodyRoot.rotation.x = Math.cos(time * 2.1) * 0.03;
  } else if (kind === 'umo') {
    const breath = Math.sin(time * 1.4);
    const footWave = Math.sin(time * 1.9);
    const duckAmt = nearSalute ? 0.08 : 0;
    refs.bodyRoot.scale.set(
      1 + breath * 0.022 + duckAmt,
      1 - breath * 0.015 - duckAmt,
      1 + breath * 0.022 + duckAmt
    );
    if (refs.umoFoot && tier === 0) {
      refs.umoFoot.scale.set(1.06 + footWave * 0.024, 0.56 - footWave * 0.015, 1.0 + Math.cos(time * 1.9) * 0.022);
      refs.umoFoot.position.z = 0.05 + footWave * 0.014;
    }
    if (refs.umoShell && tier === 0) {
      // Heavy shell counter-rocks lazily with lag behind foot wave & speech nod
      const shellRockZ = Math.sin(time * 1.4 - 0.55) * (isSpeaking ? 0.048 : 0.026);
      const shellRockX = Math.cos(time * 1.9 - 0.65) * 0.024;
      refs.umoShell.rotation.set(0.15 + shellRockX, 0.4, Math.PI / 2 - 0.18 + shellRockZ);
    }
    if (refs.head && tier === 0) {
      refs.head.rotation.y = Math.sin(time * (isSpeaking ? 2.6 : 0.95)) * (isSpeaking ? 0.16 : 0.085);
      refs.head.rotation.x = isSpeaking
        ? Math.sin(time * 6.5) * 0.07
        : nearSalute
          ? 0.12
          : Math.sin(time * 1.4 - 0.25) * 0.032;
      refs.head.rotation.z = Math.sin(time * 0.95 - 0.35) * 0.04;
    }
    if (refs.mouthFlap && tier === 0) {
      const mouthOpen = isSpeaking ? Math.abs(Math.sin(time * 10.2)) * 0.42 : Math.max(0, Math.sin(time * 1.6)) * 0.09;
      refs.mouthFlap.scale.y = 1 + mouthOpen;
    }
    if (refs.antLeft) {
      refs.antLeft.rotation.x = Math.sin(time * 2.1 * talkBoost) * 0.15 - (nearCurious ? 0.26 : 0);
      refs.antLeft.rotation.z = Math.cos(time * 1.4 - 0.2) * 0.09;
    }
    if (refs.antRight) {
      refs.antRight.rotation.x = Math.cos(time * 1.9 * talkBoost + 0.35) * 0.15 - (nearCurious ? 0.26 : 0);
      refs.antRight.rotation.z = -Math.sin(time * 1.3 - 0.2) * 0.09;
    }
    if (refs.feelers && tier === 0) {
      const feelerFreq = isSpeaking ? 8.5 : 2.4;
      const feelerAmp = isSpeaking || nearCurious ? 0.24 : 0.085;
      for (let idx = 0; idx < refs.feelers.length; idx++) {
        refs.feelers[idx].rotation.x = 0.85 + Math.sin(time * feelerFreq + idx * 1.35) * feelerAmp;
        refs.feelers[idx].rotation.z = (idx === 0 ? 1 : -1) * Math.cos(time * feelerFreq * 0.7) * 0.06;
      }
    }
    if (refs.lantern && tier === 0) {
      const targetSwing = Math.sin(time * (nearSalute ? 5.2 : 2.2) - 0.5) * (nearSalute ? 0.28 : 0.15) - Math.sin(time * 1.4 - 0.55) * 0.06;
      refs.lanternAngleZ = THREE.MathUtils.damp(refs.lanternAngleZ ?? targetSwing, targetSwing, 7.5, npcDt);
      refs.lantern.rotation.z = refs.lanternAngleZ;
      refs.lantern.rotation.x = Math.cos(time * 1.8 - 0.4) * 0.09;
    }
  } else if (kind === 'lucy') {
    const reactBoost = nearCurious || nearSalute ? 1.6 : 1.0;
    const tremble = Math.sin(time * (isSpeaking ? 7.2 : 5.2) * reactBoost) * (isSpeaking ? 0.048 : 0.035) * reactBoost;
    refs.bodyRoot.scale.set(1 + tremble, 1 - tremble * 0.85, 1 + tremble);
    refs.bodyRoot.rotation.z = Math.sin(time * 2.8) * (isSpeaking || nearCurious ? 0.065 : 0.035);
    if (refs.meniscus && tier === 0) {
      refs.meniscus.scale.setScalar(1 + Math.sin(time * 4.4 * reactBoost) * 0.045);
    }
    if (refs.meniscusOuter && tier === 0) {
      refs.meniscusOuter.scale.setScalar(1 + Math.cos(time * 3.8 * reactBoost) * 0.06);
    }
    if (refs.lucyCoreRing && tier === 0) {
      refs.lucyCoreRing.rotation.y = time * (isSpeaking ? 2.4 : 1.15);
      refs.lucyCoreRing.rotation.x = 0.48 + Math.sin(time * 2.2) * 0.16;
    }
    if (refs.mouthFlap && tier === 0) {
      const quiver = isSpeaking ? Math.abs(Math.sin(time * 9.8)) * 0.48 : Math.sin(time * 3.1) * 0.08;
      refs.mouthFlap.scale.set(1 + quiver * 0.2, 1 + quiver, 1);
    }
    if (refs.mastax) refs.mastax.scale.setScalar(1 + Math.sin(time * (isSpeaking ? 8.2 : 3.8)) * 0.13);
    if (refs.haloPearls) {
      refs.haloPearls.rotation.y = time * (isSpeaking || nearCurious ? 2.1 : 1.1);
      refs.haloPearls.position.y = 0.72 + Math.sin(time * 3.1) * 0.045;
    }
  } else if (kind === 'dunya') {
    // Asymmetric Cladocera hop-sink swim cycle: rapid upward antenna power stroke, slow ballistic sink glide
    const hopFreq = isSpeaking || nearSalute ? 5.6 : 3.9;
    const bounceAmp = nearSalute ? 0.24 : distSq < 36 ? 0.16 : 0.08;
    const cycle = (time * (hopFreq / Math.PI)) % 1;
    const thrustPhase = cycle < 0.38 ? Math.sin((cycle / 0.38) * (Math.PI * 0.5)) : Math.cos(((cycle - 0.38) / 0.62) * (Math.PI * 0.5));
    const shapedHop = Math.pow(Math.max(0, thrustPhase), 0.82);
    const strokeVel = cycle < 0.38 ? 1.0 : -0.55;
    refs.bodyRoot.position.y = shapedHop * bounceAmp;
    refs.bodyRoot.rotation.x = (cycle < 0.38 ? -0.11 : 0.075) * (nearSalute ? 1.35 : 1.0);
    refs.bodyRoot.rotation.z = Math.sin(time * 2.1) * 0.032;

    const antCycle = Math.sin(cycle * Math.PI * 2);
    const antLag = Math.sin(cycle * Math.PI * 2 - 0.52);
    const strokeAmp = nearSalute ? 0.42 : isSpeaking ? 0.32 : 0.24;
    if (refs.antLeft) {
      refs.antLeft.rotation.z = antCycle * strokeAmp;
      refs.antLeft.rotation.x = strokeVel * 0.16;
    }
    if (refs.antRight) {
      refs.antRight.rotation.z = -antCycle * strokeAmp;
      refs.antRight.rotation.x = strokeVel * 0.16;
    }
    if (tier === 0) {
      if (refs.antLeftElbow) refs.antLeftElbow.rotation.y = antLag * 0.34;
      if (refs.antRightElbow) refs.antRightElbow.rotation.y = -antLag * 0.34;
      if (refs.dunyaPlumes) {
        const fanSpread = antLag * (cycle < 0.38 ? 0.32 : 0.16);
        for (let p = 0; p < refs.dunyaPlumes.length; p++) {
          refs.dunyaPlumes[p].rotation.y = (p % 2 === 0 ? 1 : -1) * fanSpread;
        }
      }
      if (refs.mouthFlap) {
        refs.mouthFlap.scale.y = 1 + (isSpeaking ? Math.abs(Math.sin(time * 12)) * 0.45 : 0.08);
      }
      if (refs.mastax) refs.mastax.scale.setScalar(1 + Math.sin(time * 9.5) * 0.16);
      if (refs.thoracicLimbs) {
        const limbAmp = nearSalute ? 0.48 : 0.35;
        for (let idx = 0; idx < refs.thoracicLimbs.length; idx++) {
          refs.thoracicLimbs[idx].rotation.x = 0.8 + Math.sin(time * 11 * talkBoost - idx * 0.72) * limbAmp;
        }
      }
    }
  } else if (kind === 'semyon') {
    const hum = Math.sin(time * 1.3);
    refs.bodyRoot.scale.set(1 + hum * 0.015, 1 - hum * 0.012, 1 + hum * 0.015);
    refs.bodyRoot.rotation.z = Math.sin(time * 0.78) * 0.018;
    if (refs.head && tier === 0) {
      refs.head.rotation.y = Math.sin(time * (isSpeaking ? 2.4 : 0.9)) * 0.15;
      refs.head.rotation.x = (isSpeaking ? Math.sin(time * 5.8) * 0.08 : nearSalute ? -0.1 : Math.sin(time * 1.3 - 0.3) * 0.025);
      refs.head.rotation.z = Math.sin(time * 0.72 - 0.25) * 0.068;
    }
    if (refs.monocleChain && tier === 0) {
      const chainLag = isSpeaking ? Math.sin(time * 4.8 - 0.5) * 0.16 : 0;
      refs.monocleChain.rotation.z = Math.sin(time * (nearSalute ? 5.0 : 2.4) - 0.35) * (nearSalute ? 0.22 : 0.12) + chainLag;
      refs.monocleChain.rotation.x = Math.cos(time * 1.9 - 0.3) * 0.06;
    }
    if (refs.semyonScroll && tier === 0) {
      refs.semyonScroll.rotation.z = Math.PI / 2 + (isSpeaking ? Math.sin(time * 2.6 - 0.4) * 0.065 : Math.sin(time * 1.1) * 0.02);
    }
    if (refs.semyonQuill && tier === 0) {
      const scribble = isSpeaking ? Math.sin(time * 8.4) * 0.14 : nearSalute ? -0.22 : Math.sin(time * 1.5 - 0.45) * 0.04;
      refs.semyonQuill.rotation.z = -0.62 + scribble;
      refs.semyonQuill.rotation.x = -0.35 + (isSpeaking ? Math.cos(time * 6.2) * 0.09 : 0);
    }
    if (refs.bristles && tier === 0) {
      const bAmp = nearSalute ? 0.16 : 0.085;
      for (let idx = 0; idx < refs.bristles.length; idx++) {
        const b = refs.bristles[idx];
        b.mesh.rotation.z = b.baseRotZ + Math.sin(time * 2.1 - idx * 0.85) * bAmp;
      }
    }
    if (refs.miteLegs && tier === 0) {
      const legFreq = isSpeaking ? 3.2 : 1.5;
      for (let idx = 0; idx < refs.miteLegs.length; idx++) {
        const diagPhase = (idx % 2 === 0 ? 0 : Math.PI) + Math.floor(idx / 2) * 0.95;
        const stepLift = Math.max(0, Math.sin(time * legFreq + diagPhase));
        refs.miteLegs[idx].rotation.y = Math.sin(time * legFreq + diagPhase) * 0.055;
        refs.miteLegs[idx].rotation.z = stepLift * 0.042 * (idx % 2 === 0 ? -1 : 1);
      }
    }
  } else if (kind === 'gosha') {
    const spurt = nearSalute ? 1.8 : talkBoost;
    if (refs.antLeft) {
      refs.antLeft.rotation.x = Math.sin(time * 4.2 * spurt) * 0.24;
      refs.antLeft.rotation.z = Math.cos(time * 3.4 * spurt - 0.25) * 0.13;
    }
    if (refs.antRight) {
      refs.antRight.rotation.x = Math.cos(time * 3.9 * spurt + 0.3) * 0.24;
      refs.antRight.rotation.z = -Math.sin(time * 3.4 * spurt - 0.25) * 0.13;
    }
    if (refs.head && tier === 0) {
      refs.head.rotation.y = Math.sin(time * (isSpeaking ? 3.2 : 1.7)) * (isSpeaking ? 0.2 : 0.13);
      refs.head.rotation.x = isSpeaking ? Math.sin(time * 6.4) * 0.085 : Math.sin(time * 2.3) * 0.03;
      refs.head.rotation.z = Math.cos(time * 1.7 - 0.3) * 0.04;
    }
    if (refs.elytra && tier === 0) {
      const flutter = nearSalute ? 0.16 : isSpeaking ? 0.075 : 0.024;
      const openAmp = Math.abs(Math.sin(time * (nearSalute ? 9.0 : 5.2))) * flutter;
      const wingLag = Math.abs(Math.sin(time * (nearSalute ? 9.0 : 5.2) - 0.32)) * flutter * 1.25;
      refs.elytra[0].rotation.z = openAmp;
      refs.elytra[1].rotation.z = -openAmp;
      if (refs.innerWings) {
        refs.innerWings[0].rotation.z = wingLag;
        refs.innerWings[1].rotation.z = -wingLag;
      }
    }
    if (refs.cerci && tier === 0) {
      for (let idx = 0; idx < refs.cerci.length; idx++) {
        refs.cerci[idx].rotation.z = Math.sin(time * 3.5 - 0.4 + idx * 0.9) * 0.15;
      }
    }
    if (refs.goshaLegs && tier === 0) {
      // Authentic alternating tripod insect gait (L1-R2-L3 vs R1-L2-R3) w/ swing knee tuck
      const gaitFreq = isSpeaking ? 6.4 : 4.2;
      for (let idx = 0; idx < refs.goshaLegs.length; idx++) {
        const leg = refs.goshaLegs[idx];
        const tripodPhase = ((leg.row + (leg.side > 0 ? 1 : 0)) % 2) * Math.PI;
        const swingSin = Math.sin(time * gaitFreq + tripodPhase);
        const stanceBend = Math.max(0, swingSin);
        const saluteLift = nearSalute && leg.row === 0 ? -0.58 : 0;
        const step = swingSin * 0.14;
        leg.hip.rotation.x = leg.baseRotX + step + saluteLift;
        leg.hip.rotation.z = leg.side * stanceBend * 0.06;
        leg.tibia.rotation.x = -0.18 - stanceBend * 0.24 + (nearSalute && leg.row === 0 ? -0.35 : 0);
      }
    }
  } else if (kind === 'fleas') {
    if (refs.fleas) {
      const hopFreq = isSpeaking || nearSalute ? 5.6 : 3.8;
      const hopScale = nearSalute ? 0.44 : isSpeaking ? 0.34 : 0.24;
      for (let idx = 0; idx < refs.fleas.length; idx++) {
        const fl = refs.fleas[idx];
        const jumpWave = Math.sin(time * hopFreq + idx * 1.7);
        const hopHeight = Math.max(0, jumpWave);
        const crouch = Math.max(0, -jumpWave) * 0.18;
        fl.grp.position.y = fl.baseY + hopHeight * hopScale;
        fl.grp.rotation.x = nearSalute && hopHeight > 0.25 ? -hopHeight * 1.2 : hopHeight > 0.2 ? -0.18 : crouch * 0.45;
        fl.grp.scale.set(1 + crouch * 0.3, 1 - crouch * 0.4, 1 + crouch * 0.2);
        if (tier === 0) {
          const fRot = -0.65 - hopHeight * 0.38 + crouch * 0.5;
          for (let f = 0; f < fl.femurs.length; f++) {
            fl.femurs[f].rotation.x = fRot;
          }
          const tRot = hopHeight * 0.55 - crouch * 0.65;
          for (let tb = 0; tb < fl.tibias.length; tb++) {
            fl.tibias[tb].rotation.x = tRot;
          }
          for (let pIdx = 0; pIdx < fl.palps.length; pIdx++) {
            fl.palps[pIdx].rotation.x = 0.65 + (isSpeaking ? Math.sin(time * 13 + pIdx + idx) * 0.22 : 0.05);
          }
          const fMod = (time + idx * 0.9) % 3.6;
          const fBlink = fMod > 3.46 ? Math.sin(((fMod - 3.46) / 0.14) * Math.PI) : 0;
          const lidRot = -0.45 + fBlink * 0.85;
          for (let l = 0; l < fl.lids.length; l++) {
            fl.lids[l].rotation.x = lidRot;
          }
          fl.head.rotation.x = isSpeaking ? Math.sin(time * 12 + idx) * 0.15 : 0;
        }
      }
    }
  } else if (kind === 'elder') {
    const breath = Math.sin(time * 1.15);
    refs.bodyRoot.scale.set(1 + breath * 0.022, 1 - breath * 0.014, 1 + breath * 0.022);
    refs.bodyRoot.rotation.x = isSpeaking ? Math.sin(time * 2.8) * 0.032 : 0;
    if (refs.elderStaff && tier === 0) {
      refs.elderStaff.rotation.x = 0.14 + (isSpeaking ? Math.sin(time * 3.1) * 0.06 : Math.sin(time * 1.15) * 0.02);
    }
    if (refs.elderPlates && tier === 0) {
      for (let idx = 0; idx < refs.elderPlates.length; idx++) {
        const ep = refs.elderPlates[idx];
        ep.mesh.position.y = ep.baseY + Math.sin(time * 1.4 - idx * 0.65) * 0.014;
      }
    }
    if (refs.elderSpores && tier === 0) {
      for (let idx = 0; idx < refs.elderSpores.length; idx++) {
        refs.elderSpores[idx].rotation.x = Math.sin(time * 1.9 + idx * 1.4) * 0.09;
        refs.elderSpores[idx].scale.setScalar(1 + Math.sin(time * 2.4 + idx) * 0.08);
      }
    }
    if (refs.elderCirri && tier === 0) {
      const cirrusAmp = isSpeaking ? 0.12 : 0.045;
      for (let idx = 0; idx < refs.elderCirri.length; idx++) {
        const ec = refs.elderCirri[idx];
        ec.mesh.rotation.z = ec.baseRotZ + Math.sin(time * 2.2 + idx * 0.8) * cirrusAmp;
      }
    }
    if (refs.elderBrows && tier === 0) {
      const lift = isSpeaking ? 0.08 : Math.sin(time * 1.1) * 0.02;
      for (let idx = 0; idx < refs.elderBrows.length; idx++) {
        const eb = refs.elderBrows[idx];
        eb.mesh.rotation.z = Math.PI / 2 - eb.side * (0.18 + lift);
      }
    }
    if (refs.elderSnout && tier === 0) {
      const talkPulse = isSpeaking ? Math.sin(time * 9.5) * 0.08 : Math.sin(time * 2.0) * 0.02;
      refs.elderSnout.scale.set(1 + talkPulse, 1 + talkPulse, 1);
    }
    if (refs.mouthFlap && tier === 0) {
      refs.mouthFlap.scale.y = 1 + (isSpeaking ? Math.abs(Math.sin(time * 9.5)) * 0.44 : 0.06);
    }
    if (refs.elderLegs && tier === 0) {
      for (let idx = 0; idx < refs.elderLegs.length; idx++) {
        const leg = refs.elderLegs[idx];
        const gesture = (isSpeaking || nearSalute) && leg.row === 0;
        const wave = gesture ? Math.sin(time * 3.6 + idx) * 0.18 + 0.22 : Math.sin(time * 1.3 + idx * 0.7) * 0.03;
        leg.hip.rotation.z = leg.baseHipZ + leg.side * wave;
        leg.hip.rotation.x = gesture ? -0.35 - Math.sin(time * 3.6 + idx) * 0.18 : 0;
        leg.tibia.rotation.x = gesture ? -0.25 : 0;
        leg.foot.rotation.x = gesture ? Math.sin(time * 5.2 + idx) * 0.24 : 0;
      }
    }
  }
}

export interface AmbientFaunaResult {
  group: THREE.Group;
  update: (time: number, focusX?: number, focusZ?: number) => void;
  dispose: () => void;
}

const PARA_FAUNA_SPOTS: readonly [number, number, number, number][] = [
  [-10, -8, 4.5, 3.2],
  [11, -12, 5.0, 4.0],
  [-15, 6, 4.2, 3.5],
  [14, -22, 5.5, 4.2],
  [-44, -36, 7.5, 6.2],
  [48, 28, 8.0, 6.5],
];

const MITE_FAUNA_SPOTS: readonly [number, number][] = [
  [8, -5],
  [-16, -18],
];

const VOLVOX_FAUNA_SPOTS: readonly [number, number][] = [
  [-12, -10],
  [13, -15],
  [-6, -24],
  [15, 2],
];

const SPRINGTAIL_FAUNA_SPOTS: readonly [number, number][] = [
  [4, -14],
  [-14, -4],
  [9, 4],
];

const FLEA_FAUNA_SPOTS: readonly [number, number][] = [
  [-13, -12],
  [14, -7],
  [-9, -22],
  [11, -20],
];

const SILVERFISH_FAUNA_SPOTS: readonly [number, number][] = [
  [-12, -13],
  [13, -11],
  [2, -23],
];

// Authentic living micro-fauna subjects roaming each biome with 3-tier THREE.LOD & distance throttling
export function createAmbientMicroFauna(params: {
  chapter: number;
  mats: MaterialBank;
  groundHeightAt: (x: number, z: number) => number;
}): AmbientFaunaResult {
  const { chapter, mats, groundHeightAt } = params;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  type Agent = {
    mesh: THREE.LOD;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    mode: 'glide' | 'hop' | 'roll';
    baseY: number;
  };
  const agents: Agent[] = [];

  const wrapAgentLod = (
    highDetail: THREE.Object3D,
    midProxyGeo: THREE.BufferGeometry,
    midProxyMat: THREE.Material,
    midTransform: (m: THREE.Mesh) => void
  ): THREE.LOD => {
    const lod = new THREE.LOD();
    lod.addLevel(highDetail, 0);
    const mid = new THREE.Mesh(midProxyGeo, midProxyMat);
    midTransform(mid);
    lod.addLevel(mid, 12);
    lod.addLevel(new THREE.Object3D(), 24);
    group.add(lod);
    return lod;
  };

  if (chapter === 1 || chapter === 6) {
    const paraGeo = prepareOrganicGeo(new THREE.CapsuleGeometry(0.18, 0.58, 6, 12));
    const paraLowGeo = new THREE.CapsuleGeometry(0.18, 0.58, 3, 6);
    const paraOralGeo = new THREE.TorusGeometry(0.16, 0.022, 6, 16);
    paraOralGeo.rotateY(Math.PI * 0.42);
    paraOralGeo.translate(0.06, 0.02, 0.14);
    const paraCiliaGeo = new THREE.ConeGeometry(0.055, 0.16, 6);
    paraCiliaGeo.rotateX(-Math.PI / 2);
    paraCiliaGeo.translate(0, 0, -0.44);
    const nucGeo = new THREE.SphereGeometry(0.08, 8, 6);
    const vacGeo = toGeoMergePart(nucGeo, false);
    vacGeo.scale(0.65, 0.65, 0.65);
    vacGeo.translate(0.04, 0.02, -0.14);
    const paraAccGeo = mergeNormalizedParts([
      toGeoMergePart(paraOralGeo),
      toGeoMergePart(paraCiliaGeo),
      vacGeo,
    ]);
    const paraMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.38,
      roughness: 0.12,
      clearcoat: 0.92,
      transparent: true,
      opacity: 0.84,
    });

    const miteBodyGeo = new THREE.SphereGeometry(0.28, 12, 10);
    miteBodyGeo.scale(0.95, 0.72, 1.2);
    miteBodyGeo.translate(0, 0.24, 0);
    const miteLowGeo = new THREE.SphereGeometry(0.28, 6, 5);
    const miteLegGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.32, 5);
    const miteSnoutGeo = new THREE.ConeGeometry(0.09, 0.18, 7);
    miteSnoutGeo.rotateX(Math.PI / 2);
    miteSnoutGeo.translate(0, 0.2, 0.35);
    const miteParts: THREE.BufferGeometry[] = [
      toGeoMergePart(miteBodyGeo),
      toGeoMergePart(miteSnoutGeo),
    ];
    for (let l = 0; l < 6; l++) {
      const leg = toGeoMergePart(miteLegGeo, false);
      const side = l % 2 === 0 ? -1 : 1;
      const row = Math.floor(l / 2) - 1;
      leg.rotateZ(side * 0.9);
      leg.translate(side * 0.24, 0.14, row * 0.16);
      miteParts.push(leg);
    }
    miteLegGeo.dispose();
    const miteMergedGeo = prepareOrganicGeo(mergeNormalizedParts(miteParts));
    const miteMat = new THREE.MeshPhysicalMaterial({
      color: 0x7c3f1d,
      roughness: 0.3,
      clearcoat: 0.78,
      normalMap: mats.cuticleNormal,
    });
    disposables.push(paraGeo, paraLowGeo, paraAccGeo, paraMat, nucGeo, miteMergedGeo, miteLowGeo, miteMat);

    for (let idx = 0; idx < PARA_FAUNA_SPOTS.length; idx++) {
      const [cx, cz, rx, rz] = PARA_FAUNA_SPOTS[idx];
      const m = new THREE.Group();
      const body = new THREE.Mesh(paraGeo, paraMat);
      body.rotation.x = Math.PI / 2;
      body.scale.set(0.85, 1.0, 0.58);
      body.castShadow = true;
      const acc = new THREE.Mesh(paraAccGeo, mats.webNodeMat);
      const nuc = new THREE.Mesh(nucGeo, mats.algaeMat);
      nuc.position.set(0, 0.02, 0.06);
      m.add(body, acc, nuc);
      const lod = wrapAgentLod(m, paraLowGeo, paraMat, (mid) => {
        mid.rotation.x = Math.PI / 2;
        mid.scale.set(0.85, 1.0, 0.58);
      });
      agents.push({
        mesh: lod,
        cx,
        cz,
        rx,
        rz,
        speed: 0.42 + idx * 0.08,
        phase: idx * 1.7,
        mode: 'glide',
        baseY: 0.32,
      });
    }

    for (let idx = 0; idx < MITE_FAUNA_SPOTS.length; idx++) {
      const [cx, cz] = MITE_FAUNA_SPOTS[idx];
      const m = new THREE.Mesh(miteMergedGeo, miteMat);
      m.castShadow = true;
      const lod = wrapAgentLod(m, miteLowGeo, miteMat, (mid) => {
        mid.scale.set(0.95, 0.72, 1.2);
        mid.position.y = 0.24;
      });
      agents.push({
        mesh: lod,
        cx,
        cz,
        rx: 3.8,
        rz: 2.9,
        speed: 0.28 + idx * 0.06,
        phase: idx * 2.4,
        mode: 'glide',
        baseY: 0.02,
      });
    }
  } else if (chapter === 2 || chapter === 3) {
    const volvoxGeo = new THREE.SphereGeometry(0.58, 16, 12);
    const volvoxLowGeo = new THREE.SphereGeometry(0.58, 8, 6);
    const volvoxHaloGeo = new THREE.TorusGeometry(0.59, 0.015, 6, 24);
    const daughterGeo = new THREE.SphereGeometry(0.13, 8, 6);
    const ringA = toGeoMergePart(volvoxHaloGeo, false);
    ringA.translate(0, 0.72, 0);
    const ringB = toGeoMergePart(volvoxHaloGeo, false);
    ringB.rotateX(Math.PI / 2);
    ringB.translate(0, 0.72, 0);
    const volvoxInnerParts: THREE.BufferGeometry[] = [ringA, ringB];
    for (let d = 0; d < 6; d++) {
      const sub = toGeoMergePart(daughterGeo, false);
      const a = (d / 6) * Math.PI * 2;
      sub.translate(Math.cos(a) * 0.25, 0.72 + Math.sin(d * 2) * 0.18, Math.sin(a) * 0.25);
      volvoxInnerParts.push(sub);
    }
    volvoxHaloGeo.dispose();
    daughterGeo.dispose();
    const volvoxInnerGeo = mergeNormalizedParts(volvoxInnerParts);
    const volvoxMat = new THREE.MeshPhysicalMaterial({
      color: 0x86efac,
      emissive: 0x15803d,
      emissiveIntensity: 0.58,
      roughness: 0.14,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });

    const hopGeo = new THREE.SphereGeometry(0.24, 12, 10);
    hopGeo.scale(0.72, 1.0, 1.35);
    hopGeo.translate(0, 0.34, 0);
    const hopLowGeo = new THREE.SphereGeometry(0.24, 6, 5);
    const hopHeadGeo = new THREE.SphereGeometry(0.13, 8, 8);
    hopHeadGeo.translate(0, 0.38, 0.3);
    const hopAntGeo = new THREE.CylinderGeometry(0.01, 0.015, 0.22, 5);
    const furculaGeo = toGeoMergePart(hopAntGeo, false);
    furculaGeo.rotateX(-0.85);
    furculaGeo.translate(0, 0.24, -0.34);
    const hopBodyGeo = prepareOrganicGeo(
      mergeNormalizedParts([toGeoMergePart(hopGeo), toGeoMergePart(hopHeadGeo), furculaGeo])
    );

    const antParts: THREE.BufferGeometry[] = [];
    for (let side = -1; side <= 1; side += 2) {
      const hAnt = toGeoMergePart(hopAntGeo, false);
      hAnt.rotateX(0.75);
      hAnt.rotateY(side * 0.3);
      hAnt.translate(side * 0.07, 0.44, 0.44);
      antParts.push(hAnt);
    }
    hopAntGeo.dispose();
    const hopAntPairGeo = mergeNormalizedParts(antParts);
    const hopMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde68a,
      roughness: 0.22,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.86,
    });
    disposables.push(volvoxGeo, volvoxLowGeo, volvoxInnerGeo, volvoxMat, hopBodyGeo, hopLowGeo, hopAntPairGeo, hopMat);

    for (let idx = 0; idx < VOLVOX_FAUNA_SPOTS.length; idx++) {
      const [cx, cz] = VOLVOX_FAUNA_SPOTS[idx];
      const m = new THREE.Group();
      const sphere = new THREE.Mesh(volvoxGeo, volvoxMat);
      sphere.position.y = 0.72;
      const inner = new THREE.Mesh(volvoxInnerGeo, mats.algaeMat);
      m.add(sphere, inner);
      const lod = wrapAgentLod(m, volvoxLowGeo, volvoxMat, (mid) => {
        mid.position.y = 0.72;
      });
      agents.push({
        mesh: lod,
        cx,
        cz,
        rx: 2.8,
        rz: 2.8,
        speed: 0.25 + idx * 0.05,
        phase: idx * 1.4,
        mode: 'roll',
        baseY: 0.12,
      });
    }

    for (let idx = 0; idx < SPRINGTAIL_FAUNA_SPOTS.length; idx++) {
      const [cx, cz] = SPRINGTAIL_FAUNA_SPOTS[idx];
      const m = new THREE.Group();
      const body = new THREE.Mesh(hopBodyGeo, hopMat);
      body.castShadow = true;
      const antennae = new THREE.Mesh(hopAntPairGeo, mats.brushedMetalMat);
      m.add(body, antennae);

      const lod = wrapAgentLod(m, hopLowGeo, hopMat, (mid) => {
        mid.scale.set(0.75, 1.25, 1.0);
        mid.position.y = 0.35;
      });
      agents.push({
        mesh: lod,
        cx,
        cz,
        rx: 3.4,
        rz: 2.6,
        speed: 0.65 + idx * 0.12,
        phase: idx * 2.1,
        mode: 'hop',
        baseY: 0.08,
      });
    }
  } else if (chapter === 4) {
    const fleaGeo = new THREE.SphereGeometry(0.24, 12, 10);
    fleaGeo.scale(0.58, 1.12, 1.28);
    fleaGeo.translate(0, 0.28, 0);
    const fleaLowGeo = new THREE.SphereGeometry(0.24, 6, 5);
    const fleaHeadGeo = new THREE.SphereGeometry(0.11, 8, 8);
    fleaHeadGeo.translate(0, 0.34, 0.25);
    const fleaBodyGeo = prepareOrganicGeo(mergeNormalizedParts([toGeoMergePart(fleaGeo), toGeoMergePart(fleaHeadGeo)]));
    const fleaLegGeo = new THREE.CylinderGeometry(0.015, 0.022, 0.26, 5);
    const legParts: THREE.BufferGeometry[] = [];
    for (let side = -1; side <= 1; side += 2) {
      const leg = toGeoMergePart(fleaLegGeo, false);
      leg.rotateX(-0.55);
      leg.rotateZ(side * 0.25);
      leg.translate(side * 0.14, 0.18, -0.06);
      legParts.push(leg);
    }
    fleaLegGeo.dispose();
    const fleaLegsGeo = mergeNormalizedParts(legParts);
    const fleaMat = new THREE.MeshPhysicalMaterial({
      color: 0x7c2d12,
      roughness: 0.24,
      clearcoat: 0.9,
      normalMap: mats.cuticleNormal,
    });
    disposables.push(fleaBodyGeo, fleaLowGeo, fleaLegsGeo, fleaMat);

    for (let idx = 0; idx < FLEA_FAUNA_SPOTS.length; idx++) {
      const [cx, cz] = FLEA_FAUNA_SPOTS[idx];
      const m = new THREE.Group();
      const body = new THREE.Mesh(fleaBodyGeo, fleaMat);
      body.castShadow = true;
      const legsMesh = new THREE.Mesh(fleaLegsGeo, mats.rustedMetalMat);
      m.add(body, legsMesh);
      const lod = wrapAgentLod(m, fleaLowGeo, fleaMat, (mid) => {
        mid.scale.set(0.65, 1.15, 1.25);
        mid.position.y = 0.28;
      });
      agents.push({
        mesh: lod,
        cx,
        cz,
        rx: 4.5,
        rz: 3.5,
        speed: 0.72 + idx * 0.1,
        phase: idx * 1.6,
        mode: 'hop',
        baseY: 0.05,
      });
    }
  } else {
    const sfGeo = new THREE.ConeGeometry(0.2, 1.15, 10);
    sfGeo.rotateX(-Math.PI / 2);
    sfGeo.scale(1.0, 0.55, 1.0);
    sfGeo.translate(0, 0.18, 0);
    const sfLowGeo = new THREE.ConeGeometry(0.2, 1.15, 4);
    sfLowGeo.rotateX(-Math.PI / 2);
    const sfPlateGeo = new THREE.TorusGeometry(0.15, 0.022, 6, 14);
    const sfTailGeo = new THREE.CylinderGeometry(0.008, 0.012, 0.38, 4);

    const sfBodyParts: THREE.BufferGeometry[] = [toGeoMergePart(sfGeo)];
    for (const ang of [-0.36, 0.36]) {
      const ant = toGeoMergePart(sfTailGeo, false);
      ant.rotateX(Math.PI / 2);
      ant.rotateY(ang);
      ant.translate(Math.sin(ang) * 0.12, 0.2, 0.56);
      sfBodyParts.push(ant);
    }
    for (const ang of [-0.3, 0, 0.3]) {
      const tail = toGeoMergePart(sfTailGeo, false);
      tail.rotateX(Math.PI / 2);
      tail.rotateY(ang);
      tail.translate(Math.sin(ang) * 0.1, 0.15, -0.68);
      sfBodyParts.push(tail);
    }
    sfTailGeo.dispose();
    const sfBodyGeo = prepareOrganicGeo(mergeNormalizedParts(sfBodyParts));

    const plateParts: THREE.BufferGeometry[] = [];
    const plateZ: readonly number[] = [0.24, 0.0, -0.22];
    for (let pIdx = 0; pIdx < plateZ.length; pIdx++) {
      const sr = toGeoMergePart(sfPlateGeo, false);
      sr.scale(1 - pIdx * 0.16, 0.52, 1);
      sr.translate(0, 0.19, plateZ[pIdx]);
      plateParts.push(sr);
    }
    sfPlateGeo.dispose();
    const sfMergedPlatesGeo = mergeNormalizedParts(plateParts);

    const sfMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 0.88,
      iridescence: 0.52,
    });
    disposables.push(sfBodyGeo, sfLowGeo, sfMergedPlatesGeo, sfMat);

    for (let idx = 0; idx < SILVERFISH_FAUNA_SPOTS.length; idx++) {
      const [cx, cz] = SILVERFISH_FAUNA_SPOTS[idx];
      const m = new THREE.Group();
      const body = new THREE.Mesh(sfBodyGeo, sfMat);
      body.castShadow = true;
      const plates = new THREE.Mesh(sfMergedPlatesGeo, mats.brushedMetalMat);
      m.add(body, plates);
      const lod = wrapAgentLod(m, sfLowGeo, sfMat, (mid) => {
        mid.scale.set(1.0, 0.55, 1.0);
        mid.position.y = 0.18;
      });
      agents.push({
        mesh: lod,
        cx,
        cz,
        rx: 5.2,
        rz: 3.4,
        speed: 0.52 + idx * 0.09,
        phase: idx * 2.3,
        mode: 'glide',
        baseY: 0.04,
      });
    }
  }

  const update = (time: number, focusX = 0, focusZ = 0) => {
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const dxFocus = a.cx - focusX;
      const dzFocus = a.cz - focusZ;
      const lodTier = computeLodTier(dxFocus * dxFocus + dzFocus * dzFocus, 289, 784);
      if (lodTier === 2 && time > 0) continue;

      const t = time * a.speed + a.phase;
      const nx = a.cx + Math.cos(t) * a.rx;
      const nz = a.cz + Math.sin(t * 0.85) * a.rz;
      const dx = -Math.sin(t) * a.rx * a.speed;
      const dz = Math.cos(t * 0.85) * a.rz * a.speed * 0.85;
      const gy = groundHeightAt(nx, nz);

      if (a.mode === 'hop') {
        // Ballistic crouch-launch-arc cycle (22% anticipation crouch, 78% parabolic jump)
        const rawCycle = (time * 1.45 + a.phase * 0.37) % 1;
        const u = rawCycle < 0 ? rawCycle + 1 : rawCycle;
        if (u < 0.22) {
          const c = Math.sin((u / 0.22) * Math.PI);
          a.mesh.position.set(nx, gy + a.baseY - c * 0.04, nz);
          a.mesh.rotation.y = Math.atan2(dx, dz);
          a.mesh.rotation.x = c * 0.16;
          a.mesh.rotation.z = Math.sin(time * 8.0 + a.phase) * 0.03 * c;
          a.mesh.scale.set(1.0 + c * 0.09, 1.0 - c * 0.2, 1.0 + c * 0.08);
        } else {
          const f = (u - 0.22) / 0.78;
          const arc = 4.0 * f * (1.0 - f);
          const velTilt = (0.5 - f) * -0.58;
          a.mesh.position.set(nx, gy + a.baseY + arc * 0.76, nz);
          a.mesh.rotation.y = Math.atan2(dx, dz);
          a.mesh.rotation.x = velTilt;
          a.mesh.rotation.z = Math.sin(f * Math.PI) * (i % 2 === 0 ? 0.08 : -0.08);
          a.mesh.scale.set(1.0 - arc * 0.06, 1.0 + arc * 0.09, 1.0 + arc * 0.05);
        }
      } else if (a.mode === 'roll') {
        // Buoyant multi-axis tumbling drift with soft respiratory pulse
        const pulse = 1.0 + Math.sin(time * 1.85 + a.phase) * 0.035;
        const driftY = Math.sin(time * 1.35 + a.phase) * 0.13 + Math.cos(time * 0.65 + a.phase * 1.4) * 0.05;
        a.mesh.position.set(nx, gy + a.baseY + driftY, nz);
        a.mesh.rotation.y = time * 0.58 + a.phase;
        a.mesh.rotation.x = Math.sin(time * 0.42 + a.phase) * 0.34;
        a.mesh.rotation.z = Math.cos(time * 0.36 + a.phase * 0.8) * 0.28;
        a.mesh.scale.set(pulse, 1.0 / Math.sqrt(pulse), pulse);
      } else {
        // Helical corkscrew swim / serpentine dart with subtle banking roll
        const heading = Math.atan2(dx, dz);
        const swimWave = Math.sin(time * 5.2 + a.phase);
        const bobY = Math.sin(time * 2.1 + a.phase * 1.3) * 0.045;
        a.mesh.position.set(nx, gy + a.baseY + bobY, nz);
        a.mesh.rotation.y = heading + swimWave * 0.14;
        a.mesh.rotation.z = Math.sin(time * 2.6 + a.phase) * 0.16;
        a.mesh.rotation.x = Math.cos(time * 2.1 + a.phase * 1.3) * 0.08;
        a.mesh.scale.set(1.0, 1.0, 1.0);
      }
    }
  };

  update(0);
  return {
    group,
    update,
    dispose: () => {
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
    },
  };
}

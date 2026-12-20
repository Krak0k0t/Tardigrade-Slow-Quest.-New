import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialBank } from '../materials';
import { ChapterId } from '../types';

export interface GlowSanctuaryResult {
  exitBeacon: THREE.Group;
  exitCoreMat: THREE.MeshStandardMaterial;
  exitSatellites: THREE.Group;
  sanctuaryLight: THREE.PointLight;
  exitSkyBeam: THREE.Mesh;
  exitBeamMat: THREE.MeshBasicMaterial;
  exitPulseRing: THREE.Mesh;
  exitRingMat: THREE.MeshBasicMaterial;
  disposables: { dispose: () => void }[];
}

export interface GlowMushroomResult {
  group: THREE.Group;
  capGlowMat: THREE.MeshPhysicalMaterial;
  disposables: { dispose: () => void }[];
}

const MUSHROOM_CLUSTER_SPECS: readonly {
  ox: number;
  oz: number;
  sc: number;
  tiltX: number;
  tiltZ: number;
  rotY: number;
}[] = [
  { ox: 0.0, oz: 0.0, sc: 1.05, tiltX: 0.08, tiltZ: -0.06, rotY: 0.2 },
  { ox: -0.32, oz: 0.2, sc: 0.72, tiltX: -0.14, tiltZ: 0.18, rotY: 1.5 },
  { ox: 0.3, oz: -0.16, sc: 0.64, tiltX: 0.12, tiltZ: -0.2, rotY: 2.7 },
];

const FEATHER_LANDMARK_SPOTS: readonly [number, number, number][] = [
  [7.4, -3.5, 0.42],
  [-9.8, 1.2, -0.75],
];

const STEM_NORMAL_SCALE = new THREE.Vector2(0.35, 0.35);
const _clusterPos = new THREE.Vector3();
const _clusterEuler = new THREE.Euler();
const _clusterQuat = new THREE.Quaternion();
const _clusterScale = new THREE.Vector3();
const _clusterMat = new THREE.Matrix4();

function toNonIndexedPart(raw: THREE.BufferGeometry, disposeInput = true): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (disposeInput) raw.dispose();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  if (!g.getAttribute('uv')) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }
  return g;
}

// Step 7: Giant Refractive Dew-Sanctuary + PointLight + Bloom integration + Sky Beacon Beam
export function buildDewSanctuaryAsset(params: {
  exitPoint: THREE.Vector3;
  mats: MaterialBank;
  contactShadow: THREE.Mesh;
}): GlowSanctuaryResult {
  const { exitPoint, mats, contactShadow } = params;
  const exitBeacon = new THREE.Group();
  exitBeacon.position.copy(exitPoint);
  exitBeacon.add(contactShadow);

  const plinthGeo = new THREE.CylinderGeometry(1.56, 1.84, 0.2, 6);
  const cradleGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.95, 0.04),
      new THREE.Vector2(1.42, 0.14),
      new THREE.Vector2(1.56, 0.28),
      new THREE.Vector2(1.38, 0.34),
      new THREE.Vector2(1.02, 0.2),
      new THREE.Vector2(0.0, 0.16),
    ],
    18
  );
  const bezelGeo = new THREE.TorusGeometry(1.46, 0.065, 8, 24);
  const sepalProtoGeo = new THREE.ConeGeometry(0.32, 1.05, 5);
  sepalProtoGeo.scale(1.0, 1.0, 0.42);
  sepalProtoGeo.rotateX(Math.PI * 0.34);
  const stamenStemIndexed = new THREE.CylinderGeometry(0.022, 0.032, 0.72, 6);
  const stamenStemGeo = stamenStemIndexed.toNonIndexed();
  stamenStemIndexed.dispose();
  const stamenAntherIndexed = new THREE.OctahedronGeometry(0.075, 0);
  const stamenAntherGeo = stamenAntherIndexed.index
    ? stamenAntherIndexed.toNonIndexed()
    : stamenAntherIndexed;
  if (stamenAntherGeo !== stamenAntherIndexed) stamenAntherIndexed.dispose();
  const outerDewGeo = new THREE.SphereGeometry(1.22, 32, 24);
  const innerCoreGeo = new THREE.IcosahedronGeometry(0.56, 2);
  const causticVortexCurveA = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.76, -0.35, 0),
    new THREE.Vector3(0, 0.05, 0.78),
    new THREE.Vector3(-0.76, 0.36, 0),
    new THREE.Vector3(0, -0.05, -0.78),
    new THREE.Vector3(0.76, -0.35, 0),
  ]);
  const causticVortexCurveB = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.72, -0.32, 0.12),
    new THREE.Vector3(0.12, 0.38, -0.72),
    new THREE.Vector3(0.72, 0.28, -0.12),
    new THREE.Vector3(-0.12, -0.34, 0.72),
    new THREE.Vector3(-0.72, -0.32, 0.12),
  ]);
  const causticFilamentAGeo = new THREE.TubeGeometry(causticVortexCurveA, 32, 0.022, 6, true);
  const causticFilamentBGeo = new THREE.TubeGeometry(causticVortexCurveB, 32, 0.018, 6, true);
  const causticBasinGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.45, 0.03),
      new THREE.Vector2(0.92, 0.012),
      new THREE.Vector2(1.26, 0.046),
      new THREE.Vector2(1.38, 0.015),
      new THREE.Vector2(0.001, 0.0),
    ],
    28
  );
  causticBasinGeo.computeVertexNormals();
  const stamenDewDropGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.048, 0.018),
      new THREE.Vector2(0.042, 0.068),
      new THREE.Vector2(0.016, 0.118),
      new THREE.Vector2(0.001, 0.14),
    ],
    10
  );
  stamenDewDropGeo.computeVertexNormals();
  const microDewPrismGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -0.06),
      new THREE.Vector2(0.046, -0.02),
      new THREE.Vector2(0.044, 0.025),
      new THREE.Vector2(0.016, 0.072),
      new THREE.Vector2(0.001, 0.095),
    ],
    8
  );
  microDewPrismGeo.computeVertexNormals();
  const pearlGeo = new THREE.SphereGeometry(0.14, 10, 8);
  const crystalSatGeo = new THREE.OctahedronGeometry(0.11, 0);
  const orbitRingGeo = new THREE.TorusGeometry(1.78, 0.026, 8, 42);
  const skyBeamGeo = new THREE.CylinderGeometry(0.55, 1.55, 18, 16, 1, true);
  const innerSpireGeo = new THREE.CylinderGeometry(0.16, 0.48, 17.5, 12, 1, true);
  const pulseRingGeo = new THREE.TorusGeometry(2.45, 0.06, 8, 40);
  const innerPulseRingGeo = new THREE.TorusGeometry(1.9, 0.032, 6, 36);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    roughness: 0.28,
    metalness: 0.86,
    emissive: 0x451a03,
    emissiveIntensity: 0.22,
  });
  const crystalSepalMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.86,
  });
  const exitCoreMat = new THREE.MeshStandardMaterial({
    color: 0xe0f7ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.65,
    roughness: 0.16,
    metalness: 0.12,
  });
  const causticBasinMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.95,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  mats.applyBioCausticShader(causticBasinMat, 'sanctuary-basin-caustic-v1', 1.25);
  const exitBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const exitRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const exitShellMat = mats.dewSanctuaryShellMat.clone();
  const disposables: { dispose: () => void }[] = [
    plinthGeo,
    cradleGeo,
    bezelGeo,
    sepalProtoGeo,
    stamenStemGeo,
    stamenAntherGeo,
    outerDewGeo,
    innerCoreGeo,
    causticFilamentAGeo,
    causticFilamentBGeo,
    causticBasinGeo,
    stamenDewDropGeo,
    microDewPrismGeo,
    pearlGeo,
    crystalSatGeo,
    orbitRingGeo,
    skyBeamGeo,
    innerSpireGeo,
    pulseRingGeo,
    innerPulseRingGeo,
    brassMat,
    crystalSepalMat,
    exitCoreMat,
    causticBasinMat,
    exitBeamMat,
    exitRingMat,
    exitShellMat,
  ];

  const plinth = new THREE.Mesh(plinthGeo, mats.pebbleMat);
  plinth.position.y = 0.1;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  exitBeacon.add(plinth);

  const cradle = new THREE.Mesh(cradleGeo, mats.calyxMat);
  cradle.position.y = 0.18;
  cradle.receiveShadow = true;
  exitBeacon.add(cradle);

  const causticBasin = new THREE.Mesh(causticBasinGeo, causticBasinMat);
  causticBasin.position.y = 0.34;
  causticBasin.renderOrder = 1;
  exitBeacon.add(causticBasin);

  const bezel = new THREE.Mesh(bezelGeo, brassMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = 0.44;
  bezel.castShadow = true;
  exitBeacon.add(bezel);

  const petalParts: THREE.BufferGeometry[] = [];
  const stamenParts: THREE.BufferGeometry[] = [];
  const stamenTipParts: THREE.BufferGeometry[] = [];
  for (let p = 0; p < 6; p++) {
    const ang = (p / 6) * Math.PI * 2;
    const part = sepalProtoGeo.clone();
    part.rotateY(ang);
    part.translate(Math.sin(ang) * 1.44, 0.56, Math.cos(ang) * 1.44);
    petalParts.push(part);

    const stamAng = ang + Math.PI / 6;
    const stem = stamenStemGeo.clone();
    stem.rotateX(0.32);
    stem.rotateY(stamAng);
    stem.translate(Math.sin(stamAng) * 1.05, 0.72, Math.cos(stamAng) * 1.05);
    stamenParts.push(stem);

    const anther = stamenAntherGeo.clone();
    anther.rotateY(stamAng);
    anther.translate(Math.sin(stamAng) * 1.18, 1.06, Math.cos(stamAng) * 1.18);
    stamenParts.push(anther);

    const dewTip = toNonIndexedPart(stamenDewDropGeo, false);
    dewTip.translate(Math.sin(stamAng) * 1.19, 1.13, Math.cos(stamAng) * 1.19);
    stamenTipParts.push(dewTip);
  }
  const mergedPetals = mergeGeometries(petalParts);
  for (let i = 0; i < petalParts.length; i++) petalParts[i].dispose();
  disposables.push(mergedPetals);
  const petalsMesh = new THREE.Mesh(mergedPetals, crystalSepalMat);
  petalsMesh.castShadow = true;
  petalsMesh.receiveShadow = true;
  exitBeacon.add(petalsMesh);

  const mergedStamens = mergeGeometries(stamenParts);
  for (let i = 0; i < stamenParts.length; i++) stamenParts[i].dispose();
  disposables.push(mergedStamens);
  const stamensMesh = new THREE.Mesh(mergedStamens, brassMat);
  stamensMesh.castShadow = true;
  exitBeacon.add(stamensMesh);

  const mergedStamenTips = mergeGeometries(stamenTipParts, false);
  for (let i = 0; i < stamenTipParts.length; i++) stamenTipParts[i].dispose();
  disposables.push(mergedStamenTips);
  const stamenTipsMesh = new THREE.Mesh(mergedStamenTips, mats.webNodeMat);
  exitBeacon.add(stamenTipsMesh);

  const innerCore = new THREE.Mesh(innerCoreGeo, exitCoreMat);
  innerCore.position.y = 1.24;
  exitBeacon.add(innerCore);

  const giantDewDrop = new THREE.Mesh(outerDewGeo, exitShellMat);
  giantDewDrop.scale.set(1.06, 0.94, 1.06);
  giantDewDrop.position.y = 1.24;
  giantDewDrop.renderOrder = 2;
  exitBeacon.add(giantDewDrop);

  const exitSatellites = new THREE.Group();
  exitSatellites.position.y = 1.24;
  const orbitRing = new THREE.Mesh(orbitRingGeo, brassMat);
  orbitRing.rotation.set(Math.PI / 2 - 0.24, 0, 0.16);
  exitSatellites.add(orbitRing);
  const causticFilamentA = new THREE.Mesh(causticFilamentAGeo, mats.webNodeMat);
  const causticFilamentB = new THREE.Mesh(causticFilamentBGeo, crystalSepalMat);
  exitSatellites.add(causticFilamentA, causticFilamentB);
  const pearlParts: THREE.BufferGeometry[] = [];
  const shardParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const pearlPart = toNonIndexedPart(pearlGeo, false);
    const pScale = 0.65 + (i % 3) * 0.25;
    pearlPart.scale(pScale, pScale, pScale);
    pearlPart.translate(Math.cos(ang) * 1.62, Math.sin(i * 1.7) * 0.35, Math.sin(ang) * 1.62);
    pearlParts.push(pearlPart);

    const cAng = ang + Math.PI / 6;
    const shardPart = toNonIndexedPart(crystalSatGeo, false);
    _clusterEuler.set(0.3, cAng, 0.2);
    _clusterQuat.setFromEuler(_clusterEuler);
    _clusterPos.set(Math.cos(cAng) * 1.84, -Math.sin(i * 1.4) * 0.28, Math.sin(cAng) * 1.84);
    _clusterScale.set(1, 1, 1);
    _clusterMat.compose(_clusterPos, _clusterQuat, _clusterScale);
    shardPart.applyMatrix4(_clusterMat);
    shardParts.push(shardPart);
  }
  const mergedPearlsGeo = mergeGeometries(pearlParts, false);
  for (let i = 0; i < pearlParts.length; i++) pearlParts[i].dispose();
  const mergedShardsGeo = mergeGeometries(shardParts, false);
  for (let i = 0; i < shardParts.length; i++) shardParts[i].dispose();
  disposables.push(mergedPearlsGeo, mergedShardsGeo);
  const pearlsMesh = new THREE.Mesh(mergedPearlsGeo, mats.webNodeMat);
  const shardsMesh = new THREE.Mesh(mergedShardsGeo, crystalSepalMat);
  exitSatellites.add(pearlsMesh, shardsMesh);

  // 18 orbiting micro-dew prisms (InstancedMesh, 1 draw call)
  const dewPrismInst = new THREE.InstancedMesh(microDewPrismGeo, crystalSepalMat, 18);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rad = 1.38 + (i % 3) * 0.19;
    _clusterPos.set(Math.cos(a) * rad, Math.sin(i * 2.1) * 0.44, Math.sin(a) * rad);
    _clusterEuler.set(0.22 * Math.sin(i), a, 0.18 * Math.cos(i));
    _clusterQuat.setFromEuler(_clusterEuler);
    const s = 0.72 + (i % 4) * 0.18;
    _clusterScale.set(s, s, s);
    _clusterMat.compose(_clusterPos, _clusterQuat, _clusterScale);
    dewPrismInst.setMatrixAt(i, _clusterMat);
  }
  dewPrismInst.instanceMatrix.needsUpdate = true;
  dewPrismInst.computeBoundingSphere();
  disposables.push(dewPrismInst);
  exitSatellites.add(dewPrismInst);
  exitBeacon.add(exitSatellites);

  const exitSkyBeam = new THREE.Mesh(skyBeamGeo, exitBeamMat);
  exitSkyBeam.position.y = 9.4;
  exitSkyBeam.visible = false;
  exitSkyBeam.renderOrder = 3;
  const innerSpire = new THREE.Mesh(innerSpireGeo, exitBeamMat);
  innerSpire.renderOrder = 3;
  exitSkyBeam.add(innerSpire);
  exitBeacon.add(exitSkyBeam);

  const exitPulseRing = new THREE.Mesh(pulseRingGeo, exitRingMat);
  exitPulseRing.rotation.x = -Math.PI / 2;
  exitPulseRing.position.y = 0.18;
  exitPulseRing.visible = false;
  exitPulseRing.renderOrder = 3;
  const innerPulse = new THREE.Mesh(innerPulseRingGeo, exitRingMat);
  innerPulse.renderOrder = 3;
  exitPulseRing.add(innerPulse);
  exitBeacon.add(exitPulseRing);

  const sanctuaryLight = new THREE.PointLight(0x38bdf8, 2.4, 12, 1.6);
  sanctuaryLight.position.set(0, 1.6, 0);
  exitBeacon.add(sanctuaryLight);

  const staticSanctuaryNodes: THREE.Object3D[] = [
    plinth,
    cradle,
    causticBasin,
    bezel,
    petalsMesh,
    stamensMesh,
    stamenTipsMesh,
    innerCore,
    giantDewDrop,
    orbitRing,
    causticFilamentA,
    causticFilamentB,
    pearlsMesh,
    shardsMesh,
    dewPrismInst,
    innerSpire,
    innerPulse,
    sanctuaryLight,
  ];
  for (let i = 0; i < staticSanctuaryNodes.length; i++) {
    staticSanctuaryNodes[i].updateMatrix();
    staticSanctuaryNodes[i].matrixAutoUpdate = false;
  }

  return {
    exitBeacon,
    exitCoreMat,
    exitSatellites,
    sanctuaryLight,
    exitSkyBeam,
    exitBeamMat,
    exitPulseRing,
    exitRingMat,
    disposables,
  };
}

// Step 7: Bioluminescent Mushroom Cluster with transmissive glowing MeshPhysicalMaterial caps
export function buildGlowMushroomCluster(params: {
  x: number;
  y: number;
  z: number;
  colorHex: number;
  mats: MaterialBank;
  mushroomCapGeo: THREE.BufferGeometry;
  mushroomStemGeo: THREE.BufferGeometry;
  sporeBudGeo: THREE.BufferGeometry;
  contactShadow: THREE.Mesh;
  sharedCushionGeo?: THREE.BufferGeometry;
  sharedSporeRingGeo?: THREE.BufferGeometry;
  sharedAnnulusGeo?: THREE.BufferGeometry;
  sharedGillGeo?: THREE.BufferGeometry;
}): GlowMushroomResult {
  const {
    x,
    y,
    z,
    colorHex,
    mats,
    mushroomCapGeo,
    mushroomStemGeo,
    sporeBudGeo,
    contactShadow,
    sharedCushionGeo,
    sharedSporeRingGeo,
    sharedAnnulusGeo,
    sharedGillGeo,
  } = params;
  const g = new THREE.Group();
  const isWaterPuzzle = colorHex === 0x38bdf8 || colorHex === 0x67e8f9;
  const isEmerald = colorHex === 0x34d399;
  const glowHex = isWaterPuzzle ? 0x38bdf8 : isEmerald ? 0x34d399 : 0xfbbf24;
  const capColor = isWaterPuzzle ? 0x7dd3fc : isEmerald ? 0x6ee7b7 : 0xfde68a;

  const capGlowMat = new THREE.MeshPhysicalMaterial({
    color: capColor,
    emissive: glowHex,
    emissiveIntensity: 1.55,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.85,
    ior: 1.38,
    transmission: mats.isSoftwareGl ? 0 : 0.45,
    thickness: 0.65,
    transparent: true,
    opacity: 0.94,
  });
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: glowHex,
    emissiveIntensity: 0.28,
    roughness: 0.72,
    normalMap: mats.cuticleNormal,
    normalScale: STEM_NORMAL_SCALE,
  });
  const disposables: { dispose: () => void }[] = [capGlowMat, stemMat];
  const cushionGeo = sharedCushionGeo ?? new THREE.SphereGeometry(0.55, 12, 8);
  if (!sharedCushionGeo) disposables.push(cushionGeo);
  const annulusGeo = sharedAnnulusGeo ?? new THREE.TorusGeometry(0.082, 0.018, 6, 12);
  if (!sharedAnnulusGeo) {
    annulusGeo.rotateX(Math.PI / 2);
    disposables.push(annulusGeo);
  }
  const gillGeo = sharedGillGeo ?? new THREE.ConeGeometry(0.32, 0.14, 14, 1, true);
  if (!sharedGillGeo) disposables.push(gillGeo);

  g.add(contactShadow);
  const cushion = new THREE.Mesh(cushionGeo, mats.calyxMat);
  cushion.scale.set(1.25, 0.24, 1.25);
  cushion.position.y = 0.04;
  cushion.receiveShadow = true;
  g.add(cushion);

  const stemParts: THREE.BufferGeometry[] = [];
  const capParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < MUSHROOM_CLUSTER_SPECS.length; i++) {
    const sp = MUSHROOM_CLUSTER_SPECS[i];
    _clusterPos.set(sp.ox, 0.06, sp.oz);
    _clusterEuler.set(sp.tiltX, sp.rotY, sp.tiltZ);
    _clusterQuat.setFromEuler(_clusterEuler);
    _clusterScale.setScalar(sp.sc);
    _clusterMat.compose(_clusterPos, _clusterQuat, _clusterScale);

    const stemPart = toNonIndexedPart(mushroomStemGeo, false);
    stemPart.translate(0, 0.32, 0);
    stemPart.applyMatrix4(_clusterMat);
    stemParts.push(stemPart);

    const annulusPart = toNonIndexedPart(annulusGeo, false);
    annulusPart.translate(0, 0.44, 0);
    annulusPart.applyMatrix4(_clusterMat);
    stemParts.push(annulusPart);

    const gillPart = toNonIndexedPart(gillGeo, false);
    gillPart.translate(0, 0.57, 0);
    gillPart.applyMatrix4(_clusterMat);
    capParts.push(gillPart);

    const capPart = toNonIndexedPart(mushroomCapGeo, false);
    capPart.translate(0, 0.56, 0);
    capPart.applyMatrix4(_clusterMat);
    capParts.push(capPart);
  }
  const mergedStemsGeo = mergeGeometries(stemParts, false);
  for (let i = 0; i < stemParts.length; i++) stemParts[i].dispose();
  const mergedCapsGeo = mergeGeometries(capParts, false);
  for (let i = 0; i < capParts.length; i++) capParts[i].dispose();
  disposables.push(mergedStemsGeo, mergedCapsGeo);

  const stemsMesh = new THREE.Mesh(mergedStemsGeo, stemMat);
  stemsMesh.castShadow = true;
  const capsMesh = new THREE.Mesh(mergedCapsGeo, capGlowMat);
  capsMesh.castShadow = true;
  g.add(stemsMesh, capsMesh);

  let mergedSpores = sharedSporeRingGeo;
  if (!mergedSpores) {
    const sporeParts: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 7; s++) {
      const ang = (s / 7) * Math.PI * 2 + 0.3;
      const rad = 0.68 + (s % 2) * 0.14;
      const sc = 0.75 + (s % 3) * 0.22;
      const part = sporeBudGeo.clone();
      part.scale(sc, sc, sc);
      part.translate(Math.cos(ang) * rad, 0.09 + (s % 2) * 0.05, Math.sin(ang) * rad);
      sporeParts.push(part);
    }
    mergedSpores = mergeGeometries(sporeParts);
    for (let i = 0; i < sporeParts.length; i++) sporeParts[i].dispose();
    disposables.push(mergedSpores);
  }
  g.add(new THREE.Mesh(mergedSpores, capGlowMat));

  // Sculpted LatheGeometry crown dew beads nested on the moss cushion rim
  const crownDewProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.044, 0.004),
    new THREE.Vector2(0.052, 0.022),
    new THREE.Vector2(0.041, 0.049),
    new THREE.Vector2(0.018, 0.072),
    new THREE.Vector2(0.0, 0.081),
  ];
  const crownDewTemplate = new THREE.LatheGeometry(crownDewProfile, 10);
  const crownDewParts: THREE.BufferGeometry[] = [];
  for (let d = 0; d < 5; d++) {
    const ang = (d / 5) * Math.PI * 2 + 0.55;
    const rad = 0.44 + (d % 2) * 0.11;
    const sc = 0.72 + (d % 3) * 0.24;
    const dropPart = toNonIndexedPart(crownDewTemplate, false);
    dropPart.scale(sc, sc, sc);
    dropPart.translate(Math.cos(ang) * rad, 0.125 - (d % 2) * 0.018, Math.sin(ang) * rad);
    crownDewParts.push(dropPart);
  }
  crownDewTemplate.dispose();
  const mergedCrownDewGeo = mergeGeometries(crownDewParts, false);
  for (let i = 0; i < crownDewParts.length; i++) crownDewParts[i].dispose();
  disposables.push(mergedCrownDewGeo);
  g.add(new THREE.Mesh(mergedCrownDewGeo, mats.waterMat));

  g.position.set(x, y, z);
  g.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });
  return { group: g, capGlowMat, disposables };
}

// Step 6: Fauna Feather Alpha-Cards (iridescent sheen + feather barb cutout)
export function buildFeatherLandmarks(params: {
  chapter: ChapterId;
  mats: MaterialBank;
  groundHeightAt: (x: number, z: number) => number;
}): { group: THREE.Group; disposables: { dispose: () => void }[] } {
  const { chapter, mats, groundHeightAt } = params;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  if (chapter === 1 || chapter === 4 || chapter === 6 || chapter === 9 || chapter === 10 || chapter === 11) {
    const fGeo = new THREE.PlaneGeometry(0.95, 2.2, 2, 5);
    const pos = fGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setZ(i, Math.pow(y * 0.5, 2) * 0.22);
    }
    fGeo.computeVertexNormals();

    // Sculpted central 3D rachis quill spine following the feather camber
    const rachisPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const y = -1.12 + (i / 8) * 2.18;
      rachisPts.push(new THREE.Vector3(0, y, Math.pow(y * 0.5, 2) * 0.22 + 0.014));
    }
    const rachisGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rachisPts), 14, 0.018, 6, false);
    const rachisMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.32,
      clearcoat: 0.65,
    });
    const featherParts: THREE.BufferGeometry[] = [];
    const rachisParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < FEATHER_LANDMARK_SPOTS.length; i++) {
      const [fx, fz, rotY] = FEATHER_LANDMARK_SPOTS[i];
      _clusterPos.set(fx, groundHeightAt(fx, fz) + 0.18, fz);
      _clusterEuler.set(-Math.PI / 2 + 0.18, rotY, 0.15);
      _clusterQuat.setFromEuler(_clusterEuler);
      _clusterScale.set(1, 1, 1);
      _clusterMat.compose(_clusterPos, _clusterQuat, _clusterScale);

      const fPart = toNonIndexedPart(fGeo, false);
      fPart.applyMatrix4(_clusterMat);
      featherParts.push(fPart);

      const rPart = toNonIndexedPart(rachisGeo, false);
      rPart.applyMatrix4(_clusterMat);
      rachisParts.push(rPart);
    }
    fGeo.dispose();
    rachisGeo.dispose();
    const mergedFeatherGeo = mergeGeometries(featherParts, false);
    for (let i = 0; i < featherParts.length; i++) featherParts[i].dispose();
    const mergedRachisGeo = mergeGeometries(rachisParts, false);
    for (let i = 0; i < rachisParts.length; i++) rachisParts[i].dispose();
    disposables.push(mergedFeatherGeo, mergedRachisGeo, rachisMat);
    group.add(new THREE.Mesh(mergedFeatherGeo, mats.featherMat), new THREE.Mesh(mergedRachisGeo, rachisMat));
  }

  group.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });

  return { group, disposables };
}

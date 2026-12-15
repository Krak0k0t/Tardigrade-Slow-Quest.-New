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

  const bezel = new THREE.Mesh(bezelGeo, brassMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = 0.44;
  bezel.castShadow = true;
  exitBeacon.add(bezel);

  const petalParts: THREE.BufferGeometry[] = [];
  const stamenParts: THREE.BufferGeometry[] = [];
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
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const pearl = new THREE.Mesh(pearlGeo, mats.webNodeMat);
    pearl.position.set(Math.cos(ang) * 1.62, Math.sin(i * 1.7) * 0.35, Math.sin(ang) * 1.62);
    pearl.scale.setScalar(0.65 + (i % 3) * 0.25);
    exitSatellites.add(pearl);

    const cAng = ang + Math.PI / 6;
    const shard = new THREE.Mesh(crystalSatGeo, crystalSepalMat);
    shard.position.set(Math.cos(cAng) * 1.84, -Math.sin(i * 1.4) * 0.28, Math.sin(cAng) * 1.84);
    shard.rotation.set(0.3, cAng, 0.2);
    exitSatellites.add(shard);
  }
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
    bezel,
    petalsMesh,
    stamensMesh,
    innerCore,
    giantDewDrop,
    orbitRing,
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
    normalScale: new THREE.Vector2(0.35, 0.35),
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

  for (let i = 0; i < MUSHROOM_CLUSTER_SPECS.length; i++) {
    const sp = MUSHROOM_CLUSTER_SPECS[i];
    const mGroup = new THREE.Group();
    mGroup.position.set(sp.ox, 0.06, sp.oz);
    mGroup.rotation.set(sp.tiltX, sp.rotY, sp.tiltZ);
    mGroup.scale.setScalar(sp.sc);

    const stem = new THREE.Mesh(mushroomStemGeo, stemMat);
    stem.position.y = 0.32;
    stem.castShadow = true;

    const annulus = new THREE.Mesh(annulusGeo, stemMat);
    annulus.position.y = 0.44;

    const gill = new THREE.Mesh(gillGeo, capGlowMat);
    gill.position.y = 0.57;

    const cap = new THREE.Mesh(mushroomCapGeo, capGlowMat);
    cap.position.y = 0.56;
    cap.castShadow = true;
    mGroup.add(stem, annulus, gill, cap);
    g.add(mGroup);
  }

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
    disposables.push(fGeo, rachisGeo, rachisMat);

    for (let i = 0; i < FEATHER_LANDMARK_SPOTS.length; i++) {
      const [fx, fz, rotY] = FEATHER_LANDMARK_SPOTS[i];
      const fGrp = new THREE.Group();
      const feather = new THREE.Mesh(fGeo, mats.featherMat);
      const rachis = new THREE.Mesh(rachisGeo, rachisMat);
      fGrp.add(feather, rachis);
      fGrp.position.set(fx, groundHeightAt(fx, fz) + 0.18, fz);
      fGrp.rotation.set(-Math.PI / 2 + 0.18, rotY, 0.15);
      group.add(fGrp);
    }
  }

  group.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });

  return { group, disposables };
}

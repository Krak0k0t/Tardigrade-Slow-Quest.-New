import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialBank } from '../materials';
import { ChapterId } from '../types';

export interface PropAndTechResult {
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

interface PropGeoTemplates {
  postGeo: THREE.BufferGeometry;
  brushedHardwareGeo: THREE.BufferGeometry;
  dialRingGeo: THREE.BufferGeometry;
  dialFaceGeo: THREE.BufferGeometry;
  dialNeedleGeo: THREE.BufferGeometry;
  dialGlassGeo: THREE.BufferGeometry;
  handwheelGeo: THREE.BufferGeometry;
  ceramicGeo: THREE.BufferGeometry;
  clayTrimGeo: THREE.BufferGeometry;
  clothGeo: THREE.BufferGeometry;
  clothTrimGeo: THREE.BufferGeometry;
  noteGeo: THREE.BufferGeometry;
  scrollDowelsGeo: THREE.BufferGeometry;
  sealGeo: THREE.BufferGeometry;
}

let cachedPropGeoTemplates: PropGeoTemplates | null = null;

export function disposePropAssetCaches(): void {
  if (!cachedPropGeoTemplates) return;
  cachedPropGeoTemplates.postGeo.dispose();
  cachedPropGeoTemplates.brushedHardwareGeo.dispose();
  cachedPropGeoTemplates.dialRingGeo.dispose();
  cachedPropGeoTemplates.dialFaceGeo.dispose();
  cachedPropGeoTemplates.dialNeedleGeo.dispose();
  cachedPropGeoTemplates.dialGlassGeo.dispose();
  cachedPropGeoTemplates.handwheelGeo.dispose();
  cachedPropGeoTemplates.ceramicGeo.dispose();
  cachedPropGeoTemplates.clayTrimGeo.dispose();
  cachedPropGeoTemplates.clothGeo.dispose();
  cachedPropGeoTemplates.clothTrimGeo.dispose();
  cachedPropGeoTemplates.noteGeo.dispose();
  cachedPropGeoTemplates.scrollDowelsGeo.dispose();
  cachedPropGeoTemplates.sealGeo.dispose();
  cachedPropGeoTemplates = null;
}

function getPropAssetTemplates(): PropGeoTemplates {
  if (cachedPropGeoTemplates) return cachedPropGeoTemplates;

  // Sculpted flanged cast-iron pipe stanchion (y = 0 .. 2.2)
  const postProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.36, 0.09),
    new THREE.Vector2(0.28, 0.15),
    new THREE.Vector2(0.25, 0.24),
    new THREE.Vector2(0.21, 0.92),
    new THREE.Vector2(0.26, 1.0),
    new THREE.Vector2(0.26, 1.08),
    new THREE.Vector2(0.19, 1.15),
    new THREE.Vector2(0.16, 1.86),
    new THREE.Vector2(0.22, 1.94),
    new THREE.Vector2(0.18, 2.04),
    new THREE.Vector2(0.24, 2.16),
    new THREE.Vector2(0.0, 2.2),
  ];
  const postGeo = new THREE.LatheGeometry(postProfile, 16);

  // Merge brushed-metal static parts (collar + tapered packing gland + center dial pin)
  const collarPart = new THREE.TorusGeometry(0.32, 0.085, 10, 20);
  collarPart.rotateX(Math.PI / 2);
  collarPart.translate(0, 1.95, 0);
  const glandProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.145, 0.09),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.11, 0.22),
    new THREE.Vector2(0.075, 0.26),
    new THREE.Vector2(0.0, 0.26),
  ];
  const knobPart = new THREE.LatheGeometry(glandProfile, 12);
  knobPart.rotateZ(-Math.PI / 2);
  knobPart.translate(0.33, 2.0, 0);
  const centerPinPart = new THREE.SphereGeometry(0.042, 10, 8);
  centerPinPart.scale(1, 1, 0.55);
  centerPinPart.translate(0, 2.35, 0.095);
  const brushedParts = [
    toNonIndexedPart(collarPart),
    toNonIndexedPart(knobPart),
    toNonIndexedPart(centerPinPart),
  ];
  const brushedHardwareGeo = mergeGeometries(brushedParts, false);
  for (let i = 0; i < brushedParts.length; i++) brushedParts[i].dispose();

  const bezelProfile = [
    new THREE.Vector2(0.0, -0.09),
    new THREE.Vector2(0.38, -0.09),
    new THREE.Vector2(0.44, -0.05),
    new THREE.Vector2(0.45, 0.05),
    new THREE.Vector2(0.42, 0.1),
    new THREE.Vector2(0.365, 0.1),
    new THREE.Vector2(0.355, 0.05),
    new THREE.Vector2(0.0, 0.05),
  ];
  const dialRingGeo = new THREE.LatheGeometry(bezelProfile, 22);
  dialRingGeo.rotateX(Math.PI / 2);

  const dialFaceGeo = new THREE.CircleGeometry(0.35, 22);

  const needleShape = new THREE.Shape();
  needleShape.moveTo(-0.026, -0.075);
  needleShape.lineTo(0.026, -0.075);
  needleShape.lineTo(0.018, 0.02);
  needleShape.lineTo(0.032, 0.19);
  needleShape.lineTo(0.0, 0.285);
  needleShape.lineTo(-0.032, 0.19);
  needleShape.lineTo(-0.018, 0.02);
  needleShape.closePath();
  const dialNeedleGeo = new THREE.ExtrudeGeometry(needleShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });

  const lensProfile = [
    new THREE.Vector2(0.0, 0.055),
    new THREE.Vector2(0.14, 0.048),
    new THREE.Vector2(0.28, 0.028),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.36, -0.015),
    new THREE.Vector2(0.0, -0.015),
  ];
  const dialGlassGeo = new THREE.LatheGeometry(lensProfile, 22);
  dialGlassGeo.rotateX(Math.PI / 2);

  const rimPart = new THREE.TorusGeometry(0.34, 0.042, 8, 18);
  rimPart.rotateX(Math.PI / 2);
  rimPart.rotateZ(Math.PI / 2);
  rimPart.translate(0.56, 2.0, 0);
  const spokePartA = new THREE.CylinderGeometry(0.025, 0.025, 0.64, 6);
  spokePartA.rotateZ(Math.PI / 2);
  spokePartA.rotateZ(Math.PI / 2);
  spokePartA.translate(0.56, 2.0, 0);
  const spokePartB = new THREE.CylinderGeometry(0.025, 0.025, 0.64, 6);
  spokePartB.rotateZ(Math.PI / 2);
  spokePartB.rotateX(Math.PI / 2);
  spokePartB.rotateZ(Math.PI / 2);
  spokePartB.translate(0.56, 2.0, 0);
  const handwheelParts = [
    toNonIndexedPart(rimPart),
    toNonIndexedPart(spokePartA),
    toNonIndexedPart(spokePartB),
  ];
  const handwheelGeo = mergeGeometries(handwheelParts, false);
  for (let i = 0; i < handwheelParts.length; i++) handwheelParts[i].dispose();

  const potPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.55, 0.02),
    new THREE.Vector2(0.75, 0.45),
    new THREE.Vector2(0.66, 0.92),
    new THREE.Vector2(0.78, 1.05),
  ];
  const ceramicGeo = new THREE.LatheGeometry(potPoints, 18, 0, Math.PI * 1.15);

  const rimTop = new THREE.TorusGeometry(0.68, 0.07, 8, 16, Math.PI * 1.15);
  rimTop.rotateX(Math.PI / 2);
  rimTop.translate(0, 1.02, 0);
  const rimFoot = new THREE.TorusGeometry(0.68, 0.07, 8, 16, Math.PI * 1.15);
  rimFoot.rotateX(Math.PI / 2);
  rimFoot.scale(0.8, 0.8, 0.8);
  rimFoot.translate(0, 0.04, 0);
  const clayRimParts = [toNonIndexedPart(rimTop), toNonIndexedPart(rimFoot)];
  const clayTrimGeo = mergeGeometries(clayRimParts, false);
  for (let i = 0; i < clayRimParts.length; i++) clayRimParts[i].dispose();

  const clothGeo = new THREE.PlaneGeometry(1.4, 0.9, 6, 4);
  clothGeo.rotateX(-Math.PI / 2);
  const cPos = clothGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const z = cPos.getZ(i);
    cPos.setY(i, 0.06 + Math.sin(x * 4.2) * 0.05 + Math.cos(z * 5.0) * 0.04);
  }
  clothGeo.computeVertexNormals();

  const braidShape = new THREE.Shape();
  braidShape.moveTo(-0.72, -0.015);
  braidShape.lineTo(0.72, -0.015);
  braidShape.quadraticCurveTo(0.75, 0.0, 0.72, 0.025);
  braidShape.lineTo(-0.72, 0.025);
  braidShape.quadraticCurveTo(-0.75, 0.0, -0.72, -0.015);
  const baseBraid = new THREE.ExtrudeGeometry(braidShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 6,
  });
  const trimFront = baseBraid.clone();
  trimFront.translate(0, 0.075, 0.425);
  const trimBack = baseBraid.clone();
  trimBack.translate(0, 0.075, -0.455);
  baseBraid.dispose();
  const clothTrimParts = [toNonIndexedPart(trimFront), toNonIndexedPart(trimBack)];
  const clothTrimGeo = mergeGeometries(clothTrimParts, false);
  for (let i = 0; i < clothTrimParts.length; i++) clothTrimParts[i].dispose();

  const noteGeo = new THREE.PlaneGeometry(0.9, 1.15, 4, 6);
  noteGeo.rotateX(-Math.PI / 2);
  const nPos = noteGeo.attributes.position;
  for (let i = 0; i < nPos.count; i++) {
    const z = nPos.getZ(i);
    nPos.setY(i, 0.08 + Math.pow(z * 1.1, 2) * 0.16);
  }
  noteGeo.computeVertexNormals();

  const dowelA = new THREE.CylinderGeometry(0.048, 0.048, 1.04, 10);
  dowelA.rotateZ(Math.PI / 2);
  dowelA.translate(0, 0.14, -0.58);
  const dowelB = new THREE.CylinderGeometry(0.048, 0.048, 1.04, 10);
  dowelB.rotateZ(Math.PI / 2);
  dowelB.translate(0, 0.14, 0.58);
  const dowelParts = [toNonIndexedPart(dowelA), toNonIndexedPart(dowelB)];
  const scrollDowelsGeo = mergeGeometries(dowelParts, false);
  for (let i = 0; i < dowelParts.length; i++) dowelParts[i].dispose();

  const sealProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.142, 0.018),
    new THREE.Vector2(0.118, 0.036),
    new THREE.Vector2(0.095, 0.038),
    new THREE.Vector2(0.082, 0.022),
    new THREE.Vector2(0.052, 0.022),
    new THREE.Vector2(0.042, 0.034),
    new THREE.Vector2(0.0, 0.036),
  ];
  const sealGeo = new THREE.LatheGeometry(sealProfile, 16);

  cachedPropGeoTemplates = {
    postGeo,
    brushedHardwareGeo,
    dialRingGeo,
    dialFaceGeo,
    dialNeedleGeo,
    dialGlassGeo,
    handwheelGeo,
    ceramicGeo,
    clayTrimGeo,
    clothGeo,
    clothTrimGeo,
    noteGeo,
    scrollDowelsGeo,
    sealGeo,
  };
  return cachedPropGeoTemplates;
}

// Step 4 (Tech, Metals, Rust, Matte Plastic, Glass) & Step 5 (Ceramics, Velvet Fabrics, Translucent Paper)
export function buildPropAndTechAssets(params: {
  chapter: ChapterId;
  mats: MaterialBank;
  groundHeightAt: (x: number, z: number) => number;
}): PropAndTechResult {
  const { chapter, mats, groundHeightAt } = params;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 1) Mechanical Micro-Valves / Gauges (Anisotropic Brushed Metal + Volumetric Rusted Collar + Matte Plastic + Glass Dial)
  const baseValves: [number, number][] =
    chapter === 6
      ? [
          [4.0, -10.0],
          [-6.0, -7.0],
          [16.5, -19.0],
        ]
      : chapter === 13
        ? [
            [11.0, -10.0],
            [-11.0, -9.5],
            [16.5, -19.0],
          ]
        : chapter === 10
          ? [
              [-8.5, -6.0],
              [8.5, -6.0],
              [-9.2, -14.0],
              [-17.5, -16.0],
              [17.5, -16.0],
            ]
          : chapter === 2 || chapter === 3 || chapter === 9
            ? [
                [-8.0, -6.0],
                [8.0, -6.0],
                [0.0, -14.0],
                [-17.5, -16.0],
                [17.5, -16.0],
              ]
            : chapter === 7 || chapter === 8
              ? [[12.5, -16.5]]
              : [
                  [10.5, -8.5],
                  [-16.5, -18.5],
                ];
  const valveSpots: [number, number][] = [
    ...baseValves,
    [-42.0, -34.0],
    [44.0, 28.0],
  ];

  const tpl = getPropAssetTemplates();
  const postGeo = tpl.postGeo.clone();
  const brushedHardwareGeo = tpl.brushedHardwareGeo.clone();
  const dialRingGeo = tpl.dialRingGeo.clone();
  const dialFaceGeo = tpl.dialFaceGeo.clone();
  const dialNeedleGeo = tpl.dialNeedleGeo.clone();
  const dialGlassGeo = tpl.dialGlassGeo.clone();
  const handwheelGeo = tpl.handwheelGeo.clone();

  const dialFaceMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.4,
    metalness: 0.05,
  });
  const valveWheelMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.46,
    metalness: 0.22,
  });
  disposables.push(
    postGeo,
    brushedHardwareGeo,
    dialRingGeo,
    dialFaceGeo,
    dialNeedleGeo,
    dialGlassGeo,
    handwheelGeo,
    dialFaceMat,
    valveWheelMat
  );

  const ch3BulbGeo = chapter === 3 ? new THREE.SphereGeometry(0.34, 12, 10) : null;
  const ch3BulbMat =
    chapter === 3
      ? new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.75,
          roughness: 0.15,
        })
      : null;
  if (ch3BulbGeo && ch3BulbMat) {
    disposables.push(ch3BulbGeo, ch3BulbMat);
  }

  for (let idx = 0; idx < valveSpots.length; idx++) {
    const [vx, vz] = valveSpots[idx];
    const vy = groundHeightAt(vx, vz);
    const techLod = new THREE.LOD();

    const high = new THREE.Group();
    const post = new THREE.Mesh(postGeo, mats.rustedMetalMat);
    post.castShadow = true;

    const hardware = new THREE.Mesh(brushedHardwareGeo, mats.brushedMetalMat);

    const housing = new THREE.Mesh(dialRingGeo, mats.mattePlasticMat);
    housing.position.set(0, 2.35, 0);

    const face = new THREE.Mesh(dialFaceGeo, dialFaceMat);
    face.position.set(0, 2.35, 0.055);

    const needle = new THREE.Mesh(dialNeedleGeo, valveWheelMat);
    needle.position.set(0, 2.35, 0.068);
    needle.rotation.z = -0.65 + (idx % 4) * 0.48;

    const glass = new THREE.Mesh(dialGlassGeo, mats.glassPaneMat);
    glass.position.set(0, 2.35, 0.095);
    glass.renderOrder = 2;

    const wheel = new THREE.Mesh(handwheelGeo, valveWheelMat);

    high.add(post, hardware, housing, face, needle, glass, wheel);

    if (ch3BulbGeo && ch3BulbMat) {
      const bulb = new THREE.Mesh(ch3BulbGeo, ch3BulbMat);
      bulb.position.y = 2.85;
      high.add(bulb);
    }

    const low = new THREE.Mesh(postGeo, mats.rustedMetalMat);

    techLod.addLevel(high, 0);
    techLod.addLevel(low, 22);
    techLod.position.set(vx, vy, vz);
    techLod.rotation.y = idx * 0.65;
    group.add(techLod);
  }

  if (chapter === 6 || chapter === 13) {
    const pipeGeo = new THREE.CylinderGeometry(1.1, 1.1, 22, 18);
    pipeGeo.rotateZ(Math.PI / 2.6);
    const baseFlangeGeo = new THREE.CylinderGeometry(1.32, 1.32, 0.34, 20);
    baseFlangeGeo.rotateZ(Math.PI / 2.6);
    const flangeOffsets = [-6.5, 0, 6.5];
    const dirX = Math.sin(Math.PI / 2.6);
    const dirY = -Math.cos(Math.PI / 2.6);
    const flangeParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < flangeOffsets.length; i++) {
      const off = flangeOffsets[i];
      const part = toNonIndexedPart(baseFlangeGeo.clone());
      part.translate(4 + dirX * off, 2.4 + dirY * off, -12);
      flangeParts.push(part);
    }
    baseFlangeGeo.dispose();
    const flangesGeo = mergeGeometries(flangeParts, false);
    for (let i = 0; i < flangeParts.length; i++) flangeParts[i].dispose();

    const pipe = new THREE.Mesh(pipeGeo, mats.brushedMetalMat);
    pipe.position.set(4, 2.4, -12);
    const flangesMesh = new THREE.Mesh(flangesGeo, mats.rustedMetalMat);
    disposables.push(pipeGeo, flangesGeo);
    group.add(pipe, flangesMesh);
  }

  // 2) Step 5: Interior / Household Relics (Glazed Ceramic Pot Shards, Double-sided Velvet Cloth, Translucent Parchment)
  const ceramicGeo = tpl.ceramicGeo.clone();
  const clayTrimGeo = tpl.clayTrimGeo.clone();
  const clothGeo = tpl.clothGeo.clone();
  const clothTrimGeo = tpl.clothTrimGeo.clone();
  const noteGeo = tpl.noteGeo.clone();
  const scrollDowelsGeo = tpl.scrollDowelsGeo.clone();
  const sealGeo = tpl.sealGeo.clone();
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    roughness: 0.34,
    metalness: 0.72,
  });
  disposables.push(
    ceramicGeo,
    clayTrimGeo,
    clothGeo,
    noteGeo,
    clothTrimGeo,
    scrollDowelsGeo,
    sealGeo,
    goldTrimMat
  );

  const ceramicPlacements: [number, number, number][] = [
    [chapter === 4 ? 8.5 : -9.2, chapter === 4 ? -4.5 : -2.2, 0.8],
    [17.8, 9.5, -1.6],
  ];
  for (let i = 0; i < ceramicPlacements.length; i++) {
    const [px, pz, rotY] = ceramicPlacements[i];
    const py = groundHeightAt(px, pz);
    const ceramicGroup = new THREE.Group();
    const potShell = new THREE.Mesh(ceramicGeo, mats.ceramicGlazeMat);
    potShell.castShadow = true;
    const potClayTrim = new THREE.Mesh(clayTrimGeo, mats.ceramicClayMat);
    ceramicGroup.add(potShell, potClayTrim);
    ceramicGroup.position.set(px, py, pz);
    ceramicGroup.rotation.set(0.35, rotY, 0.2);
    group.add(ceramicGroup);
  }

  const clothX = chapter === 4 ? 9.9 : -7.8;
  const clothZ = chapter === 4 ? -3.4 : -1.1;
  const clothGrp = new THREE.Group();
  const clothMesh = new THREE.Mesh(clothGeo, mats.fabricMat);
  clothMesh.receiveShadow = true;
  const clothTrimMesh = new THREE.Mesh(clothTrimGeo, goldTrimMat);
  clothGrp.add(clothMesh, clothTrimMesh);
  clothGrp.position.set(clothX, groundHeightAt(clothX, clothZ), clothZ);
  clothGrp.rotation.y = 0.55;
  group.add(clothGrp);

  if (chapter === 1 || chapter === 6 || chapter === 7 || chapter === 13 || chapter === 14) {
    const noteX = -6.5;
    const noteZ = -9.6;
    const noteGrp = new THREE.Group();
    const noteMesh = new THREE.Mesh(noteGeo, mats.parchmentMat);
    const dowelsMesh = new THREE.Mesh(scrollDowelsGeo, mats.woodMat);
    const waxDot = new THREE.Mesh(sealGeo, valveWheelMat);
    waxDot.position.set(0.24, 0.11, 0.34);
    noteGrp.add(noteMesh, dowelsMesh, waxDot);
    noteGrp.position.set(noteX, groundHeightAt(noteX, noteZ) + 0.04, noteZ);
    noteGrp.rotation.y = -0.35;
    group.add(noteGrp);
  }

  group.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });

  return { group, disposables };
}

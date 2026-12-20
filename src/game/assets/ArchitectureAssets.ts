import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialBank } from '../materials';
import { ChapterId } from '../types';

export interface ArchitectureBuildResult {
  group: THREE.Group;
  disposables: { dispose: () => void }[];
}

const MOONBEAM_SPOTS: readonly [number, number][] = [
  [-12, -16],
  [14, -18],
  [0, -24.5],
];

const CH3_MATCH_SPOTS: readonly [number, number, number][] = [
  [-14.5, -14.0, 0.4],
  [15.2, -16.5, -0.55],
  [-34.0, -32.0, 0.9],
  [36.0, 26.0, -0.25],
];

const CONSERVATORY_RIB_Z: readonly number[] = [-38, -24, -10, 4, 18, 32];
const CH13_BURNER_X: readonly number[] = [-6.0, 6.0];

function toCleanPart(raw: THREE.BufferGeometry, disposeRaw = true): THREE.BufferGeometry {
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

// Step 2 & Step 8: Architecture & Environment (Weathered Masonry Bricks, Anisotropic Wood Beams, Transmissive Glass Panes)
export function buildArchitectureAssets(params: {
  chapter: ChapterId;
  densityScale: number;
  mats: MaterialBank;
  groundHeightAt: (x: number, z: number) => number;
}): ArchitectureBuildResult {
  const { chapter, densityScale, mats, groundHeightAt } = params;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // Instanced weathered masonry / roof tiles with mortar relief, roughnessMap & displacement
  if (
    chapter === 1 ||
    chapter === 5 ||
    chapter === 6 ||
    chapter === 11 ||
    chapter === 12 ||
    chapter === 13
  ) {
    const brickCount = Math.floor(58 * densityScale);
    const brickGeo = new THREE.BoxGeometry(1.8, 0.44, 0.9, 4, 2, 2);
    disposables.push(brickGeo);

    const brickInst = new THREE.InstancedMesh(brickGeo, mats.brickMat, brickCount);
    disposables.push(brickInst);
    for (let i = 0; i < brickCount; i++) {
      const ang = (i / brickCount) * Math.PI * 2;
      const rad = 24.0 + (i % 8) * 8.2;
      const bx = Math.cos(ang) * rad;
      const bz = Math.sin(ang) * rad - 4.0;
      const by = groundHeightAt(bx, bz);
      dummy.position.set(bx, by + 0.16, bz);
      dummy.rotation.set(Math.sin(i) * 0.08, ang + Math.PI / 2, Math.cos(i) * 0.06);
      const sc = 0.88 + (i % 4) * 0.18;
      dummy.scale.set(sc, 0.9 + (i % 3) * 0.18, sc);
      dummy.updateMatrix();
      brickInst.setMatrixAt(i, dummy.matrix);

      const tone = 0.78 + (i % 5) * 0.06;
      tint.setRGB(tone, tone * 0.98, tone * 0.95);
      brickInst.setColorAt(i, tint);
    }
    brickInst.instanceMatrix.needsUpdate = true;
    if (brickInst.instanceColor) brickInst.instanceColor.needsUpdate = true;
    brickInst.computeBoundingSphere();
    brickInst.castShadow = true;
    brickInst.receiveShadow = true;
    group.add(brickInst);
  }

  // Anisotropic Wood Beam & Greenhouse Glass Frame + Nocturnal Volumetric Moonlight Shafts (Ch1 & Ch6)
  if (chapter === 1 || chapter === 6) {
    const postL = new THREE.BoxGeometry(0.45, 5.2, 0.45);
    postL.translate(-4.8, 2.5, 0);
    const postR = new THREE.BoxGeometry(0.45, 5.2, 0.45);
    postR.translate(4.8, 2.5, 0);
    const topRail = new THREE.BoxGeometry(10.4, 0.36, 0.42);
    topRail.translate(0, 5.05, 0);
    const botRail = new THREE.BoxGeometry(10.4, 0.36, 0.42);
    botRail.translate(0, 0.22, 0);
    const muntinV1 = new THREE.BoxGeometry(0.14, 4.7, 0.16);
    muntinV1.translate(-1.6, 2.5, 0);
    const muntinV2 = new THREE.BoxGeometry(0.14, 4.7, 0.16);
    muntinV2.translate(1.6, 2.5, 0);
    const muntinH = new THREE.BoxGeometry(9.6, 0.14, 0.16);
    muntinH.translate(0, 2.55, 0);
    const woodFrameGeo = mergeGeometries(
      [postL, postR, topRail, botRail, muntinV1, muntinV2, muntinH],
      false
    );
    postL.dispose();
    postR.dispose();
    topRail.dispose();
    botRail.dispose();
    muntinV1.dispose();
    muntinV2.dispose();
    muntinH.dispose();

    const brkL = new THREE.BoxGeometry(0.56, 0.56, 0.5);
    brkL.translate(-4.65, 4.88, 0);
    const brkR = new THREE.BoxGeometry(0.56, 0.56, 0.5);
    brkR.translate(4.65, 4.88, 0);
    const bracketGeo = mergeGeometries([brkL, brkR], false);
    brkL.dispose();
    brkR.dispose();

    const paneGeo = new THREE.PlaneGeometry(9.6, 4.6);
    disposables.push(woodFrameGeo, bracketGeo, paneGeo);

    const lodge = new THREE.Group();
    const wx = chapter === 6 ? -16.5 : 17.5;
    const wz = chapter === 6 ? -21.0 : -19.5;
    const wy = groundHeightAt(wx, wz);

    const woodFrame = new THREE.Mesh(woodFrameGeo, mats.woodMat);
    woodFrame.castShadow = true;
    const brackets = new THREE.Mesh(bracketGeo, mats.brushedMetalMat);
    const glass = new THREE.Mesh(paneGeo, mats.glassPaneMat);
    glass.position.set(0, 2.5, 0);
    glass.renderOrder = 2;

    lodge.add(woodFrame, brackets, glass);
    lodge.position.set(wx, wy, wz);
    lodge.rotation.y = chapter === 6 ? 0.32 : -0.45;
    group.add(lodge);

    // Multi-shell additive volumetric canopy moonlight beams + soft floor glow pools
    const shaftOuterGeo = new THREE.ConeGeometry(4.6, 18, 20, 1, true);
    const shaftInnerGeo = new THREE.ConeGeometry(2.3, 17.5, 16, 1, true);
    const shaftPoolGeo = new THREE.PlaneGeometry(8.5, 8.5);
    shaftPoolGeo.rotateX(-Math.PI / 2);
    const shaftOuterMat = new THREE.MeshBasicMaterial({
      color: chapter === 6 ? 0xa7f3d0 : 0x7dd3fc,
      map: mats.mistTex,
      transparent: true,
      opacity: 0.042,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shaftInnerMat = new THREE.MeshBasicMaterial({
      color: chapter === 6 ? 0xd1fae5 : 0xbae6fd,
      transparent: true,
      opacity: 0.036,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shaftPoolMat = new THREE.MeshBasicMaterial({
      color: chapter === 6 ? 0xa7f3d0 : 0x7dd3fc,
      map: mats.mistTex,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const spotCount = MOONBEAM_SPOTS.length;
    const outerInst = new THREE.InstancedMesh(shaftOuterGeo, shaftOuterMat, spotCount);
    const innerInst = new THREE.InstancedMesh(shaftInnerGeo, shaftInnerMat, spotCount);
    const poolInst = new THREE.InstancedMesh(shaftPoolGeo, shaftPoolMat, spotCount);
    for (let i = 0; i < spotCount; i++) {
      const [sx, sz] = MOONBEAM_SPOTS[i];
      const baseGy = groundHeightAt(sx, sz);
      dummy.position.set(sx, baseGy + 7.5, sz);
      dummy.rotation.set(0, 0, -0.14);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      outerInst.setMatrixAt(i, dummy.matrix);
      innerInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(sx - 1.05, baseGy + 0.08, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poolInst.setMatrixAt(i, dummy.matrix);
    }
    outerInst.instanceMatrix.needsUpdate = true;
    innerInst.instanceMatrix.needsUpdate = true;
    poolInst.instanceMatrix.needsUpdate = true;
    outerInst.computeBoundingSphere();
    innerInst.computeBoundingSphere();
    poolInst.computeBoundingSphere();
    outerInst.matrixAutoUpdate = false;
    innerInst.matrixAutoUpdate = false;
    poolInst.matrixAutoUpdate = false;
    outerInst.updateMatrix();
    innerInst.updateMatrix();
    poolInst.updateMatrix();
    disposables.push(
      shaftOuterGeo,
      shaftInnerGeo,
      shaftPoolGeo,
      shaftOuterMat,
      shaftInnerMat,
      shaftPoolMat,
      outerInst,
      innerInst,
      poolInst
    );
    group.add(outerInst, innerInst, poolInst);
  }

  // Chapter-specific architectural environments & authentic micro-world landmarks
  if (chapter === 1) {
    // Sunken ridged bottle-cap basin landmark with 24 crimped skirt flutes + cork gasket ring
    const capGeo = new THREE.CylinderGeometry(2.1, 2.25, 0.65, 24, 1, true);
    const capFloorGeo = new THREE.CircleGeometry(2.05, 24);
    capFloorGeo.rotateX(-Math.PI / 2);
    const corkRingGeo = new THREE.TorusGeometry(1.96, 0.11, 8, 24);
    corkRingGeo.rotateX(Math.PI / 2);
    const fluteGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.66, 6);
    const capPool = new THREE.Mesh(capFloorGeo, mats.waterMat);
    const capWall = new THREE.Mesh(capGeo, mats.rustedMetalMat);
    const corkRing = new THREE.Mesh(corkRingGeo, mats.woodMat);
    const bx = -18.5;
    const bz = -10.5;
    const by = groundHeightAt(bx, bz);
    capWall.position.set(bx, by + 0.32, bz);
    capWall.castShadow = true;
    capPool.position.set(bx, by + 0.34, bz);
    corkRing.position.set(bx, by + 0.56, bz);

    const fluteInst = new THREE.InstancedMesh(fluteGeo, mats.brushedMetalMat, 24);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      dummy.position.set(bx + Math.cos(a) * 2.22, by + 0.32, bz + Math.sin(a) * 2.22);
      dummy.rotation.set(0, -a, 0.08);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fluteInst.setMatrixAt(i, dummy.matrix);
    }
    fluteInst.instanceMatrix.needsUpdate = true;
    fluteInst.computeBoundingSphere();
    fluteInst.castShadow = true;
    disposables.push(fluteInst, capGeo, capFloorGeo, corkRingGeo, fluteGeo);
    group.add(capWall, capPool, corkRing, fluteInst);
  } else if (chapter === 2) {
    const streamGeo = new THREE.PlaneGeometry(10, 270);
    streamGeo.rotateX(-Math.PI / 2);
    const stream = new THREE.Mesh(streamGeo, mats.waterMat);
    stream.position.set(0, 0.14, 0);
    const foamStripGeo = new THREE.PlaneGeometry(0.45, 260);
    foamStripGeo.rotateX(-Math.PI / 2);
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const foamL = new THREE.Mesh(foamStripGeo, foamMat);
    foamL.position.set(-4.3, 0.17, 0);
    const foamR = new THREE.Mesh(foamStripGeo, foamMat);
    foamR.position.set(4.3, 0.17, 0);
    disposables.push(streamGeo, foamStripGeo, foamMat);
    group.add(stream, foamL, foamR);

    // Profiled curved tin half-pipe gutter walls with rolled top lip & 36 instanced stiffening ribs
    const gutterShape = new THREE.Shape();
    gutterShape.moveTo(-0.45, -2.6);
    gutterShape.quadraticCurveTo(0.45, -1.35, 0.25, 0.1);
    gutterShape.quadraticCurveTo(0.12, 1.35, -0.58, 2.38);
    gutterShape.absarc(-0.34, 2.52, 0.34, Math.PI, -0.35, true);
    gutterShape.lineTo(-0.08, 2.24);
    gutterShape.quadraticCurveTo(0.46, 1.25, 0.68, 0.0);
    gutterShape.quadraticCurveTo(0.82, -1.45, 0.05, -2.6);
    gutterShape.closePath();

    const gutterWallGeo = new THREE.ExtrudeGeometry(gutterShape, {
      depth: 270,
      steps: 1,
      bevelEnabled: false,
      curveSegments: 8,
    });
    gutterWallGeo.translate(0, 0, -135);
    gutterWallGeo.computeVertexNormals();

    const wallMat = mats.rustedMetalMat;
    const wallL = new THREE.Mesh(gutterWallGeo, wallMat);
    wallL.position.set(-22.0, 2.3, -4);
    wallL.rotation.z = -0.22;
    const wallR = new THREE.Mesh(gutterWallGeo, wallMat);
    wallR.position.set(22.0, 2.3, -4);
    wallR.rotation.set(0, Math.PI, -0.22);

    const ribGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.9, 8);
    const ribInst = new THREE.InstancedMesh(ribGeo, mats.brushedMetalMat, 36);
    for (let i = 0; i < 36; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rz = -114 + Math.floor(i / 2) * 13.0;
      const rx = side * 21.15;
      dummy.position.set(rx, 2.25, rz);
      dummy.rotation.set(0, 0, side * 0.22);
      dummy.scale.set(1.15, 1, 1.35);
      dummy.updateMatrix();
      ribInst.setMatrixAt(i, dummy.matrix);
    }
    ribInst.instanceMatrix.needsUpdate = true;
    ribInst.computeBoundingSphere();
    ribInst.receiveShadow = true;

    disposables.push(gutterWallGeo, ribGeo, ribInst);
    group.add(wallL, wallR, ribInst);

    // Giant galvanized gutter rivets + hexagonal washer collars (2 InstancedMesh draw calls)
    const rivetGeo = new THREE.SphereGeometry(0.45, 12, 8);
    const washerGeo = new THREE.CylinderGeometry(0.68, 0.72, 0.14, 6);
    const rivetInst = new THREE.InstancedMesh(rivetGeo, mats.brushedMetalMat, 38);
    const washerInst = new THREE.InstancedMesh(washerGeo, mats.rustedMetalMat, 38);
    disposables.push(rivetInst, washerInst, rivetGeo, washerGeo);
    for (let i = 0; i < 38; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rz = -92 + Math.floor(i / 2) * 9.5;
      const rx = side * 18.8;
      const ry = groundHeightAt(rx, rz);
      dummy.position.set(rx, ry + 0.22, rz);
      dummy.scale.set(1.2, 0.52, 1.2);
      dummy.rotation.set(0, 0, -side * 0.25);
      dummy.updateMatrix();
      rivetInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(rx, ry + 0.12, rz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      washerInst.setMatrixAt(i, dummy.matrix);
    }
    rivetInst.instanceMatrix.needsUpdate = true;
    washerInst.instanceMatrix.needsUpdate = true;
    rivetInst.computeBoundingSphere();
    washerInst.computeBoundingSphere();
    rivetInst.castShadow = true;
    group.add(rivetInst, washerInst);
  } else if (chapter === 3) {
    // Evening streetlamp puddle sheen + iridescent ripple ring + matchstick boardwalk planks
    const sheenGeo = new THREE.CircleGeometry(12.5, 32);
    sheenGeo.rotateX(-Math.PI / 2);
    const sheenMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      map: mats.mistTex,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const neonRingGeo = new THREE.RingGeometry(10.8, 12.1, 40);
    neonRingGeo.rotateX(-Math.PI / 2);
    const neonRingMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sheen = new THREE.Mesh(sheenGeo, sheenMat);
    sheen.position.set(0, 0.05, -8.5);
    const neonRing = new THREE.Mesh(neonRingGeo, neonRingMat);
    neonRing.position.set(0, 0.06, -8.5);
    disposables.push(sheenGeo, sheenMat, neonRingGeo, neonRingMat);
    group.add(sheen, neonRing);

    const matchGeo = new THREE.BoxGeometry(0.42, 0.34, 4.8);
    const matchTipGeo = new THREE.SphereGeometry(0.28, 10, 8);
    const charBandGeo = new THREE.BoxGeometry(0.45, 0.36, 0.35);
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.72 });
    const matchCount = CH3_MATCH_SPOTS.length;
    const stickInst = new THREE.InstancedMesh(matchGeo, mats.woodMat, matchCount);
    const bandInst = new THREE.InstancedMesh(charBandGeo, mats.mattePlasticMat, matchCount);
    const tipInst = new THREE.InstancedMesh(matchTipGeo, tipMat, matchCount);
    stickInst.castShadow = true;
    for (let i = 0; i < matchCount; i++) {
      const [mx, mz, rot] = CH3_MATCH_SPOTS[i];
      const my = groundHeightAt(mx, mz) + 0.22;
      const sinR = Math.sin(rot);
      const cosR = Math.cos(rot);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);

      dummy.position.set(mx, my, mz);
      dummy.updateMatrix();
      stickInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(mx + sinR * 2.08, my, mz + cosR * 2.08);
      dummy.updateMatrix();
      bandInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(mx + sinR * 2.45, my, mz + cosR * 2.45);
      dummy.updateMatrix();
      tipInst.setMatrixAt(i, dummy.matrix);
    }
    stickInst.instanceMatrix.needsUpdate = true;
    bandInst.instanceMatrix.needsUpdate = true;
    tipInst.instanceMatrix.needsUpdate = true;
    stickInst.computeBoundingSphere();
    bandInst.computeBoundingSphere();
    tipInst.computeBoundingSphere();
    stickInst.matrixAutoUpdate = false;
    bandInst.matrixAutoUpdate = false;
    tipInst.matrixAutoUpdate = false;
    stickInst.updateMatrix();
    bandInst.updateMatrix();
    tipInst.updateMatrix();
    disposables.push(matchGeo, matchTipGeo, charBandGeo, tipMat, stickInst, bandInst, tipInst);
    group.add(stickInst, bandInst, tipInst);
  } else if (chapter === 4) {
    // Lost golden collar tag gleaming in Baron's outer fur jungle with beveled rim & chain links
    const tagGeo = new THREE.CylinderGeometry(2.2, 2.2, 0.24, 24);
    const tagRimGeo = new THREE.TorusGeometry(2.15, 0.14, 8, 28);
    tagRimGeo.rotateX(Math.PI / 2);
    const ringGeo = new THREE.TorusGeometry(0.55, 0.1, 8, 18);
    const tagMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      metalness: 0.88,
      roughness: 0.24,
      clearcoat: 0.75,
      normalMap: mats.metalNormal,
    });
    const tx = 19.5;
    const tz = -18.5;
    const ty = groundHeightAt(tx, tz);
    const tagGrp = new THREE.Group();
    const tag = new THREE.Mesh(tagGeo, tagMat);
    tag.castShadow = true;
    const tagRim = new THREE.Mesh(tagRimGeo, tagMat);
    tagRim.position.y = 0.08;
    tagGrp.add(tag, tagRim);
    tagGrp.position.set(tx, ty + 0.45, tz);
    tagGrp.rotation.set(0.22, 0.5, -0.15);
    tagGrp.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });

    const linkInst = new THREE.InstancedMesh(ringGeo, mats.brushedMetalMat, 2);
    dummy.position.set(tx - 1.6, ty + 0.9, tz - 1.3);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    linkInst.setMatrixAt(0, dummy.matrix);
    dummy.position.set(tx - 2.3, ty + 1.1, tz - 1.7);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    linkInst.setMatrixAt(1, dummy.matrix);
    linkInst.instanceMatrix.needsUpdate = true;
    linkInst.computeBoundingSphere();
    linkInst.matrixAutoUpdate = false;
    linkInst.updateMatrix();
    disposables.push(tagGeo, tagRimGeo, ringGeo, tagMat, linkInst);
    group.add(tagGrp, linkInst);
  } else if (chapter === 5) {
    const fridgeGeo = new THREE.BoxGeometry(56, 15.6, 14);
    const kickplateGeo = new THREE.BoxGeometry(54.4, 0.72, 12.6);
    const sealStripGeo = new THREE.BoxGeometry(56.2, 0.42, 14.2);

    // Beveled extruded L-angle corner bumper trim & lower front sill molding
    const cornerShape = new THREE.Shape();
    cornerShape.moveTo(-0.35, -0.35);
    cornerShape.lineTo(0.42, -0.35);
    cornerShape.lineTo(0.42, -0.08);
    cornerShape.lineTo(-0.08, -0.08);
    cornerShape.lineTo(-0.08, 0.42);
    cornerShape.lineTo(-0.35, 0.42);
    cornerShape.closePath();
    const cornerTrimGeo = new THREE.ExtrudeGeometry(cornerShape, {
      depth: 15.6,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    cornerTrimGeo.rotateX(-Math.PI / 2);

    // Heavy-duty threaded steel + rubber pad leveling foot (LatheGeometry)
    const footGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.88, 0.0),
        new THREE.Vector2(0.92, 0.14),
        new THREE.Vector2(0.76, 0.24),
        new THREE.Vector2(0.32, 0.30),
        new THREE.Vector2(0.32, 0.66),
        new THREE.Vector2(0.54, 0.74),
        new THREE.Vector2(0.54, 0.84),
        new THREE.Vector2(0.0, 0.84),
      ],
      16
    );

    // Louver vent frame & beveled slats
    const ventFrameGeo = new THREE.BoxGeometry(49.5, 2.25, 0.28);
    const grilleFinGeo = new THREE.BoxGeometry(1.15, 1.85, 0.36);

    const fridgeMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e222a,
      roughness: 0.36,
      metalness: 0.72,
      clearcoat: 0.65,
      anisotropy: 0.65,
      normalMap: mats.metalNormal,
    });
    const fridge = new THREE.Mesh(fridgeGeo, fridgeMat);
    fridge.position.set(0, 8.65, -31);
    const kickplate = new THREE.Mesh(kickplateGeo, mats.mattePlasticMat);
    kickplate.position.set(0, 0.46, -31.35);
    const sealStrip = new THREE.Mesh(sealStripGeo, mats.mattePlasticMat);
    sealStrip.position.set(0, 0.88, -31);

    const trimL = new THREE.Mesh(cornerTrimGeo, mats.brushedMetalMat);
    trimL.position.set(-28.05, 0.85, -24.0);
    const trimR = new THREE.Mesh(cornerTrimGeo, mats.brushedMetalMat);
    trimR.rotation.y = Math.PI / 2;
    trimR.position.set(28.05, 0.85, -24.0);

    const ventFrame = new THREE.Mesh(ventFrameGeo, mats.mattePlasticMat);
    ventFrame.position.set(0, 1.78, -24.05);

    const footInst = new THREE.InstancedMesh(footGeo, mats.rustedMetalMat, 6);
    const footXs = [-24.5, -15.2, -5.8, 5.8, 15.2, 24.5];
    for (let i = 0; i < footXs.length; i++) {
      const fx = footXs[i];
      const fz = -24.55;
      const fy = groundHeightAt(fx, fz);
      dummy.position.set(fx, fy - 0.02, fz);
      dummy.rotation.set(0, (i * Math.PI) / 5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      footInst.setMatrixAt(i, dummy.matrix);
    }
    footInst.instanceMatrix.needsUpdate = true;
    footInst.computeBoundingSphere();
    footInst.castShadow = true;

    const grilleInst = new THREE.InstancedMesh(grilleFinGeo, mats.brushedMetalMat, 18);
    for (let i = 0; i < 18; i++) {
      dummy.position.set(-22 + i * 2.55, 1.78, -23.92);
      dummy.rotation.set(0.22, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      grilleInst.setMatrixAt(i, dummy.matrix);
    }
    grilleInst.instanceMatrix.needsUpdate = true;
    grilleInst.computeBoundingSphere();
    disposables.push(
      grilleInst,
      footInst,
      fridgeGeo,
      kickplateGeo,
      sealStripGeo,
      cornerTrimGeo,
      footGeo,
      ventFrameGeo,
      grilleFinGeo,
      fridgeMat
    );
    group.add(fridge, kickplate, sealStrip, trimL, trimR, ventFrame, footInst, grilleInst);

    // Lost giant brass coat button with raised beveled edge & X-stitched thread cords
    const btnGeo = new THREE.CylinderGeometry(2.4, 2.4, 0.38, 24);
    const btnRimGeo = new THREE.TorusGeometry(2.26, 0.16, 8, 28);
    btnRimGeo.rotateX(Math.PI / 2);
    const btnHoleGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.44, 10);
    const stitchGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.65, 8);
    stitchGeo.rotateX(Math.PI / 2);
    const stitchMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 });
    const bx = -18.5;
    const bz = -14.5;
    const by = groundHeightAt(bx, bz);
    const btnGrp = new THREE.Group();
    const btn = new THREE.Mesh(btnGeo, mats.brushedMetalMat);
    btn.castShadow = true;
    const btnRim = new THREE.Mesh(btnRimGeo, mats.brushedMetalMat);
    btnRim.position.y = 0.16;
    btnGrp.add(btn, btnRim);
    const holeCoords = [
      [-0.55, -0.55],
      [0.55, -0.55],
      [-0.55, 0.55],
      [0.55, 0.55],
    ];
    for (let i = 0; i < holeCoords.length; i++) {
      const [ox, oz] = holeCoords[i];
      const h = new THREE.Mesh(btnHoleGeo, mats.mattePlasticMat);
      h.position.set(ox, 0.02, oz);
      btnGrp.add(h);
    }
    const threadA = new THREE.Mesh(stitchGeo, stitchMat);
    threadA.position.y = 0.22;
    threadA.rotation.y = Math.PI / 4;
    const threadB = new THREE.Mesh(stitchGeo, stitchMat);
    threadB.position.y = 0.23;
    threadB.rotation.y = -Math.PI / 4;
    btnGrp.add(threadA, threadB);
    btnGrp.position.set(bx, by + 0.24, bz);
    btnGrp.rotation.set(0.12, 0.3, -0.08);
    disposables.push(btnGeo, btnRimGeo, btnHoleGeo, stitchGeo, stitchMat);
    group.add(btnGrp);

    // Warm golden kitchen door-slit volumetric multi-shell light curtain + feathered floor spill
    const beamFloorGeo = new THREE.PlaneGeometry(42, 7.6);
    beamFloorGeo.rotateX(-Math.PI / 2);
    const beamCurtainGeo = new THREE.PlaneGeometry(34, 8.8);
    const beamFloorMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      map: mats.mistTex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamCurtainMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      map: mats.mistTex,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamFloor = new THREE.Mesh(beamFloorGeo, beamFloorMat);
    beamFloor.position.set(0, 0.07, -18.5);
    const beamCurtainA = new THREE.Mesh(beamCurtainGeo, beamCurtainMat);
    beamCurtainA.position.set(0, 3.6, -20.5);
    beamCurtainA.rotation.x = 0.56;
    const beamCurtainB = new THREE.Mesh(beamCurtainGeo, beamCurtainMat);
    beamCurtainB.position.set(0, 3.4, -17.8);
    beamCurtainB.rotation.x = 0.72;
    disposables.push(beamFloorGeo, beamCurtainGeo, beamFloorMat, beamCurtainMat);
    group.add(beamFloor, beamCurtainA, beamCurtainB);

    const lamp = new THREE.PointLight(0xfbbf24, 3.2, 34);
    lamp.position.set(0, 5.2, -16);
    group.add(lamp);
  } else if (chapter === 6) {
    // Overhead conservatory glass ribs + longitudinal purlin beams framing the greenhouse sky
    const archGeo = new THREE.TorusGeometry(30, 0.28, 8, 42, Math.PI);
    const purlinGeo = new THREE.CylinderGeometry(0.18, 0.18, 72, 8);
    purlinGeo.rotateX(Math.PI / 2);
    const glassRoofGeo = new THREE.CylinderGeometry(30.2, 30.2, 58, 24, 1, true, 0, Math.PI);
    glassRoofGeo.rotateZ(Math.PI / 2);
    glassRoofGeo.rotateY(Math.PI / 2);
    const roofGlass = new THREE.Mesh(glassRoofGeo, mats.glassPaneMat);
    roofGlass.position.set(0, 0.5, -8);
    roofGlass.renderOrder = 1;
    disposables.push(archGeo, purlinGeo, glassRoofGeo);
    group.add(roofGlass);

    for (let i = 0; i < CONSERVATORY_RIB_Z.length; i++) {
      const arch = new THREE.Mesh(archGeo, mats.woodMat);
      arch.position.set(0, 0.5, CONSERVATORY_RIB_Z[i]);
      group.add(arch);
    }
    const ridgePurlin = new THREE.Mesh(purlinGeo, mats.woodMat);
    ridgePurlin.position.set(0, 30.3, -3);
    const sidePurlinL = new THREE.Mesh(purlinGeo, mats.woodMat);
    sidePurlinL.position.set(-21.2, 21.7, -3);
    const sidePurlinR = new THREE.Mesh(purlinGeo, mats.woodMat);
    sidePurlinR.position.set(21.2, 21.7, -3);
    group.add(ridgePurlin, sidePurlinL, sidePurlinR);

    // Wooden botanical nursery marker stake towering near the greenhouse edge
    const stakeGeo = new THREE.BoxGeometry(1.1, 6.2, 0.22);
    const stakeCapGeo = new THREE.ConeGeometry(0.66, 0.85, 4);
    stakeCapGeo.rotateY(Math.PI / 4);
    const stakeGrp = new THREE.Group();
    const stake = new THREE.Mesh(stakeGeo, mats.woodMat);
    stake.castShadow = true;
    const stakeCap = new THREE.Mesh(stakeCapGeo, mats.brushedMetalMat);
    stakeCap.position.y = 3.4;
    stakeGrp.add(stake, stakeCap);
    const sx = 17.5;
    const sz = -8.5;
    stakeGrp.position.set(sx, groundHeightAt(sx, sz) + 2.8, sz);
    stakeGrp.rotation.set(0.08, -0.42, 0.12);
    disposables.push(stakeGeo, stakeCapGeo);
    group.add(stakeGrp);
  } else if (chapter === 7) {
    // Ch7: Subterranean groundwater root canal conforming smoothly to the undulating trough + soil vault arches
    const canalGeo = new THREE.PlaneGeometry(10.8, 240, 12, 72);
    canalGeo.rotateX(-Math.PI / 2);
    const cPos = canalGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const vx = cPos.getX(i);
      const vz = cPos.getZ(i);
      const bankTaper = Math.max(0, Math.abs(vx) - 4.0) * 0.05;
      cPos.setY(i, Math.sin(vz * 0.15) * 0.22 + 0.19 - bankTaper);
    }
    canalGeo.computeVertexNormals();
    const canalWaterMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      emissive: 0x0891b2,
      emissiveIntensity: 0.36,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const canal = new THREE.Mesh(canalGeo, canalWaterMat);
    canal.renderOrder = 1;
    const archGeo = new THREE.TorusGeometry(24, 0.72, 8, 28, Math.PI);
    const archInst = new THREE.InstancedMesh(archGeo, mats.rootMat, 6);
    for (let i = 0; i < 6; i++) {
      dummy.position.set(0, -1.2, -32 + i * 14);
      dummy.rotation.set(0, (i % 2 === 0 ? 1 : -1) * 0.12, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archInst.setMatrixAt(i, dummy.matrix);
    }
    archInst.instanceMatrix.needsUpdate = true;
    archInst.computeBoundingSphere();
    disposables.push(canalGeo, canalWaterMat, archGeo, archInst);
    group.add(canal, archInst);
  } else if (chapter === 8) {
    // Ch8: Bioluminescent mycelial cathedral arches & glowing vein floor rings
    const veinRingGeo = new THREE.RingGeometry(8.2, 9.2, 36);
    veinRingGeo.rotateX(-Math.PI / 2);
    const veinMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const archGeo = new THREE.TorusGeometry(20, 0.34, 8, 34, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x164e63,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.55,
      roughness: 0.48,
    });
    const ringInst = new THREE.InstancedMesh(veinRingGeo, veinMat, 3);
    const archInst = new THREE.InstancedMesh(archGeo, archMat, 3);
    for (let i = 0; i < 3; i++) {
      const sc = 0.85 + i * 0.35;
      dummy.position.set(0, 0.08, -4 - i * 8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sc, 1, sc);
      dummy.updateMatrix();
      ringInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(0, 0.0, -4 - i * 10);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archInst.setMatrixAt(i, dummy.matrix);
    }
    ringInst.instanceMatrix.needsUpdate = true;
    archInst.instanceMatrix.needsUpdate = true;
    ringInst.computeBoundingSphere();
    archInst.computeBoundingSphere();
    disposables.push(veinRingGeo, veinMat, archGeo, archMat, ringInst, archInst);
    group.add(ringInst, archInst);
  } else if (chapter === 9) {
    // Ch9: Slanted glasshouse skylight panes, chamfered rafters & Swallow's woven twig nest with feather tufts
    const glassSlopeGeo = new THREE.PlaneGeometry(58, 52);
    glassSlopeGeo.rotateX(-Math.PI / 2 + 0.08);
    const slopePane = new THREE.Mesh(glassSlopeGeo, mats.glassPaneMat);
    slopePane.position.set(0, 0.12, -8);
    slopePane.renderOrder = 1;

    const rafterShape = new THREE.Shape();
    rafterShape.moveTo(-0.22, -0.24);
    rafterShape.lineTo(0.22, -0.24);
    rafterShape.lineTo(0.22, 0.12);
    rafterShape.lineTo(0.14, 0.24);
    rafterShape.lineTo(-0.14, 0.24);
    rafterShape.lineTo(-0.22, 0.12);
    rafterShape.closePath();
    const rafterGeo = new THREE.ExtrudeGeometry(rafterShape, {
      depth: 56,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    });
    rafterGeo.translate(0, 0, -28);
    const rafterInst = new THREE.InstancedMesh(rafterGeo, mats.woodMat, 5);
    for (let i = 0; i < 5; i++) {
      dummy.position.set(-20 + i * 10, 0.22, -8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rafterInst.setMatrixAt(i, dummy.matrix);
    }
    rafterInst.instanceMatrix.needsUpdate = true;
    rafterInst.computeBoundingSphere();

    // Swallow's Twig Nest at (-10.5, gy, 4.5): sculpted mud-straw bowl + 18 interlaced TubeGeometry twigs + 96 feather tufts
    const nestX = -10.5;
    const nestZ = 4.5;
    const nestY = groundHeightAt(nestX, nestZ);

    const bowlProfile = [
      new THREE.Vector2(0.001, -0.18),
      new THREE.Vector2(4.45, -0.18),
      new THREE.Vector2(5.15, 0.16),
      new THREE.Vector2(5.65, 0.62),
      new THREE.Vector2(5.45, 0.98),
      new THREE.Vector2(4.78, 0.92),
      new THREE.Vector2(4.32, 0.42),
      new THREE.Vector2(2.6, 0.18),
      new THREE.Vector2(0.001, 0.14),
    ];
    const nestBowlGeo = new THREE.LatheGeometry(bowlProfile, 30);
    nestBowlGeo.computeVertexNormals();
    const nestBowlMesh = new THREE.Mesh(nestBowlGeo, mats.mossLayerMat);
    nestBowlMesh.position.set(nestX, nestY, nestZ);
    nestBowlMesh.receiveShadow = true;

    const twigParts: THREE.BufferGeometry[] = [];
    for (let t = 0; t < 18; t++) {
      const baseAng = (t / 18) * Math.PI * 2;
      const tier = t % 3;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 5; s++) {
        const u = s / 5;
        const ang = baseAng + u * 0.92;
        const rad = 4.88 + tier * 0.36 + Math.sin(u * Math.PI + t * 1.7) * 0.34;
        const yOff = 0.24 + tier * 0.28 + Math.sin(u * Math.PI * 1.4 + t) * 0.18;
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, yOff, Math.sin(ang) * rad));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      twigParts.push(toCleanPart(new THREE.TubeGeometry(curve, 14, 0.11 + (t % 2) * 0.035, 6, false)));
    }
    const nestTwigsGeo = mergeGeometries(twigParts, false);
    for (let k = 0; k < twigParts.length; k++) twigParts[k].dispose();
    const nestTwigsMesh = new THREE.Mesh(nestTwigsGeo, mats.rootMat);
    nestTwigsMesh.position.set(nestX, nestY, nestZ);
    nestTwigsMesh.castShadow = true;
    nestTwigsMesh.receiveShadow = true;

    // 96 delicate swallow-down feather tufts tucked inside the nest rim (1 draw call)
    const tuftShape = new THREE.Shape();
    tuftShape.moveTo(0, 0);
    tuftShape.quadraticCurveTo(0.16, 0.2, 0.04, 0.56);
    tuftShape.quadraticCurveTo(0, 0.64, -0.04, 0.56);
    tuftShape.quadraticCurveTo(-0.16, 0.2, 0, 0);
    const tuftGeo = new THREE.ExtrudeGeometry(tuftShape, {
      depth: 0.025,
      bevelEnabled: false,
    });
    const tuftCount = 96;
    const tuftInst = new THREE.InstancedMesh(tuftGeo, mats.featherMat, tuftCount);
    for (let i = 0; i < tuftCount; i++) {
      const ang = (i / tuftCount) * Math.PI * 2 + (i % 3) * 0.08;
      const rad = 4.35 + ((i * 37) % 100) * 0.011;
      const ty = nestY + 0.58 + ((i * 19) % 100) * 0.0045;
      dummy.position.set(nestX + Math.cos(ang) * rad, ty, nestZ + Math.sin(ang) * rad);
      dummy.rotation.set(
        -0.55 - ((i % 5) * 0.12),
        -ang + Math.PI / 2,
        ((i % 7) - 3) * 0.16
      );
      const sc = 0.72 + ((i * 13) % 10) * 0.055;
      dummy.scale.set(sc, sc * 1.15, sc);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(i, dummy.matrix);
      tint.setHex(i % 4 === 0 ? 0xf8fafc : i % 4 === 1 ? 0xe2e8f0 : i % 4 === 2 ? 0xfef3c7 : 0xcbd5e1);
      tuftInst.setColorAt(i, tint);
    }
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.computeBoundingSphere();

    disposables.push(glassSlopeGeo, rafterGeo, rafterInst, nestBowlGeo, nestTwigsGeo, tuftGeo, tuftInst);
    group.add(slopePane, rafterInst, nestBowlMesh, nestTwigsMesh, tuftInst);
  } else if (chapter === 10) {
    // Ch10: Monumental bronze observatory dome truss ribs, grounded anchor pilasters & stepped astral oculus crown
    const ribArcCurve = new THREE.CatmullRomCurve3(
      Array.from({ length: 19 }, (_, idx) => {
        const a = (idx / 18) * Math.PI;
        return new THREE.Vector3(Math.cos(a) * 28, Math.sin(a) * 28, 0);
      })
    );
    const ribParts: THREE.BufferGeometry[] = [];
    // Primary inner chord & outer flanged rib spine
    ribParts.push(toCleanPart(new THREE.TubeGeometry(ribArcCurve, 36, 0.28, 8, false)));
    const outerArcCurve = new THREE.CatmullRomCurve3(
      Array.from({ length: 19 }, (_, idx) => {
        const a = (idx / 18) * Math.PI;
        return new THREE.Vector3(Math.cos(a) * 28.62, Math.sin(a) * 28.62, 0);
      })
    );
    ribParts.push(toCleanPart(new THREE.TubeGeometry(outerArcCurve, 32, 0.16, 6, false)));

    // Beveled riveted truss gusset collars spaced along the 180-deg dome arch
    const gussetShape = new THREE.Shape();
    gussetShape.moveTo(-0.55, -0.34);
    gussetShape.lineTo(0.55, -0.34);
    gussetShape.lineTo(0.42, 0.34);
    gussetShape.lineTo(-0.42, 0.34);
    gussetShape.closePath();
    const rawGusset = new THREE.ExtrudeGeometry(gussetShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    rawGusset.translate(0, 0, -0.22);
    for (let g = 1; g <= 9; g++) {
      const a = (g / 10) * Math.PI;
      const gp = toCleanPart(rawGusset, false);
      gp.rotateZ(a + Math.PI / 2);
      gp.translate(Math.cos(a) * 28.31, Math.sin(a) * 28.31, 0);
      ribParts.push(gp);
    }
    rawGusset.dispose();

    // Grounded stone-and-bronze anchor shoes at both rib feet (x = ±28)
    const shoeProfile = [
      new THREE.Vector2(0.001, -0.8),
      new THREE.Vector2(1.18, -0.8),
      new THREE.Vector2(1.06, 0.25),
      new THREE.Vector2(0.84, 0.72),
      new THREE.Vector2(0.72, 1.35),
      new THREE.Vector2(0.001, 1.42),
    ];
    const rawShoe = new THREE.LatheGeometry(shoeProfile, 12);
    for (let side = -1; side <= 1; side += 2) {
      const sp = toCleanPart(rawShoe, false);
      sp.translate(side * 28.0, 0, 0);
      ribParts.push(sp);
    }
    rawShoe.dispose();

    const ribGeo = mergeGeometries(ribParts, false);
    for (let k = 0; k < ribParts.length; k++) ribParts[k].dispose();

    // Stepped bronze oculus compression ring with 8 cantilevered sighting brackets (r = 14, y = 24.2)
    const oculusParts: THREE.BufferGeometry[] = [];
    const oculusProfile = [
      new THREE.Vector2(13.25, -0.35),
      new THREE.Vector2(14.55, -0.35),
      new THREE.Vector2(14.72, 0.05),
      new THREE.Vector2(14.38, 0.42),
      new THREE.Vector2(13.55, 0.48),
      new THREE.Vector2(13.18, 0.12),
      new THREE.Vector2(13.25, -0.35),
    ];
    oculusParts.push(toCleanPart(new THREE.LatheGeometry(oculusProfile, 40)));
    const bracketShape = new THREE.Shape();
    bracketShape.moveTo(-0.42, -0.26);
    bracketShape.lineTo(0.85, -0.14);
    bracketShape.lineTo(0.95, 0.26);
    bracketShape.lineTo(-0.42, 0.38);
    bracketShape.closePath();
    const rawBracket = new THREE.ExtrudeGeometry(bracketShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    rawBracket.translate(0, 0, -0.18);
    for (let b = 0; b < 8; b++) {
      const ang = (b / 8) * Math.PI * 2;
      const bp = toCleanPart(rawBracket, false);
      bp.rotateY(-ang);
      bp.translate(Math.cos(ang) * 14.0, 0.12, Math.sin(ang) * 14.0);
      oculusParts.push(bp);
    }
    rawBracket.dispose();
    const domeRingGeo = mergeGeometries(oculusParts, false);
    for (let k = 0; k < oculusParts.length; k++) oculusParts[k].dispose();

    const starCausticGeo = new THREE.CircleGeometry(15, 32);
    starCausticGeo.rotateX(-Math.PI / 2);
    const starCausticMat = new THREE.MeshBasicMaterial({
      color: 0xa5b4fc,
      map: mats.mistTex,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ribInst = new THREE.InstancedMesh(ribGeo, mats.brushedMetalMat, 4);
    for (let i = 0; i < 4; i++) {
      dummy.position.set(0, 0, -8);
      dummy.rotation.set(0, (i * Math.PI) / 4, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ribInst.setMatrixAt(i, dummy.matrix);
    }
    ribInst.instanceMatrix.needsUpdate = true;
    ribInst.computeBoundingSphere();
    ribInst.castShadow = true;
    ribInst.receiveShadow = true;
    disposables.push(ribGeo, ribInst, domeRingGeo, starCausticGeo, starCausticMat);
    const crownRing = new THREE.Mesh(domeRingGeo, mats.brushedMetalMat);
    crownRing.position.set(0, 24.2, -8);
    crownRing.castShadow = true;
    const caustic = new THREE.Mesh(starCausticGeo, starCausticMat);
    caustic.position.set(0, 0.08, -8);
    group.add(ribInst, crownRing, caustic);
  } else if (chapter === 11) {
    // Ch11: Meandering autumn rainwater canal + giant weathered terracotta pot edge + sundial gnomon
    const segLen = 200;
    const segs = 36;
    const canalGeo = new THREE.PlaneGeometry(10.4, segLen, 4, segs);
    canalGeo.rotateX(-Math.PI / 2);
    const cPos = canalGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const cx = cPos.getX(i);
      const cz = cPos.getZ(i);
      cPos.setX(i, cx - Math.sin(cz * 0.14) * 5.0);
    }
    canalGeo.computeVertexNormals();
    const canalMesh = new THREE.Mesh(canalGeo, mats.waterMat);
    canalMesh.position.set(0, 0.12, 0);
    const gnomonGeo = new THREE.CylinderGeometry(0.18, 0.95, 11.5, 8);
    const potArcGeo = new THREE.TorusGeometry(18, 0.85, 8, 28, Math.PI * 0.65);
    potArcGeo.rotateX(Math.PI / 2);
    disposables.push(canalGeo, gnomonGeo, potArcGeo);
    const gnomon = new THREE.Mesh(gnomonGeo, mats.rustedMetalMat);
    gnomon.position.set(18.5, groundHeightAt(18.5, -16) + 5.2, -16);
    gnomon.rotation.z = -0.35;
    gnomon.castShadow = true;
    const potArc = new THREE.Mesh(potArcGeo, mats.ceramicClayMat);
    potArc.position.set(-22, groundHeightAt(-22, -18) + 0.55, -18);
    group.add(canalMesh, gnomon, potArc);
  } else if (chapter === 12) {
    // Ch12: Spring thaw meltwater basin + masonry wall pier + curved brass garden spigot + fluted ribbed melting icicle
    const thawPoolGeo = new THREE.CircleGeometry(7.2, 48);
    thawPoolGeo.rotateX(-Math.PI / 2);
    const thawPoolMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.34,
      roughness: 0.14,
      metalness: 0.06,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const thawPool = new THREE.Mesh(thawPoolGeo, thawPoolMat);
    thawPool.position.set(0, 0.09, -8);
    thawPool.renderOrder = 1;
    const frostHaloGeo = new THREE.RingGeometry(7.0, 8.6, 48);
    frostHaloGeo.rotateX(-Math.PI / 2);
    const frostHaloMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      map: mats.mistTex,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const frostHalo = new THREE.Mesh(frostHaloGeo, frostHaloMat);
    frostHalo.position.set(0, 0.1, -8);
    frostHalo.renderOrder = 2;

    // Grounded masonry stone pier supporting the garden spigot at (16.5, gy, -24.5)
    const wallY = groundHeightAt(16.5, -24.5);
    const pierProfile = [
      new THREE.Vector2(0.001, -0.4),
      new THREE.Vector2(2.35, -0.4),
      new THREE.Vector2(2.25, 0.45),
      new THREE.Vector2(1.75, 0.85),
      new THREE.Vector2(1.62, 5.85),
      new THREE.Vector2(1.92, 6.25),
      new THREE.Vector2(1.76, 6.62),
      new THREE.Vector2(0.001, 6.72),
    ];
    const pierGeo = new THREE.LatheGeometry(pierProfile, 16);
    pierGeo.computeVertexNormals();
    const pierMesh = new THREE.Mesh(pierGeo, mats.brickMat);
    pierMesh.position.set(16.5, wallY, -24.5);
    pierMesh.castShadow = true;
    pierMesh.receiveShadow = true;

    // Sculpted cast-brass garden spigot assembly merged cleanly into 1 draw call
    const spigotParts: THREE.BufferGeometry[] = [];
    const escutcheonProfile = [
      new THREE.Vector2(0.55, 0.0),
      new THREE.Vector2(1.38, 0.0),
      new THREE.Vector2(1.26, 0.24),
      new THREE.Vector2(0.84, 0.46),
      new THREE.Vector2(0.62, 0.65),
    ];
    const escGeo = toCleanPart(new THREE.LatheGeometry(escutcheonProfile, 20));
    escGeo.rotateX(Math.PI / 2);
    escGeo.translate(16.5, 5.2, -23.15);
    spigotParts.push(escGeo);

    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(16.5, 5.2, -23.1),
      new THREE.Vector3(16.5, 5.25, -20.5),
      new THREE.Vector3(16.5, 5.15, -18.2),
      new THREE.Vector3(16.5, 4.72, -17.15),
      new THREE.Vector3(16.5, 4.08, -17.0),
    ]);
    spigotParts.push(toCleanPart(new THREE.TubeGeometry(spoutCurve, 26, 0.54, 14, false)));

    // Stepped hose-bib threaded nozzle collar
    const nozzleProfile = [
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.68, 0.0),
      new THREE.Vector2(0.72, 0.14),
      new THREE.Vector2(0.60, 0.26),
      new THREE.Vector2(0.66, 0.42),
      new THREE.Vector2(0.55, 0.56),
      new THREE.Vector2(0.42, 0.56),
    ];
    const nozzleGeo = toCleanPart(new THREE.LatheGeometry(nozzleProfile, 18));
    nozzleGeo.translate(16.5, 3.84, -17.0);
    spigotParts.push(nozzleGeo);

    // Valve bonnet & stem on top of spigot elbow
    const bonnetProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.74, 0.0),
      new THREE.Vector2(0.68, 0.28),
      new THREE.Vector2(0.46, 0.44),
      new THREE.Vector2(0.44, 0.68),
      new THREE.Vector2(0.24, 0.74),
      new THREE.Vector2(0.22, 1.32),
      new THREE.Vector2(0.32, 1.44),
      new THREE.Vector2(0.001, 1.48),
    ];
    const bonnetGeo = toCleanPart(new THREE.LatheGeometry(bonnetProfile, 16));
    bonnetGeo.translate(16.5, 5.45, -19.8);
    spigotParts.push(bonnetGeo);

    // 4-wing cast cross-handle valve wheel (ExtrudeGeometry with bevels)
    const wheelShape = new THREE.Shape();
    wheelShape.moveTo(-1.35, -0.18);
    wheelShape.lineTo(-0.22, -0.22);
    wheelShape.lineTo(-0.18, -1.35);
    wheelShape.lineTo(0.18, -1.35);
    wheelShape.lineTo(0.22, -0.22);
    wheelShape.lineTo(1.35, -0.18);
    wheelShape.lineTo(1.35, 0.18);
    wheelShape.lineTo(0.22, 0.22);
    wheelShape.lineTo(0.18, 1.35);
    wheelShape.lineTo(-0.18, 1.35);
    wheelShape.lineTo(-0.22, 0.22);
    wheelShape.lineTo(-1.35, 0.18);
    wheelShape.closePath();
    const crossWheel = toCleanPart(
      new THREE.ExtrudeGeometry(wheelShape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.05,
        bevelThickness: 0.05,
      })
    );
    crossWheel.rotateX(-Math.PI / 2);
    crossWheel.translate(16.5, 6.72, -19.8);
    spigotParts.push(crossWheel);

    const spigotBrassGeo = mergeGeometries(spigotParts, false);
    for (let k = 0; k < spigotParts.length; k++) spigotParts[k].dispose();
    const spigot = new THREE.Mesh(spigotBrassGeo, mats.brushedMetalMat);
    spigot.castShadow = true;
    spigot.receiveShadow = true;

    // Fluted melting icicle hanging from spout nozzle down toward splash collar
    const icicleProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.055, 0.08),
      new THREE.Vector2(0.032, 0.18),
      new THREE.Vector2(0.14, 0.65),
      new THREE.Vector2(0.22, 1.25),
      new THREE.Vector2(0.19, 1.55),
      new THREE.Vector2(0.32, 2.05),
      new THREE.Vector2(0.38, 2.48),
      new THREE.Vector2(0.46, 2.66),
      new THREE.Vector2(0.001, 2.72),
    ];
    const icicleGeo = new THREE.LatheGeometry(icicleProfile, 24);
    const iPos = icicleGeo.attributes.position;
    for (let i = 0; i < iPos.count; i++) {
      const vx = iPos.getX(i);
      const vy = iPos.getY(i);
      const vz = iPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const t = Math.min(1, vy / 2.66);
      const rib = 1 + Math.cos(ang * 7) * 0.095 * (1 - t * 0.35);
      iPos.setXYZ(i, vx * rib, vy, vz * rib);
    }
    icicleGeo.computeVertexNormals();
    const icicle = new THREE.Mesh(icicleGeo, mats.glassPaneMat);
    icicle.position.set(16.5, 1.22, -17.0);
    icicle.castShadow = true;

    // 10 micro-iciclettes hanging along spigot belly & splash ring on ground
    const microIceGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0.0),
        new THREE.Vector2(0.045, 0.18),
        new THREE.Vector2(0.085, 0.56),
        new THREE.Vector2(0.001, 0.62),
      ],
      10
    );
    const microIceInst = new THREE.InstancedMesh(microIceGeo, mats.glassPaneMat, 10);
    for (let i = 0; i < 10; i++) {
      const isUnderPipe = i < 4;
      if (isUnderPipe) {
        dummy.position.set(16.5 + (i % 2 === 0 ? -0.18 : 0.18), 4.02, -22.2 + i * 1.15);
      } else {
        const ang = ((i - 4) / 6) * Math.PI * 2;
        dummy.position.set(16.5 + Math.cos(ang) * 0.56, 3.32, -17.0 + Math.sin(ang) * 0.56);
      }
      dummy.rotation.set(0, i * 0.7, 0);
      const sc = isUnderPipe ? 0.85 + (i % 2) * 0.25 : 0.65 + (i % 3) * 0.18;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      microIceInst.setMatrixAt(i, dummy.matrix);
    }
    microIceInst.instanceMatrix.needsUpdate = true;
    microIceInst.computeBoundingSphere();

    const dripCollarGeo = new THREE.RingGeometry(0.45, 1.35, 24);
    dripCollarGeo.rotateX(-Math.PI / 2);
    const dripCollar = new THREE.Mesh(dripCollarGeo, thawPoolMat);
    dripCollar.position.set(16.5, groundHeightAt(16.5, -17.0) + 0.06, -17.0);

    disposables.push(
      thawPoolGeo,
      thawPoolMat,
      frostHaloGeo,
      frostHaloMat,
      pierGeo,
      spigotBrassGeo,
      icicleGeo,
      microIceGeo,
      microIceInst,
      dripCollarGeo
    );
    group.add(thawPool, frostHalo, pierMesh, spigot, icicle, microIceInst, dripCollar);
  } else if (chapter === 13) {
    // Ch13: Sculpted cast-iron spider burner grates + corrugated copper U-trap siphons with union slip-nuts & cleanout plug
    const grateParts: THREE.BufferGeometry[] = [];
    const outerCollarProfile = [
      new THREE.Vector2(3.16, -0.06),
      new THREE.Vector2(3.68, -0.06),
      new THREE.Vector2(3.62, 0.14),
      new THREE.Vector2(3.48, 0.28),
      new THREE.Vector2(3.22, 0.26),
      new THREE.Vector2(3.12, 0.06),
      new THREE.Vector2(3.16, -0.06),
    ];
    grateParts.push(toCleanPart(new THREE.LatheGeometry(outerCollarProfile, 30)));

    const innerCrownProfile = [
      new THREE.Vector2(1.26, -0.04),
      new THREE.Vector2(1.66, -0.04),
      new THREE.Vector2(1.60, 0.24),
      new THREE.Vector2(1.42, 0.34),
      new THREE.Vector2(1.24, 0.22),
      new THREE.Vector2(1.26, -0.04),
    ];
    grateParts.push(toCleanPart(new THREE.LatheGeometry(innerCrownProfile, 24)));

    // 6 radial beveled cast-iron pot-rest spider arms bridging inner crown to outer lip
    const spiderArmShape = new THREE.Shape();
    spiderArmShape.moveTo(1.38, -0.02);
    spiderArmShape.lineTo(3.58, -0.02);
    spiderArmShape.lineTo(3.56, 0.26);
    spiderArmShape.lineTo(2.92, 0.44);
    spiderArmShape.lineTo(1.88, 0.48);
    spiderArmShape.lineTo(1.42, 0.34);
    spiderArmShape.closePath();
    const rawSpiderArm = new THREE.ExtrudeGeometry(spiderArmShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    rawSpiderArm.translate(0, 0, -0.12);
    for (let a = 0; a < 6; a++) {
      const arm = toCleanPart(rawSpiderArm, false);
      arm.rotateY((a / 6) * Math.PI * 2);
      grateParts.push(arm);
    }
    rawSpiderArm.dispose();

    const grateGeo = mergeGeometries(grateParts, false);
    for (let k = 0; k < grateParts.length; k++) grateParts[k].dispose();

    const castIronMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.68,
      normalMap: mats.metalNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
    });

    const burnerGlowGeo = new THREE.CircleGeometry(2.9, 24);
    burnerGlowGeo.rotateX(-Math.PI / 2);
    const burnerGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const copperMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      metalness: 0.88,
      roughness: 0.24,
      clearcoat: 0.6,
      normalMap: mats.metalNormal,
    });

    // Sculpted copper U-trap siphon: curved pipe + 6 corrugated ribs + 2 hex union nuts + flared bell collars + drain plug
    const trapParts: THREE.BufferGeometry[] = [];
    const trapPoints: THREE.Vector3[] = [];
    for (let s = 0; s <= 24; s++) {
      const t = s / 24;
      const ang = t * Math.PI;
      trapPoints.push(new THREE.Vector3(Math.cos(ang) * 9.5, 9.6 - Math.sin(ang) * 8.65, 0));
    }
    const trapCurve = new THREE.CatmullRomCurve3(trapPoints);
    trapParts.push(toCleanPart(new THREE.TubeGeometry(trapCurve, 40, 0.88, 14, false)));

    // 6 corrugated copper bellows ribs along lower U-bend arc
    for (let r = 0; r < 6; r++) {
      const ang = Math.PI * (0.28 + (r / 5) * 0.44);
      const px = Math.cos(ang) * 9.5;
      const py = 9.6 - Math.sin(ang) * 8.65;
      const tx = -Math.sin(ang) * 9.5;
      const ty = -Math.cos(ang) * 8.65;
      const rib = toCleanPart(new THREE.TorusGeometry(0.96, 0.12, 8, 18));
      rib.rotateY(Math.PI / 2);
      rib.rotateZ(Math.atan2(ty, tx));
      rib.translate(px, py, 0);
      trapParts.push(rib);
    }

    // Flared bell collars at top pipe flanges & hexagonal slip-joint union nuts on both risers
    const bellProfile = [
      new THREE.Vector2(0.84, -0.45),
      new THREE.Vector2(1.22, -0.45),
      new THREE.Vector2(1.28, -0.15),
      new THREE.Vector2(1.02, 0.32),
      new THREE.Vector2(0.86, 0.55),
    ];
    const rawBell = new THREE.LatheGeometry(bellProfile, 18);
    const rawHexNut = new THREE.CylinderGeometry(1.32, 1.32, 0.72, 6);
    for (let side = -1; side <= 1; side += 2) {
      const bell = toCleanPart(rawBell, false);
      bell.translate(side * 9.5, 9.45, 0);
      trapParts.push(bell);

      const nut = toCleanPart(rawHexNut, false);
      nut.rotateZ(side * -0.26);
      nut.translate(side * 8.55, 6.15, 0);
      trapParts.push(nut);
    }
    rawBell.dispose();
    rawHexNut.dispose();

    // Grounded cleanout drain boss + hex plug under U-trap belly
    const plugProfile = [
      new THREE.Vector2(0.001, -0.15),
      new THREE.Vector2(1.12, -0.15),
      new THREE.Vector2(0.95, 0.25),
      new THREE.Vector2(0.76, 0.58),
      new THREE.Vector2(0.001, 0.65),
    ];
    const plugBoss = toCleanPart(new THREE.LatheGeometry(plugProfile, 12));
    plugBoss.translate(0, 0.05, 0);
    trapParts.push(plugBoss);

    const uTrapGeo = mergeGeometries(trapParts, false);
    for (let k = 0; k < trapParts.length; k++) trapParts[k].dispose();

    const uTrapInst = new THREE.InstancedMesh(uTrapGeo, copperMat, 2);
    for (let i = 0; i < 2; i++) {
      const tx = i === 0 ? -9 : 9;
      dummy.position.set(tx, groundHeightAt(tx, -16), -16);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      uTrapInst.setMatrixAt(i, dummy.matrix);
    }
    uTrapInst.instanceMatrix.needsUpdate = true;
    uTrapInst.computeBoundingSphere();
    uTrapInst.castShadow = true;
    uTrapInst.receiveShadow = true;

    const grateInst = new THREE.InstancedMesh(grateGeo, castIronMat, 2);
    grateInst.castShadow = true;
    grateInst.receiveShadow = true;
    const bGlowInst = new THREE.InstancedMesh(burnerGlowGeo, burnerGlowMat, 2);
    for (let i = 0; i < CH13_BURNER_X.length; i++) {
      const bx = CH13_BURNER_X[i];
      const gy = groundHeightAt(bx, -10.0);
      dummy.position.set(bx, gy + 0.04, -10.0);
      dummy.rotation.set(0, i * 0.52, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      grateInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, gy + 0.08, -10.0);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bGlowInst.setMatrixAt(i, dummy.matrix);
    }
    grateInst.instanceMatrix.needsUpdate = true;
    bGlowInst.instanceMatrix.needsUpdate = true;
    grateInst.computeBoundingSphere();
    bGlowInst.computeBoundingSphere();
    disposables.push(
      grateGeo,
      castIronMat,
      burnerGlowGeo,
      burnerGlowMat,
      copperMat,
      uTrapGeo,
      uTrapInst,
      grateInst,
      bGlowInst
    );
    group.add(uTrapInst, grateInst, bGlowInst);
  } else if (chapter === 14) {
    // Ch14: Sculpted beveled wooden Three-Sun windowsill frame + mullions + cast brass brackets & rivets + golden sunbeam pool

    const jambProfile = new THREE.Shape();
    jambProfile.moveTo(-0.42, -0.45);
    jambProfile.lineTo(0.42, -0.45);
    jambProfile.lineTo(0.42, 0.28);
    jambProfile.lineTo(0.28, 0.45);
    jambProfile.lineTo(-0.28, 0.45);
    jambProfile.lineTo(-0.42, 0.28);
    jambProfile.closePath();

    const makeJambGeo = (len: number) =>
      new THREE.ExtrudeGeometry(jambProfile, {
        depth: len,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.05,
        bevelThickness: 0.05,
      });

    const frameL = toCleanPart(makeJambGeo(16.2));
    frameL.rotateX(-Math.PI / 2);
    frameL.translate(-16.5, 0.0, -26);

    const frameR = toCleanPart(makeJambGeo(16.2));
    frameR.rotateX(-Math.PI / 2);
    frameR.translate(16.5, 0.0, -26);

    const frameTop = toCleanPart(makeJambGeo(34.2));
    frameTop.rotateY(Math.PI / 2);
    frameTop.translate(-17.1, 16.05, -26);

    const sillLedgeGeo = new THREE.ExtrudeGeometry(
      (() => {
        const s = new THREE.Shape();
        s.moveTo(-0.78, -0.35);
        s.lineTo(0.95, -0.35);
        s.lineTo(0.95, 0.22);
        s.lineTo(0.75, 0.36);
        s.lineTo(-0.78, 0.36);
        s.closePath();
        return s;
      })(),
      { depth: 35.6, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.06, bevelThickness: 0.06 }
    );
    sillLedgeGeo.rotateY(Math.PI / 2);
    sillLedgeGeo.translate(-17.8, 0.42, -25.8);

    const woodParts: THREE.BufferGeometry[] = [
      frameL,
      frameR,
      frameTop,
      toCleanPart(sillLedgeGeo),
    ];

    // Crossed wooden mullions & gothic arched transom braces framing the sanctuary sky
    const mullionVGeo = new THREE.CylinderGeometry(0.14, 0.16, 15.6, 8);
    for (const mx of [-8.25, 0, 8.25]) {
      const m = toCleanPart(mullionVGeo, false);
      m.translate(mx, 8.1, -26);
      woodParts.push(m);
    }
    mullionVGeo.dispose();

    const mullionHGeo = new THREE.CylinderGeometry(0.16, 0.16, 32.8, 8);
    mullionHGeo.rotateZ(Math.PI / 2);
    const transH = toCleanPart(mullionHGeo);
    transH.translate(0, 10.6, -26);
    woodParts.push(transH);

    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-16.1, 10.6, -25.95),
      new THREE.Vector3(-8.4, 14.8, -25.95),
      new THREE.Vector3(0, 15.85, -25.95),
      new THREE.Vector3(8.4, 14.8, -25.95),
      new THREE.Vector3(16.1, 10.6, -25.95),
    ]);
    woodParts.push(toCleanPart(new THREE.TubeGeometry(archCurve, 28, 0.15, 8, false)));

    // 4 sculpted sill apron corbel brackets anchoring the bottom rail
    const corbelGeo = new THREE.BoxGeometry(0.45, 0.95, 1.15);
    for (const cx of [-13.5, -5.0, 5.0, 13.5]) {
      const c = toCleanPart(corbelGeo, false);
      c.translate(cx, -0.05, -25.4);
      woodParts.push(c);
    }
    corbelGeo.dispose();

    const winFrameGeo = mergeGeometries(woodParts, false);
    for (let k = 0; k < woodParts.length; k++) woodParts[k].dispose();

    // Brass corner L-brackets + 18 instanced brass frame rivets
    const bracketShape = new THREE.Shape();
    bracketShape.moveTo(0, 0);
    bracketShape.lineTo(1.5, 0);
    bracketShape.lineTo(1.5, 0.42);
    bracketShape.lineTo(0.42, 0.42);
    bracketShape.lineTo(0.42, 1.5);
    bracketShape.lineTo(0, 1.5);
    bracketShape.closePath();
    const cornerGeo = new THREE.ExtrudeGeometry(bracketShape, {
      depth: 0.96,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    });
    const bracketL = toCleanPart(cornerGeo, false);
    bracketL.rotateZ(-Math.PI / 2);
    bracketL.translate(-16.95, 16.45, -26.48);
    const bracketR = toCleanPart(cornerGeo, true);
    bracketR.rotateZ(Math.PI);
    bracketR.translate(16.95, 16.45, -26.48);
    const brassCornersGeo = mergeGeometries([bracketL, bracketR], false);
    bracketL.dispose();
    bracketR.dispose();

    const rivetGeo = new THREE.SphereGeometry(0.085, 8, 6);
    const rivetInst = new THREE.InstancedMesh(rivetGeo, mats.brushedMetalMat, 18);
    for (let i = 0; i < 6; i++) {
      const y = 2.0 + i * 2.5;
      dummy.position.set(-16.5, y, -25.48);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 0.6);
      dummy.updateMatrix();
      rivetInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(16.5, y, -25.48);
      dummy.updateMatrix();
      rivetInst.setMatrixAt(i + 6, dummy.matrix);
    }
    for (let i = 0; i < 6; i++) {
      const x = -12.5 + i * 5.0;
      dummy.position.set(x, 0.42, -24.85);
      dummy.updateMatrix();
      rivetInst.setMatrixAt(i + 12, dummy.matrix);
    }
    rivetInst.instanceMatrix.needsUpdate = true;
    rivetInst.computeBoundingSphere();

    const winPaneGeo = new THREE.PlaneGeometry(33, 15.5);
    const beamGeo = new THREE.PlaneGeometry(30, 12);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      map: mats.mistTex,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const winFrame = new THREE.Mesh(winFrameGeo, mats.woodMat);
    winFrame.castShadow = true;
    winFrame.receiveShadow = true;
    const brassCorners = new THREE.Mesh(brassCornersGeo, mats.brushedMetalMat);
    const winPane = new THREE.Mesh(winPaneGeo, mats.glassPaneMat);
    winPane.position.set(0, 8, -26);
    winPane.renderOrder = 2;
    const sunPool = new THREE.Mesh(beamGeo, beamMat);
    sunPool.position.set(0, 0.09, -12);
    disposables.push(winFrameGeo, brassCornersGeo, rivetGeo, rivetInst, winPaneGeo, beamGeo, beamMat);
    group.add(winFrame, brassCorners, rivetInst, winPane, sunPool);
  }

  group.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });

  return { group, disposables };
}

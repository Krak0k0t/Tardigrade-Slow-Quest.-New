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
    disposables.push(shaftOuterGeo, shaftInnerGeo, shaftPoolGeo, shaftOuterMat, shaftInnerMat, shaftPoolMat);
    for (let i = 0; i < MOONBEAM_SPOTS.length; i++) {
      const [sx, sz] = MOONBEAM_SPOTS[i];
      const baseGy = groundHeightAt(sx, sz);
      const beamGrp = new THREE.Group();
      const outer = new THREE.Mesh(shaftOuterGeo, shaftOuterMat);
      const inner = new THREE.Mesh(shaftInnerGeo, shaftInnerMat);
      beamGrp.add(outer, inner);
      beamGrp.position.set(sx, baseGy + 7.5, sz);
      beamGrp.rotation.z = -0.14;
      const pool = new THREE.Mesh(shaftPoolGeo, shaftPoolMat);
      pool.position.set(sx - 1.05, baseGy + 0.08, sz);
      group.add(beamGrp, pool);
    }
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
    disposables.push(matchGeo, matchTipGeo, charBandGeo, tipMat);
    for (let i = 0; i < CH3_MATCH_SPOTS.length; i++) {
      const [mx, mz, rot] = CH3_MATCH_SPOTS[i];
      const g = new THREE.Group();
      const stick = new THREE.Mesh(matchGeo, mats.woodMat);
      stick.castShadow = true;
      const band = new THREE.Mesh(charBandGeo, mats.mattePlasticMat);
      band.position.z = 2.08;
      const tip = new THREE.Mesh(matchTipGeo, tipMat);
      tip.position.z = 2.45;
      g.add(stick, band, tip);
      g.position.set(mx, groundHeightAt(mx, mz) + 0.22, mz);
      g.rotation.y = rot;
      group.add(g);
    }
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
    disposables.push(tagGeo, tagRimGeo, ringGeo, tagMat);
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

    const tagLoop = new THREE.Mesh(ringGeo, mats.brushedMetalMat);
    tagLoop.position.set(tx - 1.6, ty + 0.9, tz - 1.3);
    const chainLink = new THREE.Mesh(ringGeo, mats.brushedMetalMat);
    chainLink.rotation.y = Math.PI / 2;
    chainLink.position.set(tx - 2.3, ty + 1.1, tz - 1.7);
    group.add(tagGrp, tagLoop, chainLink);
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
    disposables.push(canalGeo, canalWaterMat, archGeo);
    group.add(canal);
    for (let i = 0; i < 6; i++) {
      const arch = new THREE.Mesh(archGeo, mats.rootMat);
      arch.position.set(0, -1.2, -32 + i * 14);
      arch.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.12;
      group.add(arch);
    }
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
    disposables.push(veinRingGeo, veinMat, archGeo, archMat);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(veinRingGeo, veinMat);
      ring.position.set(0, 0.08, -4 - i * 8);
      ring.scale.setScalar(0.85 + i * 0.35);
      const arch = new THREE.Mesh(archGeo, archMat);
      arch.position.set(0, 0.0, -4 - i * 10);
      group.add(ring, arch);
    }
  } else if (chapter === 9) {
    // Ch9: Slanted glasshouse skylight panes & Swallow's twig nest canopy landmark
    const glassSlopeGeo = new THREE.PlaneGeometry(58, 52);
    glassSlopeGeo.rotateX(-Math.PI / 2 + 0.08);
    const slopePane = new THREE.Mesh(glassSlopeGeo, mats.glassPaneMat);
    slopePane.position.set(0, 0.12, -8);
    slopePane.renderOrder = 1;
    const rafterGeo = new THREE.BoxGeometry(0.42, 0.48, 56);
    disposables.push(glassSlopeGeo, rafterGeo);
    group.add(slopePane);
    for (let x = -20; x <= 20; x += 10) {
      const rafter = new THREE.Mesh(rafterGeo, mats.woodMat);
      rafter.position.set(x, 0.22, -8);
      group.add(rafter);
    }
    // Swallow's Twig Nest rim
    const nestGeo = new THREE.TorusGeometry(5.6, 0.65, 8, 28);
    nestGeo.rotateX(Math.PI / 2);
    const nestMesh = new THREE.Mesh(nestGeo, mats.rootMat);
    nestMesh.position.set(-10.5, groundHeightAt(-10.5, 4.5) + 0.38, 4.5);
    disposables.push(nestGeo);
    group.add(nestMesh);
  } else if (chapter === 10) {
    // Ch10: High octagonal glass observatory dome ribs & brass skylight finial
    const ribGeo = new THREE.TorusGeometry(28, 0.26, 8, 38, Math.PI);
    const domeRingGeo = new THREE.TorusGeometry(14, 0.22, 8, 36);
    domeRingGeo.rotateX(Math.PI / 2);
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
    disposables.push(ribGeo, domeRingGeo, starCausticGeo, starCausticMat);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(ribGeo, mats.brushedMetalMat);
      rib.position.set(0, 0, -8);
      rib.rotation.y = (i * Math.PI) / 4;
      group.add(rib);
    }
    const crownRing = new THREE.Mesh(domeRingGeo, mats.brushedMetalMat);
    crownRing.position.set(0, 24.2, -8);
    const caustic = new THREE.Mesh(starCausticGeo, starCausticMat);
    caustic.position.set(0, 0.08, -8);
    group.add(crownRing, caustic);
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
    // Ch12: Spring thaw meltwater basin + frozen brass garden spigot dripping icicles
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
    const spigotPipeGeo = new THREE.CylinderGeometry(0.65, 0.65, 8.5, 12);
    spigotPipeGeo.rotateX(Math.PI / 2);
    const icicleGeo = new THREE.ConeGeometry(0.28, 2.2, 6);
    const spigot = new THREE.Mesh(spigotPipeGeo, mats.brushedMetalMat);
    spigot.position.set(16.5, 5.2, -21);
    const icicle = new THREE.Mesh(icicleGeo, mats.glassPaneMat);
    icicle.rotation.x = Math.PI;
    icicle.position.set(16.5, 3.8, -17);
    disposables.push(thawPoolGeo, thawPoolMat, frostHaloGeo, frostHaloMat, spigotPipeGeo, icicleGeo);
    group.add(thawPool, frostHalo, spigot, icicle);
  } else if (chapter === 13) {
    // Ch13: Kitchen stove burner grates around updraft vents + gleaming copper U-trap siphon arches
    const grateGeo = new THREE.TorusGeometry(3.4, 0.24, 8, 24);
    grateGeo.rotateX(Math.PI / 2);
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
    const uTrapGeo = new THREE.TorusGeometry(9.5, 0.95, 12, 32, Math.PI);
    const uTrapL = new THREE.Mesh(uTrapGeo, copperMat);
    uTrapL.position.set(-9, 8.5, -16);
    uTrapL.rotation.z = Math.PI;
    const uTrapR = new THREE.Mesh(uTrapGeo, copperMat);
    uTrapR.position.set(9, 8.5, -16);
    uTrapR.rotation.z = Math.PI;
    disposables.push(grateGeo, burnerGlowGeo, burnerGlowMat, copperMat, uTrapGeo);
    group.add(uTrapL, uTrapR);
    for (const bx of [-6.0, 6.0]) {
      const gy = groundHeightAt(bx, -10.0);
      const grate = new THREE.Mesh(grateGeo, mats.mattePlasticMat);
      grate.position.set(bx, gy + 0.16, -10.0);
      const bGlow = new THREE.Mesh(burnerGlowGeo, burnerGlowMat);
      bGlow.position.set(bx, gy + 0.08, -10.0);
      group.add(grate, bGlow);
    }
  } else if (chapter === 14) {
    // Ch14: Sunlit Three-Sun windowsill window frame + golden sunbeam curtain + astrolabe plinth
    const frameL = new THREE.BoxGeometry(0.65, 16, 0.65);
    const frameR = new THREE.BoxGeometry(0.65, 16, 0.65);
    const frameTop = new THREE.BoxGeometry(34, 0.75, 0.7);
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
    const postL = new THREE.Mesh(frameL, mats.woodMat);
    postL.position.set(-16.5, 8, -26);
    const postR = new THREE.Mesh(frameR, mats.woodMat);
    postR.position.set(16.5, 8, -26);
    const beamT = new THREE.Mesh(frameTop, mats.woodMat);
    beamT.position.set(0, 16, -26);
    const winPane = new THREE.Mesh(winPaneGeo, mats.glassPaneMat);
    winPane.position.set(0, 8, -26);
    winPane.renderOrder = 2;
    const sunPool = new THREE.Mesh(beamGeo, beamMat);
    sunPool.position.set(0, 0.09, -12);
    disposables.push(frameL, frameR, frameTop, winPaneGeo, beamGeo, beamMat);
    group.add(postL, postR, beamT, winPane, sunPool);
  }

  group.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });

  return { group, disposables };
}

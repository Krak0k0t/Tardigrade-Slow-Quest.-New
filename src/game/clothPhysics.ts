import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialBank } from './materials';

export interface VerletCapeConfig {
  cols: number;
  rows: number;
  width: number;
  length: number;
  anchorY: number;
  anchorZ: number;
}

export interface VerletCapeState {
  cols: number;
  rows: number;
  restDx: number;
  restDz: number;
  restDiag: number;
  pos: Float32Array;
  prevPos: Float32Array;
  anchorsX: Float32Array;
  anchorsY: Float32Array;
  anchorsZ: Float32Array;
}

export interface VerletCapeStepParams {
  dt: number;
  time: number;
  speed: number;
  turnRate: number;
  velY: number;
  isGrounded: boolean;
  wetness: number;
  windX?: number;
  windZ?: number;
  flourishWeight?: number;
  sprayWeight?: number;
  glideWeight?: number;
  swimWeight?: number;
}

export const DEFAULT_CAPE_CONFIG: VerletCapeConfig = {
  cols: 7,
  rows: 9,
  width: 0.60,
  length: 1.24,
  anchorY: 1.01,
  anchorZ: 0.34,
};

function computeDorsalCarapaceMinY(px: number, pz: number): number {
  if (pz < -0.94 || pz > 0.46) return 0.16;
  const d = pz + 0.06;
  const spineY = 1.095 - d * d * 0.34;
  const latDrop = Math.min(0.18, px * px * 0.72);
  return Math.max(0.16, spineY - latDrop);
}

/**
 * Initializes a tailored 7x9 (63-vertex) Verlet cloth simulation state draped cleanly above Tikhon's tergites
 * with a double-flared pleated swallowtail/scalloped hem silhouette.
 */
export function createVerletCapeState(cfg: VerletCapeConfig = DEFAULT_CAPE_CONFIG): VerletCapeState {
  const count = cfg.cols * cfg.rows;
  const pos = new Float32Array(count * 3);
  const prevPos = new Float32Array(count * 3);
  const anchorsX = new Float32Array(cfg.cols);
  const anchorsY = new Float32Array(cfg.cols);
  const anchorsZ = new Float32Array(cfg.cols);

  const stepZ = cfg.length / Math.max(1, cfg.rows - 1);
  const stepY = 0.18 / Math.max(1, cfg.rows - 1);
  const restDx = cfg.width / Math.max(1, cfg.cols - 1);
  const restDz = Math.sqrt(stepZ * stepZ + stepY * stepY);
  const restDiag = Math.sqrt(restDx * restDx + restDz * restDz);

  for (let r = 0; r < cfg.rows; r++) {
    const vNorm = r / Math.max(1, cfg.rows - 1);
    for (let c = 0; c < cfg.cols; c++) {
      const uNorm = c / Math.max(1, cfg.cols - 1) - 0.5;
      const idx = (r * cfg.cols + c) * 3;
      const flare = 0.84 + vNorm * 0.48;
      const x = uNorm * cfg.width * flare;
      const hemScallop =
        vNorm > 0.62 ? Math.max(0, 1 - Math.abs(uNorm) * 1.65) * 0.105 * ((vNorm - 0.62) / 0.38) : 0;
      const z = cfg.anchorZ - vNorm * cfg.length - hemScallop;
      const pleat = Math.cos(uNorm * Math.PI * 4) * 0.014 * vNorm;
      const arch = (1 - Math.pow(uNorm * 2, 2)) * 0.058 + pleat;
      const rawY = cfg.anchorY + arch - vNorm * 0.18;
      const y = r === 0 ? rawY : Math.max(rawY, computeDorsalCarapaceMinY(x, z) + 0.02);

      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      prevPos[idx] = x;
      prevPos[idx + 1] = y;
      prevPos[idx + 2] = z;

      if (r === 0) {
        anchorsX[c] = x;
        anchorsY[c] = y;
        anchorsZ[c] = z;
      }
    }
  }

  return {
    cols: cfg.cols,
    rows: cfg.rows,
    restDx,
    restDz,
    restDiag,
    pos,
    prevPos,
    anchorsX,
    anchorsY,
    anchorsZ,
  };
}

/**
 * Enforces one distance constraint in-place between node indices iA and iB.
 */
function solveConstraint(
  pos: Float32Array,
  iA: number,
  iB: number,
  restLen: number,
  pinA: boolean,
  pinB: boolean
) {
  if (pinA && pinB) return;
  const a = iA * 3;
  const b = iB * 3;
  const dx = pos[b] - pos[a];
  const dy = pos[b + 1] - pos[a + 1];
  const dz = pos[b + 2] - pos[a + 2];
  const distSq = dx * dx + dy * dy + dz * dz;
  const restSq = restLen * restLen;
  const deltaSq = distSq - restSq;
  const tolSq = restSq * 0.0005;
  if (deltaSq < tolSq && deltaSq > -tolSq) return;
  const dist = Math.sqrt(distSq) || 1e-5;
  const diff = (dist - restLen) / dist;

  if (pinA) {
    pos[b] -= dx * diff;
    pos[b + 1] -= dy * diff;
    pos[b + 2] -= dz * diff;
  } else if (pinB) {
    pos[a] += dx * diff;
    pos[a + 1] += dy * diff;
    pos[a + 2] += dz * diff;
  } else {
    const half = diff * 0.5;
    pos[a] += dx * half;
    pos[a + 1] += dy * half;
    pos[a + 2] += dz * half;
    pos[b] -= dx * half;
    pos[b + 1] -= dy * half;
    pos[b + 2] -= dz * half;
  }
}

/**
 * Pure Zero-GC Verlet Cloth simulation step reacting to speed, air/jump vertical velocity, swim buoyancy, turns, wind & moisture weight.
 */
export function stepVerletCape(state: VerletCapeState, params: VerletCapeStepParams): void {
  const dt = Math.min(Math.max(Number.isFinite(params.dt) ? params.dt : 0.016, 0.001), 0.035);
  const dtSq = dt * dt;
  const { cols, rows, pos, prevPos } = state;
  const invRowsM1 = 1 / Math.max(1, rows - 1);
  const invColsM1 = 1 / Math.max(1, cols - 1);

  const safeTime = Number.isFinite(params.time) ? params.time : 0;
  const wet = Math.max(0, Math.min(1, Number.isFinite(params.wetness) ? params.wetness : 0.35));
  const safeSpeed = Number.isFinite(params.speed) ? Math.max(0, params.speed) : 0;
  const rawGlide = Number.isFinite(params.glideWeight) ? (params.glideWeight as number) : 0;
  const rawSwim = Number.isFinite(params.swimWeight) ? (params.swimWeight as number) : 0;
  const rawFlourish = Number.isFinite(params.flourishWeight) ? (params.flourishWeight as number) : 0;
  const rawSpray = Number.isFinite(params.sprayWeight) ? (params.sprayWeight as number) : 0;
  const glideW = Math.max(0, Math.min(1, rawGlide));
  const swimW = Math.max(0, Math.min(1, rawSwim));
  const flourishW = Math.max(0, Math.min(1, rawFlourish));
  const sprayW = Math.max(0, Math.min(1, rawSpray));
  const damping = 0.91 - wet * 0.042 - swimW * 0.04;
  const gravityY = -7.8 - wet * 2.4 + glideW * 4.4 + swimW * 6.8;
  const propDragZ = -1.6 - safeSpeed * 1.95 - sprayW * 1.4 - glideW * 1.1 - swimW * 1.3 + wet * 0.45;
  const clampedTurn = THREE.MathUtils.clamp(-(Number.isFinite(params.turnRate) ? params.turnRate : 0), -6, 6);
  const turnBillowX = THREE.MathUtils.clamp(clampedTurn * 0.94 * (1 - wet * 0.28), -4.8, 4.8);
  const safeVelY = Number.isFinite(params.velY) ? params.velY : 0;
  const jumpBillowY = params.isGrounded ? 0 : THREE.MathUtils.clamp(-safeVelY * 0.85, -3.5, 5.2) + glideW * 3.2;
  const flourishLift = flourishW * 4.2;
  const windBaseX = Number.isFinite(params.windX) ? (params.windX as number) : 0;
  const windBaseZ = Number.isFinite(params.windZ) ? (params.windZ as number) : 0;
  const windMag = Math.min(5, Math.sqrt(windBaseX * windBaseX + windBaseZ * windBaseZ));
  const dryCrispFactor = 1 - wet * 0.55;

  for (let r = 0; r < rows; r++) {
    const vNorm = r * invRowsM1;
    const tailWeight = 0.25 + vNorm * vNorm * 0.95;
    for (let c = 0; c < cols; c++) {
      const nodeIdx = r * cols + c;
      const idx = nodeIdx * 3;
      if (r === 0) {
        // Pinned top collar nodes stay snug along anterior tergite crest
        pos[idx] = state.anchorsX[c];
        pos[idx + 1] = state.anchorsY[c];
        pos[idx + 2] = state.anchorsZ[c];
        prevPos[idx] = state.anchorsX[c];
        prevPos[idx + 1] = state.anchorsY[c];
        prevPos[idx + 2] = state.anchorsZ[c];
        continue;
      }

      const uCentered = c * invColsM1 - 0.5;
      const edgeSpan = Math.abs(uCentered) * 2;
      const px = pos[idx];
      const py = pos[idx + 1];
      const pz = pos[idx + 2];

      const vx = (px - prevPos[idx]) * damping;
      const vy = (py - prevPos[idx + 1]) * damping;
      const vz = (pz - prevPos[idx + 2]) * damping;

      prevPos[idx] = px;
      prevPos[idx + 1] = py;
      prevPos[idx + 2] = pz;

      const flutterPhase = safeTime * (3.8 + safeSpeed * 0.65 + windMag * 0.35) + r * 0.7 + c * 0.45;
      const edgeMicroRipple =
        Math.sin(safeTime * 9.2 + r * 1.15 - c * 0.8) *
        (0.18 + safeSpeed * 0.14 + windMag * 0.12) *
        tailWeight *
        dryCrispFactor;
      const wingtipUpdraft =
        edgeSpan * vNorm * (glideW * (3.55 + Math.max(-0.5, Math.min(0.5, clampedTurn * 0.15 * uCentered))) + windMag * 0.42 * dryCrispFactor);
      const vortexCurlY = Math.abs(turnBillowX) * edgeSpan * vNorm * 0.38 * dryCrispFactor;
      const capillaryClingX = wet * -uCentered * vNorm * 0.75;
      const swimUndulateY = swimW * (Math.sin(safeTime * 6.0 - r * 0.68) * (1.25 + vNorm * 1.55) + 0.85 * vNorm);
      const swimRippleX = swimW * Math.cos(safeTime * 4.8 - r * 0.56) * (0.95 + vNorm * 0.45);
      const gustX =
        Math.sin(flutterPhase) * (0.65 + safeSpeed * 0.35) * dryCrispFactor +
        edgeMicroRipple * 0.55 +
        windBaseX * (0.75 + vNorm * 0.45) +
        swimRippleX +
        capillaryClingX +
        flourishW * Math.sin(safeTime * 14 + r * 0.5) * 2.4;
      const gustY =
        Math.cos(flutterPhase * 1.2) * (0.42 + safeSpeed * 0.16) * dryCrispFactor +
        edgeMicroRipple +
        jumpBillowY +
        wingtipUpdraft +
        vortexCurlY +
        flourishLift +
        swimUndulateY;
      const gustZ = Math.sin(flutterPhase * 0.8) * 0.35 + propDragZ + windBaseZ * (0.75 + vNorm * 0.45);

      pos[idx] = px + vx + (gustX + turnBillowX * (0.45 + vNorm * 0.65)) * dtSq;
      pos[idx + 1] = py + vy + (gravityY + gustY) * dtSq;
      pos[idx + 2] = pz + vz + gustZ * dtSq;
    }
  }

  // Adaptive constraint relaxation passes (4 under full motion/glide/swim, 2 during calm idle)
  const constraintPasses =
    safeSpeed > 0.12 || glideW > 0.04 || swimW > 0.04 || flourishW > 0.04 || Math.abs(turnBillowX) > 0.12 || windMag > 0.8
      ? 4
      : 2;
  for (let iter = 0; iter < constraintPasses; iter++) {
    for (let r = 0; r < rows; r++) {
      const vRatio = r * invRowsM1;
      const wingSpreadFactor = (0.84 + vRatio * 0.48) * (1 + glideW * 0.28 * vRatio - wet * 0.05 * vRatio);
      for (let c = 0; c < cols; c++) {
        const cur = r * cols + c;
        const pinCur = r === 0;
        if (r > 0 && c + 1 < cols) {
          solveConstraint(pos, cur, cur + 1, state.restDx * wingSpreadFactor, false, false);
        }
        if (r > 0 && c + 2 < cols && iter === 0) {
          // 2-hop horizontal bend stiffness keeps pleats sculptural instead of collapsing during turns
          solveConstraint(pos, cur, cur + 2, state.restDx * wingSpreadFactor * 1.96, false, false);
        }
        if (r + 1 < rows) {
          solveConstraint(pos, cur, cur + cols, state.restDz, pinCur, false);
        }
        if (r + 1 < rows && c + 1 < cols) {
          solveConstraint(pos, cur, cur + cols + 1, state.restDiag, pinCur, false);
        }
      }
    }

    // Anti-clipping dorsal dome constraint: keeps cape gliding over Tikhon's armored tergites & never piercing ground
    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 3;
        const minY = computeDorsalCarapaceMinY(pos[idx], pos[idx + 2]);
        if (pos[idx + 1] < minY) {
          pos[idx + 1] = minY;
        }
      }
    }
  }
}

/**
 * Syncs simulated Verlet vertices in-place into the GPU BufferGeometry without reallocating attributes.
 */
export function syncCapeBufferGeometry(state: VerletCapeState, geo: THREE.BufferGeometry): void {
  const attr = geo.attributes.position as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  arr.set(state.pos);
  attr.needsUpdate = true;
  geo.computeVertexNormals();
}

export interface CapeRenderObject {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshPhysicalMaterial;
  state: VerletCapeState;
  dispose: () => void;
}

/**
 * Builds Tikhon's woven moss-silk cape mesh using a 63-vertex (7x9) BufferGeometry
 * with moss-to-seafoam vertex color embroidery and a sculpted golden dew-clasp brooch.
 */
export function createMossSilkCapeMesh(mats: MaterialBank): CapeRenderObject {
  const state = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  const { cols, rows, pos } = state;

  const uvs = new Float32Array(cols * rows * 2);
  const colors = new Float32Array(cols * rows * 3);
  const collarCol = new THREE.Color(0x285e4b);
  const bodyCol = new THREE.Color(0x3a8468);
  const hemCol = new THREE.Color(0x74e5cb);
  const hemGoldCol = new THREE.Color(0xfcd34d);
  const selvedgeCol = new THREE.Color(0x99f6e4);
  const tmpCol = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const vNorm = r / Math.max(1, rows - 1);
    for (let c = 0; c < cols; c++) {
      const ui = (r * cols + c) * 2;
      const uNorm = c / Math.max(1, cols - 1);
      uvs[ui] = uNorm;
      uvs[ui + 1] = 1 - vNorm;

      const edgeSpan = Math.abs(uNorm - 0.5) * 2;
      if (vNorm < 0.45) {
        tmpCol.lerpColors(collarCol, bodyCol, vNorm / 0.45);
      } else {
        tmpCol.lerpColors(bodyCol, hemCol, (vNorm - 0.45) / 0.55);
      }
      tmpCol.lerp(hemCol, edgeSpan * 0.28);
      // Woven golden-amber botanical embroidery along trailing hem scallops & selvedge trim
      if (vNorm > 0.84) {
        const hemWave = 0.5 + 0.5 * Math.cos(uNorm * Math.PI * 6);
        const hemFade = (vNorm - 0.84) / 0.16;
        tmpCol.lerp(hemGoldCol, hemFade * (0.36 + hemWave * 0.34));
      } else if (edgeSpan > 0.82) {
        tmpCol.lerp(selvedgeCol, ((edgeSpan - 0.82) / 0.18) * 0.35);
      }

      const ci = (r * cols + c) * 3;
      colors[ci] = tmpCol.r;
      colors[ci + 1] = tmpCol.g;
      colors[ci + 2] = tmpCol.b;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(pos), 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    vertexColors: true,
    emissive: new THREE.Color(0x0d4038),
    emissiveIntensity: 0.32,
    map: mats.mossAlbedo,
    normalMap: mats.fabricNormal,
    normalScale: new THREE.Vector2(0.88, 0.88),
    roughness: 0.56,
    metalness: 0.05,
    sheen: 1.0,
    sheenRoughness: 0.26,
    sheenColor: new THREE.Color(0xa7f3d0),
    clearcoat: 0.32,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // Sculpted botanical leaf-crest filigree dew-clasp brooch + twin shoulder pins + curved collar bar
  const anchorY = DEFAULT_CAPE_CONFIG.anchorY;
  const anchorZ = DEFAULT_CAPE_CONFIG.anchorZ;
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _e = new THREE.Euler();

  const toPart = (raw: THREE.BufferGeometry): THREE.BufferGeometry => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    raw.dispose();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pAttr = g.getAttribute('position');
    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pAttr.count * 2), 2));
    }
    return g;
  };

  const claspBezel = toPart(new THREE.TorusGeometry(0.058, 0.015, 10, 22));
  claspBezel.rotateX(Math.PI * 0.42);
  claspBezel.translate(0, anchorY + 0.068, anchorZ + 0.014);

  const leafBase = new THREE.OctahedronGeometry(0.036, 0);
  const claspLeafL = toPart(leafBase.clone());
  _e.set(0.35, 0, -0.28);
  _q.setFromEuler(_e);
  _p.set(-0.072, anchorY + 0.062, anchorZ + 0.01);
  _s.set(1.35, 0.42, 0.72);
  _m.compose(_p, _q, _s);
  claspLeafL.applyMatrix4(_m);

  const claspLeafR = toPart(leafBase);
  _e.set(0.35, 0, 0.28);
  _q.setFromEuler(_e);
  _p.set(0.072, anchorY + 0.062, anchorZ + 0.01);
  _s.set(1.35, 0.42, 0.72);
  _m.compose(_p, _q, _s);
  claspLeafR.applyMatrix4(_m);

  const collarCord = toPart(
    new THREE.TorusGeometry(DEFAULT_CAPE_CONFIG.width * 0.46, 0.013, 8, 20, Math.PI * 0.72)
  );
  _e.set(Math.PI * 0.56, 0, Math.PI * 0.14);
  _q.setFromEuler(_e);
  _p.set(0, anchorY + 0.024, anchorZ + 0.01);
  _s.set(1, 1, 1);
  _m.compose(_p, _q, _s);
  collarCord.applyMatrix4(_m);

  const pinBase = new THREE.CylinderGeometry(0.022, 0.026, 0.026, 8);
  const pinL = toPart(pinBase.clone());
  pinL.rotateZ(0.24);
  pinL.translate(-0.21, anchorY + 0.026, anchorZ + 0.008);
  const pinR = toPart(pinBase);
  pinR.rotateZ(-0.24);
  pinR.translate(0.21, anchorY + 0.026, anchorZ + 0.008);

  const metalParts = [claspBezel, claspLeafL, claspLeafR, collarCord, pinL, pinR];
  const broochMetalGeo = mergeGeometries(metalParts, false);
  for (let i = 0; i < metalParts.length; i++) metalParts[i].dispose();

  const broochMetalMesh = new THREE.Mesh(broochMetalGeo, mats.brushedMetalMat);
  broochMetalMesh.castShadow = true;

  const claspGemMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xfcd34d),
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 0.58,
    roughness: 0.06,
    clearcoat: 1.0,
    ior: 1.5,
  });

  const claspGem = toPart(new THREE.SphereGeometry(0.039, 14, 10));
  claspGem.scale(1.0, 0.76, 1.0);
  claspGem.translate(0, anchorY + 0.068, anchorZ + 0.014);

  const pinGemBase = new THREE.SphereGeometry(0.015, 8, 6);
  const pinGemL = toPart(pinGemBase.clone());
  pinGemL.translate(-0.214, anchorY + 0.04, anchorZ + 0.01);
  const pinGemR = toPart(pinGemBase);
  pinGemR.translate(0.214, anchorY + 0.04, anchorZ + 0.01);

  const gemParts = [claspGem, pinGemL, pinGemR];
  const broochGemsGeo = mergeGeometries(gemParts, false);
  for (let i = 0; i < gemParts.length; i++) gemParts[i].dispose();
  const broochGemsMesh = new THREE.Mesh(broochGemsGeo, claspGemMat);

  mesh.add(broochMetalMesh, broochGemsMesh);

  return {
    mesh,
    geometry,
    material,
    state,
    dispose: () => {
      geometry.dispose();
      material.dispose();
      broochMetalGeo.dispose();
      broochGemsGeo.dispose();
      claspGemMat.dispose();
    },
  };
}

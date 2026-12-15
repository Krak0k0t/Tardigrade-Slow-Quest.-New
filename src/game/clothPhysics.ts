import * as THREE from 'three';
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
  const restDz = Math.hypot(stepZ, stepY);
  const restDiag = Math.hypot(restDx, restDz);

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
  if (Math.abs(distSq - restSq) < restSq * 0.0005) return;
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

  const wet = Math.max(0, Math.min(1, Number.isFinite(params.wetness) ? params.wetness : 0.35));
  const safeSpeed = Number.isFinite(params.speed) ? Math.max(0, params.speed) : 0;
  const glideW = Math.max(0, Math.min(1, params.glideWeight ?? 0));
  const swimW = Math.max(0, Math.min(1, params.swimWeight ?? 0));
  const flourishW = Math.max(0, Math.min(1, params.flourishWeight ?? 0));
  const damping = 0.91 - wet * 0.035 - swimW * 0.04;
  const gravityY = -7.8 - wet * 2.1 + glideW * 4.4 + swimW * 6.8;
  const propDragZ = -1.6 - safeSpeed * 1.95 - (params.sprayWeight ?? 0) * 1.4 - glideW * 1.1 - swimW * 1.3;
  const turnBillowX = THREE.MathUtils.clamp(-(Number.isFinite(params.turnRate) ? params.turnRate : 0) * 0.92, -4.8, 4.8);
  const safeVelY = Number.isFinite(params.velY) ? params.velY : 0;
  const jumpBillowY = params.isGrounded ? 0 : THREE.MathUtils.clamp(-safeVelY * 0.85, -3.5, 5.2) + glideW * 3.2;
  const flourishLift = flourishW * 4.2;
  const windBaseX = params.windX ?? 0;
  const windBaseZ = params.windZ ?? 0;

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

      const edgeSpan = Math.abs(c * invColsM1 - 0.5) * 2;
      const px = pos[idx];
      const py = pos[idx + 1];
      const pz = pos[idx + 2];

      const vx = (px - prevPos[idx]) * damping;
      const vy = (py - prevPos[idx + 1]) * damping;
      const vz = (pz - prevPos[idx + 2]) * damping;

      prevPos[idx] = px;
      prevPos[idx + 1] = py;
      prevPos[idx + 2] = pz;

      const flutterPhase = params.time * (3.8 + safeSpeed * 0.65) + r * 0.7 + c * 0.45;
      const edgeMicroRipple = Math.sin(params.time * 9.2 + r * 1.15 - c * 0.8) * (0.18 + safeSpeed * 0.14) * tailWeight;
      const wingtipUpdraft = edgeSpan * vNorm * glideW * 3.1;
      const swimUndulateY = swimW * Math.sin(params.time * 5.8 - r * 0.62) * (1.2 + vNorm * 1.4);
      const swimRippleX = swimW * Math.cos(params.time * 4.2 - r * 0.48) * 0.9;
      const gustX =
        Math.sin(flutterPhase) * (0.65 + safeSpeed * 0.35) +
        edgeMicroRipple * 0.55 +
        windBaseX +
        swimRippleX +
        flourishW * Math.sin(params.time * 14 + r * 0.5) * 2.4;
      const gustY =
        Math.cos(flutterPhase * 1.2) * (0.42 + safeSpeed * 0.16) +
        edgeMicroRipple +
        jumpBillowY +
        wingtipUpdraft +
        flourishLift +
        swimUndulateY;
      const gustZ = Math.sin(flutterPhase * 0.8) * 0.35 + propDragZ + windBaseZ;

      pos[idx] = px + vx + (gustX + turnBillowX * (0.45 + vNorm * 0.65)) * dtSq;
      pos[idx + 1] = py + vy + (gravityY + gustY) * dtSq;
      pos[idx + 2] = pz + vz + gustZ * dtSq;
    }
  }

  // Adaptive constraint relaxation passes (4 under full motion/glide/swim, 2 during calm idle)
  const constraintPasses =
    safeSpeed > 0.12 || glideW > 0.04 || swimW > 0.04 || flourishW > 0.04 || Math.abs(turnBillowX) > 0.12
      ? 4
      : 2;
  for (let iter = 0; iter < constraintPasses; iter++) {
    for (let r = 0; r < rows; r++) {
      const vRatio = r * invRowsM1;
      const wingSpreadFactor = (0.84 + vRatio * 0.48) * (1 + glideW * 0.28 * vRatio);
      for (let c = 0; c < cols; c++) {
        const cur = r * cols + c;
        const pinCur = r === 0;
        if (r > 0 && c + 1 < cols) {
          solveConstraint(pos, cur, cur + 1, state.restDx * wingSpreadFactor, false, false);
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

  const claspBezelGeo = new THREE.TorusGeometry(0.058, 0.015, 10, 22);
  const claspBezel = new THREE.Mesh(claspBezelGeo, mats.brushedMetalMat);
  claspBezel.position.set(0, anchorY + 0.068, anchorZ + 0.014);
  claspBezel.rotation.x = Math.PI * 0.42;
  claspBezel.castShadow = true;

  const claspCrestGeo = new THREE.OctahedronGeometry(0.036, 0);
  const claspLeafL = new THREE.Mesh(claspCrestGeo, mats.brushedMetalMat);
  claspLeafL.position.set(-0.072, anchorY + 0.062, anchorZ + 0.01);
  claspLeafL.scale.set(1.35, 0.42, 0.72);
  claspLeafL.rotation.set(0.35, 0, -0.28);
  const claspLeafR = new THREE.Mesh(claspCrestGeo, mats.brushedMetalMat);
  claspLeafR.position.set(0.072, anchorY + 0.062, anchorZ + 0.01);
  claspLeafR.scale.set(1.35, 0.42, 0.72);
  claspLeafR.rotation.set(0.35, 0, 0.28);

  const claspGemGeo = new THREE.SphereGeometry(0.039, 14, 10);
  const claspGemMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xfcd34d),
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 0.58,
    roughness: 0.06,
    clearcoat: 1.0,
    ior: 1.5,
  });
  const claspGem = new THREE.Mesh(claspGemGeo, claspGemMat);
  claspGem.scale.set(1.0, 0.76, 1.0);
  claspGem.position.copy(claspBezel.position);

  const collarCordGeo = new THREE.TorusGeometry(DEFAULT_CAPE_CONFIG.width * 0.46, 0.013, 8, 20, Math.PI * 0.72);
  const collarCord = new THREE.Mesh(collarCordGeo, mats.brushedMetalMat);
  collarCord.rotation.set(Math.PI * 0.56, 0, Math.PI * 0.14);
  collarCord.position.set(0, anchorY + 0.024, anchorZ + 0.01);

  const shoulderPinGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.026, 8);
  const pinL = new THREE.Mesh(shoulderPinGeo, mats.brushedMetalMat);
  pinL.position.set(-0.21, anchorY + 0.026, anchorZ + 0.008);
  pinL.rotation.z = 0.24;
  const pinR = new THREE.Mesh(shoulderPinGeo, mats.brushedMetalMat);
  pinR.position.set(0.21, anchorY + 0.026, anchorZ + 0.008);
  pinR.rotation.z = -0.24;

  const pinGemGeo = new THREE.SphereGeometry(0.015, 8, 6);
  const pinGemL = new THREE.Mesh(pinGemGeo, claspGemMat);
  pinGemL.position.set(-0.214, anchorY + 0.04, anchorZ + 0.01);
  const pinGemR = new THREE.Mesh(pinGemGeo, claspGemMat);
  pinGemR.position.set(0.214, anchorY + 0.04, anchorZ + 0.01);

  mesh.add(
    claspBezel,
    claspLeafL,
    claspLeafR,
    claspGem,
    collarCord,
    pinL,
    pinR,
    pinGemL,
    pinGemR
  );

  return {
    mesh,
    geometry,
    material,
    state,
    dispose: () => {
      geometry.dispose();
      material.dispose();
      claspBezelGeo.dispose();
      claspCrestGeo.dispose();
      claspGemGeo.dispose();
      claspGemMat.dispose();
      collarCordGeo.dispose();
      shoulderPinGeo.dispose();
      pinGemGeo.dispose();
    },
  };
}

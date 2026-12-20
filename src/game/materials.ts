import * as THREE from 'three';
import { textureAssetCache } from './textureCache';

export interface MaterialBank {
  isSoftwareGl: boolean;
  useDisplacementMap: boolean;
  anisotropy: number;
  cuticleAlbedo: THREE.CanvasTexture;
  cuticleBump: THREE.CanvasTexture;
  cuticleNormal: THREE.CanvasTexture;
  cuticleRoughness: THREE.CanvasTexture;
  eyeIrisTex: THREE.CanvasTexture;
  eyeIrisGoldTex: THREE.CanvasTexture;
  eyeIrisCyanTex: THREE.CanvasTexture;
  mossAlbedo: THREE.CanvasTexture;
  mossBump: THREE.CanvasTexture;
  mossNormal: THREE.CanvasTexture;
  mossAlpha: THREE.CanvasTexture;
  groundDisp: THREE.CanvasTexture;
  groundRoughness: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  rockRoughness: THREE.CanvasTexture;
  grassLeafMap: THREE.CanvasTexture;
  grassLeafNormal: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  brickAlbedo: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  brickRoughness: THREE.CanvasTexture;
  brickDisp: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  gutterMetalAlbedo: THREE.CanvasTexture;
  gutterBump: THREE.CanvasTexture;
  metalNormal: THREE.CanvasTexture;
  rustRoughness: THREE.CanvasTexture;
  furAlbedo: THREE.CanvasTexture;
  furNormal: THREE.CanvasTexture;
  kitchenFloorAlbedo: THREE.CanvasTexture;
  leafAlbedo: THREE.CanvasTexture;
  leafNormal: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  parchmentAlbedo: THREE.CanvasTexture;
  featherAlbedo: THREE.CanvasTexture;
  featherAlpha: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  mistTex: THREE.CanvasTexture;

  // Shared master PBR materials
  waterMat: THREE.MeshPhysicalMaterial;
  dewSanctuaryShellMat: THREE.MeshPhysicalMaterial;
  lucyMat: THREE.MeshPhysicalMaterial;
  algaeMat: THREE.MeshPhysicalMaterial;
  dustMat: THREE.MeshStandardMaterial;
  pebbleMat: THREE.MeshStandardMaterial;
  mossLayerMat: THREE.MeshStandardMaterial;
  rootMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  calyxMat: THREE.MeshStandardMaterial;
  glassPaneMat: THREE.MeshPhysicalMaterial;
  brickMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshPhysicalMaterial;
  brushedMetalMat: THREE.MeshPhysicalMaterial;
  rustedMetalMat: THREE.MeshPhysicalMaterial;
  mattePlasticMat: THREE.MeshStandardMaterial;
  ceramicGlazeMat: THREE.MeshPhysicalMaterial;
  ceramicClayMat: THREE.MeshStandardMaterial;
  fabricMat: THREE.MeshPhysicalMaterial;
  parchmentMat: THREE.MeshPhysicalMaterial;
  featherMat: THREE.MeshPhysicalMaterial;
  petalMat: THREE.MeshPhysicalMaterial;
  silkMat: THREE.MeshStandardMaterial;
  webNodeMat: THREE.MeshPhysicalMaterial;
  mistMat: THREE.MeshBasicMaterial;
  magicGlowMat: THREE.MeshStandardMaterial;
  moteMat: THREE.MeshStandardMaterial;
  footprintMat: THREE.MeshBasicMaterial;
  quartzGrainMat: THREE.MeshPhysicalMaterial;
  mossPlaqueMat: THREE.MeshStandardMaterial;
  waypointMoteMat: THREE.MeshBasicMaterial;
  grassUniforms: {
    uTime: { value: number };
    uWetness: { value: number };
    uPlayerPos: { value: THREE.Vector3 };
    uSonarPulse: { value: number };
    uWind: { value: THREE.Vector2 };
    uPlayerWake: { value: number };
  };
  createSwayingGrassMaterial: (baseHex: number) => THREE.MeshStandardMaterial;
  applyTerrainDappleShader: (mat: THREE.MeshStandardMaterial, mode: 'canopy' | 'caustic') => void;
  applyBioRimShader: (mat: THREE.MeshPhysicalMaterial, key: string, rimHex: number, rimStrength: number) => void;
  applyBioCausticShader: (mat: THREE.MeshPhysicalMaterial, key: string, strength?: number) => void;
  updateWindTime: (time: number) => void;
  updateWindVector: (wx: number, wz: number) => void;
  updateWetness: (wetness: number) => void;
  updatePlayerInteraction: (pos: THREE.Vector3, sonarProgress: number, wakeImpulse?: number) => void;
  dispose: () => void;
}

let activeTextureScale = 1;

function makeCanvas(logicalSize = 512, applyScale = true): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const scale = applyScale ? activeTextureScale : 1;
  const pixelSize = Math.max(64, Math.round(logicalSize * scale));
  const c = document.createElement('canvas');
  c.width = pixelSize;
  c.height = pixelSize;
  const ctx = c.getContext('2d')!;
  if (scale !== 1) {
    ctx.scale(pixelSize / logicalSize, pixelSize / logicalSize);
  }
  return [c, ctx];
}

function makeCachedBundle<T extends Record<string, THREE.CanvasTexture>>(
  bundleName: string,
  buildFn: () => T
): T {
  const pixelSize = Math.round(512 * activeTextureScale);
  return textureAssetCache.getOrCreateBundle(bundleName, pixelSize, buildFn);
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawWrapped(size: number, x: number, y: number, fn: (wx: number, wy: number) => void, margin = 48) {
  const oxList = x < margin ? [0, 1] : x > size - margin ? [-1, 0] : [0];
  const oyList = y < margin ? [0, 1] : y > size - margin ? [-1, 0] : [0];
  for (let i = 0; i < oxList.length; i++) {
    const wx = x + oxList[i] * size;
    for (let j = 0; j < oyList.length; j++) {
      fn(wx, y + oyList[j] * size);
    }
  }
}

function yieldToFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

let normalDownsampleScratch: {
  w: number;
  h: number;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null = null;

function getNormalDownsampleScratch(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  if (normalDownsampleScratch && normalDownsampleScratch.w === w && normalDownsampleScratch.h === h) {
    return normalDownsampleScratch;
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  normalDownsampleScratch = { w, h, canvas, ctx };
  return normalDownsampleScratch;
}

// Convert a grayscale heightmap canvas into a tangent-space RGB normal map texture
// Downsamples canvases >256px to 256px for 4x faster startup without visible quality loss
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeat = 1
): THREE.CanvasTexture {
  const srcW = heightCanvas.width;
  const srcH = heightCanvas.height;
  const w = Math.min(srcW, 256);
  const h = Math.min(srcH, 256);

  let hctx: CanvasRenderingContext2D;
  if (srcW !== w || srcH !== h) {
    const scratch = getNormalDownsampleScratch(w, h);
    scratch.ctx.drawImage(heightCanvas, 0, 0, w, h);
    hctx = scratch.ctx;
  } else {
    hctx = heightCanvas.getContext('2d', { willReadFrequently: true }) ?? heightCanvas.getContext('2d')!;
  }

  const src = hctx.getImageData(0, 0, w, h).data;

  const [nc, nctx] = makeCanvas(w, false);
  const out = nctx.createImageData(w, h);
  const dst = out.data;

  const scaledStrength = strength / 255;

  for (let y = 0; y < h; y++) {
    const yUp = (y === 0 ? h - 1 : y - 1) * w;
    const yMid = y * w;
    const yDown = (y === h - 1 ? 0 : y + 1) * w;
    for (let x = 0; x < w; x++) {
      const xLeft = (x === 0 ? w - 1 : x - 1) * 4;
      const xMid = x * 4;
      const xRight = (x === w - 1 ? 0 : x + 1) * 4;
      const yUp4 = yUp * 4;
      const yMid4 = yMid * 4;
      const yDown4 = yDown * 4;

      const tl = src[yUp4 + xLeft];
      const t = src[yUp4 + xMid];
      const tr = src[yUp4 + xRight];
      const l = src[yMid4 + xLeft];
      const r = src[yMid4 + xRight];
      const bl = src[yDown4 + xLeft];
      const b = src[yDown4 + xMid];
      const br = src[yDown4 + xRight];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * scaledStrength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * scaledStrength;
      const halfInvLen = 0.5 / Math.sqrt(dx * dx + dy * dy + 1.0);

      const idx = yMid4 + xMid;
      dst[idx] = ((-dx * halfInvLen + 0.5) * 255 + 0.5) | 0;
      dst[idx + 1] = ((-dy * halfInvLen + 0.5) * 255 + 0.5) | 0;
      dst[idx + 2] = ((halfInvLen + 0.5) * 255 + 0.5) | 0;
      dst[idx + 3] = 255;
    }
  }
  nctx.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(nc);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  return tex;
}

function createCuticleDetailMaps(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const [ac, actx] = makeCanvas(size);
  const [c, ctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);
  const rand = mulberry32(101);

  // Warm mottled organic epidermis albedo (subtle peach-ochre + deeper chitin sutures)
  const baseGrad = actx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#e5ceb0');
  baseGrad.addColorStop(0.5, '#d8bc99');
  baseGrad.addColorStop(1, '#e1c6a6');
  actx.fillStyle = baseGrad;
  actx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#828282';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#929292'; // base chitin satin roughness (~0.57)
  rctx.fillRect(0, 0, size, size);

  // 1) Microscopic hexagonal epidermal cell tessellation (batched by shade bucket for fast load)
  const cellR = 14;
  const dxHex = cellR * 1.732;
  const dyHex = cellR * 1.5;
  ctx.beginPath();
  rctx.beginPath();
  actx.beginPath();
  for (let row = -1; row <= Math.ceil(size / dyHex) + 1; row++) {
    for (let col = -1; col <= Math.ceil(size / dxHex) + 1; col++) {
      const cx = col * dxHex + (row % 2 === 0 ? 0 : dxHex * 0.5) + (rand() - 0.5) * 2.5;
      const cy = row * dyHex + (rand() - 0.5) * 2.5;
      for (let v = 0; v < 6; v++) {
        const a = (v / 6) * Math.PI * 2 + Math.PI / 6;
        const px = cx + Math.cos(a) * (cellR * 0.94);
        const py = cy + Math.sin(a) * (cellR * 0.94);
        if (v === 0) {
          ctx.moveTo(px, py);
          rctx.moveTo(px, py);
          actx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
          rctx.lineTo(px, py);
          actx.lineTo(px, py);
        }
      }
      ctx.closePath();
      rctx.closePath();
      actx.closePath();
    }
  }
  ctx.fillStyle = 'rgba(145,145,145,0.20)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(54,54,54,0.28)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  rctx.strokeStyle = 'rgba(202,202,202,0.24)';
  rctx.lineWidth = 1.4;
  rctx.stroke();

  actx.fillStyle = 'rgba(248, 229, 200, 0.12)';
  actx.fill();
  actx.strokeStyle = 'rgba(116, 86, 56, 0.18)';
  actx.lineWidth = 1.1;
  actx.stroke();

  // 2) Pre-baked soft radial sprite stamps (eliminates hundreds of per-dot createRadialGradient allocations)
  const makeRadialStamp = (rgbaInner: string, rgbaOuter: string): HTMLCanvasElement => {
    const [sc, sctx] = makeCanvas(64, false);
    const g = sctx.createRadialGradient(32, 32, 0, 32, 32, 31);
    g.addColorStop(0, rgbaInner);
    g.addColorStop(1, rgbaOuter);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 64, 64);
    return sc;
  };
  const hPapillaStamp = makeRadialStamp('rgba(190,190,190,0.36)', 'rgba(128,128,128,0)');
  const hDimpleStamp = makeRadialStamp('rgba(96,96,96,0.36)', 'rgba(128,128,128,0)');
  const rPapillaStamp = makeRadialStamp('rgba(94,94,94,0.34)', 'rgba(146,146,146,0)');
  const rDimpleStamp = makeRadialStamp('rgba(176,176,176,0.34)', 'rgba(146,146,146,0)');
  const aWarmStamp = makeRadialStamp('rgba(255, 240, 212, 0.22)', 'rgba(216, 188, 153, 0)');
  const aCoolStamp = makeRadialStamp('rgba(146, 104, 68, 0.16)', 'rgba(216, 188, 153, 0)');

  for (let i = 0; i < 320; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 14;
    const isPapilla = i % 4 === 0;
    const hStamp = isPapilla ? hPapillaStamp : hDimpleStamp;
    const rStamp = isPapilla ? rPapillaStamp : rDimpleStamp;
    drawWrapped(size, x, y, (wx, wy) => {
      ctx.drawImage(hStamp, wx - r, wy - r, r * 2, r * 2);
      rctx.drawImage(rStamp, wx - r, wy - r, r * 2, r * 2);
    }, r + 2);
  }

  // 3) Subtle transverse dermal fold waves & articulated chitin striae
  ctx.strokeStyle = 'rgba(78,78,78,0.20)';
  ctx.lineWidth = 3.0;
  rctx.strokeStyle = 'rgba(218,218,218,0.24)';
  rctx.lineWidth = 3.4;
  ctx.beginPath();
  rctx.beginPath();
  for (let y = 0; y < size; y += 24) {
    ctx.moveTo(0, y);
    rctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 24) {
      const yy = y + Math.sin((x / size) * Math.PI * 4 + y) * 3.0;
      ctx.lineTo(x, yy);
      rctx.lineTo(x, yy);
    }
  }
  ctx.stroke();
  rctx.stroke();

  // 4) Fine criss-crossing micro-scratches from quartz dust & moss fibers (batched by dark/bright tone)
  const scratchPts: { x: number; y: number; dx: number; dy: number; bright: boolean }[] = [];
  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 8 + rand() * 36;
    scratchPts.push({
      x,
      y,
      dx: Math.cos(ang) * len,
      dy: Math.sin(ang) * len,
      bright: i % 3 === 0,
    });
  }
  for (const bright of [false, true]) {
    ctx.strokeStyle = bright ? 'rgba(216,216,216,0.34)' : 'rgba(34,34,34,0.40)';
    ctx.lineWidth = bright ? 1.1 : 0.9;
    rctx.strokeStyle = bright ? 'rgba(44,44,44,0.48)' : 'rgba(232,232,232,0.40)';
    rctx.lineWidth = 1.2;
    actx.strokeStyle = bright ? 'rgba(255, 244, 224, 0.18)' : 'rgba(112, 82, 54, 0.16)';
    actx.lineWidth = 0.95;
    ctx.beginPath();
    rctx.beginPath();
    actx.beginPath();
    for (const s of scratchPts) {
      if (s.bright !== bright) continue;
      drawWrapped(size, s.x, s.y, (wx, wy) => {
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + s.dx, wy + s.dy);
        rctx.moveTo(wx, wy);
        rctx.lineTo(wx + s.dx, wy + s.dy);
        actx.moveTo(wx, wy);
        actx.lineTo(wx + s.dx, wy + s.dy);
      }, 42);
    }
    ctx.stroke();
    rctx.stroke();
    actx.stroke();
  }

  // 5) Subtle organic mottled freckles & trehalose micro-flecks in albedo
  for (let i = 0; i < 200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 3 + rand() * 11;
    const stamp = i % 3 === 0 ? aWarmStamp : aCoolStamp;
    drawWrapped(size, x, y, (wx, wy) => {
      actx.drawImage(stamp, wx - rad, wy - rad, rad * 2, rad * 2);
    }, rad + 2);
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = anisotropy;

  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = anisotropy;

  const normal = heightCanvasToNormalTexture(c, 2.35, anisotropy, 1);

  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = anisotropy;

  return { albedo, bump, normal, roughness };
}

function createMossTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  alpha: THREE.CanvasTexture;
  disp: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const [ac, actx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);
  const [dc, dctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);
  const [alc, alctx] = makeCanvas(size);
  const rand = mulberry32(412);

  actx.fillStyle = '#12261c';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#585858';
  bctx.fillRect(0, 0, size, size);
  dctx.fillStyle = '#6e6e6e';
  dctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  const makeBlob = (c1: string, c2: string) => {
    const [sc, sctx] = makeCanvas(64, false);
    const g = sctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 64, 64);
    return sc;
  };
  const hummockA = makeBlob('rgba(18, 48, 36, 0.52)', 'rgba(13, 18, 16, 0)');
  const hollowA = makeBlob('rgba(13, 18, 16, 0.62)', 'rgba(13, 18, 16, 0)');
  const hummockD = makeBlob('rgba(210, 210, 210, 0.45)', 'rgba(110, 110, 110, 0)');
  const hollowD = makeBlob('rgba(40, 40, 40, 0.45)', 'rgba(110, 110, 110, 0)');
  const hummockR = makeBlob('rgba(235, 235, 235, 0.45)', 'rgba(212, 212, 212, 0)');
  const hollowR = makeBlob('rgba(135, 135, 135, 0.45)', 'rgba(212, 212, 212, 0)');

  for (let i = 0; i < 85; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 22 + rand() * 42;
    const isHummock = i % 2 === 0;
    const sa = isHummock ? hummockA : hollowA;
    const sd = isHummock ? hummockD : hollowD;
    const sr = isHummock ? hummockR : hollowR;
    drawWrapped(size, x, y, (wx, wy) => {
      actx.drawImage(sa, wx - r, wy - r, r * 2, r * 2);
      dctx.drawImage(sd, wx - r, wy - r, r * 2, r * 2);
      rctx.drawImage(sr, wx - r, wy - r, r * 2, r * 2);
    }, r + 2);
  }

  // Batched moss fiber passes grouped by 6 palette buckets (50x faster than per-stroke canvas state changes)
  const greens = ['#19402d', '#1f543b', '#1b5e58', '#143325', '#2a6b48', '#224f4c'];
  const bumpGrays = ['#646464', '#828282', '#9e9e9e', '#b8b8b8', '#d2d2d2', '#ebebeb'];
  const bucketLines: { x: number; y: number; dx: number; dy: number }[][] = Array.from({ length: 6 }, () => []);
  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const angle = rand() * Math.PI * 2;
    const len = 4 + rand() * 11;
    bucketLines[i % 6].push({
      x,
      y,
      dx: Math.cos(angle) * len,
      dy: Math.sin(angle) * len,
    });
  }
  actx.lineWidth = 1.75;
  bctx.lineWidth = 1.75;
  for (let b = 0; b < 6; b++) {
    actx.strokeStyle = greens[b];
    bctx.strokeStyle = bumpGrays[b];
    actx.beginPath();
    bctx.beginPath();
    const list = bucketLines[b];
    for (let k = 0; k < list.length; k++) {
      const s = list[k];
      drawWrapped(size, s.x, s.y, (wx, wy) => {
        actx.moveTo(wx, wy);
        actx.lineTo(wx + s.dx, wy + s.dy);
        bctx.moveTo(wx, wy);
        bctx.lineTo(wx + s.dx, wy + s.dy);
      }, 16);
    }
    actx.stroke();
    bctx.stroke();
  }

  // Soft feathery moss-patch alpha texture (bright dense core, frayed mossy rim)
  alctx.fillStyle = '#000000';
  alctx.fillRect(0, 0, size, size);
  const cgrad = alctx.createRadialGradient(256, 256, 36, 256, 256, 236);
  cgrad.addColorStop(0, 'rgba(255,255,255,1)');
  cgrad.addColorStop(0.55, 'rgba(225,225,225,0.88)');
  cgrad.addColorStop(0.85, 'rgba(110,110,110,0.35)');
  cgrad.addColorStop(1, 'rgba(0,0,0,0)');
  alctx.fillStyle = cgrad;
  alctx.fillRect(0, 0, size, size);
  const alphaStrokes: { x1: number; y1: number; x2: number; y2: number }[][] = [[], [], []];
  for (let i = 0; i < 840; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 110 + rand() * 135;
    const fx = 256 + Math.cos(ang) * rad;
    const fy = 256 + Math.sin(ang) * rad;
    alphaStrokes[i % 3].push({
      x1: fx,
      y1: fy,
      x2: fx + Math.cos(ang) * 16,
      y2: fy + Math.sin(ang) * 16,
    });
  }
  const alphaCols = ['rgba(255,255,255,0.32)', 'rgba(255,255,255,0.52)', 'rgba(255,255,255,0.74)'];
  alctx.lineWidth = 3.2;
  for (let b = 0; b < 3; b++) {
    alctx.strokeStyle = alphaCols[b];
    alctx.beginPath();
    for (const s of alphaStrokes[b]) {
      alctx.moveTo(s.x1, s.y1);
      alctx.lineTo(s.x2, s.y2);
    }
    alctx.stroke();
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(10, 10);
  albedo.anisotropy = anisotropy;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(10, 10);
  bump.anisotropy = anisotropy;

  const normal = heightCanvasToNormalTexture(bc, 2.4, anisotropy, 10);

  const alpha = new THREE.CanvasTexture(alc);
  alpha.anisotropy = anisotropy;

  const disp = new THREE.CanvasTexture(dc);
  disp.wrapS = disp.wrapT = THREE.RepeatWrapping;
  disp.repeat.set(6, 6);

  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(10, 10);

  return { albedo, bump, normal, alpha, disp, roughness };
}

function createRockTextures(anisotropy: number): {
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const [hc, hctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);
  const rand = mulberry32(777);

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dcdcdc'; // ~0.86 roughness
  rctx.fillRect(0, 0, size, size);

  const hShadeBuckets: { wx: number; wy: number; r: number }[][] = [[], [], [], [], []];
  const rShadeBuckets: { wx: number; wy: number; r: number }[][] = [[], [], [], []];
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 22;
    const hb = Math.min(4, Math.floor(rand() * 5));
    const rb = Math.min(3, Math.floor(rand() * 4));
    drawWrapped(size, x, y, (wx, wy) => {
      hShadeBuckets[hb].push({ wx, wy, r });
      rShadeBuckets[rb].push({ wx, wy, r });
    });
  }
  const hFills = [
    'rgba(77,77,77,0.28)',
    'rgba(102,102,102,0.28)',
    'rgba(127,127,127,0.28)',
    'rgba(152,152,152,0.28)',
    'rgba(177,177,177,0.28)',
  ];
  for (let b = 0; b < hFills.length; b++) {
    const list = hShadeBuckets[b];
    if (list.length === 0) continue;
    hctx.fillStyle = hFills[b];
    hctx.beginPath();
    for (let k = 0; k < list.length; k++) {
      const c = list[k];
      hctx.moveTo(c.wx + c.r, c.wy);
      hctx.arc(c.wx, c.wy, c.r, 0, Math.PI * 2);
    }
    hctx.fill();
  }
  const rFills = [
    'rgba(193,193,193,0.3)',
    'rgba(209,209,209,0.3)',
    'rgba(225,225,225,0.3)',
    'rgba(241,241,241,0.3)',
  ];
  for (let b = 0; b < rFills.length; b++) {
    const list = rShadeBuckets[b];
    if (list.length === 0) continue;
    rctx.fillStyle = rFills[b];
    rctx.beginPath();
    for (let k = 0; k < list.length; k++) {
      const c = list[k];
      rctx.moveTo(c.wx + c.r, c.wy);
      rctx.arc(c.wx, c.wy, c.r, 0, Math.PI * 2);
    }
    rctx.fill();
  }

  // Soft weathered mineral pits (pre-baked radial stamp avoids 90+ radial gradient allocations)
  const [pitStamp, pitCtx] = makeCanvas(32, false);
  const pitGrad = pitCtx.createRadialGradient(16, 16, 0, 16, 16, 15);
  pitGrad.addColorStop(0, 'rgba(65,65,65,0.36)');
  pitGrad.addColorStop(1, 'rgba(128,128,128,0)');
  pitCtx.fillStyle = pitGrad;
  pitCtx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2.5 + rand() * 6;
    drawWrapped(size, x, y, (wx, wy) => {
      hctx.drawImage(pitStamp, wx - r, wy - r, r * 2, r * 2);
    });
  }

  const normal = heightCanvasToNormalTexture(hc, 1.35, anisotropy, 2);
  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);
  roughness.anisotropy = anisotropy;
  return { normal, roughness };
}

function createGrassBladeTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const [ac, actx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);

  const grad = actx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0, '#1a4932');
  grad.addColorStop(0.65, '#308d63');
  grad.addColorStop(1, '#7cf7e4');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, size, size);

  // Longitudinal leaf veins + midrib
  actx.strokeStyle = 'rgba(255,255,255,0.22)';
  hctx.strokeStyle = 'rgba(235,235,235,0.6)';
  for (let x = 24; x < size; x += 28) {
    const lw = Math.abs(x - 128) < 20 ? 5 : 2;
    actx.lineWidth = lw;
    actx.beginPath();
    actx.moveTo(x, size);
    actx.lineTo(x, 0);
    actx.stroke();

    hctx.lineWidth = lw;
    hctx.beginPath();
    hctx.moveTo(x, size);
    hctx.lineTo(x, 0);
    hctx.stroke();
  }

  const map = new THREE.CanvasTexture(ac);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const normal = heightCanvasToNormalTexture(hc, 1.8, anisotropy, 1);
  return { map, normal };
}

function createBarkTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const [ac, actx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const rand = mulberry32(319);

  actx.fillStyle = '#4c3423';
  actx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#787878';
  hctx.fillRect(0, 0, size, size);

  // Batched by dark/light × narrow/wide bucket (4 albedo strokes + 2 height strokes instead of ~1200+)
  type BarkStroke = { wx: number; wy: number; len: number; endDx: number };
  const aBuckets: BarkStroke[][] = [[], [], [], []];
  const hBuckets: BarkStroke[][] = [[], []];
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 18 + rand() * 52;
    const dark = i % 2 === 0;
    const wBucket = rand() > 0.5 ? 1 : 0;
    const endDx = (rand() - 0.5) * 6;
    drawWrapped(size, x, y, (wx, wy) => {
      const entry = { wx, wy, len, endDx };
      aBuckets[(dark ? 0 : 2) + wBucket].push(entry);
      hBuckets[dark ? 0 : 1].push(entry);
    });
  }
  const aStyles = ['rgba(38,24,14,0.55)', 'rgba(38,24,14,0.55)', 'rgba(116,84,58,0.42)', 'rgba(116,84,58,0.42)'];
  const aWidths = [2.0, 3.2, 2.0, 3.2];
  for (let b = 0; b < 4; b++) {
    const list = aBuckets[b];
    if (list.length === 0) continue;
    actx.strokeStyle = aStyles[b];
    actx.lineWidth = aWidths[b];
    actx.beginPath();
    for (let k = 0; k < list.length; k++) {
      const s = list[k];
      actx.moveTo(s.wx, s.wy);
      actx.quadraticCurveTo(s.wx + 4, s.wy + s.len * 0.5, s.wx + s.endDx, s.wy + s.len);
    }
    actx.stroke();
  }
  const hStyles = ['rgba(30,30,30,0.6)', 'rgba(215,215,215,0.45)'];
  hctx.lineWidth = 2;
  for (let b = 0; b < 2; b++) {
    const list = hBuckets[b];
    if (list.length === 0) continue;
    hctx.strokeStyle = hStyles[b];
    hctx.beginPath();
    for (let k = 0; k < list.length; k++) {
      const s = list[k];
      hctx.moveTo(s.wx, s.wy);
      hctx.lineTo(s.wx, s.wy + s.len);
    }
    hctx.stroke();
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 4);
  albedo.anisotropy = anisotropy;

  const normal = heightCanvasToNormalTexture(hc, 2.8, anisotropy, 2);
  normal.repeat.set(2, 4);
  return { albedo, normal };
}

function createBrickMasonryTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  disp: THREE.CanvasTexture;
} {
  const size = 256;
  const [ac, actx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);
  const rand = mulberry32(888);

  // Mortar base
  actx.fillStyle = '#363b42';
  actx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#2a2a2a';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#ececec';
  rctx.fillRect(0, 0, size, size);

  const rows = 4;
  const cols = 4;
  const bh = size / rows;
  const bw = size / cols;
  const gap = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset + gap * 0.5;
      const by = r * bh + gap * 0.5;
      const w = bw - gap;
      const h = bh - gap;
      const tone = 68 + Math.floor(rand() * 28);
      actx.fillStyle = `rgb(${tone + 14}, ${tone + 6}, ${tone})`;
      actx.fillRect(bx, by, w, h);

      const hv = 175 + Math.floor(rand() * 55);
      hctx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      hctx.fillRect(bx, by, w, h);

      const rv = 170 + Math.floor(rand() * 60);
      rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rctx.fillRect(bx, by, w, h);
    }
  }

  // Weathering grime & chips (batched into 4 multi-arc fills)
  const brickMoss: { wx: number; wy: number; rad: number }[] = [];
  const brickSoot: { wx: number; wy: number; rad: number }[] = [];
  const chipDark: { wx: number; wy: number; rad: number }[] = [];
  const chipLight: { wx: number; wy: number; rad: number }[] = [];
  for (let i = 0; i < 280; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 2 + rand() * 7;
    const isMoss = i % 3 === 0;
    const isChipDark = i % 4 === 0;
    drawWrapped(size, x, y, (wx, wy) => {
      (isMoss ? brickMoss : brickSoot).push({ wx, wy, rad });
      (isChipDark ? chipDark : chipLight).push({ wx, wy, rad: rad * 0.7 });
    });
  }
  const drawCircleBatch = (ctx2d: CanvasRenderingContext2D, style: string, items: { wx: number; wy: number; rad: number }[]) => {
    if (items.length === 0) return;
    ctx2d.fillStyle = style;
    ctx2d.beginPath();
    for (let k = 0; k < items.length; k++) {
      const c = items[k];
      ctx2d.moveTo(c.wx + c.rad, c.wy);
      ctx2d.arc(c.wx, c.wy, c.rad, 0, Math.PI * 2);
    }
    ctx2d.fill();
  };
  drawCircleBatch(actx, 'rgba(24,42,32,0.22)', brickMoss);
  drawCircleBatch(actx, 'rgba(20,22,26,0.2)', brickSoot);
  drawCircleBatch(hctx, 'rgba(40,40,40,0.35)', chipDark);
  drawCircleBatch(hctx, 'rgba(210,210,210,0.22)', chipLight);

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = anisotropy;

  const normal = heightCanvasToNormalTexture(hc, 2.5, anisotropy, 1);
  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = anisotropy;

  const disp = new THREE.CanvasTexture(hc);
  disp.wrapS = disp.wrapT = THREE.RepeatWrapping;

  return { albedo, normal, roughness, disp };
}

function createWoodTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const [ac, actx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);

  actx.fillStyle = '#5e3d24';
  actx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const wave = Math.sin(y * 0.14) * 18 + Math.sin(y * 0.42) * 8;
    const v = 90 + Math.floor(wave);
    actx.strokeStyle = `rgba(${v + 24}, ${Math.floor(v * 0.72)}, ${Math.floor(v * 0.44)}, 0.55)`;
    actx.lineWidth = 2;
    actx.beginPath();
    actx.moveTo(0, y);
    actx.lineTo(size, y + Math.sin(y) * 2);
    actx.stroke();

    const hv = 128 + Math.floor(wave * 2);
    hctx.strokeStyle = `rgb(${hv},${hv},${hv})`;
    hctx.beginPath();
    hctx.moveTo(0, y);
    hctx.lineTo(size, y);
    hctx.stroke();
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = anisotropy;

  const normal = heightCanvasToNormalTexture(hc, 1.9, anisotropy, 1);
  return { albedo, normal };
}

function createGutterAndRustTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  metalNormal: THREE.CanvasTexture;
  rustRoughness: THREE.CanvasTexture;
} {
  const size = 256;
  const [ac, actx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);
  const rand = mulberry32(202);

  actx.fillStyle = '#3f4e5c';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#484848'; // smooth brushed metal (~0.28 roughness)
  rctx.fillRect(0, 0, size, size);

  const rustStreaks: { wx: number; wy: number; len: number; dy: number }[] = [];
  const metalStreaks: { wx: number; wy: number; len: number; dy: number }[] = [];
  const rustSpots: { wx: number; wy: number; r: number }[] = [];
  for (let i = 0; i < 560; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 9 + rand() * 35;
    const isRust = i % 7 === 0;
    const dy = (rand() - 0.5) * 1.6;
    const spotR = isRust ? 2 + rand() * 4 : 0;
    drawWrapped(size, x, y, (wx, wy) => {
      if (isRust) {
        rustStreaks.push({ wx, wy, len, dy });
        rustSpots.push({ wx, wy, r: spotR });
      } else {
        metalStreaks.push({ wx, wy, len, dy });
      }
    });
  }

  for (let pass = 0; pass < 2; pass++) {
    const isRust = pass === 0;
    const list = isRust ? rustStreaks : metalStreaks;
    if (list.length === 0) continue;
    actx.strokeStyle = isRust ? 'rgba(132, 74, 42, 0.44)' : 'rgba(195, 218, 236, 0.18)';
    actx.lineWidth = isRust ? 2.0 : 0.85;
    bctx.strokeStyle = isRust ? 'rgba(235,235,235,0.42)' : 'rgba(75,75,75,0.24)';
    bctx.lineWidth = isRust ? 2.0 : 0.85;
    actx.beginPath();
    bctx.beginPath();
    for (let k = 0; k < list.length; k++) {
      const s = list[k];
      actx.moveTo(s.wx, s.wy);
      actx.lineTo(s.wx + s.len, s.wy + s.dy);
      bctx.moveTo(s.wx, s.wy);
      bctx.lineTo(s.wx + s.len, s.wy);
    }
    actx.stroke();
    bctx.stroke();
  }

  if (rustSpots.length > 0) {
    rctx.fillStyle = 'rgba(232,232,232,0.55)'; // corroded patches are matte/rough
    rctx.beginPath();
    for (let k = 0; k < rustSpots.length; k++) {
      const p = rustSpots[k];
      rctx.moveTo(p.wx + p.r, p.wy);
      rctx.arc(p.wx, p.wy, p.r, 0, Math.PI * 2);
    }
    rctx.fill();
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(6, 6);
  albedo.anisotropy = anisotropy;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(6, 6);
  bump.anisotropy = anisotropy;

  const metalNormal = heightCanvasToNormalTexture(bc, 2.3, anisotropy, 6);
  const rustRoughness = new THREE.CanvasTexture(rc);
  rustRoughness.wrapS = rustRoughness.wrapT = THREE.RepeatWrapping;
  rustRoughness.repeat.set(6, 6);
  rustRoughness.anisotropy = anisotropy;

  return { albedo, bump, metalNormal, rustRoughness };
}

function createFurTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const rand = mulberry32(404);
  ctx.fillStyle = '#543018';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#606060';
  hctx.fillRect(0, 0, size, size);

  const tones = ['#855228', '#3e210e', '#9e6839', '#311a0b', '#b38354'];
  const furBuckets: { x: number; y: number }[][] = Array.from({ length: 5 }, () => []);
  for (let i = 0; i < 1100; i++) {
    furBuckets[i % 5].push({ x: rand() * size, y: rand() * size });
  }
  ctx.lineWidth = 1.25;
  hctx.lineWidth = 1.25;
  for (let b = 0; b < 5; b++) {
    const hv = 110 + b * 28;
    ctx.strokeStyle = tones[b];
    hctx.strokeStyle = `rgb(${hv},${hv},${hv})`;
    ctx.beginPath();
    hctx.beginPath();
    const list = furBuckets[b];
    for (let k = 0; k < list.length; k++) {
      const p = list[k];
      drawWrapped(size, p.x, p.y, (wx, wy) => {
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 5, wy + 7, wx + 11, wy + 16);
        hctx.moveTo(wx, wy);
        hctx.quadraticCurveTo(wx + 5, wy + 7, wx + 11, wy + 16);
      }, 18);
    }
    ctx.stroke();
    hctx.stroke();
  }
  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(8, 8);
  albedo.anisotropy = anisotropy;

  const normal = heightCanvasToNormalTexture(hc, 2.2, anisotropy, 8);
  return { albedo, normal };
}

function createKitchenFloorTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const rand = mulberry32(505);
  ctx.fillStyle = '#262528';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(12, 13, 18, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 126);
  ctx.strokeRect(129, 1, 126, 126);
  ctx.strokeRect(1, 129, 126, 126);
  ctx.strokeRect(129, 129, 126, 126);

  const speckBuckets: { x: number; y: number; w: number }[][] = [[], [], [], [], [], []];
  for (let i = 0; i < 650; i++) {
    const bucket = Math.min(5, Math.floor(rand() * 6));
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.5;
    speckBuckets[bucket].push({ x, y, w });
  }
  const speckStyles = [
    'rgba(60,62,66,0.2)',
    'rgba(71,73,77,0.2)',
    'rgba(82,84,88,0.2)',
    'rgba(93,95,99,0.2)',
    'rgba(104,106,110,0.2)',
    'rgba(115,117,121,0.2)',
  ];
  for (let b = 0; b < 6; b++) {
    const list = speckBuckets[b];
    if (list.length === 0) continue;
    ctx.fillStyle = speckStyles[b];
    ctx.beginPath();
    for (let k = 0; k < list.length; k++) {
      const s = list[k];
      ctx.rect(s.x, s.y, s.w, 1.5);
    }
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = anisotropy;
  return tex;
}

function createLeafTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256);
  const [hc, hctx] = makeCanvas(256);
  ctx.fillStyle = '#533e29';
  ctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#7b5f41';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  hctx.strokeStyle = '#e5e5e5';
  hctx.lineWidth = 4;
  hctx.beginPath();
  hctx.moveTo(128, 0);
  hctx.lineTo(128, 256);
  hctx.stroke();

  ctx.lineWidth = 1.5;
  hctx.lineWidth = 2;
  ctx.beginPath();
  hctx.beginPath();
  for (let y = 16; y < 256; y += 24) {
    ctx.moveTo(128, y);
    ctx.lineTo(18, y - 18);
    ctx.moveTo(128, y);
    ctx.lineTo(238, y - 18);

    hctx.moveTo(128, y);
    hctx.lineTo(18, y - 18);
    hctx.moveTo(128, y);
    hctx.lineTo(238, y - 18);
  }
  ctx.stroke();
  hctx.stroke();
  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = anisotropy;

  const normal = heightCanvasToNormalTexture(hc, 2.0, anisotropy, 1);
  return { albedo, normal };
}

function createFabricNormal(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const [hc, hctx] = makeCanvas(size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);
  for (let pass = 0; pass < 2; pass++) {
    const isLight = pass === 0;
    hctx.fillStyle = isLight ? 'rgb(185,185,185)' : 'rgb(75,75,75)';
    hctx.beginPath();
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        if ((((x + y) / 4) % 2 === 0) === isLight) {
          hctx.rect(x, y, 3, 3);
        }
      }
    }
    hctx.fill();
  }
  return heightCanvasToNormalTexture(hc, 1.8, anisotropy, 6);
}

function createParchmentTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#e7d8b5';
  ctx.fillRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(128, 128, 40, 128, 128, 160);
  grad.addColorStop(0, 'rgba(248, 240, 218, 0.3)');
  grad.addColorStop(1, 'rgba(146, 114, 72, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(72, 52, 34, 0.72)';
  ctx.lineWidth = 2.5;
  for (let y = 44; y < 210; y += 22) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    for (let x = 32; x < 224; x += 14) {
      ctx.lineTo(x, y + Math.sin(x * 0.25 + y) * 3);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createFeatherTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  alpha: THREE.CanvasTexture;
} {
  const size = 256;
  const [ac, actx] = makeCanvas(size);
  const [alc, alctx] = makeCanvas(size);

  actx.fillStyle = '#1e3a4c';
  actx.fillRect(0, 0, size, size);
  alctx.fillStyle = '#000000';
  alctx.fillRect(0, 0, size, size);

  // Feather shaft + diagonal barbs
  actx.strokeStyle = '#dbeafe';
  actx.lineWidth = 5;
  actx.beginPath();
  actx.moveTo(128, 246);
  actx.lineTo(128, 14);
  actx.stroke();

  alctx.strokeStyle = '#ffffff';
  alctx.lineWidth = 6;
  alctx.beginPath();
  alctx.moveTo(128, 246);
  alctx.lineTo(128, 14);
  alctx.stroke();

  const featherBuckets: { y: number; span: number }[][] = [[], [], []];
  for (let y = 26; y < 236; y += 5) {
    const t = (y - 26) / 210;
    const span = Math.sin(t * Math.PI) * 95;
    const bucket = t < 0.35 ? 0 : t < 0.7 ? 1 : 2;
    featherBuckets[bucket].push({ y, span });
  }
  const featherColors = ['#93c5fd', '#38bdf8', '#0f766e'];
  actx.lineWidth = 2.4;
  for (let b = 0; b < 3; b++) {
    const list = featherBuckets[b];
    if (list.length === 0) continue;
    actx.strokeStyle = featherColors[b];
    actx.beginPath();
    for (let k = 0; k < list.length; k++) {
      const f = list[k];
      actx.moveTo(128, f.y);
      actx.lineTo(128 - f.span, f.y - 16);
      actx.moveTo(128, f.y);
      actx.lineTo(128 + f.span, f.y - 16);
    }
    actx.stroke();
  }
  alctx.strokeStyle = '#f8fafc';
  alctx.lineWidth = 3.2;
  alctx.beginPath();
  for (let b = 0; b < 3; b++) {
    const list = featherBuckets[b];
    for (let k = 0; k < list.length; k++) {
      const f = list[k];
      alctx.moveTo(128, f.y);
      alctx.lineTo(128 - f.span, f.y - 16);
      alctx.moveTo(128, f.y);
      alctx.lineTo(128 + f.span, f.y - 16);
    }
  }
  alctx.stroke();

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = anisotropy;
  const alpha = new THREE.CanvasTexture(alc);
  alpha.anisotropy = anisotropy;
  return { albedo, alpha };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(3, 7, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 7, 12, 0.34)');
  grad.addColorStop(1, 'rgba(3, 7, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createMistTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0.36)');
  grad.addColorStop(0.45, 'rgba(125, 211, 252, 0.16)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface MaterialBankOptions {
  textureScale?: number;
  useDisplacementMap?: boolean;
  hasEnvironment?: boolean;
  ktx2Manifest?: Record<string, string | undefined>;
  onProgress?: (percent: number, stage: string) => void;
}

type MaterialTextureBundles = {
  wrinkle: ReturnType<typeof createCuticleDetailMaps>;
  moss: ReturnType<typeof createMossTextures>;
  rock: ReturnType<typeof createRockTextures>;
  grassBlade: ReturnType<typeof createGrassBladeTextures>;
  bark: ReturnType<typeof createBarkTextures>;
  brick: ReturnType<typeof createBrickMasonryTextures>;
  wood: ReturnType<typeof createWoodTextures>;
  gutter: ReturnType<typeof createGutterAndRustTextures>;
  fur: ReturnType<typeof createFurTextures>;
  kitchenFloorAlbedo: THREE.CanvasTexture;
  leaf: ReturnType<typeof createLeafTextures>;
  fabricNormal: THREE.CanvasTexture;
  parchmentAlbedo: THREE.CanvasTexture;
  feather: ReturnType<typeof createFeatherTextures>;
  contactShadowTex: THREE.CanvasTexture;
  mistTex: THREE.CanvasTexture;
  eyeIrisTex: THREE.CanvasTexture;
  eyeIrisGoldTex: THREE.CanvasTexture;
  eyeIrisCyanTex: THREE.CanvasTexture;
};

function buildMaterialBankFromBundles(
  isSoftwareGl: boolean,
  useDisplacementMap: boolean,
  hasEnvironment: boolean,
  anisotropy: number,
  bundles: MaterialTextureBundles
): MaterialBank {
  const {
    wrinkle,
    moss,
    rock,
    grassBlade,
    bark,
    brick,
    wood,
    gutter,
    fur,
    kitchenFloorAlbedo,
    leaf,
    fabricNormal,
    parchmentAlbedo,
    feather,
    contactShadowTex,
    mistTex,
    eyeIrisTex,
    eyeIrisGoldTex,
    eyeIrisCyanTex,
  } = bundles;

  const grassUniforms = {
    uTime: { value: 0 },
    uWetness: { value: 0.35 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 5.5) },
    uSonarPulse: { value: 0 },
    uWind: { value: new THREE.Vector2(0.4, -0.25) },
    uPlayerWake: { value: 0 },
  };

  const applyAnimatedWaterShader = (mat: THREE.MeshPhysicalMaterial, key: string, strength = 1.0) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.vertexShader =
        `varying vec3 vAquaPos;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vAquaPos = position;`
        );
      shader.fragmentShader =
        `uniform float uTime;\nvarying vec3 vAquaPos;\n` +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec3 aqView = normalize(vViewPosition);
          float aqOneMinus = max(1.0 - abs(dot(normalize(normal), aqView)), 0.0001);
          float aqFresnel = aqOneMinus * aqOneMinus * sqrt(aqOneMinus);
          float aqWave = 0.5 + 0.5 * sin(vAquaPos.x * 4.8 + uTime * 2.0) * cos(vAquaPos.z * 4.4 - uTime * 1.6);
          float aqRing = sin(length(vAquaPos.xz) * 7.2 - uTime * 2.3 + aqWave * 1.35);
          float aqCaustic = max(0.0, aqRing);
          aqCaustic = aqCaustic * aqCaustic * aqCaustic;
          totalEmissiveRadiance += vec3(0.08, 0.42, 0.62) * (aqFresnel * 0.85 + aqWave * 0.22 + aqCaustic * 0.34) * ${strength.toFixed(2)};`
        );
    };
    mat.customProgramCacheKey = () => key;
  };

  // Liquids: MeshPhysicalMaterial with transmission, IOR 1.333 & animated Fresnel/caustics shader
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x67e8f9),
    emissive: new THREE.Color(0x06b6d4),
    emissiveIntensity: 1.2,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.333,
    transmission: isSoftwareGl ? 0 : 0.86,
    thickness: 1.35,
    attenuationColor: new THREE.Color(0x22d3ee),
    attenuationDistance: 2.5,
    transparent: true,
    opacity: isSoftwareGl ? 0.84 : 0.96,
  });
  applyAnimatedWaterShader(waterMat, 'water-caustic-v1', 0.9);

  const dewSanctuaryShellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xcffafe),
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: isSoftwareGl ? 0.58 : 0.4,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.333,
    transmission: isSoftwareGl ? 0 : 0.92,
    thickness: 2.2,
    attenuationColor: new THREE.Color(0x38bdf8),
    attenuationDistance: 3.2,
    transparent: true,
    opacity: isSoftwareGl ? 0.48 : 0.98,
    depthWrite: false,
  });
  applyAnimatedWaterShader(dewSanctuaryShellMat, 'dew-shell-caustic-v2', 1.18);

  const lucyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xa5f3fc),
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 1.4,
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    ior: 1.34,
    thickness: 1.1,
    transmission: isSoftwareGl ? 0 : 0.85,
    transparent: true,
    opacity: isSoftwareGl ? 0.86 : 0.96,
  });
  applyAnimatedWaterShader(lucyMat, 'lucy-caustic-v2', 0.98);

  const algaeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x4ade80),
    emissive: new THREE.Color(0x15803d),
    emissiveIntensity: 0.95,
    roughness: 0.34,
    roughnessMap: wrinkle.roughness,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xa7f3d0),
    normalMap: wrinkle.normal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });

  const dustMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xfef08a),
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.45,
    roughness: 0.38,
    metalness: 0.25,
  });

  // Step 1: Stones (Flattened noisy geometry + roughness 0.85 + Normal Map + vertexColors)
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    vertexColors: true,
    roughness: 0.86,
    roughnessMap: rock.roughness,
    normalMap: rock.normal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    metalness: 0.04,
  });

  // Step 1: Soft-edged layered Moss patches (roughnessMap + alphaMap + Normal Map for velvety micro-hummocks)
  const mossLayerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    map: moss.albedo,
    normalMap: moss.normal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: moss.roughness,
    alphaMap: moss.alpha,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    alphaTest: 0.14,
    side: THREE.DoubleSide,
  });

  // Step 1: Curved branches with procedural bark texture & roughness 0.72
  const rootMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc49c7c),
    map: bark.albedo,
    normalMap: bark.normal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.72,
    metalness: 0.02,
  });

  const leafMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xd6a474),
    map: leaf.albedo,
    normalMap: leaf.normal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.74,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const calyxMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x2d694f),
    roughness: 0.82,
    metalness: 0.02,
    clearcoat: 0.28,
    clearcoatRoughness: 0.42,
    normalMap: moss.normal,
    normalScale: new THREE.Vector2(0.9, 0.9),
  });

  // Step 2: Architecture (Weathered Brick/Stone, Anisotropic Wood, Transmissive Glass)
  const brickMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xb8c0cc),
    map: brick.albedo,
    normalMap: brick.normal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: brick.roughness,
    roughness: 0.88,
    ...(useDisplacementMap ? { displacementMap: brick.disp, displacementScale: 0.06 } : {}),
    metalness: 0.04,
  });

  const woodMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xd2a882),
    map: wood.albedo,
    normalMap: wood.normal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.62,
    anisotropy: 0.75,
    anisotropyRotation: 0,
    metalness: 0.02,
  });

  const glassPaneMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xdbeafe),
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.5,
    transmission: isSoftwareGl ? 0 : 0.9,
    thickness: 0.35,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.96,
    depthWrite: false,
  });

  // Step 4: Tech & Mechanisms (Brushed Anisotropic Metal + Volumetric Rust + Matte Plastic)
  const brushedMetalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xd8c39a),
    metalness: hasEnvironment ? 1.0 : 0.76,
    roughness: hasEnvironment ? 0.26 : 0.34,
    anisotropy: 0.88,
    anisotropyRotation: Math.PI * 0.25,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    normalMap: gutter.metalNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });

  const rustedMetalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xc4cbd4),
    map: gutter.albedo,
    metalness: hasEnvironment ? 0.88 : 0.55,
    roughness: 0.42,
    roughnessMap: gutter.rustRoughness,
    normalMap: gutter.metalNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    clearcoat: 0.2,
  });

  const mattePlasticMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x283645),
    roughness: 0.5,
    metalness: 0.05,
  });

  // Step 5: Props & Interior (Ceramic Glaze/Clay, Velvet Fabric, Parchment Paper)
  const ceramicGlazeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x2b6a78),
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    metalness: 0.02,
  });

  const ceramicClayMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xa66345),
    roughness: 0.88,
    roughnessMap: rock.roughness,
    normalMap: rock.normal,
    normalScale: new THREE.Vector2(0.58, 0.58),
  });

  const fabricMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x527a66),
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.82,
    sheen: 1.0,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xa7f3d0),
    side: THREE.DoubleSide,
  });

  const parchmentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    map: parchmentAlbedo,
    roughness: 0.88,
    sheen: 0.42,
    sheenColor: new THREE.Color(0xfef3c7),
    side: THREE.DoubleSide,
  });

  // Step 6: Feather Alpha Cards + Translucent Flower Petals
  const featherMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    map: feather.albedo,
    alphaMap: feather.alpha,
    alphaTest: 0.2,
    transparent: true,
    roughness: 0.52,
    sheen: 0.95,
    sheenColor: new THREE.Color(0x67e8f9),
    sheenRoughness: 0.35,
    side: THREE.DoubleSide,
  });

  const petalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe0f2fe),
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.38,
    roughness: 0.28,
    transparent: true,
    opacity: 0.88,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xbae6fd),
    side: THREE.DoubleSide,
  });

  const silkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xf8fafc),
    emissive: new THREE.Color(0xe2f4ff),
    emissiveIntensity: 1.35,
    roughness: 0.38,
    transparent: true,
    opacity: 0.78,
  });

  const webNodeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe0f7ff),
    emissive: new THREE.Color(0x7dd3fc),
    emissiveIntensity: 1.45,
    roughness: 0.08,
    clearcoat: 1.0,
    ior: 1.34,
    transparent: true,
    opacity: 0.92,
  });

  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const magicGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xfffbeb),
    emissive: new THREE.Color(0xfef3c7),
    emissiveIntensity: 1.7,
    roughness: 0.25,
  });

  // GPU-driven ambient spore/mote material (zero CPU matrix uploads per frame!)
  const moteMat = new THREE.MeshStandardMaterial({
    color: 0xe2f4ff,
    emissive: 0xcffafe,
    emissiveIntensity: 1.45,
    transparent: true,
    opacity: 0.74,
  });
  moteMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\nattribute vec4 aMoteData;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float motePulse = aMoteData.z * (0.78 + 0.26 * sin(uTime * 1.4 + aMoteData.x));
        transformed *= motePulse;
        transformed.x += cos(uTime * aMoteData.y * 0.7 + aMoteData.x) * 0.55;
        transformed.y += sin(uTime * aMoteData.y + aMoteData.x) * 0.45;
        transformed.z += sin(uTime * aMoteData.y * 0.6 + aMoteData.x * 1.3) * 0.55;`
      );
  };
  moteMat.customProgramCacheKey = () => 'gpu-ambient-motes-v1';

  const footprintMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    map: mistTex,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });

  const quartzGrainMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe2e8f0),
    roughness: 0.24,
    metalness: 0.06,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    ior: 1.54,
    iridescence: 0.28,
    iridescenceIOR: 1.36,
    normalMap: rock.normal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });

  // Step 1: Instanced Grass with leaf texture, normal map, wind sway & moonlit tip translucency!
  const grassMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const createdGrassMats: THREE.MeshStandardMaterial[] = [];
  const createSwayingGrassMaterial = (baseHex: number) => {
    const existing = grassMatCache.get(baseHex);
    if (existing) return existing;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseHex),
      map: grassBlade.map,
      normalMap: grassBlade.normal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.uniforms.uPlayerPos = grassUniforms.uPlayerPos;
      shader.uniforms.uSonarPulse = grassUniforms.uSonarPulse;
      shader.uniforms.uWind = grassUniforms.uWind;
      shader.uniforms.uPlayerWake = grassUniforms.uPlayerWake;
      shader.vertexShader =
        `uniform float uTime;\nuniform vec3 uPlayerPos;\nuniform float uSonarPulse;\nuniform vec2 uWind;\nuniform float uPlayerWake;\nvarying float vBladeTip;\nvarying float vBladeTipSq;\nvarying float vSonarGlow;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float tipFactor = clamp(position.y / 0.95, 0.0, 1.0);
          float tipSq = tipFactor * tipFactor;
          vBladeTip = tipFactor;
          vBladeTipSq = tipSq;
          float phase = position.x * 2.3 + position.z * 1.9;
          float gustBand = 0.0;
          float sonarGlow = 0.0;
          #ifdef USE_INSTANCING
            vec3 instBase = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            phase += instanceMatrix[3][0] * 0.45 + instanceMatrix[3][2] * 0.35;
            gustBand = sin(uTime * 1.9 + dot(instBase.xz, vec2(0.22, -0.17))) * 0.35 + 0.65;
            vec2 away = instBase.xz - uPlayerPos.xz;
            float distSq = dot(away, away);
            float wakeRadius = 1.85 + uPlayerWake * 1.1;
            if (distSq < wakeRadius * wakeRadius) {
              float dist = sqrt(distSq);
              vec2 pushDir = dist > 0.01 ? away / dist : vec2(1.0, 0.0);
              float bendAmp = 0.42 + uPlayerWake * 0.36;
              float bend = smoothstep(wakeRadius, 0.25, dist) * bendAmp * tipFactor;
              vec3 worldPush = vec3(pushDir.x * bend, -bend * 0.2, pushDir.y * bend);
              float invScaleSq = 1.0 / max(0.25, dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz));
              transformed += (worldPush * mat3(instanceMatrix)) * invScaleSq;
              sonarGlow += smoothstep(wakeRadius, 0.35, dist) * uPlayerWake * 0.16;
            }
            if (uSonarPulse > 0.005) {
              float ringR = uSonarPulse * 14.5;
              if (abs(distSq - ringR * ringR) < ringR * 5.0 + 6.0) {
                float dist = sqrt(distSq);
                sonarGlow += smoothstep(2.4, 0.0, abs(dist - ringR)) * (1.0 - uSonarPulse * 0.55);
              }
            }
          #else
            gustBand = 0.65;
          #endif
          vSonarGlow = sonarGlow;
          transformed.x += (sin(uTime * 1.45 + phase) * 0.085 + uWind.x * 0.055 * gustBand) * tipSq;
          transformed.z += (cos(uTime * 1.15 + phase * 0.8) * 0.065 + uWind.y * 0.055 * gustBand) * tipSq;`
        );
      shader.fragmentShader =
        `varying float vBladeTip;\nvarying float vBladeTipSq;\nvarying float vSonarGlow;\n` +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float rimBase = max(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0);
          float leafRim = rimBase * rimBase;
          totalEmissiveRadiance += vec3(0.11, 0.42, 0.46) * vBladeTipSq;
          totalEmissiveRadiance += vec3(0.06, 0.21, 0.27) * leafRim * vBladeTip;
          totalEmissiveRadiance += vec3(0.18, 0.72, 0.85) * vSonarGlow * (0.4 + 0.6 * vBladeTip);`
        );
    };
    mat.customProgramCacheKey = () => 'swaying-grass-aaa-v8';
    grassMatCache.set(baseHex, mat);
    createdGrassMats.push(mat);
    return mat;
  };

  // Dynamic nocturnal canopy dapple, moonlit dew-film sheen & liquid caustic projection on terrain
  const applyTerrainDappleShader = (mat: THREE.MeshStandardMaterial, mode: 'canopy' | 'caustic') => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.uniforms.uWetness = grassUniforms.uWetness;
      shader.uniforms.uPlayerPos = grassUniforms.uPlayerPos;
      shader.uniforms.uSonarPulse = grassUniforms.uSonarPulse;
      shader.vertexShader =
        `varying vec3 vTerrainWorldPos;\nvarying vec3 vTerrainWorldN;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vTerrainWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          vTerrainWorldN = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader =
        `uniform float uTime;\nuniform float uWetness;\nuniform vec3 uPlayerPos;\nuniform float uSonarPulse;\nvarying vec3 vTerrainWorldPos;\nvarying vec3 vTerrainWorldN;\n` +
        shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            float tFlatness = smoothstep(0.55, 0.96, vTerrainWorldN.y);
            float tWetFilm = clamp(uWetness * tFlatness * (mode_wet_scale), 0.0, 0.55);
            roughnessFactor = clamp(roughnessFactor - tWetFilm * 0.34, 0.22, 1.0);`
              .replace('mode_wet_scale', mode === 'caustic' ? '0.92' : '0.68')
          )
          .replace(
            '#include <emissivemap_fragment>',
            mode === 'canopy'
              ? `#include <emissivemap_fragment>
              float d1 = sin(vTerrainWorldPos.x * 0.42 + uTime * 0.28) * cos(vTerrainWorldPos.z * 0.39 - uTime * 0.22);
              float d2 = sin((vTerrainWorldPos.x - vTerrainWorldPos.z) * 0.68 - uTime * 0.35);
              float canopyLight = smoothstep(-0.65, 0.78, d1 * 0.65 + d2 * 0.35);
              float flatMask = smoothstep(0.52, 0.95, vTerrainWorldN.y);
              float dewRimB = max(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0);
              float dewRim = dewRimB * dewRimB * dewRimB;
              float dewGlint = 0.0;
              if (uWetness > 0.02) {
                float glintWave = max(sin(vTerrainWorldPos.x * 3.1 + vTerrainWorldPos.z * 2.7 + uTime * 0.75), 0.0);
                float glint2 = glintWave * glintWave;
                float glint4 = glint2 * glint2;
                dewGlint = glint4 * glint4 * uWetness * canopyLight * flatMask;
              }
              float sonarRing = 0.0;
              if (uSonarPulse > 0.005) {
                float sonarDist = length(vTerrainWorldPos.xz - uPlayerPos.xz);
                sonarRing = smoothstep(2.0, 0.0, abs(sonarDist - uSonarPulse * 14.5)) * (1.0 - uSonarPulse * 0.65);
              }
              // Keep shadow troughs velvety & readable while adding warm emerald moss bounce in pools
              diffuseColor.rgb *= mix(0.86, 1.18, canopyLight);
              totalEmissiveRadiance += vec3(0.022, 0.056, 0.036) * (canopyLight * canopyLight) * (0.65 + 0.35 * flatMask);
              totalEmissiveRadiance += vec3(0.04, 0.115, 0.145) * dewRim * (0.48 + uWetness * 0.85) * canopyLight * flatMask;
              totalEmissiveRadiance += vec3(0.07, 0.18, 0.21) * dewGlint * 0.42;
              totalEmissiveRadiance += vec3(0.10, 0.45, 0.58) * sonarRing * 0.65;`
              : `#include <emissivemap_fragment>
              float c1 = sin(vTerrainWorldPos.x * 1.45 + uTime * 0.95) * cos(vTerrainWorldPos.z * 1.35 - uTime * 0.8);
              float c2 = cos((vTerrainWorldPos.x + vTerrainWorldPos.z) * 1.85 - uTime * 1.1);
              float c3 = sin((vTerrainWorldPos.x * 2.35 - vTerrainWorldPos.z * 2.15) + uTime * 1.25);
              float causticBase = max(1.0 - abs(c1 + c2 * 0.82 + c3 * 0.25) * 0.62, 0.0);
              float caustic2 = causticBase * causticBase;
              float caustic = caustic2 * caustic2;
              float flatMask = smoothstep(0.50, 0.94, vTerrainWorldN.y);
              float wetRimBase = max(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0);
              float wetRim = wetRimBase * wetRimBase * sqrt(max(wetRimBase, 0.0001));
              float microRipple = 0.5 + 0.5 * sin(vTerrainWorldPos.x * 2.9 - vTerrainWorldPos.z * 2.4 + uTime * 1.35);
              float shoreBand = smoothstep(0.28, 0.02, abs(vTerrainWorldPos.y - 0.16));
              float shoreWave = max(sin(vTerrainWorldPos.y * 16.0 - uTime * 2.1 + c1 * 2.2), 0.0);
              float shoreCaustic = shoreBand * shoreWave * shoreWave * flatMask;
              float sonarRing = 0.0;
              if (uSonarPulse > 0.005) {
                float sonarDist = length(vTerrainWorldPos.xz - uPlayerPos.xz);
                sonarRing = smoothstep(2.0, 0.0, abs(sonarDist - uSonarPulse * 14.5)) * (1.0 - uSonarPulse * 0.65);
              }
              // Balanced luminous aqua-mint caustics with softer troughs and dry-crest vs wet-hollow contrast
              diffuseColor.rgb *= mix(0.92, 1.10, caustic * flatMask);
              totalEmissiveRadiance += vec3(0.058, 0.21, 0.25) * caustic * (0.58 + uWetness * 0.42) * (0.45 + 0.55 * flatMask);
              totalEmissiveRadiance += vec3(0.085, 0.29, 0.34) * shoreCaustic * (0.55 + 0.45 * uWetness);
              totalEmissiveRadiance += vec3(0.042, 0.135, 0.185) * wetRim * (0.55 + uWetness * 0.55 + microRipple * 0.10) * flatMask;
              totalEmissiveRadiance += vec3(0.12, 0.50, 0.66) * sonarRing * 0.70;`
          );
    };
    mat.customProgramCacheKey = () => `terrain-dapple-v9-${mode}`;
  };

  // Cinematic macro dual-tone subsurface cuticle, reactive wetness glaze & cool biological Fresnel rim shader
  const applyBioRimShader = (
    mat: THREE.MeshPhysicalMaterial,
    key: string,
    rimHex: number,
    rimStrength: number
  ) => {
    const col = new THREE.Color(rimHex);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.uniforms.uWetness = grassUniforms.uWetness;
      shader.uniforms.uRimCol = { value: col };
      shader.uniforms.uRimStrength = { value: rimStrength };
      shader.fragmentShader =
        `uniform float uTime;\nuniform float uWetness;\nuniform vec3 uRimCol;\nuniform float uRimStrength;\n` +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec3 bioView = normalize(vViewPosition);
          vec3 bioN = normalize(normal);
          float bioCos = abs(dot(bioN, bioView));
          float bioOneMinus = max(1.0 - bioCos, 0.0001);
          float bio2 = bioOneMinus * bioOneMinus;
          float bioFresnel = bio2 * sqrt(bioOneMinus);
          float wetSheen = bio2 * bio2 * uWetness;
          vec3 wetFilmTint = mix(uRimCol, vec3(0.55, 0.92, 1.0), 0.36 * uWetness);
          float subSurfaceWrap = smoothstep(-0.25, 0.78, dot(bioN, vec3(0.354, 0.728, 0.587)));
          float backRimMask = smoothstep(-0.35, 0.65, -bioView.z * 0.5 + 0.5);
          float bioBreath = 0.88 + 0.12 * sin(uTime * 1.9);
          totalEmissiveRadiance += uRimCol * (bioFresnel * uRimStrength * (0.85 + 0.32 * backRimMask) * bioBreath) + wetFilmTint * (wetSheen * 0.38);
          totalEmissiveRadiance += diffuseColor.rgb * subSurfaceWrap * (uRimStrength * 0.26) * (0.45 + 0.55 * bioFresnel);`
        );
    };
    mat.customProgramCacheKey = () => `bio-rim-v6-${key}`;
  };

  const mossPlaqueMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x3a5446),
    emissive: new THREE.Color(0x134e4a),
    emissiveIntensity: 0.42,
    normalMap: moss.normal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: rock.roughness,
    roughness: 0.78,
    metalness: 0.06,
  });

  const waypointMoteMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x7ef9ff),
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const allDisposables: { dispose: () => void }[] = [
    wrinkle.albedo,
    wrinkle.bump,
    wrinkle.normal,
    wrinkle.roughness,
    moss.albedo,
    moss.bump,
    moss.normal,
    moss.alpha,
    moss.disp,
    moss.roughness,
    rock.normal,
    rock.roughness,
    grassBlade.map,
    grassBlade.normal,
    bark.albedo,
    bark.normal,
    brick.albedo,
    brick.normal,
    brick.roughness,
    brick.disp,
    wood.albedo,
    wood.normal,
    gutter.albedo,
    gutter.bump,
    gutter.metalNormal,
    gutter.rustRoughness,
    fur.albedo,
    fur.normal,
    kitchenFloorAlbedo,
    leaf.albedo,
    leaf.normal,
    fabricNormal,
    parchmentAlbedo,
    feather.albedo,
    feather.alpha,
    contactShadowTex,
    mistTex,
    eyeIrisTex,
    eyeIrisGoldTex,
    eyeIrisCyanTex,
    waterMat,
    dewSanctuaryShellMat,
    lucyMat,
    algaeMat,
    dustMat,
    pebbleMat,
    mossLayerMat,
    rootMat,
    leafMat,
    calyxMat,
    brickMat,
    woodMat,
    glassPaneMat,
    brushedMetalMat,
    rustedMetalMat,
    mattePlasticMat,
    ceramicGlazeMat,
    ceramicClayMat,
    fabricMat,
    parchmentMat,
    featherMat,
    petalMat,
    silkMat,
    webNodeMat,
    mistMat,
    magicGlowMat,
    moteMat,
    footprintMat,
    quartzGrainMat,
    mossPlaqueMat,
    waypointMoteMat,
  ];

  activeTextureScale = 1;

  return {
    isSoftwareGl,
    useDisplacementMap,
    anisotropy,
    cuticleAlbedo: wrinkle.albedo,
    cuticleBump: wrinkle.bump,
    cuticleNormal: wrinkle.normal,
    cuticleRoughness: wrinkle.roughness,
    eyeIrisTex,
    eyeIrisGoldTex,
    eyeIrisCyanTex,
    mossAlbedo: moss.albedo,
    mossBump: moss.bump,
    mossNormal: moss.normal,
    mossAlpha: moss.alpha,
    groundDisp: moss.disp,
    groundRoughness: moss.roughness,
    rockNormal: rock.normal,
    rockRoughness: rock.roughness,
    grassLeafMap: grassBlade.map,
    grassLeafNormal: grassBlade.normal,
    barkAlbedo: bark.albedo,
    barkNormal: bark.normal,
    brickAlbedo: brick.albedo,
    brickNormal: brick.normal,
    brickRoughness: brick.roughness,
    brickDisp: brick.disp,
    woodAlbedo: wood.albedo,
    woodNormal: wood.normal,
    gutterMetalAlbedo: gutter.albedo,
    gutterBump: gutter.bump,
    metalNormal: gutter.metalNormal,
    rustRoughness: gutter.rustRoughness,
    furAlbedo: fur.albedo,
    furNormal: fur.normal,
    kitchenFloorAlbedo,
    leafAlbedo: leaf.albedo,
    leafNormal: leaf.normal,
    fabricNormal,
    parchmentAlbedo,
    featherAlbedo: feather.albedo,
    featherAlpha: feather.alpha,
    contactShadowTex,
    mistTex,
    waterMat,
    dewSanctuaryShellMat,
    lucyMat,
    algaeMat,
    dustMat,
    pebbleMat,
    mossLayerMat,
    rootMat,
    leafMat,
    calyxMat,
    glassPaneMat,
    brickMat,
    woodMat,
    brushedMetalMat,
    rustedMetalMat,
    mattePlasticMat,
    ceramicGlazeMat,
    ceramicClayMat,
    fabricMat,
    parchmentMat,
    featherMat,
    petalMat,
    silkMat,
    webNodeMat,
    mistMat,
    magicGlowMat,
    moteMat,
    footprintMat,
    quartzGrainMat,
    mossPlaqueMat,
    waypointMoteMat,
    grassUniforms,
    createSwayingGrassMaterial,
    applyTerrainDappleShader,
    applyBioRimShader,
    applyBioCausticShader: applyAnimatedWaterShader,
    updateWindTime: (time: number) => {
      grassUniforms.uTime.value = time;
    },
    updateWindVector: (wx: number, wz: number) => {
      grassUniforms.uWind.value.set(wx, wz);
    },
    updateWetness: (wetness: number) => {
      const clamped = wetness < 0 ? 0 : wetness > 1 ? 1 : wetness;
      if (Math.abs(grassUniforms.uWetness.value - clamped) > 0.0005) {
        grassUniforms.uWetness.value = clamped;
      }
    },
    updatePlayerInteraction: (pos: THREE.Vector3, sonarProgress: number, wakeImpulse = 0) => {
      grassUniforms.uPlayerPos.value.copy(pos);
      grassUniforms.uSonarPulse.value = Math.max(0, Math.min(1, sonarProgress));
      grassUniforms.uPlayerWake.value = Math.max(0, Math.min(1.5, wakeImpulse));
    },
    dispose: () => {
      for (let i = 0; i < allDisposables.length; i++) {
        allDisposables[i].dispose();
      }
      grassMatCache.clear();
      for (let i = 0; i < createdGrassMats.length; i++) {
        createdGrassMats[i].dispose();
      }
    },
  };
}

export async function createMaterialBankAsync(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  options: MaterialBankOptions = {}
): Promise<MaterialBank> {
  const scale = options.textureScale ?? 1;
  activeTextureScale = scale;
  const useDisplacementMap = options.useDisplacementMap ?? !isSoftwareGl;
  const hasEnvironment = options.hasEnvironment ?? !isSoftwareGl;
  const anisotropy = Math.max(1, Math.min(isSoftwareGl ? 2 : 8, renderer.capabilities.getMaxAnisotropy()));
  const report = (pct: number, stage: string) => options.onProgress?.(pct, stage);

  let lastYieldAt = performance.now();
  const yieldIfBudgetUsed = async () => {
    const now = performance.now();
    if (now - lastYieldAt >= 10) {
      await yieldToFrame();
      lastYieldAt = performance.now();
    }
  };

  try {
    textureAssetCache.initKtx2Support(renderer);
    const ktx2Overrides = options.ktx2Manifest
      ? await textureAssetCache.loadOptionalKtx2Bundle(options.ktx2Manifest, anisotropy)
      : {};
    report(18, 'ktx2_init');
    await yieldIfBudgetUsed();

    activeTextureScale = scale;
    const wrinkle = makeCachedBundle('cuticle', () => createCuticleDetailMaps(anisotropy));
    report(26, 'skin_cuticle');
    await yieldIfBudgetUsed();

    activeTextureScale = scale;
    const moss = makeCachedBundle('moss', () => createMossTextures(anisotropy));
    report(34, 'moss_flora');
    await yieldIfBudgetUsed();

    activeTextureScale = scale;
    const rock = makeCachedBundle('rock', () => createRockTextures(anisotropy));
    const grassBlade = makeCachedBundle('grassBlade', () => createGrassBladeTextures(anisotropy));
    const bark = makeCachedBundle('bark', () => createBarkTextures(anisotropy));
    report(42, 'stone_bark');
    await yieldIfBudgetUsed();

    activeTextureScale = scale;
    const brick = makeCachedBundle('brick', () => createBrickMasonryTextures(anisotropy));
    const wood = makeCachedBundle('wood', () => createWoodTextures(anisotropy));
    const gutter = makeCachedBundle('gutter', () => createGutterAndRustTextures(anisotropy));
    report(50, 'metal_brick');
    await yieldIfBudgetUsed();

    activeTextureScale = scale;
    const fur = makeCachedBundle('fur', () => createFurTextures(anisotropy));
    const kitchenFloorAlbedo = makeCachedBundle('kitchenFloor', () => ({
      tex: createKitchenFloorTexture(anisotropy),
    })).tex;
    const leaf = makeCachedBundle('leaf', () => createLeafTextures(anisotropy));
    await yieldIfBudgetUsed();

    activeTextureScale = scale;
    const fabricNormal = makeCachedBundle('fabricNormal', () => ({
      tex: createFabricNormal(anisotropy),
    })).tex;
    const parchmentAlbedo = makeCachedBundle('parchment', () => ({
      tex: createParchmentTexture(anisotropy),
    })).tex;
    const feather = makeCachedBundle('feather', () => createFeatherTextures(anisotropy));
    const contactShadowTex = makeCachedBundle('contactShadow', () => ({
      tex: createContactShadowTexture(),
    })).tex;
    const mistTex = makeCachedBundle('mist', () => ({
      tex: createMistTexture(),
    })).tex;

    const eyeIrisTex = textureAssetCache.getOrCreateEyeIrisTexture(0x3b82a6, 0x060b10, anisotropy, activeTextureScale);
    const eyeIrisGoldTex = textureAssetCache.getOrCreateEyeIrisTexture(0xd99b26, 0x090705, anisotropy, activeTextureScale);
    const eyeIrisCyanTex = textureAssetCache.getOrCreateEyeIrisTexture(0x2dd4bf, 0x041214, anisotropy, activeTextureScale);
    report(58, 'pbr_shaders');
    await yieldIfBudgetUsed();

    activeTextureScale = scale;
    const bank = buildMaterialBankFromBundles(isSoftwareGl, useDisplacementMap, hasEnvironment, anisotropy, {
      wrinkle,
      moss,
      rock,
      grassBlade,
      bark,
      brick,
      wood,
      gutter,
      fur,
      kitchenFloorAlbedo,
      leaf,
      fabricNormal,
      parchmentAlbedo,
      feather,
      contactShadowTex,
      mistTex,
      eyeIrisTex,
      eyeIrisGoldTex,
      eyeIrisCyanTex,
    });

    if (ktx2Overrides.mossAlbedo) bank.mossLayerMat.map = ktx2Overrides.mossAlbedo;
    if (ktx2Overrides.rockNormal) bank.pebbleMat.normalMap = ktx2Overrides.rockNormal;
    if (ktx2Overrides.barkAlbedo) bank.rootMat.map = ktx2Overrides.barkAlbedo;
    if (ktx2Overrides.brickAlbedo) bank.brickMat.map = ktx2Overrides.brickAlbedo;
    if (ktx2Overrides.woodAlbedo) bank.woodMat.map = ktx2Overrides.woodAlbedo;

    return bank;
  } finally {
    activeTextureScale = 1;
    normalDownsampleScratch = null;
  }
}

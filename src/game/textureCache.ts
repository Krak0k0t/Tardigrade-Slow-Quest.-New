import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

export type CachedSurface2D = HTMLCanvasElement | OffscreenCanvas;

export interface CachedTextureRecord {
  key: string;
  size: number;
  surface: CachedSurface2D;
}

/**
 * Shared Procedural Texture Cache (OffscreenCanvas) & KTX2Loader (Basis Universal) Pipeline.
 * Memoizes texture bundles directly without redundant OffscreenCanvas double-copying,
 * and caches reusable procedural surfaces such as Eye Iris textures.
 */
class ProceduralAndKtx2AssetManager {
  private surfaceCache = new Map<string, CachedTextureRecord>();
  private bundleCache = new Map<string, Record<string, THREE.CanvasTexture>>();
  private canvasTextureCache = new Map<string, THREE.CanvasTexture>();
  private bitmapCache = new Map<string, ImageBitmap>();
  private ktx2Loader: KTX2Loader | null = null;
  private ktx2Supported = false;
  private ktx2TranscoderPath = '';
  private ktx2TextureCache = new Map<string, THREE.CompressedTexture>();

  public createSurface(size: number): CachedSurface2D {
    const safeSize = Number.isFinite(size) ? Math.max(1, Math.round(size)) : 64;
    if (typeof OffscreenCanvas !== 'undefined') {
      return new OffscreenCanvas(safeSize, safeSize);
    }
    const canvas = document.createElement('canvas');
    canvas.width = safeSize;
    canvas.height = safeSize;
    return canvas;
  }

  public buildKey(name: string, pixelSize: number, variant = 'default'): string {
    const safeName = name.trim();
    const safeSize = Number.isFinite(pixelSize) ? Math.max(1, Math.round(pixelSize)) : 64;
    const safeVariant = (variant || 'default').trim();
    return `${safeName}@${safeSize}:${safeVariant}`;
  }

  public getOrCreateSurface(
    name: string,
    pixelSize: number,
    producer: (surface: CachedSurface2D) => void,
    variant = 'default'
  ): CachedTextureRecord {
    const key = this.buildKey(name, pixelSize, variant);
    const existing = this.surfaceCache.get(key);
    if (existing) {
      return existing;
    }

    const surface = this.createSurface(pixelSize);
    producer(surface);

    const record: CachedTextureRecord = {
      key,
      size: pixelSize,
      surface,
    };
    this.surfaceCache.set(key, record);
    return record;
  }

  public materializeSurfaceToTexture(record: CachedTextureRecord): THREE.CanvasTexture {
    let texCanvas: HTMLCanvasElement;
    if (typeof HTMLCanvasElement !== 'undefined' && record.surface instanceof HTMLCanvasElement) {
      texCanvas = record.surface;
    } else {
      texCanvas = document.createElement('canvas');
      texCanvas.width = record.size;
      texCanvas.height = record.size;
      const outCtx = texCanvas.getContext('2d');
      outCtx?.drawImage(record.surface as CanvasImageSource, 0, 0, record.size, record.size);
    }
    return new THREE.CanvasTexture(texCanvas);
  }

  /**
   * Direct memoization of procedural PBR texture bundles without double-copying canvases.
   */
  public getOrCreateBundle<T extends Record<string, THREE.CanvasTexture>>(
    bundleName: string,
    pixelSize: number,
    buildFn: () => T
  ): T {
    const bundleKey = this.buildKey(`bundle_${bundleName}`, pixelSize);
    const existing = this.bundleCache.get(bundleKey);
    if (existing) {
      return existing as T;
    }
    const created = buildFn();
    this.bundleCache.set(bundleKey, created);
    return created;
  }

  public createCanvasTextureFromCache(
    name: string,
    logicalSize: number,
    textureScale: number,
    anisotropy: number,
    producer: (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, logicalSize: number) => void,
    options: {
      srgb?: boolean;
      repeat?: number;
      variant?: string;
    } = {}
  ): THREE.CanvasTexture {
    const safeLogicalSize = Number.isFinite(logicalSize) && logicalSize > 0 ? logicalSize : 64;
    const safeScale = Number.isFinite(textureScale) && textureScale > 0 ? textureScale : 1;
    const safeAniso = Number.isFinite(anisotropy) ? Math.max(1, Math.round(anisotropy)) : 1;
    const pixelSize = Math.max(64, Math.round(safeLogicalSize * safeScale));
    const record = this.getOrCreateSurface(
      name,
      pixelSize,
      (surf) => {
        const ctx = surf.getContext('2d') as
          | CanvasRenderingContext2D
          | OffscreenCanvasRenderingContext2D
          | null;
        if (!ctx) return;
        if (pixelSize !== safeLogicalSize) {
          ctx.scale(pixelSize / safeLogicalSize, pixelSize / safeLogicalSize);
        }
        producer(ctx, safeLogicalSize);
      },
      options.variant ?? 'default'
    );

    const tex = this.materializeSurfaceToTexture(record);
    if (options.srgb) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    const rep = Number.isFinite(options.repeat) ? (options.repeat as number) : 1;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rep, rep);
    tex.anisotropy = safeAniso;
    return tex;
  }

  /**
   * Returns a cached THREE.CanvasTexture backed by OffscreenCanvas (and optional ImageBitmap snapshot)
   * so identical procedural maps never trigger redundant 2D rasterization or duplicate WebGLTexture uploads.
   */
  public getOrCreateCanvasTexture(
    name: string,
    logicalSize: number,
    textureScale: number,
    anisotropy: number,
    producer: (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, logicalSize: number) => void,
    options: {
      srgb?: boolean;
      repeat?: number;
      variant?: string;
    } = {}
  ): THREE.CanvasTexture {
    const safeLogicalSize = Number.isFinite(logicalSize) && logicalSize > 0 ? logicalSize : 64;
    const safeScale = Number.isFinite(textureScale) && textureScale > 0 ? textureScale : 1;
    const safeAniso = Number.isFinite(anisotropy) ? Math.max(1, Math.round(anisotropy)) : 1;
    const pixelSize = Math.max(64, Math.round(safeLogicalSize * safeScale));
    const variant = `${options.variant ?? 'default'}@r${options.repeat ?? 1}@a${safeAniso}@${options.srgb ? 'srgb' : 'lin'}`;
    const texKey = this.buildKey(`tex_${name}`, pixelSize, variant);
    const existing = this.canvasTextureCache.get(texKey);
    if (existing) {
      return existing;
    }
    const created = this.createCanvasTextureFromCache(
      name,
      safeLogicalSize,
      safeScale,
      safeAniso,
      producer,
      options
    );
    if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined') {
      const surfRec = this.surfaceCache.get(this.buildKey(name, pixelSize, options.variant ?? 'default'));
      if (surfRec && surfRec.surface instanceof OffscreenCanvas && !this.bitmapCache.has(texKey)) {
        void createImageBitmap(surfRec.surface)
          .then((bmp) => {
            if (!this.canvasTextureCache.has(texKey)) {
              bmp.close();
              return;
            }
            this.bitmapCache.set(texKey, bmp);
          })
          .catch(() => {
            // Best-effort bitmap warm-up; CanvasTexture remains valid without it.
          });
      }
    }
    this.canvasTextureCache.set(texKey, created);
    return created;
  }

  /**
   * Cached high-detail radial Eye Iris CanvasTexture shared across Tikhon and macro NPCs.
   */
  public getOrCreateEyeIrisTexture(
    irisHex: number,
    pupilHex: number,
    anisotropy: number,
    textureScale = 1
  ): THREE.CanvasTexture {
    const safeScale = Number.isFinite(textureScale) && textureScale > 0 ? textureScale : 1;
    const safeAniso = Number.isFinite(anisotropy) ? Math.max(1, Math.round(anisotropy)) : 1;
    const pixelSize = Math.max(64, Math.round(128 * safeScale));
    const variant = `${irisHex.toString(16)}_${pupilHex.toString(16)}`;
    const texKey = this.buildKey('eyeIrisTex', pixelSize, `${variant}@a${safeAniso}`);
    const existingTex = this.canvasTextureCache.get(texKey);
    if (existingTex) {
      return existingTex;
    }
    const created = this.createCanvasTextureFromCache(
      'eyeIris',
      128,
      safeScale,
      safeAniso,
      (ctx, size) => {
        const cx = size * 0.5;
        const cy = size * 0.5;
        const irisCol = new THREE.Color(irisHex);
        const rimCol = irisCol.clone().multiplyScalar(0.38);
        const glowCol = irisCol.clone().lerp(new THREE.Color(0xffffff), 0.36);

        const grad = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.49);
        grad.addColorStop(0, `#${new THREE.Color(pupilHex).getHexString()}`);
        grad.addColorStop(0.32, `#${new THREE.Color(pupilHex).getHexString()}`);
        grad.addColorStop(0.37, `#${glowCol.getHexString()}`);
        grad.addColorStop(0.76, `#${irisCol.getHexString()}`);
        grad.addColorStop(1, `#${rimCol.getHexString()}`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        ctx.lineWidth = 1.2;
        for (let i = 0; i < 48; i++) {
          const ang = (i / 48) * Math.PI * 2;
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.20)' : 'rgba(5,12,20,0.24)';
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * (size * 0.18), cy + Math.sin(ang) * (size * 0.18));
          ctx.lineTo(cx + Math.cos(ang) * (size * 0.47), cy + Math.sin(ang) * (size * 0.47));
          ctx.stroke();
        }

        // Subtle macro collarette ring + organic limbal depth around pupil
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const ang = (i / 24) * Math.PI * 2;
          const wobble = i % 2 === 0 ? size * 0.23 : size * 0.265;
          const px = cx + Math.cos(ang) * wobble;
          const py = cy + Math.sin(ang) * wobble;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(224,242,254,0.32)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.455, 0, Math.PI * 2);
        ctx.stroke();
      },
      { srgb: true, repeat: 1, variant }
    );
    this.canvasTextureCache.set(texKey, created);
    return created;
  }

  public initKtx2Support(
    renderer: THREE.WebGLRenderer,
    transcoderPath = `${
      typeof import.meta !== 'undefined' &&
      (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL
        ? (import.meta as { env?: { BASE_URL?: string } }).env!.BASE_URL!.replace(/\/?$/, '/')
        : './'
    }basis/`
  ): boolean {
    if (this.ktx2Loader && this.ktx2Supported && this.ktx2TranscoderPath === transcoderPath) {
      return true;
    }
    this.ktx2TranscoderPath = transcoderPath;
    try {
      if (!this.ktx2Loader) {
        this.ktx2Loader = new KTX2Loader();
      }
      this.ktx2Loader.setTranscoderPath(transcoderPath);
      this.ktx2Loader.detectSupport(renderer);
      this.ktx2Supported = true;
      return true;
    } catch {
      this.ktx2Supported = false;
      return false;
    }
  }

  public async loadOptionalKtx2Texture(
    url: string,
    options: { srgb?: boolean; repeat?: number; anisotropy?: number } = {}
  ): Promise<THREE.CompressedTexture | null> {
    if (!url || !this.ktx2Loader || !this.ktx2Supported) return null;
    const cached = this.ktx2TextureCache.get(url);
    if (cached) return cached;

    try {
      const tex = await this.ktx2Loader.loadAsync(url);
      tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      const rep = options.repeat ?? 1;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rep, rep);
      tex.anisotropy = Math.max(1, typeof options.anisotropy === 'number' ? options.anisotropy : 4);
      tex.needsUpdate = true;
      this.ktx2TextureCache.set(url, tex);
      return tex;
    } catch {
      return null;
    }
  }

  public async loadOptionalKtx2Bundle(
    manifest: Record<string, string | undefined>,
    anisotropy = 4
  ): Promise<Record<string, THREE.CompressedTexture | null>> {
    const entries = Object.entries(manifest).filter(([, url]) => Boolean(url));
    if (entries.length === 0 || !this.ktx2Supported) return {};
    const safeAniso = Math.max(1, anisotropy);
    const out: Record<string, THREE.CompressedTexture | null> = {};
    await Promise.all(
      entries.map(async ([slot, url]) => {
        const lowerSlot = slot.toLowerCase();
        const isColorMap =
          lowerSlot.includes('albedo') || lowerSlot.includes('diffuse') || lowerSlot.includes('color');
        out[slot] = await this.loadOptionalKtx2Texture(url!, {
          srgb: isColorMap,
          repeat: 1,
          anisotropy: safeAniso,
        });
      })
    );
    return out;
  }

  public getTranscoderPath(): string {
    return this.ktx2TranscoderPath;
  }

  public isKtx2Supported(): boolean {
    return this.ktx2Supported;
  }

  public getCacheEntryCount(): number {
    return (
      this.surfaceCache.size +
      this.bundleCache.size +
      this.canvasTextureCache.size +
      this.ktx2TextureCache.size
    );
  }

  public clearRuntimeCaches(): void {
    this.surfaceCache.clear();
    for (const bundle of this.bundleCache.values()) {
      const textures = Object.values(bundle);
      for (let i = 0; i < textures.length; i++) {
        textures[i].dispose();
      }
    }
    this.bundleCache.clear();
    for (const tex of this.canvasTextureCache.values()) {
      tex.dispose();
    }
    this.canvasTextureCache.clear();
    for (const bmp of this.bitmapCache.values()) {
      bmp.close();
    }
    this.bitmapCache.clear();
    for (const tex of this.ktx2TextureCache.values()) {
      tex.dispose();
    }
    this.ktx2TextureCache.clear();
    this.ktx2Loader?.dispose();
    this.ktx2Loader = null;
    this.ktx2Supported = false;
    this.ktx2TranscoderPath = '';
  }
}

export const textureAssetCache = new ProceduralAndKtx2AssetManager();

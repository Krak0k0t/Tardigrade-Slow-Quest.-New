import { EdgeArrow, GraphicsQuality, MinimapBlip, WorldPromptScreenPos } from './types';

export interface RenderPolicyInput {
  isSoftwareGl: boolean;
  isMobileDevice: boolean;
  supportsHalfFloat: boolean;
  supportsVertexTextures: boolean;
  composerFailed: boolean;
  graphics: GraphicsQuality;
}

export interface RenderPipelinePolicy {
  useComposer: boolean;
  usePmrem: boolean;
  useShadows: boolean;
  shadowMapSize: number;
  disableTransmissionFbo: boolean;
  useDisplacementMap: boolean;
  textureScale: number;
  pixelRatioCap: number;
  antialias: boolean;
}

export function resolveRenderPipelinePolicy(input: RenderPolicyInput): RenderPipelinePolicy {
  const {
    isSoftwareGl,
    isMobileDevice,
    supportsHalfFloat,
    supportsVertexTextures,
    composerFailed,
    graphics,
  } = input;

  const isHighTier = graphics === 'high' || graphics === 'cinematic';
  const desktopGpu = !isSoftwareGl && !isMobileDevice;

  const useComposer = desktopGpu && supportsHalfFloat && !composerFailed && isHighTier;
  const usePmrem = desktopGpu && supportsHalfFloat;
  const useShadows = desktopGpu && isHighTier;
  const shadowMapSize = graphics === 'cinematic' ? 2048 : 1024;
  const disableTransmissionFbo = isSoftwareGl || isMobileDevice || !supportsHalfFloat;
  const useDisplacementMap = desktopGpu && supportsVertexTextures;
  const textureScale = isSoftwareGl || isMobileDevice ? 0.5 : 1;

  let pixelRatioCap = 1;
  if (!isSoftwareGl) {
    if (isMobileDevice) {
      pixelRatioCap = graphics === 'low' ? 1 : 1.5;
    } else {
      pixelRatioCap =
        graphics === 'low'
          ? 1
          : graphics === 'balanced'
            ? 1.25
            : graphics === 'high'
              ? 1.75
              : 2;
    }
  }

  return {
    useComposer,
    usePmrem,
    useShadows,
    shadowMapSize,
    disableTransmissionFbo,
    useDisplacementMap,
    textureScale,
    pixelRatioCap,
    antialias: desktopGpu,
  };
}

export function areSampledPixelsBlank(samples: ReadonlyArray<readonly [number, number, number, number]>): boolean {
  if (samples.length === 0) return true;
  return samples.every(([r, g, b, a]) => a === 0 || (r <= 2 && g <= 2 && b <= 2));
}

export function haveMinimapBlipsChanged(
  prev: readonly MinimapBlip[],
  next: readonly MinimapBlip[]
): boolean {
  if (prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i++) {
    if (prev[i].dx !== next[i].dx || prev[i].dz !== next[i].dz || prev[i].kind !== next[i].kind) {
      return true;
    }
  }
  return false;
}

export function areWorldPromptPositionsEqual(
  a: WorldPromptScreenPos | null,
  b: WorldPromptScreenPos | null
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.x === b.x && a.y === b.y && a.visible === b.visible;
}

export function areEdgeArrowsEqual(
  a: EdgeArrow | null | undefined,
  b: EdgeArrow | null | undefined
): boolean {
  const normA = a ?? null;
  const normB = b ?? null;
  if (normA === normB) return true;
  if (!normA || !normB) return false;
  return (
    normA.visible === normB.visible &&
    normA.x === normB.x &&
    normA.y === normB.y &&
    normA.angleRad === normB.angleRad
  );
}


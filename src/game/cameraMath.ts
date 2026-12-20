export interface CameraRelativeMove {
  worldX: number;
  worldZ: number;
}

export interface ResponsiveCameraConfig {
  fov: number;
  isPortrait: boolean;
  titleCamOffset: { x: number; y: number; z: number };
  titleLookOffset: { x: number; y: number; z: number };
  gameplayCamOffset: { x: number; y: number; z: number };
  gameplayTargetOffset: { x: number; y: number; z: number };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes aspect-aware FOV and camera framing offsets so Tikhon is centered in
 * the open upper viewport on portrait smartphones (above the bottom-docked title card)
 * while preserving the asymmetrical left-UI / right-hero composition on desktop.
 */
export function getResponsiveCameraConfig(aspect: number): ResponsiveCameraConfig {
  const safeAspect = Number.isFinite(aspect) && aspect > 0.1 ? aspect : 1.0;
  // blend = 0 on narrow portrait (<= 0.75), 1 on landscape (>= 1.15)
  const blend = Math.max(0, Math.min(1, (safeAspect - 0.75) / 0.4));

  return {
    fov: lerp(52, 42, blend),
    isPortrait: safeAspect < 0.9,
    titleCamOffset: {
      x: lerp(0.0, -1.55, blend),
      y: lerp(2.1, 2.35, blend),
      z: lerp(5.55, 4.45, blend),
    },
    titleLookOffset: {
      x: lerp(0.0, -1.15, blend),
      // Negative Y lookAt tilts the camera slightly down in portrait so Tikhon rises into the upper half
      y: lerp(-0.62, 0.55, blend),
      z: lerp(-0.35, -0.25, blend),
    },
    gameplayCamOffset: {
      x: lerp(2.6, 3.4, blend),
      y: lerp(8.7, 7.6, blend),
      z: lerp(10.8, 9.2, blend),
    },
    gameplayTargetOffset: {
      x: 0,
      y: lerp(0.35, 0.45, blend),
      z: -0.35,
    },
  };
}

/**
 * Distinguishes a quick tap/click (click-to-move or interact) from an Orbit/Pan camera drag.
 */
export function isShortClick(
  downX: number,
  downY: number,
  upX: number,
  upY: number,
  durationMs: number,
  shiftHeld: boolean,
  maxDragPx = 6,
  maxDurationMs = 360
): boolean {
  if (shiftHeld) return false;
  if (durationMs > maxDurationMs) return false;
  const dx = upX - downX;
  const dy = upY - downY;
  return dx * dx + dy * dy <= maxDragPx * maxDragPx;
}

/**
 * Projects screen-relative movement (mx: right/left, mz: down/up) into world XZ
 * using the camera's forward direction vector on the XZ plane.
 */
export function computeCameraRelativeMove(
  inputX: number,
  inputZ: number,
  camForwardX: number,
  camForwardZ: number,
  out?: CameraRelativeMove
): CameraRelativeMove {
  const safeInX = Number.isFinite(inputX) ? inputX : 0;
  const safeInZ = Number.isFinite(inputZ) ? inputZ : 0;
  const safeCamX = Number.isFinite(camForwardX) ? camForwardX : 0;
  const safeCamZ = Number.isFinite(camForwardZ) ? camForwardZ : -1;

  const fLen = Math.sqrt(safeCamX * safeCamX + safeCamZ * safeCamZ);
  const fx = fLen > 1e-5 ? safeCamX / fLen : 0;
  const fz = fLen > 1e-5 ? safeCamZ / fLen : -1;

  // Screen-right is forward rotated +90 deg clockwise in XZ: (-fz, fx)
  const rx = -fz;
  const rz = fx;

  // inputZ < 0 is forward (W / Up), inputZ > 0 is backward (S / Down)
  const forwardAmount = -safeInZ;
  const worldX = fx * forwardAmount + rx * safeInX;
  const worldZ = fz * forwardAmount + rz * safeInX;
  if (out) {
    out.worldX = worldX;
    out.worldZ = worldZ;
    return out;
  }
  return { worldX, worldZ };
}

/**
 * Clamps OrbitControls pan target so the player can pan freely around Tikhon
 * without losing the micro-world or clipping below ground height.
 */
export function clampPanTarget(
  targetX: number,
  targetY: number,
  targetZ: number,
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  maxPanRadius: number,
  groundY: number,
  out?: { x: number; y: number; z: number }
): { x: number; y: number; z: number } {
  const safeAnchorX = Number.isFinite(anchorX) ? anchorX : 0;
  const safeAnchorY = Number.isFinite(anchorY) ? anchorY : 0;
  const safeAnchorZ = Number.isFinite(anchorZ) ? anchorZ : 0;
  const safeTargetX = Number.isFinite(targetX) ? targetX : safeAnchorX;
  const safeTargetY = Number.isFinite(targetY) ? targetY : safeAnchorY;
  const safeTargetZ = Number.isFinite(targetZ) ? targetZ : safeAnchorZ;
  const safeMaxRadius = Number.isFinite(maxPanRadius) && maxPanRadius > 0 ? maxPanRadius : 12;
  const safeGroundY = Number.isFinite(groundY) ? groundY : 0;

  const dx = safeTargetX - safeAnchorX;
  const dz = safeTargetZ - safeAnchorZ;
  const dist = Math.sqrt(dx * dx + dz * dz);

  let cx = safeTargetX;
  let cz = safeTargetZ;
  if (dist > safeMaxRadius && dist > 1e-5) {
    const scale = safeMaxRadius / dist;
    cx = safeAnchorX + dx * scale;
    cz = safeAnchorZ + dz * scale;
  }

  const minY = safeGroundY + 0.15;
  const maxY = safeAnchorY + 6.0;
  const cy = Math.min(maxY, Math.max(minY, safeTargetY));

  if (out) {
    out.x = cx;
    out.y = cy;
    out.z = cz;
    return out;
  }
  return { x: cx, y: cy, z: cz };
}

export interface ViewportLayoutMode {
  isCompactUi: boolean;
  isLandscapePhone: boolean;
  isPortraitPhone: boolean;
}

/**
 * Distinguishes phones (both portrait and short-height landscape like 837x470)
 * from true desktop/large-tablet viewports instead of relying on width-only breakpoints.
 */
export function getViewportLayoutMode(
  width: number,
  height: number,
  isTouchDevice: boolean
): ViewportLayoutMode {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const shortSide = Math.min(w, h);
  const isCompactUi = isTouchDevice ? shortSide < 700 || w < 920 : w < 768 || h < 540;
  const isLandscapePhone = isCompactUi && w > h && h < 560;
  const isPortraitPhone = isCompactUi && h >= w;
  return { isCompactUi, isLandscapePhone, isPortraitPhone };
}

/**
 * Clamps a floating/draggable dialogue window inside the visible browser viewport
 * so the user can move it freely without ever losing it beyond the window edges.
 */
export function clampFloatingWindowPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportW: number,
  viewportH: number,
  margin = 8
): { x: number; y: number } {
  const safeW = Number.isFinite(viewportW) ? Math.max(1, viewportW) : 320;
  const safeH = Number.isFinite(viewportH) ? Math.max(1, viewportH) : 240;
  const safeWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  const safeHeight = Number.isFinite(height) ? Math.max(0, height) : 0;
  const rawMargin = Number.isFinite(margin) ? margin : 8;
  const safeMargin = Math.max(0, Math.min(rawMargin, Math.floor(Math.min(safeW, safeH) * 0.1)));
  const safeX = Number.isFinite(x) ? x : safeMargin;
  const safeY = Number.isFinite(y) ? y : safeMargin;
  const maxX = Math.max(safeMargin, safeW - safeWidth - safeMargin);
  const maxY = Math.max(safeMargin, safeH - safeHeight - safeMargin);
  return {
    x: Math.min(maxX, Math.max(safeMargin, Math.round(safeX))),
    y: Math.min(maxY, Math.max(safeMargin, Math.round(safeY))),
  };
}

/**
 * Returns true when both Primary (LMB, bit 1) and Secondary (RMB, bit 2) mouse
 * buttons are simultaneously held down (`(buttonsMask & 3) === 3`).
 */
export function shouldUseDualMouseSteer(buttonsMask: number): boolean {
  return (buttonsMask & 3) === 3;
}

/**
 * Computes normalized XZ steering vector toward cursor world hit, falling back
 * to camera-relative screen cursor direction if pointing near/above the horizon.
 */
export function computeCursorSteerDirection(
  hitDeltaX: number | null,
  hitDeltaZ: number | null,
  ndcX: number,
  ndcY: number,
  camForwardX: number,
  camForwardZ: number,
  out?: CameraRelativeMove
): CameraRelativeMove {
  if (
    hitDeltaX !== null &&
    hitDeltaZ !== null &&
    Number.isFinite(hitDeltaX) &&
    Number.isFinite(hitDeltaZ)
  ) {
    const dist = Math.sqrt(hitDeltaX * hitDeltaX + hitDeltaZ * hitDeltaZ);
    if (dist > 0.25) {
      const worldX = hitDeltaX / dist;
      const worldZ = hitDeltaZ / dist;
      if (out) {
        out.worldX = worldX;
        out.worldZ = worldZ;
        return out;
      }
      return { worldX, worldZ };
    }
  }
  const safeNdcX = Number.isFinite(ndcX) ? ndcX : 0;
  const safeNdcY = Number.isFinite(ndcY) ? ndcY : 0;
  const rel = computeCameraRelativeMove(safeNdcX, -safeNdcY, camForwardX, camForwardZ, out);
  const rLen = Math.sqrt(rel.worldX * rel.worldX + rel.worldZ * rel.worldZ);
  if (rLen > 1e-5) {
    rel.worldX /= rLen;
    rel.worldZ /= rLen;
    return rel;
  }
  rel.worldX = 0;
  rel.worldZ = 0;
  return rel;
}

/**
 * Classifies mobile/touch device mode per Adaptive UI spec:
 * screen width < 1024px AND touch capability present.
 */
export function classifyDeviceType(width: number, hasTouch: boolean): boolean {
  return Number.isFinite(width) && width < 1024 && hasTouch;
}

/**
 * Computes (x, y) translate offsets in pixels for a radial fan menu expanding
 * up-and-left from a bottom-right mobile anchor button without overlapping pills.
 */
export function computeRadialSlotPosition(
  index: number,
  total: number,
  radiusPx: number
): { x: number; y: number } {
  const safeTotal = Math.max(1, total);
  const frac = safeTotal === 1 ? 0.5 : index / (safeTotal - 1);
  const x = -Math.round(Math.sin(frac * Math.PI * 0.5) * radiusPx * 1.25);
  const y = -Math.round(radiusPx * (1.75 - frac * 1.15));
  return {
    x: x === 0 ? 0 : x,
    y: y === 0 ? 0 : y,
  };
}

export interface TouchCapabilityInput {
  hasTouch: boolean;
  coarsePointer: boolean;
  hoverNone: boolean;
  anyFinePointer: boolean;
  mobileUa: boolean;
  ipadDesktopUa?: boolean;
}

/**
 * Determines whether the device's primary interaction model is touch.
 * Crucially ignores secondary fine pointers (e.g. Samsung S-Pen / stylus reporting any-pointer: fine)
 * when the primary pointer is coarse or hover is none, or when mobile/tablet UA matches.
 */
export function isPrimaryTouchCapabilities(caps: TouchCapabilityInput): boolean {
  if (!caps.hasTouch) return false;
  if (caps.mobileUa || caps.ipadDesktopUa) return true;
  if (caps.coarsePointer || caps.hoverNone) return true;
  return false;
}

/**
 * Decides whether the gameplay HUD should render the touch-first MobileHUD
 * instead of DesktopHUD across <768px screens, portrait/landscape smartphones,
 * touch tablets, coarse-pointer iframes, and explicit user overrides.
 */
export function shouldUseMobileHud(opts: {
  touchControlsMode: 'auto' | 'always' | 'off';
  inputMode: 'desktop' | 'touch' | 'gamepad';
  isCompactUi: boolean;
  isLandscapePhone: boolean;
  isMobileDevice: boolean;
  isNarrowViewport?: boolean;
  isCoarsePointer?: boolean;
  isHoverNone?: boolean;
}): boolean {
  if (opts.isNarrowViewport) return true;
  if (opts.touchControlsMode === 'always') return true;
  if (opts.touchControlsMode === 'off') {
    return Boolean(opts.isCompactUi || opts.isLandscapePhone);
  }
  return Boolean(
    opts.isCoarsePointer ||
      opts.isHoverNone ||
      opts.isMobileDevice ||
      opts.isCompactUi ||
      opts.isLandscapePhone ||
      opts.inputMode === 'touch'
  );
}

export interface MutableMatrixArray {
  [index: number]: number;
  readonly length: number;
}

/**
 * Writes a column-major 4x4 TRS matrix (zero rotation) directly into an
 * InstancedMesh.instanceMatrix.array without touching THREE.Object3D / Quaternion.
 */
export function writeInstanceTRS(
  arr: MutableMatrixArray,
  index: number,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number
): void {
  const o = index * 16;
  if (o < 0 || o + 15 >= arr.length) return;
  arr[o] = sx;
  arr[o + 1] = 0;
  arr[o + 2] = 0;
  arr[o + 3] = 0;
  arr[o + 4] = 0;
  arr[o + 5] = sy;
  arr[o + 6] = 0;
  arr[o + 7] = 0;
  arr[o + 8] = 0;
  arr[o + 9] = 0;
  arr[o + 10] = sz;
  arr[o + 11] = 0;
  arr[o + 12] = x;
  arr[o + 13] = y;
  arr[o + 14] = z;
  arr[o + 15] = 1;
}

/**
 * Writes a column-major 4x4 TRS matrix with precomputed Z-axis rotation
 * (cosZ, sinZ) directly into an InstancedMesh.instanceMatrix.array.
 */
export function writeInstanceZRotTRS(
  arr: MutableMatrixArray,
  index: number,
  x: number,
  y: number,
  z: number,
  cosZ: number,
  sinZ: number,
  sx: number,
  sy: number,
  sz: number
): void {
  const o = index * 16;
  if (o < 0 || o + 15 >= arr.length) return;
  arr[o] = cosZ * sx;
  arr[o + 1] = sinZ * sx;
  arr[o + 2] = 0;
  arr[o + 3] = 0;
  arr[o + 4] = -sinZ * sy;
  arr[o + 5] = cosZ * sy;
  arr[o + 6] = 0;
  arr[o + 7] = 0;
  arr[o + 8] = 0;
  arr[o + 9] = 0;
  arr[o + 10] = sz;
  arr[o + 11] = 0;
  arr[o + 12] = x;
  arr[o + 13] = y;
  arr[o + 14] = z;
  arr[o + 15] = 1;
}

/**
 * Computes the target camera FOV smoothly scaled by actual movement speed,
 * glide aerodynamics, tun/jelly state compression, and tactile FOV kicks.
 */
export function computeDynamicFovTarget(
  baseFov: number,
  moveSpeed: number,
  isTun: boolean,
  isJelly: boolean,
  isGliding: boolean,
  fovKick: number
): number {
  const safeBase = Number.isFinite(baseFov) ? baseFov : 42;
  const safeSpeed = Number.isFinite(moveSpeed) ? Math.max(0, moveSpeed) : 0;
  const safeKick = Number.isFinite(fovKick) ? fovKick : 0;

  let delta = 0;
  if (isTun) {
    delta = -3.2;
  } else if (isJelly) {
    delta = -1.8;
  } else {
    const speedT = Math.min(1, safeSpeed / 4.2);
    // Ease-out curve so delicate creeping opens gently and brisk sprints feel expansive
    delta = speedT * (2 - speedT) * 2.6 + (isGliding ? 2.4 : 0);
  }
  const raw = safeBase + delta + safeKick;
  return Math.max(28, Math.min(74, raw));
}

/**
 * Computes a terrain-safe camera Y with smooth upward slope damping and
 * predictive rise lookahead while preserving a hard anti-clip safety floor.
 */
export function computeCameraFloorClearanceY(
  currentY: number,
  groundY: number,
  prevGroundY: number,
  minClearance: number,
  dt: number
): number {
  const safeGround = Number.isFinite(groundY) ? groundY : 0;
  const safeClearance = Number.isFinite(minClearance) && minClearance > 0 ? minClearance : 0.65;
  const safeCurrent = Number.isFinite(currentY) ? currentY : safeGround + safeClearance;
  const safePrevGround = Number.isFinite(prevGroundY) ? prevGroundY : safeGround;
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0.016;

  const slopeRise = Math.max(0, safeGround - safePrevGround);
  const lookahead = Math.min(0.45, slopeRise * 1.4);
  const desiredMinY = safeGround + safeClearance + lookahead;
  const hardFloorY = safeGround + safeClearance * 0.55;

  if (safeCurrent >= desiredMinY) {
    return safeCurrent;
  }
  const damp = 1 - Math.exp(-12.0 * safeDt);
  const liftedY = safeCurrent + (desiredMinY - safeCurrent) * damp;
  return Math.max(hardFloorY, liftedY);
}


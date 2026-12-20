export interface TactileFxState {
  hitStopTimer: number;
  hitStopScale: number;
  trauma: number;
  shakeTime: number;
  shakeFrequency: number;
  fovKick: number;
}

export interface TactileFxSample {
  simScale: number;
  isHitStopped: boolean;
  shakePosX: number;
  shakePosY: number;
  shakePosZ: number;
  shakeRotX: number;
  shakeRotY: number;
  shakeRotZ: number;
  hasCameraShake: boolean;
  fovKick: number;
}

export function createTactileFxState(): TactileFxState {
  return {
    hitStopTimer: 0,
    hitStopScale: 1,
    trauma: 0,
    shakeTime: 0,
    shakeFrequency: 28,
    fovKick: 0,
  };
}

/**
 * Triggers a crisp 50–100 ms simulation slowdown (HitStop) for tactile action beats
 * while letting UI, camera shake, and controls keep running on real time.
 */
export function triggerHitStop(
  state: TactileFxState,
  durationSec = 0.068,
  timeScale = 0.08
): void {
  const safeDur = Number.isFinite(durationSec) ? durationSec : 0.068;
  const safeScale = Number.isFinite(timeScale) ? timeScale : 0.08;
  const clampedDur = Math.max(0.02, Math.min(0.14, safeDur));
  if (clampedDur > state.hitStopTimer) {
    state.hitStopTimer = clampedDur;
  }
  state.hitStopScale = Math.max(0.02, Math.min(0.5, safeScale));
}

/**
 * Adds a crisp radial FOV punch (negative narrows for impact focus, positive widens on burst/dash)
 * that smoothly damps back to zero independently of HitStop.
 */
export function triggerFovKick(state: TactileFxState, deltaDeg = -1.6): void {
  const safeDelta = Number.isFinite(deltaDeg) ? deltaDeg : 0;
  state.fovKick = Math.max(-4.5, Math.min(4.5, state.fovKick + safeDelta));
}

/**
 * Adds decaying trauma (0..1) to produce quadratic (trauma^2) camera position & rotational micro-shake.
 */
export function triggerCameraShake(
  state: TactileFxState,
  traumaAdd = 0.36,
  frequency = 28
): void {
  const safeAdd = Number.isFinite(traumaAdd) ? traumaAdd : 0;
  const safeFreq = Number.isFinite(frequency) ? frequency : 28;
  state.trauma = Math.min(1, Math.max(0, state.trauma + safeAdd));
  state.shakeFrequency = Math.max(10, Math.min(60, safeFreq));
}

export function createTactileFxSampleBuffer(): TactileFxSample {
  return {
    simScale: 1,
    isHitStopped: false,
    shakePosX: 0,
    shakePosY: 0,
    shakePosZ: 0,
    shakeRotX: 0,
    shakeRotY: 0,
    shakeRotZ: 0,
    hasCameraShake: false,
    fovKick: 0,
  };
}

/**
 * Advances HitStop, CameraShake & FOV Kick purely from clamped real `rawDt` and writes into an optional Zero-GC buffer.
 */
export function stepTactileFx(
  state: TactileFxState,
  rawDt: number,
  out?: TactileFxSample
): TactileFxSample {
  const safeDt = Number.isFinite(rawDt) ? rawDt : 0.016;
  const dt = Math.min(Math.max(safeDt, 0.001), 0.05);

  let simScale = 1.0;
  let isHitStopped = false;
  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - dt);
    if (state.hitStopTimer > 0) {
      // Soft 16ms ease-out release tail avoids a jarring single-frame acceleration spike
      const releaseBlend = state.hitStopTimer < 0.016 ? 1 - state.hitStopTimer / 0.016 : 0;
      simScale = state.hitStopScale + (1 - state.hitStopScale) * releaseBlend * 0.55;
      isHitStopped = true;
    } else {
      state.hitStopScale = 1.0;
    }
  }

  if (Math.abs(state.fovKick) > 0.01) {
    state.fovKick *= Math.exp(-9.5 * dt);
  } else {
    state.fovKick = 0;
  }

  let shakePosX = 0;
  let shakePosY = 0;
  let shakePosZ = 0;
  let shakeRotX = 0;
  let shakeRotY = 0;
  let shakeRotZ = 0;
  const hasCameraShake = state.trauma > 0.004;

  if (hasCameraShake) {
    state.shakeTime += dt * state.shakeFrequency;
    const sq = state.trauma * state.trauma;
    const t = state.shakeTime;
    shakePosX = (Math.sin(t * 1.13 + 0.4) * 0.8 + Math.sin(t * 2.41 + 1.2) * 0.2) * 0.16 * sq;
    shakePosY = (Math.cos(t * 1.47 + 1.1) * 0.8 + Math.cos(t * 2.83 + 0.3) * 0.2) * 0.14 * sq;
    shakePosZ = Math.sin(t * 0.91 + 2.3) * 0.11 * sq;
    shakeRotX = Math.cos(t * 1.31) * 0.016 * sq;
    shakeRotY = Math.sin(t * 1.19 + 0.7) * 0.016 * sq;
    shakeRotZ = (Math.sin(t * 1.63 + 1.9) * 0.82 + Math.cos(t * 3.17) * 0.18) * 0.024 * sq;
    state.trauma = Math.max(0, state.trauma - dt * 2.2);
  } else {
    state.trauma = 0;
  }

  const target = out ?? createTactileFxSampleBuffer();
  target.simScale = simScale;
  target.isHitStopped = isHitStopped;
  target.shakePosX = shakePosX;
  target.shakePosY = shakePosY;
  target.shakePosZ = shakePosZ;
  target.shakeRotX = shakeRotX;
  target.shakeRotY = shakeRotY;
  target.shakeRotZ = shakeRotZ;
  target.hasCameraShake = hasCameraShake;
  target.fovKick = state.fovKick;
  return target;
}

export interface SquashSpringState {
  value: number;
  velocity: number;
}

/**
 * Damped spring integrator for elastic landing squash & jump/bounce rebound.
 */
export function stepSquashSpring(
  spring: SquashSpringState,
  target: number,
  rawDt: number,
  stiffness = 220,
  damping = 17
): number {
  const safeDt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0.001, rawDt)) : 0.016;
  const safeTarget = Number.isFinite(target) ? target : 1.0;
  if (!Number.isFinite(spring.value)) spring.value = safeTarget;
  if (!Number.isFinite(spring.velocity)) spring.velocity = 0;

  // Two sub-steps guarantee unconditional numerical stability up to 50ms frame spikes
  const subDt = safeDt * 0.5;
  for (let s = 0; s < 2; s++) {
    const accel = (safeTarget - spring.value) * stiffness - spring.velocity * damping;
    spring.velocity += accel * subDt;
    spring.value += spring.velocity * subDt;
  }
  spring.value = Math.max(0.62, Math.min(1.42, spring.value));
  if (Math.abs(spring.value - safeTarget) < 1e-4 && Math.abs(spring.velocity) < 1e-4) {
    spring.value = safeTarget;
    spring.velocity = 0;
  }
  return spring.value;
}


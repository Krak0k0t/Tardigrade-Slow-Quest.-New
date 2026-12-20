import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { textureAssetCache } from './textureCache';
import {
  buildObjectiveChecklist,
  computeGuideMarker,
  computeTikhonFaceExpression,
  computeTikhonGaitAndPose,
  computeTurnBankAndHeadLook,
  computeWaypointTrailNode,
  countFarEdgeDiscoveries,
  createInitialSaveState,
  createTikhonFaceExpressionBuffer,
  createTikhonGaitPoseBuffer,
  getGuideStepAdvice,
  paginateDialogueText,
  paginateList,
  selectWaypointTarget,
} from './gameLogic';
import type { ChapterId } from './types';
import {
  createVerletCapeState,
  DEFAULT_CAPE_CONFIG,
  stepVerletCape,
} from './clothPhysics';
import { WORLD_PLAYABLE_LIMIT } from './biomes';
import { evaluateAchievements } from './achievements';
import { activePhotoChallenges, submitPhoto } from './photoChallenges';
import {
  clampFloatingWindowPosition,
  clampPanTarget,
  computeCameraFloorClearanceY,
  computeCameraRelativeMove,
  computeCursorSteerDirection,
  computeDynamicFovTarget,
  isShortClick,
  writeInstanceTRS,
  writeInstanceZRotTRS,
} from './cameraMath';
import {
  areEdgeArrowsEqual,
  areSampledPixelsBlank,
  areWorldPromptPositionsEqual,
  haveMinimapBlipsChanged,
  resolveRenderPipelinePolicy,
} from './renderPolicy';
import { DIARY_TEXTS, LORE_PLAQUES } from '../data/chaptersData';
import {
  createShuffledTrackOrder,
  MUSIC_TRACKS,
  pickRandomTrackIndex,
} from './musicCatalog';
import {
  createTactileFxSampleBuffer,
  createTactileFxState,
  stepSquashSpring,
  stepTactileFx,
  triggerCameraShake,
  triggerFovKick,
  triggerHitStop,
} from './tactileFx';

test('textureCache generates deterministic cache keys', () => {
  const k1 = textureAssetCache.buildKey('eyeIris', 128, '4e7588_0a1014');
  const k2 = textureAssetCache.buildKey('eyeIris', 128, '4e7588_0a1014');
  const k3 = textureAssetCache.buildKey('eyeIris', 256, '4e7588_0a1014');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});

test('textureCache handles empty/uninitialized KTX2 URL safely without throwing', async () => {
  const res = await textureAssetCache.loadOptionalKtx2Texture('');
  assert.equal(res, null);
});

test('Verlet cloth keeps collar pinned, streams backward faster when running vs idle, and never clips under dorsal armor', () => {
  const idleCape = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  const runCape = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  const initialPinY = runCape.pos[1];

  for (let i = 0; i < 30; i++) {
    stepVerletCape(idleCape, {
      dt: 0.016,
      time: i * 0.016,
      speed: 0,
      turnRate: 0,
      velY: 0,
      isGrounded: true,
      wetness: 0.4,
    });
    stepVerletCape(runCape, {
      dt: 0.016,
      time: i * 0.016,
      speed: 4.8,
      turnRate: 1.2,
      velY: 0,
      isGrounded: true,
      wetness: 0.4,
      windX: 0.3,
      windZ: -0.8,
    });
  }

  // Row 0 pin remains anchored
  assert.equal(runCape.pos[1], initialPinY);
  // Running streams tail farther backward (-Z) than standing idle
  const tailIdx = ((runCape.rows - 1) * runCape.cols + 2) * 3;
  assert.ok(runCape.pos[tailIdx + 2] < idleCape.pos[tailIdx + 2]);
  // All free nodes stay finite and clamped above dorsal armor floor (>= 0.16)
  for (let r = 1; r < runCape.rows; r++) {
    for (let c = 0; c < runCape.cols; c++) {
      const idx = (r * runCape.cols + c) * 3;
      assert.ok(Number.isFinite(runCape.pos[idx]));
      assert.ok(Number.isFinite(runCape.pos[idx + 1]));
      assert.ok(Number.isFinite(runCape.pos[idx + 2]));
      assert.ok(runCape.pos[idx + 1] >= 0.16);
    }
  }
});

test('Verlet cloth has tailored flared swallowtail hem and stays above dorsal carapace', () => {
  const cape = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  const collarRightX = cape.pos[(0 * cape.cols + (cape.cols - 1)) * 3];
  const hemRightX = cape.pos[((cape.rows - 1) * cape.cols + (cape.cols - 1)) * 3];
  const hemOuterZ = cape.pos[((cape.rows - 1) * cape.cols + 0) * 3 + 2];
  const hemCenterZ = cape.pos[((cape.rows - 1) * cape.cols + 2) * 3 + 2];
  assert.ok(hemRightX > collarRightX);
  assert.ok(hemCenterZ < hemOuterZ);
});

test('computeTikhonGaitAndPose computes dorsalTwist and wristRoll in walk/flourish and zeroes in tun', () => {
  const walkPose = computeTikhonGaitAndPose({
    time: 1.35,
    distanceTraveled: 4.2,
    speed: 4.4,
    turnRate: 2.1,
    isTun: false,
    actionGesture: 'flourish',
    actionProgress: 0.42,
  });
  assert.ok(walkPose.dorsalTwist.some((v) => Math.abs(v) > 0.01));
  assert.ok(walkPose.legFrames.some((lf) => Math.abs(lf.wristRoll) > 0.01));

  const tunPose = computeTikhonGaitAndPose({
    time: 1.35,
    distanceTraveled: 4.2,
    speed: 0,
    isTun: true,
  });
  assert.deepEqual(tunPose.dorsalTwist, [0, 0, 0, 0]);
  assert.ok(tunPose.legFrames.every((lf) => lf.wristRoll === 0));
});

test('Tactile HitStop pauses sim scale briefly and restores to 1.0 cleanly', () => {
  const fx = createTactileFxState();
  triggerHitStop(fx, 0.06, 0.08);
  const during = stepTactileFx(fx, 0.02);
  assert.equal(during.isHitStopped, true);
  assert.equal(during.simScale, 0.08);

  stepTactileFx(fx, 0.025);
  const after = stepTactileFx(fx, 0.03);
  assert.equal(after.isHitStopped, false);
  assert.equal(after.simScale, 1.0);
});

test('CameraShake produces non-zero damped offsets that decay smoothly to zero', () => {
  const fx = createTactileFxState();
  triggerCameraShake(fx, 0.5, 30);

  const s1 = stepTactileFx(fx, 0.016);
  assert.equal(s1.hasCameraShake, true);
  const mag1 = Math.hypot(s1.shakePosX, s1.shakePosY, s1.shakePosZ);
  assert.ok(mag1 > 0);

  for (let i = 0; i < 30; i++) {
    stepTactileFx(fx, 0.03);
  }
  const sEnd = stepTactileFx(fx, 0.03);
  assert.equal(sEnd.hasCameraShake, false);
  assert.equal(sEnd.shakePosX, 0);
  assert.equal(sEnd.shakeRotZ, 0);
});

test('Verlet cloth billows upward and flares wings cleanly when gliding', () => {
  const normalAir = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  const glideAir = createVerletCapeState(DEFAULT_CAPE_CONFIG);

  for (let i = 0; i < 24; i++) {
    stepVerletCape(normalAir, {
      dt: 0.016,
      time: i * 0.016,
      speed: 4.5,
      turnRate: 0,
      velY: -1.8,
      isGrounded: false,
      wetness: 0.25,
      glideWeight: 0,
    });
    stepVerletCape(glideAir, {
      dt: 0.016,
      time: i * 0.016,
      speed: 4.5,
      turnRate: 0,
      velY: -1.8,
      isGrounded: false,
      wetness: 0.25,
      glideWeight: 0.92,
    });
  }

  const tailCenterIdx = ((glideAir.rows - 1) * glideAir.cols + 2) * 3;
  assert.ok(glideAir.pos[tailCenterIdx + 1] > normalAir.pos[tailCenterIdx + 1]);
});

test('Zero-GC scratch buffer overloads produce outputs identical to fresh allocations', () => {
  const bankScratch = { bankRoll: 0, headYaw: 0, headPitch: 0 };
  const bankFresh = computeTurnBankAndHeadLook(1.8, 3.7);
  const bankReused = computeTurnBankAndHeadLook(1.8, 3.7, bankScratch);
  assert.strictEqual(bankReused, bankScratch);
  assert.deepEqual(bankReused, bankFresh);

  const gaitParams = {
    time: 4.25,
    distanceTraveled: 11.8,
    speed: 4.1,
    velY: 1.2,
    isGrounded: false,
    justLandedIntensity: 0.15,
    isTun: false,
    isSwimming: false,
    isJelly: false,
    turnRate: -1.4,
    nearInteractable: true,
    actionGesture: 'flourish' as const,
    actionProgress: 0.5,
    glideHolding: true,
    comboStep: 1,
  };
  const gaitScratch = createTikhonGaitPoseBuffer();
  const gaitFresh = computeTikhonGaitAndPose(gaitParams);
  const gaitReused = computeTikhonGaitAndPose(gaitParams, gaitScratch);
  assert.strictEqual(gaitReused, gaitScratch);
  assert.deepEqual(gaitReused, gaitFresh);

  const faceParams = {
    time: 7.5,
    speed: 2.3,
    turnRate: 0.9,
    isSpeaking: true,
    nearFood: false,
    nearInteractable: true,
    isLowMoisture: false,
    isGustWarning: false,
    isSwimming: false,
    isTun: false,
    actionGesture: 'spray' as const,
    actionProgress: 0.35,
  };
  const faceScratch = createTikhonFaceExpressionBuffer();
  const faceFresh = computeTikhonFaceExpression(faceParams);
  const faceReused = computeTikhonFaceExpression(faceParams, faceScratch);
  assert.strictEqual(faceReused, faceScratch);
  assert.deepEqual(faceReused, faceFresh);

  const save = createInitialSaveState();
  const interactables = [
    { id: 'bubble', kind: 'npc' as const, npcKind: 'bubble', x: 4, z: -3, collected: false },
    { id: 'ch1_c1', kind: 'puzzle' as const, puzzleTag: 'ch1_channel', x: -5, z: 2, collected: false },
  ];
  const wpScratch = { id: '', kind: 'npc' as const, x: 0, z: 0 };
  const wpFresh = selectWaypointTarget(save, interactables, { x: 0, z: -18 }, { x: 1, z: 1 });
  const wpReused = selectWaypointTarget(save, interactables, { x: 0, z: -18 }, { x: 1, z: 1 }, wpScratch);
  assert.strictEqual(wpReused, wpScratch);
  assert.deepEqual(wpReused, wpFresh);

  const nodeScratch = { x: 0, z: 0, lift: 0, scale: 0 };
  const nodeFresh = computeWaypointTrailNode(1, 2, 10, -8, 3, 8, 5.5);
  const nodeReused = computeWaypointTrailNode(1, 2, 10, -8, 3, 8, 5.5, nodeScratch);
  assert.strictEqual(nodeReused, nodeScratch);
  assert.deepEqual(nodeReused, nodeFresh);

  const guideScratch = { visible: false, x: 0, y: 0, z: 0, scale: 0, opacity: 0 };
  const guideFresh = computeGuideMarker({ x: 4, z: -3 }, 0.35, 5.5, 6.2);
  const guideReused = computeGuideMarker({ x: 4, z: -3 }, 0.35, 5.5, 6.2, guideScratch);
  assert.strictEqual(guideReused, guideScratch);
  assert.deepEqual(guideReused, guideFresh);
});

test('textureCache getOrCreateBundle caches procedural PBR bundles and loadOptionalKtx2Bundle handles empty manifests safely', async () => {
  let factoryCalls = 0;
  const albedo = new THREE.CanvasTexture();
  const normal = new THREE.CanvasTexture();
  const first = textureAssetCache.getOrCreateBundle('unit_test_bundle', 64, () => {
    factoryCalls++;
    return { albedo, normal };
  });
  const second = textureAssetCache.getOrCreateBundle('unit_test_bundle', 64, () => {
    factoryCalls++;
    return { albedo: new THREE.CanvasTexture(), normal: new THREE.CanvasTexture() };
  });
  assert.equal(factoryCalls, 1);
  assert.strictEqual(first.albedo, second.albedo);
  assert.strictEqual(first.normal, second.normal);

  const emptyKtx2 = await textureAssetCache.loadOptionalKtx2Bundle({});
  assert.deepEqual(emptyKtx2, {});
});

test('tactileFx fovKick impulses apply immediately and decay cleanly back to 0 even during hitStop', () => {
  const fx = createTactileFxState();
  triggerHitStop(fx, 0.06, 0.1);
  triggerFovKick(fx, -2.5);

  const sample1 = stepTactileFx(fx, 0.016);
  assert.equal(sample1.isHitStopped, true);
  assert.ok(sample1.fovKick < -1.5 && sample1.fovKick >= -2.5);

  for (let i = 0; i < 45; i++) {
    stepTactileFx(fx, 0.03);
  }
  const settled = stepTactileFx(fx, 0.03);
  assert.equal(settled.fovKick, 0);
});

test('Verlet 7x9 cape supports swimWeight aquatic undulation with zero clipping and world horizon >= 100m', () => {
  assert.equal(DEFAULT_CAPE_CONFIG.cols, 7);
  assert.equal(DEFAULT_CAPE_CONFIG.rows, 9);
  assert.ok(WORLD_PLAYABLE_LIMIT >= 100);

  const dryCape = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  const swimCape = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  assert.equal(swimCape.pos.length, 7 * 9 * 3);

  for (let i = 0; i < 30; i++) {
    stepVerletCape(dryCape, {
      dt: 0.016,
      time: i * 0.016,
      speed: 1.5,
      turnRate: 0,
      velY: 0,
      isGrounded: true,
      wetness: 0.2,
      swimWeight: 0,
    });
    stepVerletCape(swimCape, {
      dt: 0.016,
      time: i * 0.016,
      speed: 1.5,
      turnRate: 0,
      velY: 0,
      isGrounded: true,
      wetness: 0.95,
      swimWeight: 1.0,
    });
  }

  let maxDiff = 0;
  for (let r = 1; r < swimCape.rows; r++) {
    for (let c = 0; c < swimCape.cols; c++) {
      const idx = (r * swimCape.cols + c) * 3;
      assert.ok(Number.isFinite(swimCape.pos[idx + 1]));
      assert.ok(swimCape.pos[idx + 1] >= 0.16);
      maxDiff = Math.max(maxDiff, Math.abs(swimCape.pos[idx + 1] - dryCape.pos[idx + 1]));
    }
  }
  assert.ok(maxDiff > 0.015);
});

test('expanded outer territory keeps horizon >= 120m with 14 bilingual Far-Edge Chronicles & ach_far_edge achievement', () => {
  assert.ok(WORLD_PLAYABLE_LIMIT >= 120);

  const edgePlaques = LORE_PLAQUES.filter((lp) => lp.id.endsWith('_edge'));
  assert.equal(edgePlaques.length, 14);

  for (let ch = 1; ch <= 14; ch++) {
    const plaque = edgePlaques.find((lp) => lp.chapter === ch);
    assert.ok(plaque, `Missing outer edge plaque for chapter ${ch}`);
    const radius = Math.hypot(plaque.x, plaque.z);
    assert.ok(radius >= 75 && radius < WORLD_PLAYABLE_LIMIT - 10);
    const diary = DIARY_TEXTS[plaque.diaryKey];
    assert.ok(diary);
    assert.ok(diary.title.en.length > 0 && diary.title.ru.length > 0);
    assert.ok(diary.text.en.length > 0 && diary.text.ru.length > 0);
  }

  const baseSave = createInitialSaveState();
  const oneEdge = evaluateAchievements({
    ...baseSave,
    completedInteractableIds: ['lore_ch1_edge'],
  });
  assert.equal(oneEdge.nextState.achievementIds.includes('ach_far_edge'), false);

  const twoEdges = evaluateAchievements({
    ...baseSave,
    completedInteractableIds: ['lore_ch1_edge', 'lore_ch4_edge'],
  });
  assert.equal(twoEdges.nextState.achievementIds.includes('ach_far_edge'), true);
});

test('textureAssetCache.clearRuntimeCaches disposes and resets cache entry count to 0', () => {
  textureAssetCache.getOrCreateBundle('cleanup_probe', 32, () => ({
    albedo: new THREE.CanvasTexture(),
  }));
  assert.ok(textureAssetCache.getCacheEntryCount() >= 1);
  textureAssetCache.clearRuntimeCaches();
  assert.equal(textureAssetCache.getCacheEntryCount(), 0);
});

test('Zero-GC createTactileFxSampleBuffer matches allocated stepTactileFx and guards non-finite inputs', () => {
  const fxA = createTactileFxState();
  const fxB = createTactileFxState();
  triggerHitStop(fxA, 0.05, 0.1);
  triggerHitStop(fxB, 0.05, 0.1);
  triggerCameraShake(fxA, 0.4, 24);
  triggerCameraShake(fxB, 0.4, 24);
  triggerFovKick(fxA, 3.0);
  triggerFovKick(fxB, 3.0);

  const scratch = createTactileFxSampleBuffer();
  for (let i = 0; i < 6; i++) {
    const fresh = stepTactileFx(fxA, 0.018);
    const reused = stepTactileFx(fxB, 0.018, scratch);
    assert.strictEqual(reused, scratch);
    assert.deepEqual(reused, fresh);
  }

  // Non-finite trigger arguments must never poison FX sample fields
  triggerCameraShake(fxB, Number.NaN, Number.POSITIVE_INFINITY);
  triggerFovKick(fxB, Number.NaN);
  triggerHitStop(fxB, Number.NaN, Number.NaN);
  const safe = stepTactileFx(fxB, Number.NaN, scratch);
  assert.ok(Number.isFinite(safe.simScale));
  assert.ok(Number.isFinite(safe.shakePosX) && Number.isFinite(safe.fovKick));
});

test('countFarEdgeDiscoveries counts unique far-edge plaques and gait/face handle swim & NaN inputs', () => {
  const s = createInitialSaveState();
  assert.equal(countFarEdgeDiscoveries(s), 0);

  const sWithEdges = {
    ...s,
    completedInteractableIds: [
      'lore_ch1_edge',
      'lore_ch1_edge',
      'lore_ch3_edge',
      'lore_ch1_moss',
      'lore_ch6_edge',
    ],
  };
  assert.equal(countFarEdgeDiscoveries(sWithEdges), 3);

  const dryFace = computeTikhonFaceExpression({
    time: 1.5,
    speed: 2.0,
    isTun: false,
    isSwimming: false,
  });
  const swimFace = computeTikhonFaceExpression({
    time: 1.5,
    speed: 2.0,
    isTun: false,
    isSwimming: true,
  });
  assert.ok(
    swimFace.blinkScale <= 0.87 && swimFace.blinkScale < dryFace.blinkScale,
    'swimming should apply protective nictitating squint'
  );

  const nanGait = computeTikhonGaitAndPose({
    time: Number.NaN,
    distanceTraveled: Number.NaN,
    speed: Number.NaN,
    velY: Number.NaN,
    turnRate: Number.NaN,
    isTun: false,
  });
  assert.ok(Number.isFinite(nanGait.bodyPitch) && Number.isFinite(nanGait.bodyRoll));
  assert.ok(nanGait.legFrames.every((lf) => Number.isFinite(lf.hipSwing) && Number.isFinite(lf.kneeBend)));
});

test('Zero-GC cameraMath scratch overloads match allocations and withstand NaN inputs', () => {
  const moveBuf = { worldX: 0, worldZ: 0 };
  const freshMove = computeCameraRelativeMove(0.6, -0.8, 0.3, -0.95);
  const reusedMove = computeCameraRelativeMove(0.6, -0.8, 0.3, -0.95, moveBuf);
  assert.strictEqual(reusedMove, moveBuf);
  assert.deepEqual(reusedMove, freshMove);

  const freshSteer = computeCursorSteerDirection(null, null, 0.4, -0.3, 0, -1);
  const reusedSteer = computeCursorSteerDirection(null, null, 0.4, -0.3, 0, -1, moveBuf);
  assert.strictEqual(reusedSteer, moveBuf);
  assert.deepEqual(reusedSteer, freshSteer);

  const panBuf = { x: 0, y: 0, z: 0 };
  const freshPan = clampPanTarget(25, -4, 12, 1, 2, 3, 10, 0.5);
  const reusedPan = clampPanTarget(25, -4, 12, 1, 2, 3, 10, 0.5, panBuf);
  assert.strictEqual(reusedPan, panBuf);
  assert.deepEqual(reusedPan, freshPan);

  const nanMove = computeCameraRelativeMove(Number.NaN, Number.NaN, Number.NaN, Number.NaN, moveBuf);
  const nanPan = clampPanTarget(Number.NaN, Number.NaN, Number.NaN, 0, 1, 0, Number.NaN, Number.NaN, panBuf);
  const nanWin = clampFloatingWindowPosition(Number.NaN, Number.NaN, Number.NaN, Number.NaN, 800, 600);
  assert.ok(Number.isFinite(nanMove.worldX) && Number.isFinite(nanMove.worldZ));
  assert.ok(Number.isFinite(nanPan.x) && Number.isFinite(nanPan.y) && Number.isFinite(nanPan.z));
  assert.ok(Number.isFinite(nanWin.x) && Number.isFinite(nanWin.y));
});

test('writeInstanceTRS and writeInstanceZRotTRS match THREE.Matrix4.compose and guard out-of-bounds', () => {
  const buf = new Float32Array(32);
  const expected = new THREE.Matrix4();
  const pos = new THREE.Vector3(3.5, -1.25, 8.75);
  const scale = new THREE.Vector3(0.85, 1.35, 0.92);
  const quat = new THREE.Quaternion();

  writeInstanceTRS(buf, 0, pos.x, pos.y, pos.z, scale.x, scale.y, scale.z);
  expected.compose(pos, quat, scale);
  for (let k = 0; k < 16; k++) {
    assert.ok(Math.abs(buf[k] - expected.elements[k]) < 1e-5, `TRS mismatch at ${k}`);
  }

  const rz = Math.PI * 0.44;
  quat.setFromEuler(new THREE.Euler(0, 0, rz));
  writeInstanceZRotTRS(buf, 1, -2.2, 4.1, 1.5, Math.cos(rz), Math.sin(rz), scale.x, scale.y, scale.z);
  expected.compose(new THREE.Vector3(-2.2, 4.1, 1.5), quat, scale);
  for (let k = 0; k < 16; k++) {
    assert.ok(Math.abs(buf[16 + k] - expected.elements[k]) < 1e-5, `ZRotTRS mismatch at ${k}`);
  }

  // Out-of-bounds indices must safely no-op without mutating or throwing
  writeInstanceTRS(buf, -1, 9, 9, 9, 1, 1, 1);
  writeInstanceZRotTRS(buf, 2, 9, 9, 9, 1, 0, 1, 1, 1);
  assert.ok(Math.abs(buf[12] - 3.5) < 1e-5);
});

test('HUD diff equality helpers detect changed blips/prompts/arrows and stay true on equal clones', () => {
  assert.equal(
    haveMinimapBlipsChanged(
      [{ dx: 0.25, dz: -0.4, kind: 'droplet' }],
      [{ dx: 0.25, dz: -0.4, kind: 'droplet' }]
    ),
    false
  );
  assert.equal(
    haveMinimapBlipsChanged(
      [{ dx: 0.25, dz: -0.4, kind: 'droplet' }],
      [{ dx: 0.26, dz: -0.4, kind: 'droplet' }]
    ),
    true
  );
  assert.equal(
    areWorldPromptPositionsEqual({ x: 100, y: 200, visible: true }, { x: 100, y: 200, visible: true }),
    true
  );
  assert.equal(areWorldPromptPositionsEqual({ x: 100, y: 200, visible: true }, null), false);
  assert.equal(areEdgeArrowsEqual(null, undefined), true);
  assert.equal(
    areEdgeArrowsEqual(
      { visible: true, x: 0.5, y: -0.2, angleRad: 1.1 },
      { visible: true, x: 0.5, y: -0.2, angleRad: 1.15 }
    ),
    false
  );
});

test('evaluateAchievements fast path preserves identity when idle and photoChallenges prevent duplicate scoring', () => {
  const base = createInitialSaveState();
  const idle = evaluateAchievements(base);
  assert.strictEqual(idle.nextState, base);
  assert.equal(idle.newIds.length, 0);

  const cards = activePhotoChallenges(1);
  assert.equal(cards.length, 3);

  const matchingMeta = {
    subjectKind: 'droplet' as const,
    subjectShare: 0.4,
    chapter: 2 as const,
    isTun: true,
    eraActive: true,
    weather: 'rain' as const,
  };
  const firstShot = submitPhoto(base, 1, matchingMeta);
  assert.ok(firstShot.completedId !== null);
  assert.equal(firstShot.nextState.dustCount, base.dustCount + 1);
  assert.equal(firstShot.nextState.puzzles.photoCardsDone, 1);

  const repeatDay1 = submitPhoto(firstShot.nextState, 1, matchingMeta);
  if (repeatDay1.completedId !== null) {
    assert.notEqual(repeatDay1.completedId, firstShot.completedId);
  }
});

test('HUD pagination and floating window clamping handle empty, overflow, and negative bounds', () => {
  assert.deepEqual(paginateDialogueText('   '), ['']);
  const pages = paginateDialogueText(
    'One calm sentence. Second somewhat longer sentence that exceeds narrow mobile width! End.',
    42
  );
  assert.ok(pages.length >= 2);
  assert.ok(pages.every((p) => p.length > 0));

  const sliceClamped = paginateList([1, 2, 3, 4, 5, 6], 4, 99);
  assert.equal(sliceClamped.page, 1);
  assert.equal(sliceClamped.totalPages, 2);
  assert.deepEqual(sliceClamped.items, [5, 6]);
  assert.equal(sliceClamped.hasPrev, true);
  assert.equal(sliceClamped.hasNext, false);

  const clampedWin = clampFloatingWindowPosition(-50, 950, 320, 200, 800, 600, 8);
  assert.equal(clampedWin.x, 8);
  assert.equal(clampedWin.y, 392);
});

test('Randomized music helpers generate complete non-repeating permutations and avoid consecutive repeats', () => {
  const n = MUSIC_TRACKS.length;
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const order = createShuffledTrackOrder(n, rng, 0);
  assert.equal(order.length, n);
  assert.notEqual(order[0], 0);
  assert.deepEqual([...order].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6]);

  for (let exclude = 0; exclude < n; exclude++) {
    const picked = pickRandomTrackIndex(n, exclude, () => exclude / n);
    assert.notEqual(picked, exclude);
    assert.ok(picked >= 0 && picked < n);
  }
  assert.equal(pickRandomTrackIndex(1, 0, () => 0.9), 0);
  assert.deepEqual(createShuffledTrackOrder(0), []);
});

test('resolveRenderPipelinePolicy and areSampledPixelsBlank enforce tier budgets and blank readback guards', () => {
  const sw = resolveRenderPipelinePolicy({
    isSoftwareGl: true,
    isMobileDevice: false,
    supportsHalfFloat: true,
    supportsVertexTextures: true,
    composerFailed: false,
    graphics: 'cinematic',
  });
  assert.equal(sw.useComposer, false);
  assert.equal(sw.useShadows, false);
  assert.equal(sw.pixelRatioCap, 1);
  assert.equal(sw.textureScale, 0.5);

  const mobile = resolveRenderPipelinePolicy({
    isSoftwareGl: false,
    isMobileDevice: true,
    supportsHalfFloat: true,
    supportsVertexTextures: true,
    composerFailed: false,
    graphics: 'high',
  });
  assert.equal(mobile.useComposer, false);
  assert.equal(mobile.pixelRatioCap, 1.5);
  assert.equal(mobile.antialias, false);

  const deskCinematic = resolveRenderPipelinePolicy({
    isSoftwareGl: false,
    isMobileDevice: false,
    supportsHalfFloat: true,
    supportsVertexTextures: true,
    composerFailed: false,
    graphics: 'cinematic',
  });
  assert.equal(deskCinematic.useComposer, true);
  assert.equal(deskCinematic.useShadows, true);
  assert.equal(deskCinematic.shadowMapSize, 2048);
  assert.equal(deskCinematic.pixelRatioCap, 2);

  assert.equal(areSampledPixelsBlank([]), true);
  assert.equal(areSampledPixelsBlank([[0, 0, 0, 0], [2, 1, 2, 255]]), true);
  assert.equal(areSampledPixelsBlank([[0, 0, 0, 0], [18, 22, 28, 255]]), false);
});

test('isShortClick and computeCameraRelativeMove handle squared diagonal bounds and NaN inputs safely', () => {
  assert.equal(isShortClick(100, 100, 104, 104, 180, false, 6, 360), true); // dist^2 = 32 <= 36
  assert.equal(isShortClick(100, 100, 105, 104, 180, false, 6, 360), false); // dist^2 = 41 > 36
  assert.equal(isShortClick(100, 100, 100, 100, 120, true), false);
  assert.equal(isShortClick(100, 100, 100, 100, 420, false), false);

  const fallbackMove = computeCameraRelativeMove(Number.NaN, -1, 0, 0);
  assert.equal(fallbackMove.worldX, 0);
  assert.equal(fallbackMove.worldZ, -1);
});

test('Verlet cape creation invariants and stepVerletCape remain finite under NaN wind/force inputs', () => {
  const cape = createVerletCapeState();
  assert.ok(cape.restDx > 0 && cape.restDz > 0 && cape.restDiag > cape.restDx);

  for (let i = 0; i < 6; i++) {
    stepVerletCape(cape, {
      dt: Number.NaN,
      time: Number.NaN,
      speed: Number.NaN,
      turnRate: Number.POSITIVE_INFINITY,
      velY: Number.NaN,
      isGrounded: false,
      wetness: Number.NaN,
      windX: Number.NaN,
      windZ: Number.NaN,
      glideWeight: Number.NaN,
      swimWeight: Number.NaN,
      flourishWeight: Number.NaN,
      sprayWeight: Number.NaN,
    });
  }

  for (let i = 0; i < cape.pos.length; i++) {
    assert.ok(Number.isFinite(cape.pos[i]), `cape.pos[${i}] must remain finite`);
  }
});

test('computeCursorSteerDirection handles finite hit vectors and zero-length fallback cleanly', () => {
  const out = { worldX: 0, worldZ: 0 };
  const hitDir = computeCursorSteerDirection(3, 4, 0, 0, 0, -1, out);
  assert.strictEqual(hitDir, out);
  assert.ok(Math.abs(hitDir.worldX - 0.6) < 1e-6);
  assert.ok(Math.abs(hitDir.worldZ - 0.8) < 1e-6);

  const zeroDir = computeCursorSteerDirection(null, null, 0, 0, 0, -1, out);
  assert.strictEqual(zeroDir, out);
  assert.equal(zeroDir.worldX, 0);
  assert.equal(zeroDir.worldZ, 0);
});

test('Pass 2 biomechanics: comHeave, pelvisPitchLag, headRoll counter-bank, S-curve dorsalSway, and 7-leg limp compensation', () => {
  const turnRun = computeTikhonGaitAndPose({
    time: 2.3,
    distanceTraveled: 4.1,
    speed: 4.5,
    turnRate: 2.8,
    isGrounded: true,
    isTun: false,
    legsCount: 8,
  });
  assert.ok(Number.isFinite(turnRun.comHeave) && Math.abs(turnRun.comHeave) > 0.005);
  assert.ok(Number.isFinite(turnRun.pelvisPitchLag) && Math.abs(turnRun.pelvisPitchLag) > 0.005);
  assert.ok(
    turnRun.bodyRoll * turnRun.headRoll < 0,
    'headRoll should counter-bank against bodyRoll for horizon stabilization'
  );
  assert.ok(turnRun.dorsalSway.some((v) => Math.abs(v) > 0.005));

  const sevenLeg = computeTikhonGaitAndPose({
    time: 2.3,
    distanceTraveled: 4.1,
    speed: 4.5,
    turnRate: 0,
    isGrounded: true,
    isTun: false,
    legsCount: 7,
  });
  const eightLeg = computeTikhonGaitAndPose({
    time: 2.3,
    distanceTraveled: 4.1,
    speed: 4.5,
    turnRate: 0,
    isGrounded: true,
    isTun: false,
    legsCount: 8,
  });
  assert.ok(sevenLeg.bodyRoll < eightLeg.bodyRoll, 'missing 3rd left leg biases lateral weight transfer');
  assert.ok(
    Math.abs(sevenLeg.legFrames[0].hipSwing) > Math.abs(eightLeg.legFrames[0].hipSwing),
    'neighboring foreleg compensates stride when 3rd leg is missing'
  );
});

test('Pass 3 tactile spring & food reaching: stepSquashSpring rebounds elastically and nearFood extends foreclaws', () => {
  const spring = { value: 0.78, velocity: -3.2 };
  let maxRebound = spring.value;
  for (let i = 0; i < 45; i++) {
    const val = stepSquashSpring(spring, 1.0, 0.016, 220, 17);
    if (val > maxRebound) maxRebound = val;
  }
  assert.ok(maxRebound > 1.01, 'elastic landing squash should rebound past 1.0 before settling');
  assert.ok(Math.abs(spring.value - 1.0) < 0.04, 'spring should settle cleanly toward 1.0');

  const approachFood = computeTikhonGaitAndPose({
    time: 0.35,
    distanceTraveled: 0.5,
    speed: 0.65,
    isGrounded: true,
    isTun: false,
    nearFood: true,
  });
  const idleNoFood = computeTikhonGaitAndPose({
    time: 0.35,
    distanceTraveled: 0.5,
    speed: 0.65,
    isGrounded: true,
    isTun: false,
    nearFood: false,
  });
  assert.ok(Math.abs(approachFood.legFrames[0].foreProbe) > Math.abs(idleNoFood.legFrames[0].foreProbe));
});

test('Pass 4 texture caching & Verlet cape wetness: getOrCreateCanvasTexture memoizes textures and soaked cape hangs heavier', () => {
  textureAssetCache.clearRuntimeCaches();
  const prevDoc = (globalThis as { document?: unknown }).document;
  const fakeCtx = {
    fillStyle: '',
    scale: () => {},
    fillRect: () => {},
    drawImage: () => {},
  };
  (globalThis as { document?: unknown }).document = {
    createElement: () => ({
      width: 64,
      height: 64,
      getContext: () => fakeCtx,
    }),
  };
  try {
    let calls = 0;
    const producer = (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, size: number) => {
      calls += 1;
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, 0, size, size);
    };
    const texA = textureAssetCache.getOrCreateCanvasTexture('testLeaf', 64, 1, 2, producer, { srgb: true });
    const texB = textureAssetCache.getOrCreateCanvasTexture('testLeaf', 64, 1, 2, producer, { srgb: true });
    assert.strictEqual(texA, texB, 'identical texture parameters should reuse cached CanvasTexture');
    assert.equal(calls, 1, 'producer should only execute once');
    textureAssetCache.clearRuntimeCaches();
    assert.equal(textureAssetCache.getCacheEntryCount(), 0);
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  }

  const dryCape = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  const soakedCape = createVerletCapeState(DEFAULT_CAPE_CONFIG);
  for (let i = 0; i < 36; i++) {
    stepVerletCape(dryCape, {
      dt: 0.016,
      time: i * 0.016,
      speed: 2.0,
      turnRate: 1.5,
      velY: 0,
      isGrounded: true,
      wetness: 0.05,
      windX: 2.2,
      windZ: -1.4,
    });
    stepVerletCape(soakedCape, {
      dt: 0.016,
      time: i * 0.016,
      speed: 2.0,
      turnRate: 1.5,
      velY: 0,
      isGrounded: true,
      wetness: 0.98,
      windX: 2.2,
      windZ: -1.4,
    });
  }
  const hemCenterIdx = ((dryCape.rows - 1) * dryCape.cols + 3) * 3;
  assert.ok(
    soakedCape.pos[hemCenterIdx + 1] < dryCape.pos[hemCenterIdx + 1],
    'soaked moss-silk cape should hang lower under water weight than dry cape'
  );
});

test('Pass 9 aquatic & glide aerodynamics: swim dorsal wave grows caudally and glide banks asymmetrically', () => {
  const swimPose = computeTikhonGaitAndPose({
    time: 1.25,
    distanceTraveled: 4.0,
    speed: 3.1,
    isGrounded: true,
    isTun: false,
    isSwimming: true,
  });
  assert.ok(swimPose.swimWeight > 0.9);
  assert.ok(
    Math.max(Math.abs(swimPose.dorsalTwist[2]), Math.abs(swimPose.dorsalTwist[3])) > 0.04,
    'swimming should induce active caudal dorsal twist wave'
  );

  const bankGlide = computeTikhonGaitAndPose({
    time: 2.0,
    distanceTraveled: 6.0,
    speed: 3.5,
    velY: -1.6,
    isGrounded: false,
    glideHolding: true,
    turnRate: 2.8,
    isTun: false,
  });
  assert.ok(bankGlide.glideWeight >= 0.76);
  assert.notEqual(
    bankGlide.legFrames[0].femurLift,
    bankGlide.legFrames[1].femurLift,
    'banking while gliding should apply asymmetric left/right aileron trim on forelimbs'
  );
});

test('Pass 11 quest reactivity: every step across all 14 chapters resolves dedicated bilingual Guide Mode advice', () => {
  for (let ch = 1; ch <= 14; ch++) {
    const state = createInitialSaveState();
    state.chapter = ch as ChapterId;
    const items = buildObjectiveChecklist(state);
    assert.ok(items.length >= 2, `chapter ${ch} should expose checklist objectives`);
    for (let i = 0; i < items.length; i++) {
      const ru = getGuideStepAdvice(state.chapter, items[i].id, true);
      const en = getGuideStepAdvice(state.chapter, items[i].id, false);
      assert.ok(ru.whatToDo.length > 5 && ru.whereToGo.length > 5);
      assert.ok(en.whatToDo.length > 5 && en.whereToGo.length > 5);
      assert.ok(!ru.whereToGo.startsWith('Следуй за светящейся тропой'), `chapter ${ch} step ${items[i].id} fell back to generic RU advice`);
      assert.ok(!en.whereToGo.startsWith('Follow the glowing droplet'), `chapter ${ch} step ${items[i].id} fell back to generic EN advice`);
    }
  }
});

test('Pass 16 camera kinematics: dynamic FOV scales smoothly with speed/glide and floor clearance damps with lookahead', () => {
  const idleFov = computeDynamicFovTarget(42, 0, false, false, false, 0);
  const walkFov = computeDynamicFovTarget(42, 1.8, false, false, false, 0);
  const sprintFov = computeDynamicFovTarget(42, 4.5, false, false, false, 0);
  const glideFov = computeDynamicFovTarget(42, 4.5, false, false, true, 0);
  const tunFov = computeDynamicFovTarget(42, 4.5, true, false, true, 0);
  const jellyFov = computeDynamicFovTarget(42, 4.5, false, true, false, 0);

  assert.equal(idleFov, 42);
  assert.ok(walkFov > idleFov && sprintFov > walkFov, 'FOV should expand smoothly with velocity');
  assert.ok(glideFov > sprintFov, 'gliding should add aerodynamic FOV opening');
  assert.ok(tunFov < idleFov && jellyFov < idleFov && tunFov < jellyFov, 'tun and jelly states should tighten focus');
  assert.equal(computeDynamicFovTarget(42, Number.NaN, false, false, false, 99), 74);

  // Soft floor clearance should lift smoothly above rising terrain without clipping underground
  const above = computeCameraFloorClearanceY(5.0, 1.0, 1.0, 0.68, 0.016);
  assert.equal(above, 5.0, 'camera already well above terrain should stay untouched');

  const gentleLift = computeCameraFloorClearanceY(1.45, 1.0, 1.0, 0.68, 0.016);
  assert.ok(gentleLift > 1.45 && gentleLift < 1.68, 'camera should damp smoothly upward to clearance');

  const crestLift = computeCameraFloorClearanceY(1.45, 1.0, 0.7, 0.68, 0.016);
  assert.ok(crestLift > gentleLift, 'rising terrain slope should apply predictive upward lookahead');

  const deepClip = computeCameraFloorClearanceY(-3.0, 2.0, 2.0, 0.68, 0.016);
  assert.ok(deepClip >= 2.0 + 0.68 * 0.55 - 1e-6, 'hard floor must prevent underground camera clipping');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToNextChapter,
  applyBadDayRecovery,
  applyLegCalmBuff,
  collectMicroRelic,
  computeBiomeWetnessFactor,
  computeDialogueDismissRadius,
  computeModifiers,
  computeSeededSpotOffset,
  createInitialSaveState,
  evaluateDewPadBounce,
  evaluateFridgeLampCycle,
  evaluateMicroClimate,
  evaluateThermalUpdraft,
  getChapterProgressRatio,
  getWittyDefaultObjectName,
  hydrateSaveState,
  isAquaticZone,
  isChapterExitReady,
  isFrostColdExposure,
  isInteractableDone,
  paginateDialogueText,
  paginateList,
  purchasePattern,
  purchaseStickyFeet,
  collectMorningDew,
  computeDenCozinessScore,
  computeTikhonFaceExpression,
  computeTikhonGaitAndPose,
  computeWaypointTrailNode,
  denCozinessLevel,
  evaluateChaoticEraCycle,
  evaluateThreeDropLayout,
  evaluateWeatherFront,
  recordChaoticEraSurvived,
  recordInteractableDone,
  recordWeatherFrontSeen,
  resolveBaronGustOutcome,
  resolveInterludeId,
  resolveNextInputMode,
  scheduleDenVisitor,
  selectAmbientWhisper,
  selectWaypointTarget,
  shouldAutoCloseDialogue,
  stepResources,
  SUSYA_SILL_POS,
  updateQuietHour,
  buildObjectiveChecklist,
  computeGuideMarker,
  computeEdgeArrow,
  formatRelativeDirection,
  getGuideStepAdvice,
} from './gameLogic';
import { ACHIEVEMENTS, evaluateAchievements } from './achievements';
import { advanceDialogue, resolveSusyaDialogueEntry, SUSYA_DIALOGUE } from './dialogue';
import { activePhotoChallenges, PHOTO_CHALLENGES, submitPhoto } from './photoChallenges';
import { CHAPTER_INTERLUDES, DIARY_TEXTS, LORE_PLAQUES } from '../data/chaptersData';
import { DEFAULT_KEY_BINDINGS, rebindAction } from './inputConfig';
import {
  clampFloatingWindowPosition,
  clampPanTarget,
  classifyDeviceType,
  computeCameraRelativeMove,
  computeCursorSteerDirection,
  computeRadialSlotPosition,
  getResponsiveCameraConfig,
  getViewportLayoutMode,
  isPrimaryTouchCapabilities,
  isShortClick,
  shouldUseDualMouseSteer,
  shouldUseMobileHud,
} from './cameraMath';
import { areSampledPixelsBlank, resolveRenderPipelinePolicy } from './renderPolicy';
import {
  clampTrackIndex,
  getNextTrackIndex,
  getPrevTrackIndex,
  getTrackDisplayTitle,
  getTrackMoodLabel,
  MUSIC_TRACKS,
} from './musicCatalog';

test('initial state starts at chapter 1, day 412, 8 legs', () => {
  const s = createInitialSaveState();
  assert.equal(s.chapter, 1);
  assert.equal(s.dayCount, 412);
  assert.equal(s.legsCount, 8);
  assert.equal(s.diary.length, 1);
});

test('Tun barrel stops moisture drain completely', () => {
  const mods = computeModifiers({
    difficulty: 'standard',
    character: 'tikhon',
    isTun: true,
    isJelly: false,
    legsCount: 8,
    stickyFeetUpgrade: false,
    chapter: 5,
  });
  assert.equal(mods.moistureDrainRate, 0);
  const res = stepResources(40, 50, 10, mods, false);
  assert.equal(res.moisture, 40);
  assert.equal(res.triggeredBadDay, false);
});

test('Bubble NG+ moves faster but drains double moisture', () => {
  const tikhonMods = computeModifiers({
    difficulty: 'standard',
    character: 'tikhon',
    isTun: false,
    isJelly: false,
    legsCount: 8,
    stickyFeetUpgrade: false,
    chapter: 1,
  });
  const bubbleMods = computeModifiers({
    difficulty: 'standard',
    character: 'bubble',
    isTun: false,
    isJelly: false,
    legsCount: 8,
    stickyFeetUpgrade: false,
    chapter: 1,
  });
  assert.ok(bubbleMods.speedMultiplier > tikhonMods.speedMultiplier);
  assert.equal(bubbleMods.moistureDrainRate, tikhonMods.moistureDrainRate * 2);
});

test('0 moisture triggers Bad Day recovery instead of Game Over', () => {
  const s = createInitialSaveState();
  const mods = computeModifiers({
    difficulty: 'standard',
    character: 'tikhon',
    isTun: false,
    isJelly: false,
    legsCount: 8,
    stickyFeetUpgrade: false,
    chapter: 1,
  });
  const step = stepResources(1, 50, 5, mods, false);
  assert.equal(step.triggeredBadDay, true);
  assert.equal(step.moisture, 0);

  const recovered = applyBadDayRecovery(s);
  assert.equal(recovered.badDaysCount, 1);
  assert.equal(recovered.dayCount, 412 + 21);
  assert.ok(recovered.moisture > 50);
  assert.equal(recovered.diary[0].titleKey, 'diary_badday_title');
});

test('Chapter 1 exit unlocks only after 3 channels dug and elder recipe found', () => {
  const s = createInitialSaveState();
  assert.equal(isChapterExitReady(s), false);
  s.puzzles.ch1ChannelsDug = 3;
  assert.equal(isChapterExitReady(s), false);
  s.puzzles.ch1RecipeFound = true;
  assert.equal(isChapterExitReady(s), true);
  assert.ok(getChapterProgressRatio(s) >= 0.8);
});

test('Leg #3 lost in Ch4 regenerates back to 8 when entering Ch5', () => {
  let s = createInitialSaveState();
  s.chapter = 4;
  s.legsCount = 7;
  s.puzzles.ch4LegLost = true;
  s = advanceToNextChapter(s);
  assert.equal(s.chapter, 5);
  assert.equal(s.legsCount, 8);
});

test('Chapter 6 advances into Act II (Ch 7) while unlocking New Game+ and Bubble, and Ch 14 finishes on Day 742', () => {
  let s = createInitialSaveState();
  s.chapter = 6;
  s = advanceToNextChapter(s);
  assert.equal(s.chapter, 7);
  assert.equal(s.completedGame, false);
  assert.equal(s.ngPlusUnlocked, true);
  assert.equal(s.dayCount, 561);

  s.chapter = 14;
  s = advanceToNextChapter(s);
  assert.equal(s.completedGame, true);
  assert.equal(s.ngPlusUnlocked, true);
  assert.equal(s.dayCount, 742);
  assert.ok(s.unlockedPatterns.includes('solar_astrolabe'));
});

test('Snail Umo shop purchases deduct dust and unlock patterns / sticky feet', () => {
  let s = createInitialSaveState();
  s.dustCount = 5;
  s = purchasePattern(s, 'moss_stripes', 2);
  assert.equal(s.dustCount, 3);
  assert.equal(s.activePattern, 'moss_stripes');
  s = purchaseStickyFeet(s, 3);
  assert.equal(s.dustCount, 0);
  assert.equal(s.stickyFeetUpgrade, true);
});

test('Key rebinding swaps conflicting bindings cleanly', () => {
  const next = rebindAction(DEFAULT_KEY_BINDINGS, 'jump', 'KeyT');
  assert.equal(next.jump, 'KeyT');
  assert.equal(next.tun, 'Mouse2');
});

test('isShortClick distinguishes quick click from orbit drag and shift-pan', () => {
  assert.equal(isShortClick(100, 100, 102, 103, 120, false), true);
  assert.equal(isShortClick(100, 100, 140, 100, 150, false), false);
  assert.equal(isShortClick(100, 100, 101, 101, 120, true), false);
  assert.equal(isShortClick(100, 100, 101, 101, 600, false), false);
});

test('computeCameraRelativeMove rotates WASD direction with camera azimuth', () => {
  // Looking straight along -Z: W (inputZ = -1) moves toward -Z
  const forwardNorth = computeCameraRelativeMove(0, -1, 0, -1);
  assert.ok(Math.abs(forwardNorth.worldX) < 1e-6);
  assert.ok(Math.abs(forwardNorth.worldZ - -1) < 1e-6);

  // Orbit camera 90deg to look along +X: W (inputZ = -1) moves toward +X, D (inputX = 1) moves toward +Z
  const forwardEast = computeCameraRelativeMove(0, -1, 1, 0);
  assert.ok(Math.abs(forwardEast.worldX - 1) < 1e-6);
  assert.ok(Math.abs(forwardEast.worldZ) < 1e-6);

  const rightEast = computeCameraRelativeMove(1, 0, 1, 0);
  assert.ok(Math.abs(rightEast.worldX) < 1e-6);
  assert.ok(Math.abs(rightEast.worldZ - 1) < 1e-6);
});

test('clampPanTarget keeps camera pan inside horizontal radius and above terrain', () => {
  const clamped = clampPanTarget(30, -2, 0, 0, 1, 0, 12, 0.5);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= 12.001);
  assert.ok(clamped.y >= 0.65);
});

test('getResponsiveCameraConfig frames Tikhon in upper viewport on portrait smartphones and right-side on desktop', () => {
  const portrait = getResponsiveCameraConfig(390 / 844);
  const desktop = getResponsiveCameraConfig(1440 / 900);

  assert.equal(portrait.isPortrait, true);
  assert.equal(desktop.isPortrait, false);
  assert.ok(portrait.fov > desktop.fov);
  // Portrait centers X and looks slightly down so Tikhon rises above the bottom title card
  assert.ok(Math.abs(portrait.titleCamOffset.x) < 0.1);
  assert.ok(portrait.titleLookOffset.y < 0);
  // Desktop preserves left-UI / right-hero asymmetrical framing
  assert.ok(desktop.titleCamOffset.x < -1.0);
  assert.ok(desktop.titleLookOffset.y > 0);
});

test('getViewportLayoutMode classifies landscape phones (837x470) as compact mobile UI instead of desktop', () => {
  const landscapePhone = getViewportLayoutMode(837, 470, true);
  assert.equal(landscapePhone.isCompactUi, true);
  assert.equal(landscapePhone.isLandscapePhone, true);
  assert.equal(landscapePhone.isPortraitPhone, false);

  const portraitPhone = getViewportLayoutMode(390, 844, true);
  assert.equal(portraitPhone.isCompactUi, true);
  assert.equal(portraitPhone.isLandscapePhone, false);
  assert.equal(portraitPhone.isPortraitPhone, true);

  const desktop = getViewportLayoutMode(1440, 900, false);
  assert.equal(desktop.isCompactUi, false);
  assert.equal(desktop.isLandscapePhone, false);
  assert.equal(desktop.isPortraitPhone, false);
});

test('resolveRenderPipelinePolicy disables heavy FBOs/composer/PMREM on mobile even if saved graphics is high', () => {
  const mobileHigh = resolveRenderPipelinePolicy({
    isSoftwareGl: false,
    isMobileDevice: true,
    supportsHalfFloat: true,
    supportsVertexTextures: true,
    composerFailed: false,
    graphics: 'high',
  });
  assert.equal(mobileHigh.useComposer, false);
  assert.equal(mobileHigh.usePmrem, false);
  assert.equal(mobileHigh.useShadows, false);
  assert.equal(mobileHigh.disableTransmissionFbo, true);
  assert.equal(mobileHigh.useDisplacementMap, false);
  assert.equal(mobileHigh.textureScale, 0.5);
  assert.equal(mobileHigh.antialias, false);

  const desktopHigh = resolveRenderPipelinePolicy({
    isSoftwareGl: false,
    isMobileDevice: false,
    supportsHalfFloat: true,
    supportsVertexTextures: true,
    composerFailed: false,
    graphics: 'high',
  });
  assert.equal(desktopHigh.useComposer, true);
  assert.equal(desktopHigh.usePmrem, true);
  assert.equal(desktopHigh.useShadows, true);
  assert.equal(desktopHigh.disableTransmissionFbo, false);
  assert.equal(desktopHigh.useDisplacementMap, true);
  assert.equal(desktopHigh.textureScale, 1);

  const desktopComposerFallback = resolveRenderPipelinePolicy({
    isSoftwareGl: false,
    isMobileDevice: false,
    supportsHalfFloat: true,
    supportsVertexTextures: false,
    composerFailed: true,
    graphics: 'cinematic',
  });
  assert.equal(desktopComposerFallback.useComposer, false);
  assert.equal(desktopComposerFallback.useDisplacementMap, false);
});

test('areSampledPixelsBlank detects pure-black or transparent frames vs lit scene pixels', () => {
  assert.equal(
    areSampledPixelsBlank([
      [0, 0, 0, 255],
      [1, 0, 1, 255],
      [0, 0, 0, 255],
    ]),
    true
  );
  assert.equal(
    areSampledPixelsBlank([
      [25, 45, 60, 0],
      [10, 20, 30, 0],
    ]),
    true
  );
  assert.equal(
    areSampledPixelsBlank([
      [0, 0, 0, 255],
      [18, 42, 34, 255],
      [0, 0, 0, 255],
    ]),
    false
  );
});

test('hydrateSaveState upgrades legacy v1 saves cleanly without losing progress', () => {
  const hydrated = hydrateSaveState({
    chapter: 3,
    dayCount: 419,
    moisture: 55,
    dustCount: 4,
  });
  assert.equal(hydrated.version, 2);
  assert.equal(hydrated.chapter, 3);
  assert.equal(hydrated.dustCount, 4);
  assert.deepEqual(hydrated.completedInteractableIds, []);
  assert.deepEqual(hydrated.collectedRelicIds, []);
  assert.equal(hydrated.calmBuffSeconds, 0);
});

test('recordInteractableDone and collectMicroRelic persist completion, dust, and diary entry', () => {
  let s = createInitialSaveState();
  assert.equal(isInteractableDone(s, 'puz_ch1_1'), false);
  s = recordInteractableDone(s, 'puz_ch1_1');
  assert.equal(isInteractableDone(s, 'puz_ch1_1'), true);

  s = collectMicroRelic(s, 'relic_ch1_keycap', 'relic_keycap', 'diary_relic_keycap');
  assert.equal(s.dustCount, 1);
  assert.equal(isInteractableDone(s, 'relic_ch1_keycap'), true);
  assert.ok(s.collectedRelicIds.includes('relic_keycap'));
  assert.equal(s.diary[0].titleKey, 'diary_relic_keycap');
});

test('applyLegCalmBuff grants 120s -20% moisture drain once per chapter', () => {
  const base = createInitialSaveState();
  const first = applyLegCalmBuff(base);
  assert.equal(first.granted, true);
  assert.equal(first.nextState.calmBuffSeconds, 120);

  const second = applyLegCalmBuff(first.nextState);
  assert.equal(second.granted, false);

  const normalMods = computeModifiers({
    difficulty: 'standard',
    character: 'tikhon',
    isTun: false,
    isJelly: false,
    legsCount: 8,
    stickyFeetUpgrade: false,
    chapter: 1,
    calmBuffActive: false,
  });
  const calmMods = computeModifiers({
    difficulty: 'standard',
    character: 'tikhon',
    isTun: false,
    isJelly: false,
    legsCount: 8,
    stickyFeetUpgrade: false,
    chapter: 1,
    calmBuffActive: true,
  });
  assert.ok(Math.abs(calmMods.moistureDrainRate - normalMods.moistureDrainRate * 0.8) < 1e-6);
});

test('resolveBaronGustOutcome protects Tun completely and halves push with Sticky Claws', () => {
  const inTun = resolveBaronGustOutcome({ isTun: true, stickyFeetUpgrade: false });
  assert.equal(inTun.sheltered, true);
  assert.equal(inTun.pushDistance, 0);

  const bare = resolveBaronGustOutcome({ isTun: false, stickyFeetUpgrade: false });
  const sticky = resolveBaronGustOutcome({ isTun: false, stickyFeetUpgrade: true });
  assert.equal(bare.sheltered, false);
  assert.ok(sticky.pushDistance < bare.pushDistance);
});

test('collecting 6 and 14 micro-relics unlocks mother_of_pearl and solar_astrolabe patterns', () => {
  let s = createInitialSaveState();
  const relicIds = [
    'relic_eyelash',
    'relic_receipt',
    'relic_poppy',
    'relic_soap',
    'relic_wire',
    'relic_tag',
  ];
  relicIds.forEach((id, idx) => {
    s = collectMicroRelic(s, `relic_ch${idx + 1}`, id, `diary_${id}`);
  });
  assert.equal(s.collectedRelicIds.length, 6);
  assert.equal(s.dustCount, 6);
  assert.ok(s.unlockedPatterns.includes('mother_of_pearl'));
  assert.equal(s.diary[0].titleKey, 'diary_master_relics');

  const expRelics = [
    'relic_ch7',
    'relic_ch8',
    'relic_ch9',
    'relic_ch10',
    'relic_ch11',
    'relic_ch12',
    'relic_ch13',
    'relic_ch14',
  ];
  expRelics.forEach((id, idx) => {
    s = collectMicroRelic(s, `relic_ch${idx + 7}_item`, id, `diary_${id}`);
  });
  assert.equal(s.collectedRelicIds.length, 14);
  assert.equal(s.dustCount, 14);
  assert.ok(s.unlockedPatterns.includes('solar_astrolabe'));
  assert.equal(s.diary[0].titleKey, 'diary_master_relics_14');
});

test('getWittyDefaultObjectName returns deterministic non-empty humorous default names in RU and EN', () => {
  const dropRuA = getWittyDefaultObjectName('drop_ch1_1', 'droplet', 'ru');
  const dropRuB = getWittyDefaultObjectName('drop_ch1_1', 'droplet', 'ru');
  assert.equal(dropRuA, dropRuB);
  assert.ok(dropRuA.length > 3);

  const dropEn = getWittyDefaultObjectName('drop_ch1_1', 'droplet', 'en');
  assert.ok(dropEn.length > 3);
  assert.notEqual(dropEn, dropRuA);

  const dustRu = getWittyDefaultObjectName('dust_ch1_1', 'dust', 'ru');
  const dustEn = getWittyDefaultObjectName('dust_ch1_1', 'dust', 'en');
  assert.ok(dustRu.length > 3 && dustEn.length > 3);
});

test('shouldAutoCloseDialogue dismisses when Tikhon moves 1-2 hero body lengths away', () => {
  const anchor = { x: -5.5, y: 0.2, z: 2.5 };
  const radius = computeDialogueDismissRadius(1.2);
  assert.ok(radius >= 3.4 && radius <= 4.8);

  // Standing beside the object -> stay open
  assert.equal(shouldAutoCloseDialogue({ x: -5.0, y: 0.2, z: 2.8 }, anchor, radius), false);
  // Missing anchor -> never auto-close
  assert.equal(shouldAutoCloseDialogue({ x: 12, y: 0.2, z: 12 }, undefined, radius), false);
  // Walking 1-2 hero body lengths (~4.5 units) away -> auto-close!
  assert.equal(shouldAutoCloseDialogue({ x: -0.5, y: 0.2, z: 2.5 }, anchor, radius), true);
});

test('clampFloatingWindowPosition keeps dragged dialogue strictly inside window bounds', () => {
  // Dragging past top-left clamps to margin
  const topLeft = clampFloatingWindowPosition(-120, -40, 320, 200, 1440, 900, 10);
  assert.equal(topLeft.x, 10);
  assert.equal(topLeft.y, 10);

  // Dragging past bottom-right clamps so right/bottom edges never escape viewport
  const bottomRight = clampFloatingWindowPosition(2000, 1500, 320, 200, 1440, 900, 10);
  assert.equal(bottomRight.x, 1440 - 320 - 10);
  assert.equal(bottomRight.y, 900 - 200 - 10);

  // Small mobile viewport where window fits with margin
  const mobile = clampFloatingWindowPosition(500, 900, 310, 220, 390, 844, 6);
  assert.equal(mobile.x, 390 - 310 - 6);
  assert.equal(mobile.y, 844 - 220 - 6);
});

test('shouldUseDualMouseSteer activates only when both LMB (1) and RMB (2) are held', () => {
  assert.equal(shouldUseDualMouseSteer(0), false);
  assert.equal(shouldUseDualMouseSteer(1), false);
  assert.equal(shouldUseDualMouseSteer(2), false);
  assert.equal(shouldUseDualMouseSteer(3), true);
  assert.equal(shouldUseDualMouseSteer(7), true);
});

test('computeCursorSteerDirection prefers ground hit vector and falls back cleanly to NDC steer', () => {
  const groundSteer = computeCursorSteerDirection(4, 3, 0.5, -0.2, 0, -1);
  assert.ok(Math.abs(groundSteer.worldX - 0.8) < 1e-6);
  assert.ok(Math.abs(groundSteer.worldZ - 0.6) < 1e-6);

  // Fallback when cursor points slightly above horizon / small ground delta
  const skySteer = computeCursorSteerDirection(0, 0, 0.8, 0.4, 0, -1);
  assert.ok(skySteer.worldX > 0.5);
  assert.ok(skySteer.worldZ < 0);
});

test('evaluateMicroClimate returns dew_oasis near water hollows and warm_draft on exposed Ch5 heat', () => {
  const oasis = evaluateMicroClimate(1, -5.5, 2.5);
  assert.equal(oasis.kind, 'dew_oasis');
  assert.equal(oasis.drainFactor, 0.65);

  const ch5Draft = evaluateMicroClimate(5, 7.5, -3.5);
  assert.equal(ch5Draft.kind, 'warm_draft');
  assert.equal(ch5Draft.drainFactor, 1.25);

  const baseMods = computeModifiers({
    difficulty: 'standard',
    character: 'tikhon',
    isTun: false,
    isJelly: false,
    legsCount: 8,
    stickyFeetUpgrade: false,
    chapter: 1,
    microClimateFactor: 1,
  });
  const oasisMods = computeModifiers({
    difficulty: 'standard',
    character: 'tikhon',
    isTun: false,
    isJelly: false,
    legsCount: 8,
    stickyFeetUpgrade: false,
    chapter: 1,
    microClimateFactor: oasis.drainFactor,
  });
  assert.ok(Math.abs(oasisMods.moistureDrainRate - baseMods.moistureDrainRate * 0.65) < 1e-6);
});

test('musicCatalog exposes all 7 GitHub .ogg tracks with URI-safe URLs, evocative titles, and carousel wraparound', () => {
  assert.equal(MUSIC_TRACKS.length, 7);
  const files = MUSIC_TRACKS.map((m) => m.fileName);
  assert.ok(files.includes('Demiurge3.ogg'));
  assert.ok(files.includes('Gods of Battle.ogg'));
  assert.ok(files.includes('Microcosm.ogg'));
  assert.ok(files.includes('Microscopic.ogg'));
  assert.ok(files.includes('The Flower Garden 2.ogg'));
  assert.ok(files.includes('The Flower Garden.ogg'));
  assert.ok(files.includes('Tiny Adventures.ogg'));

  MUSIC_TRACKS.forEach((tr) => {
    assert.ok(tr.url.startsWith('./audio/'), `Expected relative URL: ${tr.url}`);
    assert.ok(!tr.url.startsWith('/'), `Must not use leading slash: ${tr.url}`);
    assert.ok(!tr.url.includes(' '), `Expected URL without raw spaces: ${tr.url}`);
    assert.ok(getTrackDisplayTitle(tr, 'en').length > 4);
    assert.ok(getTrackDisplayTitle(tr, 'ru').length > 4);
    assert.ok(getTrackMoodLabel(tr, 'en').length > 3);
    assert.ok(getTrackMoodLabel(tr, 'ru').length > 3);
  });

  assert.equal(clampTrackIndex(-1), 6);
  assert.equal(clampTrackIndex(7), 0);
  assert.equal(getNextTrackIndex(6), 0);
  assert.equal(getNextTrackIndex(0), 1);
  assert.equal(getPrevTrackIndex(0), 6);
  assert.equal(getPrevTrackIndex(3), 2);
});

test('classifyDeviceType classifies touch screens under 1024px as mobile and desktop/non-touch as desktop', () => {
  assert.equal(classifyDeviceType(390, true), true);
  assert.equal(classifyDeviceType(837, true), true);
  assert.equal(classifyDeviceType(1024, true), false);
  assert.equal(classifyDeviceType(1440, false), false);
  assert.equal(classifyDeviceType(500, false), false);
});

test('computeRadialSlotPosition fans ability buttons cleanly up-and-left without NaN or overlap', () => {
  const slots = [0, 1, 2].map((idx) => computeRadialSlotPosition(idx, 3, 84));
  slots.forEach((slot) => {
    assert.ok(Number.isFinite(slot.x) && Number.isFinite(slot.y));
    assert.ok(slot.y < 0, 'radial slots should expand upward from bottom-right anchor');
    assert.ok(slot.x <= 0, 'radial slots should stay left of or aligned with right edge');
  });
  // Distinct coordinates between slots
  assert.ok(Math.hypot(slots[0].x - slots[1].x, slots[0].y - slots[1].y) > 25);
  assert.ok(Math.hypot(slots[1].x - slots[2].x, slots[1].y - slots[2].y) > 25);
});

test('resolveNextInputMode dynamically switches between desktop, touch, and gamepad while filtering synthetic touch mousemove', () => {
  // Touch event switches immediately to touch
  assert.equal(
    resolveNextInputMode('touchstart', { currentMode: 'desktop', lastTouchMs: 0, nowMs: 1000 }),
    'touch'
  );
  // Synthetic compatibility mousemove within 700ms of touch stays in touch
  assert.equal(
    resolveNextInputMode('mousemove', {
      currentMode: 'touch',
      lastTouchMs: 1000,
      nowMs: 1300,
      mouseDeltaPx: 25,
    }),
    'touch'
  );
  // Tiny sub-3px pointer jitter stays in touch
  assert.equal(
    resolveNextInputMode('mousemove', {
      currentMode: 'touch',
      lastTouchMs: 1000,
      nowMs: 2500,
      mouseDeltaPx: 1.5,
    }),
    'touch'
  );
  // Genuine mouse move or keydown on hybrid tablet switches cleanly to desktop
  assert.equal(
    resolveNextInputMode('mousemove', {
      currentMode: 'touch',
      lastTouchMs: 1000,
      nowMs: 2500,
      mouseDeltaPx: 14,
    }),
    'desktop'
  );
  assert.equal(
    resolveNextInputMode('keydown', { currentMode: 'touch', lastTouchMs: 1000, nowMs: 1100 }),
    'desktop'
  );
  // Gamepad connection or activity switches to gamepad, and disconnect restores fallback
  assert.equal(
    resolveNextInputMode('gamepadconnected', { currentMode: 'desktop', lastTouchMs: 0, nowMs: 5000 }),
    'gamepad'
  );
  assert.equal(
    resolveNextInputMode('gamepaddisconnected', {
      currentMode: 'gamepad',
      lastTouchMs: 0,
      nowMs: 6000,
      hasConnectedGamepad: false,
      hasTouchCapability: false,
    }),
    'desktop'
  );
  assert.equal(
    resolveNextInputMode('gamepaddisconnected', {
      currentMode: 'gamepad',
      lastTouchMs: 0,
      nowMs: 6000,
      hasConnectedGamepad: false,
      hasTouchCapability: true,
    }),
    'touch'
  );
});

test('paginateDialogueText splits long lines cleanly on sentence boundaries and leaves short text as 1 page', () => {
  assert.deepEqual(paginateDialogueText('Short moss whisper.', 135), ['Short moss whisper.']);
  const longText =
    'Полдень близко, лужа тает прямо на глазах! Но ты говоришь — можно свернуться в бочку и спокойно подождать следующий дождь? В этом есть странный лесной покой.';
  const pages = paginateDialogueText(longText, 90);
  assert.ok(pages.length >= 2);
  pages.forEach((p) => assert.ok(p.length <= 95 && p.length > 0));
  assert.equal(pages.join(' '), longText);
});

test('paginateList slices items cleanly with clamped bounds and Back/Next flags', () => {
  const data = ['a', 'b', 'c', 'd', 'e'];
  const p0 = paginateList(data, 2, 0);
  assert.deepEqual(p0.items, ['a', 'b']);
  assert.equal(p0.totalPages, 3);
  assert.equal(p0.hasPrev, false);
  assert.equal(p0.hasNext, true);

  const p2 = paginateList(data, 2, 99);
  assert.equal(p2.page, 2);
  assert.deepEqual(p2.items, ['e']);
  assert.equal(p2.hasPrev, true);
  assert.equal(p2.hasNext, false);

  const empty = paginateList([], 4, 0);
  assert.deepEqual(empty.items, []);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.hasPrev, false);
  assert.equal(empty.hasNext, false);
});

test('computeSeededSpotOffset preserves default coordinates on seed 0 and varies deterministically on NG+ seeds', () => {
  assert.deepEqual(computeSeededSpotOffset(0, 1, 1), { dx: 0, dz: 0 });
  const a1 = computeSeededSpotOffset(4219, 3, 2);
  const a2 = computeSeededSpotOffset(4219, 3, 2);
  const b1 = computeSeededSpotOffset(9911, 3, 2);
  assert.deepEqual(a1, a2);
  assert.notDeepEqual(a1, { dx: 0, dz: 0 });
  assert.notDeepEqual(a1, b1);
  assert.ok(Math.abs(a1.dx) <= 2.1 && Math.abs(a1.dz) <= 2.1);
});

test('evaluateFridgeLampCycle alternates between lit kitchen day and quiet darkness', () => {
  const day = evaluateFridgeLampCycle(6);
  const night = evaluateFridgeLampCycle(18);
  assert.equal(day.lampOn, true);
  assert.ok(day.lightFactor > 0.8);
  assert.equal(night.lampOn, false);
  assert.ok(night.lightFactor < 0.5);
});

test('resolveInterludeId maps every chapter 1..14 to a complete localized interlude including Moment of Silence and Day 742 Finale', () => {
  ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const).forEach((ch) => {
    const id = resolveInterludeId(ch);
    const def = CHAPTER_INTERLUDES[id];
    assert.ok(def, `Missing interlude for chapter ${ch}`);
    assert.ok(def.title.ru.length > 5 && def.title.en.length > 5);
    assert.ok(def.pages.length >= 1);
  });
  assert.ok(CHAPTER_INTERLUDES['5_to_6'].pages[0].ru.includes('пятьсот второй'));
  assert.ok(CHAPTER_INTERLUDES['6_to_7'].pages[0].ru.toLowerCase().includes('хозяйка'));
  assert.ok(CHAPTER_INTERLUDES['14_to_finale'].pages[0].ru.includes('астроляби'));
});

import { computeLodTier, computeTurnBankAndHeadLook } from './gameLogic';

test('computeLodTier selects 0 (high), 1 (mid), and 2 (far) based on squared distance thresholds', () => {
  assert.equal(computeLodTier(25), 0);
  assert.equal(computeLodTier(196), 0);
  assert.equal(computeLodTier(320), 1);
  assert.equal(computeLodTier(576), 1);
  assert.equal(computeLodTier(900), 2);
});

test('computeTurnBankAndHeadLook produces bounded bank roll and head-into-turn yaw', () => {
  const idle = computeTurnBankAndHeadLook(0, 0);
  assert.equal(idle.bankRoll, 0);
  assert.equal(idle.headYaw, 0);
  assert.equal(idle.headPitch, 0);

  const rightTurn = computeTurnBankAndHeadLook(4.0, 4.5);
  assert.ok(rightTurn.headYaw > 0.1 && rightTurn.headYaw <= 0.34);
  assert.ok(rightTurn.bankRoll < 0 && rightTurn.bankRoll >= -0.18);
  assert.ok(rightTurn.headPitch > 0 && rightTurn.headPitch <= 0.14);

  const extreme = computeTurnBankAndHeadLook(999, 999);
  assert.ok(extreme.headYaw <= 0.34 && extreme.bankRoll >= -0.18 && extreme.headPitch <= 0.14);
});

test('shouldUseMobileHud activates MobileHUD on landscape smartphones, portrait phones, touch mode, and always override', () => {
  // Landscape smartphone (>768px wide, e.g. 844x390) MUST activate MobileHUD
  assert.equal(
    shouldUseMobileHud({
      touchControlsMode: 'auto',
      inputMode: 'touch',
      isCompactUi: true,
      isLandscapePhone: true,
      isMobileDevice: true,
    }),
    true
  );
  // Real smartphone even if viewport reported wider ("Desktop site" 980px)
  assert.equal(
    shouldUseMobileHud({
      touchControlsMode: 'auto',
      inputMode: 'touch',
      isCompactUi: false,
      isLandscapePhone: false,
      isMobileDevice: true,
    }),
    true
  );
  // Desktop monitor stays on DesktopHUD in auto mode
  assert.equal(
    shouldUseMobileHud({
      touchControlsMode: 'auto',
      inputMode: 'desktop',
      isCompactUi: false,
      isLandscapePhone: false,
      isMobileDevice: false,
    }),
    false
  );
  // User override always forces MobileHUD
  assert.equal(
    shouldUseMobileHud({
      touchControlsMode: 'always',
      inputMode: 'desktop',
      isCompactUi: false,
      isLandscapePhone: false,
      isMobileDevice: false,
    }),
    true
  );
  // Off on desktop stays DesktopHUD, while compact phone keeps compact MobileHUD shell
  assert.equal(
    shouldUseMobileHud({
      touchControlsMode: 'off',
      inputMode: 'desktop',
      isCompactUi: false,
      isLandscapePhone: false,
      isMobileDevice: false,
    }),
    false
  );
});

test('resolveNextInputMode keeps primary touch smartphones locked to touch when compatibility mousemove fires late', () => {
  assert.equal(
    resolveNextInputMode('mousemove', {
      currentMode: 'touch',
      lastTouchMs: 1000,
      nowMs: 5000,
      mouseDeltaPx: 80,
      isPrimaryTouchDevice: true,
    }),
    'touch'
  );
  assert.equal(
    resolveNextInputMode('mousemove', {
      currentMode: 'touch',
      lastTouchMs: 1000,
      nowMs: 5000,
      mouseDeltaPx: 80,
      fromTouchEvent: true,
    }),
    'touch'
  );
});

test('computeTikhonGaitAndPose differentiates Tun tuck, idle forelimb probing, walk/run, airborne paddle, and landing squash', () => {
  const tun = computeTikhonGaitAndPose({
    time: 2.0,
    distanceTraveled: 3.0,
    speed: 4.0,
    isTun: true,
  });
  assert.equal(tun.walkWeight, 0);
  assert.equal(tun.legFrames.length, 8);
  assert.ok(tun.legFrames.every((f) => f.kneeBend > 0.6 && f.femurLift < 0));

  const idleProbe = computeTikhonGaitAndPose({
    time: 0.4,
    distanceTraveled: 0,
    speed: 0,
    isTun: false,
    nearInteractable: true,
  });
  assert.equal(idleProbe.walkWeight, 0);
  assert.ok(Math.abs(idleProbe.legFrames[0].foreProbe) > 0.05);
  assert.equal(idleProbe.legFrames[6].foreProbe, 0);

  const walk = computeTikhonGaitAndPose({
    time: 1.0,
    distanceTraveled: 2.0,
    speed: 1.4,
    isTun: false,
  });
  const run = computeTikhonGaitAndPose({
    time: 1.0,
    distanceTraveled: 2.0,
    speed: 5.0,
    isTun: false,
    turnRate: 2.5,
  });
  assert.equal(walk.runWeight, 0);
  assert.equal(run.runWeight, 1);
  assert.ok(run.bodyPitch < walk.bodyPitch, 'running should pitch body forward');
  assert.notEqual(run.bodyRoll, 0);

  const air = computeTikhonGaitAndPose({
    time: 1.2,
    distanceTraveled: 2.0,
    speed: 3.0,
    velY: 4.5,
    isGrounded: false,
    isTun: false,
  });
  assert.ok(air.bodyPitch > 0.05, 'rising jump pitches upward');

  const landed = computeTikhonGaitAndPose({
    time: 1.5,
    distanceTraveled: 2.0,
    speed: 0,
    isGrounded: true,
    justLandedIntensity: 0.9,
    isTun: false,
  });
  assert.ok(landed.legFrames[0].kneeBend > 0.48 && landed.legFrames[0].clawGrip > 0.18);
});

test('computeTikhonFaceExpression adapts blinks, saccades, brows, speaking lips, and food stylets cleanly', () => {
  const tunFace = computeTikhonFaceExpression({ time: 1.0, speed: 0, isTun: true });
  assert.equal(tunFace.mouthOpen, 0);
  assert.ok(tunFace.blinkScale < 0.2);

  const idleFace = computeTikhonFaceExpression({ time: 2.2, speed: 0, isTun: false });
  const talkFace = computeTikhonFaceExpression({
    time: 2.2,
    speed: 0,
    isTun: false,
    isSpeaking: true,
  });
  assert.ok(talkFace.mouthOpen >= 0.15);
  assert.ok(talkFace.browPitch < idleFace.browPitch, 'speaking raises brow smoothly');

  const foodFace = computeTikhonFaceExpression({
    time: 0.2,
    speed: 0.5,
    isTun: false,
    nearFood: true,
  });
  assert.ok(foodFace.styletExtend > 0.4);

  const stressedFace = computeTikhonFaceExpression({
    time: 0.5,
    speed: 1.0,
    isTun: false,
    isLowMoisture: true,
  });
  assert.ok(stressedFace.browPitch > 0.1);
  assert.ok(stressedFace.blinkScale <= 0.74);
});

test('selectWaypointTarget prioritizes incomplete primary tasks, ignores lore plaques, and shifts to exit when ready', () => {
  const s = createInitialSaveState();
  const candidates = [
    { id: 'lore_ch1_a', kind: 'lore' as const, position: { x: -1, z: 5 }, collected: false },
    { id: 'npc_bubble', kind: 'npc' as const, npcKind: 'bubble', position: { x: -4.2, z: -2.5 }, collected: false },
    { id: 'puz_ch1_chan1', kind: 'puzzle' as const, puzzleTag: 'ch1_channel', position: { x: 2.8, z: -1.8 }, collected: false },
    { id: 'puz_ch1_recipe', kind: 'puzzle' as const, puzzleTag: 'ch1_recipe', position: { x: -6.5, z: -11.0 }, collected: false },
    { id: 'exit_ch1', kind: 'exit' as const, position: { x: 0, z: -24.5 }, collected: false },
  ];

  // Nearest primary task in Ch1 starts with Bubble / Channels / Recipe (lore_ch1_a is closer but non-blocking!)
  const firstTarget = selectWaypointTarget(s, candidates, { x: 0, z: -24.5 }, { x: 0, z: 5.5 });
  assert.ok(firstTarget);
  assert.notEqual(firstTarget.id, 'lore_ch1_a');
  assert.notEqual(firstTarget.kind, 'exit');

  // Once Chapter 1 tasks complete, trail guides straight to exit (even if lore plaques remain uncollected)
  s.puzzles.ch1BubbleTalked = true;
  s.puzzles.ch1ChannelsDug = 3;
  s.puzzles.ch1RecipeFound = true;
  assert.equal(isChapterExitReady(s), true);

  const exitTarget = selectWaypointTarget(s, candidates, { x: 0, z: -24.5 }, { x: 0, z: 5.5 });
  assert.deepEqual(exitTarget, { id: 'exit_ch1', kind: 'exit', x: 0, z: -24.5 });

  // Waypoint trail nodes interpolate cleanly and fade scale near target
  const farNode = computeWaypointTrailNode(0, 5.5, 0, -24.5, 7, 16, 1.0);
  const closeNode = computeWaypointTrailNode(0, -22.5, 0, -24.5, 7, 16, 1.0);
  assert.ok(farNode.scale > closeNode.scale);
  assert.ok(farNode.lift > 0.1);
});

test('LORE_PLAQUES provides 3 localized perimeter lore plaques per chapter across Ch 1..14 backed by DIARY_TEXTS', () => {
  assert.equal(LORE_PLAQUES.length, 42);
  ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const).forEach((ch) => {
    const chPlaques = LORE_PLAQUES.filter((p) => p.chapter === ch);
    assert.equal(chPlaques.length, 3, `Expected 3 lore plaques in chapter ${ch}`);
    chPlaques.forEach((p) => {
      assert.ok(p.title.en.length > 3 && p.title.ru.length > 3);
      const entry = DIARY_TEXTS[p.diaryKey];
      assert.ok(entry, `Missing DIARY_TEXTS entry for ${p.diaryKey}`);
      assert.ok(entry.text.en.length > 20 && entry.text.ru.length > 20);
    });
  });
});

test('isPrimaryTouchCapabilities recognizes phones with S-Pen/stylus, desktop-site UA, and iPadOS while keeping laptops desktop-first', () => {
  // Galaxy Ultra with S-Pen: anyFinePointer=true + coarsePointer=true + desktop-site UA -> MUST stay primary touch!
  assert.equal(
    isPrimaryTouchCapabilities({
      hasTouch: true,
      coarsePointer: true,
      hoverNone: true,
      anyFinePointer: true,
      mobileUa: false,
    }),
    true
  );
  // iPadOS Desktop Safari ("Macintosh" UA + maxTouchPoints > 1)
  assert.equal(
    isPrimaryTouchCapabilities({
      hasTouch: true,
      coarsePointer: false,
      hoverNone: false,
      anyFinePointer: false,
      mobileUa: false,
      ipadDesktopUa: true,
    }),
    true
  );
  // Windows touchscreen laptop with mouse/trackpad primary -> NOT primary touch
  assert.equal(
    isPrimaryTouchCapabilities({
      hasTouch: true,
      coarsePointer: false,
      hoverNone: false,
      anyFinePointer: true,
      mobileUa: false,
    }),
    false
  );
});

test('shouldUseMobileHud activates MobileHUD for <=768px screens and coarse/hover-none iframes even without UA match', () => {
  assert.equal(
    shouldUseMobileHud({
      touchControlsMode: 'auto',
      inputMode: 'desktop',
      isCompactUi: false,
      isLandscapePhone: false,
      isMobileDevice: false,
      isNarrowViewport: true,
    }),
    true
  );
  assert.equal(
    shouldUseMobileHud({
      touchControlsMode: 'auto',
      inputMode: 'desktop',
      isCompactUi: false,
      isLandscapePhone: false,
      isMobileDevice: false,
      isNarrowViewport: false,
      isCoarsePointer: true,
      isHoverNone: true,
    }),
    true
  );
});

test('isAquaticZone & computeBiomeWetnessFactor identify swim basins and surface wetness accurately', () => {
  assert.equal(isAquaticZone(2, 0, -5, false), true, 'Ch2 central gutter stream is aquatic');
  assert.equal(isAquaticZone(2, 12, -5, false), false, 'Ch2 outer rim is dry metal');
  assert.equal(isAquaticZone(3, 2, -8.5, false), true, 'Ch3 evening puddle is aquatic');
  assert.equal(isAquaticZone(5, 0, 0, true), true, 'Hydro-Jelly activates aquatic swimming anywhere');

  const ch2RainWet = computeBiomeWetnessFactor({
    chapter: 2,
    weather: 'rain',
    microClimate: 'dew_oasis',
    isSwimming: true,
    isJelly: false,
  });
  const ch5HeatDry = computeBiomeWetnessFactor({
    chapter: 5,
    weather: 'heat',
    microClimate: 'warm_draft',
    isSwimming: false,
    isJelly: false,
  });
  assert.ok(ch2RainWet >= 0.92 && ch2RainWet <= 1);
  assert.ok(ch5HeatDry >= 0.05 && ch5HeatDry < 0.2);
});

test('computeTikhonGaitAndPose & FaceExpression drive swimming, gliding, dew-sonar spray, and foreclaw flourish cleanly', () => {
  const swim = computeTikhonGaitAndPose({
    time: 1.4,
    distanceTraveled: 3.0,
    speed: 3.2,
    isGrounded: true,
    isSwimming: true,
    isTun: false,
  });
  assert.equal(swim.swimWeight, 1);
  assert.ok(Math.max(...swim.legFrames.map((l) => l.clawSpread)) > 0.25);

  const glide = computeTikhonGaitAndPose({
    time: 1.4,
    distanceTraveled: 3.0,
    speed: 3.5,
    velY: -0.4,
    isGrounded: false,
    isTun: false,
  });
  assert.ok(glide.glideWeight > 0.5);
  assert.ok(glide.legFrames[0].femurLift > glide.legFrames[6].femurLift);

  const spray = computeTikhonGaitAndPose({
    time: 2.0,
    distanceTraveled: 0,
    speed: 0,
    isTun: false,
    actionGesture: 'spray',
    actionProgress: 0.5,
  });
  assert.ok(spray.sprayWeight > 0.9);
  assert.ok(spray.legFrames[0].hipSwing > 0.5, 'spray braces and raises forelegs around snout');
  assert.ok(spray.legFrames[6].clawGrip > 0.35, 'spray braces hind claws cleanly');

  const flourish = computeTikhonGaitAndPose({
    time: 2.0,
    distanceTraveled: 0,
    speed: 0,
    isTun: false,
    actionGesture: 'flourish',
    actionProgress: 0.5,
  });
  assert.ok(flourish.flourishWeight > 0.9);
  assert.notEqual(flourish.legFrames[0].hipSwing, flourish.legFrames[1].hipSwing);

  const sprayFace = computeTikhonFaceExpression({
    time: 2.0,
    speed: 0,
    isTun: false,
    actionGesture: 'spray',
    actionProgress: 0.5,
  });
  assert.ok(sprayFace.mouthOpen >= 0.7 && sprayFace.cheekPuff > 0.08);

  const flourishFace = computeTikhonFaceExpression({
    time: 2.0,
    speed: 0,
    isTun: false,
    actionGesture: 'flourish',
    actionProgress: 0.5,
  });
  assert.ok(flourishFace.styletExtend >= 0.9 && flourishFace.browPitch > 0.05);
});

test('Chapter 5 exit stays strictly optional while Susya Chaotic Era & Three-Drop puzzle work deterministically', () => {
  const s = createInitialSaveState();
  s.chapter = 5;
  s.puzzles.ch5PatienceDone = true;
  s.puzzles.ch5GoshaStoriesTold = 2;
  s.puzzles.ch5CondenserTrapBuilt = true;
  assert.equal(isChapterExitReady(s), true, 'Susya must remain optional for Chapter 5 exit');

  // Chaotic era cycles deterministically across 4-minute alternating eras
  const stableEra = evaluateChaoticEraCycle(10);
  assert.equal(stableEra.eraActive, false);
  const chaoticEra = evaluateChaoticEraCycle(250);
  assert.equal(chaoticEra.eraActive, true);
  assert.ok(chaoticEra.sunRisesSoFar >= 1);

  // Survival requires active era + Tun + dist <= 3.5
  const ignoredNotTun = recordChaoticEraSurvived(s, { eraActive: true, isTun: false, distanceToSusya: 1.5 });
  assert.equal(ignoredNotTun.puzzles.ch5ChaoticErasSurvived, 0);
  const ignoredFar = recordChaoticEraSurvived(s, { eraActive: true, isTun: true, distanceToSusya: 5.0 });
  assert.equal(ignoredFar.puzzles.ch5ChaoticErasSurvived, 0);
  const endured1 = recordChaoticEraSurvived(s, { eraActive: true, isTun: true, distanceToSusya: 2.0 });
  assert.equal(endured1.puzzles.ch5ChaoticErasSurvived, 1);

  // Three-Drop symmetry around SUSYA_SILL_POS
  assert.equal(
    evaluateThreeDropLayout(
      [
        { x: SUSYA_SILL_POS.x + 2.2, z: SUSYA_SILL_POS.z },
      ],
      SUSYA_SILL_POS
    ).feedback,
    'susya_fb_needMore'
  );
  assert.equal(
    evaluateThreeDropLayout(
      [
        { x: SUSYA_SILL_POS.x + 0.5, z: SUSYA_SILL_POS.z },
        { x: SUSYA_SILL_POS.x - 1.9, z: SUSYA_SILL_POS.z - 1.1 },
        { x: SUSYA_SILL_POS.x + 1.9, z: SUSYA_SILL_POS.z - 1.1 },
      ],
      SUSYA_SILL_POS
    ).feedback,
    'susya_fb_tooClose'
  );
  assert.equal(
    evaluateThreeDropLayout(
      [
        { x: SUSYA_SILL_POS.x + 5.0, z: SUSYA_SILL_POS.z },
        { x: SUSYA_SILL_POS.x - 1.9, z: SUSYA_SILL_POS.z - 1.1 },
        { x: SUSYA_SILL_POS.x + 1.9, z: SUSYA_SILL_POS.z - 1.1 },
      ],
      SUSYA_SILL_POS
    ).feedback,
    'susya_fb_tooFar'
  );
  assert.equal(
    evaluateThreeDropLayout(
      [
        { x: SUSYA_SILL_POS.x, z: SUSYA_SILL_POS.z + 2.2 },
        { x: SUSYA_SILL_POS.x + 0.6, z: SUSYA_SILL_POS.z + 2.1 },
        { x: SUSYA_SILL_POS.x - 1.9, z: SUSYA_SILL_POS.z - 1.1 },
      ],
      SUSYA_SILL_POS
    ).feedback,
    'susya_fb_asymmetric'
  );
  const doneLayout = evaluateThreeDropLayout(
    [
      { x: SUSYA_SILL_POS.x, z: SUSYA_SILL_POS.z + 2.2 },
      { x: SUSYA_SILL_POS.x - 1.9, z: SUSYA_SILL_POS.z - 1.1 },
      { x: SUSYA_SILL_POS.x + 1.9, z: SUSYA_SILL_POS.z - 1.1 },
    ],
    SUSYA_SILL_POS
  );
  assert.equal(doneLayout.feedback, 'susya_fb_done');
  assert.equal(doneLayout.anglesOk, true);
});

test('Susya 13-node dialogue tree resolves entry points and unlocks chaotic_era + bestiary + diary', () => {
  assert.equal(Object.keys(SUSYA_DIALOGUE).length, 13);
  let s = createInitialSaveState();
  s.chapter = 5;
  assert.equal(resolveSusyaDialogueEntry(s), 's_bundle_1');

  const step1 = advanceDialogue(s, 's_bundle_1');
  assert.equal(step1.nextNodeId, 's_bundle_2');
  assert.equal(step1.nextState.puzzles.ch5SushenMet, true);
  assert.ok(step1.nextState.unlockedBestiary.includes('trisolaran_susya'));
  assert.equal(resolveSusyaDialogueEntry(step1.nextState), 's_coach_1');

  const eraComplete = {
    ...step1.nextState,
    puzzles: { ...step1.nextState.puzzles, ch5ChaoticErasSurvived: 3, ch5ThreeDropsPlaced: true },
  };
  assert.equal(resolveSusyaDialogueEntry(eraComplete), 's_finale');

  const stayed = advanceDialogue(eraComplete, 's_finale', 'c_stay');
  assert.equal(stayed.nextNodeId, 's_finale_stay');
  assert.equal(stayed.nextState.puzzles.ch5SusyaRehydrated, true);
  assert.equal(stayed.nextState.puzzles.ch5SusyaStayed, true);
  assert.ok(stayed.nextState.unlockedPatterns.includes('chaotic_era'));
  assert.equal(resolveSusyaDialogueEntry(stayed.nextState), 's_idle_ambient');

  // Drying Pro reduces Ch4 gust push slightly
  const normalPush = resolveBaronGustOutcome({ isTun: false, stickyFeetUpgrade: false, dryingPro: false });
  const proPush = resolveBaronGustOutcome({ isTun: false, stickyFeetUpgrade: false, dryingPro: true });
  assert.ok(proPush.pushDistance < normalPush.pushDistance);
});

test('Retention mechanics: Yard Barometer, Ambient Whispers, Quiet Hour, Personal Den, Achievements, and Photo Cards', () => {
  const f1 = evaluateWeatherFront(412, 1);
  const f2 = evaluateWeatherFront(412, 1);
  assert.deepEqual(f1, f2);
  assert.ok(['rain', 'dew', 'heat', 'fog'].includes(f1.front));

  let s = createInitialSaveState();
  s = recordWeatherFrontSeen(s, 'rain');
  s = recordWeatherFrontSeen(s, 'dew');
  s = recordWeatherFrontSeen(s, 'heat');
  s = recordWeatherFrontSeen(s, 'fog');
  assert.equal(s.puzzles.weatherFrontsSeen?.length, 4);

  // Whispers gate post-quest Susya whispers cleanly
  assert.equal(selectAmbientWhisper(s, 'sushen', 412), null);
  const sPostSusya = { ...s, puzzles: { ...s.puzzles, ch5SusyaRehydrated: true } };
  const susyaWhisper = selectAmbientWhisper(sPostSusya, 'sushen', 412);
  assert.ok(susyaWhisper && susyaWhisper.npc === 'sushen');

  // Quiet Hour completes after 60s motionless in Tun, +15% moisture + diary once per day
  const qhIncomplete = updateQuietHour(s, 30, { isTun: true, movedDistance: 0, totalSecondsStill: 10 });
  assert.equal(qhIncomplete.completed, false);
  const qhDone = updateQuietHour(
    { ...s, moisture: 60 },
    35,
    { isTun: true, movedDistance: 0, totalSecondsStill: 30 }
  );
  assert.equal(qhDone.completed, true);
  assert.equal(qhDone.nextState.moisture, 75);
  assert.equal(qhDone.nextState.diary[0].titleKey, 'diary_quiet_hour');

  // Personal Den coziness + daily morning dew collection
  assert.equal(denCozinessLevel(computeDenCozinessScore(s)), 'dry_leaf');
  s.denBiome = 1;
  s.denDecorIds = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10'];
  assert.equal(denCozinessLevel(computeDenCozinessScore(s)), 'moss_manor');
  const dewRes = collectMorningDew({ ...s, moisture: 50, dustCount: 0, denStreak: 6, denLastVisitDay: 411 }, 412);
  assert.equal(dewRes.dew, 21);
  assert.equal(dewRes.dust, 3);
  assert.equal(dewRes.nextState.denStreak, 7);
  assert.ok(scheduleDenVisitor(412, ['bubble', 'sushen']));

  // Photo challenges deterministic 3 daily cards + submitPhoto award
  assert.equal(PHOTO_CHALLENGES.length, 9);
  const daily = activePhotoChallenges(412);
  assert.equal(daily.length, 3);
  const matchingMeta =
    daily[0].id === 'ph_dew_sky'
      ? { subjectKind: 'droplet' as const, subjectShare: 0.4 }
      : daily[0].id === 'ph_baron'
        ? { subjectKind: 'baron' as const, subjectShare: 0.45 }
        : daily[0].id === 'ph_susya_rise'
          ? { subjectKind: 'susya' as const, eraActive: true }
          : daily[0].id === 'ph_tun_selfie'
            ? { subjectKind: 'tikhon_tun' as const, isTun: true }
            : daily[0].id === 'ph_mycelium_glow'
              ? { chapter: 7 as const }
              : daily[0].id === 'ph_roof_updraft'
                ? { chapter: 9 as const }
                : daily[0].id === 'ph_frost_thaw'
                  ? { chapter: 12 as const }
                  : daily[0].id === 'ph_three_suns_astrolabe'
                    ? { chapter: 14 as const }
                    : { chapter: 2 as const, weather: 'rain' as const };
  const shot = submitPhoto(s, 412, matchingMeta);
  assert.equal(shot.completedId, daily[0].id);
  assert.equal(shot.nextState.dustCount, s.dustCount + 1);

  // Achievements evaluate all 19 definitions cleanly
  assert.equal(ACHIEVEMENTS.length, 19);
  const achRes = evaluateAchievements(dewRes.nextState);
  assert.ok(achRes.newIds.includes('ach_synoptic'));
  assert.ok(achRes.newIds.includes('ach_manor'));
  assert.ok(achRes.newIds.includes('ach_monday'));
});

test('computeTikhonFaceExpression drives upperLipLift, lowerLipDrop, and pupilDilation cleanly', () => {
  const calm = computeTikhonFaceExpression({ time: 1.0, speed: 0, isTun: false });
  assert.ok(Number.isFinite(calm.upperLipLift) && Number.isFinite(calm.lowerLipDrop));
  assert.ok(calm.pupilDilation >= 0.7 && calm.pupilDilation <= 1.4);

  const talk = computeTikhonFaceExpression({
    time: 1.2,
    speed: 0,
    isTun: false,
    isSpeaking: true,
    nearFood: true,
  });
  assert.ok(talk.upperLipLift >= 0.05 && talk.lowerLipDrop >= 0.12);
  assert.ok(talk.pupilDilation > calm.pupilDilation, 'curious speaking near food dilates pupils');

  const stress = computeTikhonFaceExpression({
    time: 1.0,
    speed: 1.0,
    isTun: false,
    isGustWarning: true,
  });
  assert.ok(stress.pupilDilation < calm.pupilDilation, 'wind gust alert constricts pupils');
});

test('computeTikhonGaitAndPose supports 3-beat fencing comboStep, sustained glideHolding, and distal claw curl/wave', () => {
  const sustainedGlide = computeTikhonGaitAndPose({
    time: 2.0,
    distanceTraveled: 4.0,
    speed: 4.5,
    velY: -1.8,
    isGrounded: false,
    isTun: false,
    glideHolding: true,
  });
  assert.ok(sustainedGlide.glideWeight >= 0.76);

  const beat0 = computeTikhonGaitAndPose({
    time: 1.0,
    distanceTraveled: 0,
    speed: 0,
    isTun: false,
    actionGesture: 'flourish',
    actionProgress: 0.45,
    comboStep: 0,
  });
  const beat1 = computeTikhonGaitAndPose({
    time: 1.0,
    distanceTraveled: 0,
    speed: 0,
    isTun: false,
    actionGesture: 'flourish',
    actionProgress: 0.45,
    comboStep: 1,
  });
  const beat2 = computeTikhonGaitAndPose({
    time: 1.0,
    distanceTraveled: 0,
    speed: 0,
    isTun: false,
    actionGesture: 'flourish',
    actionProgress: 0.45,
    comboStep: 2,
  });

  assert.ok(beat0.legFrames[0].hipSwing > beat1.legFrames[0].hipSwing);
  assert.ok(beat1.legFrames[1].hipSwing > beat0.legFrames[1].hipSwing);
  assert.ok(beat2.legFrames[0].hipSwing > 0.7 && beat2.legFrames[1].hipSwing > 0.7);
  assert.ok(beat0.legFrames.every((lf) => Number.isFinite(lf.clawCurlDistal) && Number.isFinite(lf.fingerWave)));
});

test('Guide Mode: save state defaults to full, preserves subtle/off on hydration, and builds checklists for Chapters 1..14', () => {
  const fresh = createInitialSaveState();
  assert.equal(fresh.guideMode, 'full');

  // Legacy saves without guideMode upgrade smoothly to 'full'
  assert.equal(hydrateSaveState({ chapter: 2 }).guideMode, 'full');
  assert.equal(hydrateSaveState({ chapter: 2, guideMode: 'subtle' }).guideMode, 'subtle');
  assert.equal(hydrateSaveState({ chapter: 2, guideMode: 'off' }).guideMode, 'off');

  // Verify Chapters 1..14 checklists reflect live puzzle counters & exit readiness
  for (const ch of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const) {
    const s = createInitialSaveState();
    s.chapter = ch;
    const list = buildObjectiveChecklist(s);
    assert.ok(list.length >= 3, `Chapter ${ch} checklist should have steps`);
    assert.equal(list[list.length - 1].kind, 'exit');
    assert.equal(list[list.length - 1].current, 0);
  }

  const ch1 = createInitialSaveState();
  ch1.puzzles.ch1BubbleTalked = true;
  ch1.puzzles.ch1ChannelsDug = 2;
  const listProgress = buildObjectiveChecklist(ch1);
  assert.equal(listProgress[0].done, true);
  assert.equal(listProgress[1].done, false);
  assert.equal(listProgress[1].current, 2);
  assert.equal(listProgress[1].total, 3);

  ch1.puzzles.ch1ChannelsDug = 3;
  ch1.puzzles.ch1RecipeFound = true;
  const listDone = buildObjectiveChecklist(ch1);
  assert.equal(listDone[1].done, true);
  assert.equal(listDone[2].done, true);
  assert.equal(listDone[3].current, 1);

  const markerNone = computeGuideMarker(null, 0, 1.0, 5);
  assert.equal(markerNone.visible, false);

  const markerActive = computeGuideMarker({ x: 3, z: -8 }, 0.5, 1.0, 12);
  assert.equal(markerActive.visible, true);
  assert.equal(markerActive.x, 3);
  assert.equal(markerActive.z, -8);
  assert.ok(markerActive.y > 1.7);
  assert.ok(markerActive.scale >= 0.9 && markerActive.scale <= 1.4);

  const onScreenArrow = computeEdgeArrow({ x: 0.2, y: -0.3 }, true);
  assert.equal(onScreenArrow.visible, false);

  const offRightArrow = computeEdgeArrow({ x: 2.5, y: 0.0 }, false);
  assert.equal(offRightArrow.visible, true);
  assert.ok(Math.abs(offRightArrow.x - 0.88) < 0.05 && Math.abs(offRightArrow.x) <= 0.9);
  assert.ok(Math.abs(offRightArrow.angleRad) < 0.01);

  const offUpArrow = computeEdgeArrow({ x: 0, y: 3.0 }, false);
  assert.equal(offUpArrow.visible, true);
  assert.ok(offUpArrow.y <= 0.9 && offUpArrow.y > 0.8);
  assert.ok(Math.abs(offUpArrow.angleRad - -Math.PI / 2) < 0.01);

  const arrowScratch = { visible: true, x: 9, y: 9, angleRad: 9 };
  const reused = computeEdgeArrow({ x: 0.1, y: 0.1 }, true, arrowScratch);
  assert.equal(reused, arrowScratch);
  assert.equal(reused.visible, false);
  assert.equal(reused.x, 0);
});

test('Finite guards keep hydrateSaveState, stepResources, and selectWaypointTarget resilient to NaN inputs', () => {
  const dirty = hydrateSaveState({
    moisture: Number.NaN,
    chewingEnergy: 999,
    calmBuffSeconds: -5,
    denStreak: Number.POSITIVE_INFINITY,
  });
  assert.ok(Number.isFinite(dirty.moisture) && dirty.moisture >= 0);
  assert.equal(dirty.chewingEnergy, 100);
  assert.equal(dirty.calmBuffSeconds, 0);
  assert.equal(dirty.denStreak, 0);

  const stepped = stepResources(Number.NaN, 50, Number.NaN, { speedMultiplier: 1, moistureDrainRate: 1, chewingDrainRate: 1 }, false);
  assert.equal(stepped.moisture, 0);
  assert.equal(stepped.triggeredBadDay, true);
  assert.equal(stepped.chewingEnergy, 50);

  const wp = selectWaypointTarget(
    createInitialSaveState(),
    [{ id: 'npc_bubble', kind: 'npc', npcKind: 'bubble', x: 3, z: -4 }],
    { x: 0, z: -15 },
    { x: Number.NaN, z: Number.NaN }
  );
  assert.equal(wp?.id, 'npc_bubble');
});

test('Zero-GC gameLogic tick overloads match fresh allocations and preserve invariant references', () => {
  const microScratch = { kind: 'neutral' as const, drainFactor: 1 };
  const microRef = evaluateMicroClimate(1, -5.5, 2.5, microScratch);
  assert.equal(microRef, microScratch);
  assert.deepEqual(microRef, evaluateMicroClimate(1, -5.5, 2.5));

  const modParams = {
    difficulty: 'barrel' as const,
    character: 'bubble' as const,
    isTun: false,
    isJelly: true,
    legsCount: 7,
    stickyFeetUpgrade: true,
    chapter: 5 as const,
    calmBuffActive: true,
    microClimateFactor: 1.25,
  };
  const modScratch = { speedMultiplier: 0, moistureDrainRate: 0, chewingDrainRate: 0 };
  const modRef = computeModifiers(modParams, modScratch);
  assert.equal(modRef, modScratch);
  assert.deepEqual(modRef, computeModifiers(modParams));

  const resScratch = { moisture: 0, chewingEnergy: 0, triggeredBadDay: false, jellyDepleted: false };
  const resRef = stepResources(42, 0.05, 0.25, modRef, true, resScratch);
  assert.equal(resRef, resScratch);
  assert.deepEqual(resRef, stepResources(42, 0.05, 0.25, modRef, true));
  assert.equal(resRef.jellyDepleted, true);

  const lampScratch = { lampOn: false, lightFactor: 0 };
  const lampRef = evaluateFridgeLampCycle(13.2, lampScratch);
  assert.equal(lampRef, lampScratch);
  assert.deepEqual(lampRef, evaluateFridgeLampCycle(13.2));

  const chaoticScratch = { eraActive: false, sunRisesSoFar: 0, nextRiseIn: 0 };
  const chaoticRef = evaluateChaoticEraCycle(295, chaoticScratch);
  assert.equal(chaoticRef, chaoticScratch);
  assert.deepEqual(chaoticRef, evaluateChaoticEraCycle(295));

  const s = createInitialSaveState();
  const qhScratch = { progress: 0, completed: false, nextState: s };
  const qhRef = updateQuietHour(s, 0.5, { isTun: true, movedDistance: 0, totalSecondsStill: 12 }, qhScratch);
  assert.equal(qhRef, qhScratch);
  assert.equal(qhRef.completed, false);
  assert.equal(qhRef.nextState, s);
  assert.equal(qhRef.progress, updateQuietHour(s, 0.5, { isTun: true, movedDistance: 0, totalSecondsStill: 12 }).progress);
});

test('Chapters 7-14 mechanics: thermal updrafts, dew bounce pads, frost chill exposure, canals, checklists, and expansion achievements', () => {
  // Thermal updraft columns (Ch. 9, 10, 13)
  assert.equal(evaluateThermalUpdraft(9, 0, -5).active, true);
  assert.ok(evaluateThermalUpdraft(9, 0, -5).liftVelocity > 5);
  assert.equal(evaluateThermalUpdraft(9, 12, 12).active, false);
  assert.equal(evaluateThermalUpdraft(10, -6, -7).active, true);
  assert.equal(evaluateThermalUpdraft(13, 6, -10).active, true);
  assert.equal(evaluateThermalUpdraft(7, 0, -5).active, false);

  // Dew bounce pads (Ch. 9 & 10)
  assert.equal(evaluateDewPadBounce(9, -5, -6.5), true);
  assert.equal(evaluateDewPadBounce(9, 0, 0), false);
  assert.equal(evaluateDewPadBounce(10, 5.5, -11.5), true);

  // Frost cold exposure in Ch. 12: warm moss pockets (dew_oasis), Tun, and Hydro-Jelly protect Tikhon
  assert.equal(isFrostColdExposure(12, 'neutral', false, false), true);
  assert.equal(isFrostColdExposure(12, 'dew_oasis', false, false), false);
  assert.equal(isFrostColdExposure(12, 'neutral', true, false), false);
  assert.equal(isFrostColdExposure(12, 'neutral', false, true), false);
  assert.equal(isFrostColdExposure(11, 'neutral', false, false), false);

  // Aquatic zones across Ch. 7, Ch. 11 meandering leaf canal, and Ch. 12 spring thaw pool
  assert.equal(isAquaticZone(7, 2, -10, false), true);
  assert.equal(isAquaticZone(7, 11, -10, false), false);
  assert.equal(isAquaticZone(11, -Math.sin(-10 * 0.14) * 5, -10, false), true);
  assert.equal(isAquaticZone(12, 0, -8, false), true);

  // Ch. 7-14 exit readiness, progress ratios, and waypoint targeting
  const s = createInitialSaveState();
  s.chapter = 8;
  assert.equal(isChapterExitReady(s), false);
  assert.equal(getChapterProgressRatio(s), 0);
  const wp8 = selectWaypointTarget(
    s,
    [
      { id: 'puz_ch8_sp1', kind: 'puzzle', puzzleTag: 'ch8_spore', position: { x: 4, z: -6 }, collected: false },
      { id: 'puz_ch8_worm', kind: 'puzzle', puzzleTag: 'ch8_worm', position: { x: 0, z: -15 }, collected: false },
      { id: 'exit_ch8', kind: 'exit', position: { x: 0, z: -24 }, collected: false },
    ],
    { x: 0, z: -24 },
    { x: 0, z: 0 }
  );
  assert.equal(wp8?.id, 'puz_ch8_sp1');

  s.puzzles.ch8SporeNodes = 3;
  s.puzzles.ch8WormBridge = true;
  assert.equal(isChapterExitReady(s), true);
  assert.equal(getChapterProgressRatio(s), 1);

  s.chapter = 14;
  s.puzzles.ch14SunBeacons = 3;
  s.puzzles.ch14ChaoticPhase = true;
  assert.equal(isChapterExitReady(s), false);
  s.puzzles.ch14ColonyAwakened = true;
  assert.equal(isChapterExitReady(s), true);

  // Expansion achievements evaluate cleanly
  s.puzzles.ch9Vanes = 3;
  s.puzzles.ch10Prisms = 3;
  s.puzzles.ch12IceLenses = 3;
  s.puzzles.ch12ElderSpring = true;
  s.puzzles.ch13SiphonValves = 3;
  s.completedGame = true;
  s.collectedRelicIds = Array.from({ length: 14 }, (_, idx) => `relic_${idx + 1}`);
  const ach = evaluateAchievements(s);
  assert.ok(ach.newIds.includes('ach_subsoil_healer'));
  assert.ok(ach.newIds.includes('ach_sky_glider'));
  assert.ok(ach.newIds.includes('ach_seasons_walked'));
  assert.ok(ach.newIds.includes('ach_siphon_acoustician'));
  assert.ok(ach.newIds.includes('ach_expansion_finale'));
  assert.ok(ach.newIds.includes('ach_all_relics_14'));
});

test('evaluateThermalUpdraft supports zero-GC scratch overload and withstands non-finite coordinates', () => {
  const scratch = { active: true, liftVelocity: 99 };
  const activeRef = evaluateThermalUpdraft(9, 0, -5, scratch);
  assert.strictEqual(activeRef, scratch);
  assert.equal(activeRef.active, true);
  assert.ok(activeRef.liftVelocity > 5);

  const inactiveRef = evaluateThermalUpdraft(9, Number.NaN, Number.POSITIVE_INFINITY, scratch);
  assert.strictEqual(inactiveRef, scratch);
  assert.equal(inactiveRef.active, false);
  assert.equal(inactiveRef.liftVelocity, 0);

  const ch7Ref = evaluateThermalUpdraft(7, 0, -5, scratch);
  assert.strictEqual(ch7Ref, scratch);
  assert.equal(ch7Ref.active, false);
  assert.equal(ch7Ref.liftVelocity, 0);
});

test('updateQuietHour, evaluateDewPadBounce, evaluateMicroClimate, and evaluateThreeDropLayout resist NaN/negative inputs', () => {
  const s = createInitialSaveState();
  const qh = updateQuietHour(s, Number.NaN, {
    isTun: true,
    movedDistance: Number.NaN,
    totalSecondsStill: -15,
  });
  assert.equal(qh.progress, 0);
  assert.equal(qh.completed, false);
  assert.strictEqual(qh.nextState, s);

  assert.equal(evaluateDewPadBounce(9, Number.NaN, -6.5), false);
  assert.equal(evaluateDewPadBounce(10, 5.5, Number.POSITIVE_INFINITY), false);

  const mcCh12 = evaluateMicroClimate(12, Number.NaN, Number.NaN);
  assert.equal(mcCh12.kind, 'neutral');
  assert.equal(mcCh12.drainFactor, 1.38);

  const nanDropRes = evaluateThreeDropLayout(
    [
      { x: Number.NaN, z: SUSYA_SILL_POS.z },
      { x: SUSYA_SILL_POS.x - 1.9, z: SUSYA_SILL_POS.z - 1.1 },
      { x: SUSYA_SILL_POS.x + 1.9, z: SUSYA_SILL_POS.z - 1.1 },
    ],
    SUSYA_SILL_POS
  );
  assert.equal(nanDropRes.anglesOk, false);
});

test('selectAmbientWhisper zero-GC selection respects chapter/flag gates and non-finite dayCount', () => {
  const s = createInitialSaveState();
  assert.equal(selectAmbientWhisper(s, 'semyon', 412), null);
  s.chapter = 6;
  const whisper = selectAmbientWhisper(s, 'elder', Number.NaN);
  assert.ok(whisper && whisper.npc === 'elder');
  const postSusya = { ...s, puzzles: { ...s.puzzles, ch5SusyaRehydrated: true } };
  const sushenWhisper = selectAmbientWhisper(postSusya, 'sushen', 501);
  assert.ok(sushenWhisper && sushenWhisper.npc === 'sushen');
});

test('Guide Mode direction formatting & bilingual step advice cover all 14 chapters cleanly', () => {
  assert.equal(formatRelativeDirection(null, true), null);
  assert.equal(formatRelativeDirection(Number.NaN, false), null);
  assert.equal(formatRelativeDirection(0, true), 'прямо впереди');
  assert.equal(formatRelativeDirection(Math.PI / 2, false), 'to the right');
  assert.equal(formatRelativeDirection(-Math.PI / 2, true), 'слева');
  assert.equal(formatRelativeDirection(Math.PI, false), 'behind you');

  for (const ch of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const) {
    const s = createInitialSaveState();
    s.chapter = ch;
    const steps = buildObjectiveChecklist(s);
    for (const step of steps) {
      const ru = getGuideStepAdvice(ch, step.id, true);
      const en = getGuideStepAdvice(ch, step.id, false);
      assert.ok(ru.whatToDo.length > 8 && ru.whereToGo.length > 8);
      assert.ok(en.whatToDo.length > 8 && en.whereToGo.length > 8);
    }
  }
});

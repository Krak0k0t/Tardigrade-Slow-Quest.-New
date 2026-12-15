import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTER_META } from '../data/chaptersData';
import { audioEngine } from '../game/audioEngine';
import { clampFloatingWindowPosition } from '../game/cameraMath';
import { buildObjectiveChecklist, getWittyDefaultObjectName, paginateDialogueText } from '../game/gameLogic';
import { ActiveDialogue, GameSaveState, GameSettings, HudSnapshot, InputMode } from '../game/types';
import { pickText, TranslationKeys } from '../i18n/translations';

export interface GameHUDProps {
  t: TranslationKeys;
  settings: GameSettings;
  saveState: GameSaveState;
  hud: HudSnapshot;
  dialogue: ActiveDialogue | null;
  toastText: string | null;
  chapterReadyBanner: boolean;
  exitUnlockBanner?: boolean;
  inputMode: InputMode;
  isCompactUi: boolean;
  isLandscapePhone: boolean;
  isMobileDevice?: boolean;
  isPhotoMode: boolean;
  onTogglePhotoMode: () => void;
  onJump: () => void;
  onTun: () => void;
  onJelly: () => void;
  onSense: () => void;
  onInteract: () => void;
  onResetCamera: () => void;
  onOpenDiary: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onStickMove: (x: number, y: number) => void;
  onDialogueChoice: (choiceId: string) => void;
  onNameDroplet: (id: string, type: 'droplet' | 'dust', name: string) => void;
  onAdvanceDialogue?: () => void;
  onCloseDialogue: () => void;
  onCapturePhoto?: () => void;
  onProceedNextChapter: () => void;
}

function formatWorldPromptLabel(raw: string, t: TranslationKeys): string {
  if (raw === 'webNodePrompt') return t.webNodePrompt;
  if (raw === 'prompt_droplet') return t.dropletPrompt;
  if (raw === 'prompt_algae') return t.algaePrompt;
  if (raw === 'prompt_dust') return t.dustPrompt;
  if (raw === 'relicPrompt') return t.relicPrompt;
  if (raw === 'lorePrompt') return t.lorePrompt;
  if (raw === 'susyaPrompt') return t.susyaPrompt;
  if (raw === 'Travel to Next Biome') return t.proceedNextChapter;
  return raw;
}

const VIGNETTE_BG_DANGER =
  'radial-gradient(circle at center, transparent 58%, rgba(217, 119, 6, 0.24) 100%)';
const VIGNETTE_BG_OASIS =
  'radial-gradient(circle at center, transparent 62%, rgba(56, 189, 248, 0.16) 100%)';
const VIGNETTE_BG_DRAFT =
  'radial-gradient(circle at center, transparent 62%, rgba(249, 115, 22, 0.15) 100%)';

export function useHudController(
  props: GameHUDProps,
  options: { maxCharsPerPage: number; dragMargin: number; includeMobileStep?: boolean }
) {
  const {
    t,
    settings,
    saveState,
    hud,
    dialogue,
    inputMode,
    onAdvanceDialogue,
    onCloseDialogue,
  } = props;
  const { maxCharsPerPage, dragMargin, includeMobileStep = false } = options;

  const [dropletNameInput, setDropletNameInput] = useState('');
  const [dialoguePage, setDialoguePage] = useState(0);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const dialogueCardRef = useRef<HTMLElement | null>(null);
  const dragSessionRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    width: number;
    height: number;
  } | null>(null);

  const lang = settings.language;
  const isRu = lang === 'ru' || lang === 'uk';
  const guideMode = hud.guideMode ?? saveState.guideMode ?? 'full';
  const meta = CHAPTER_META[saveState.chapter];
  const objectiveText = pickText(lang, meta.objectiveSummary);
  const [typedObjective, setTypedObjective] = useState(objectiveText);

  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (settings.reducedEffects || guideMode !== 'off') {
      setTypedObjective(objectiveText);
      return;
    }
    setTypedObjective('');
    let idx = 0;
    const timer = window.setInterval(() => {
      idx = Math.min(objectiveText.length, idx + 4);
      setTypedObjective(objectiveText.slice(0, idx));
      if (idx >= objectiveText.length) {
        window.clearInterval(timer);
      }
    }, 30);
    return () => window.clearInterval(timer);
  }, [objectiveText, settings.reducedEffects, guideMode]);

  useEffect(() => {
    if (dialogue?.canNameEntity) {
      setDropletNameInput(
        getWittyDefaultObjectName(dialogue.canNameEntity.id, dialogue.canNameEntity.type, lang)
      );
    } else {
      setDropletNameInput('');
    }
  }, [dialogue?.canNameEntity, dialogue?.textKey, lang]);

  const hasDialogue = Boolean(dialogue);
  const hasDragPos = Boolean(dragPos);

  useEffect(() => {
    dragCleanupRef.current?.();
    dragCleanupRef.current = null;
    setDragPos(null);
    setDialoguePage(0);
    dragSessionRef.current = null;
    return () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, [dialogue?.textKey, dialogue?.speakerKey, dialogue?.fallbackText, hasDialogue]);

  const dialoguePages = useMemo(() => {
    if (!dialogue) return [];
    const raw = dialogue.fallbackText ?? dialogue.textKey;
    return paginateDialogueText(raw, maxCharsPerPage);
  }, [dialogue, maxCharsPerPage]);

  const totalDialoguePages = Math.max(1, dialoguePages.length);
  const safeDialoguePage = Math.min(dialoguePage, totalDialoguePages - 1);
  const isLastDialoguePage = safeDialoguePage >= totalDialoguePages - 1;
  const hasPrevDialoguePage = safeDialoguePage > 0;
  const hasBlockingChoices = Boolean(dialogue?.choices && dialogue.choices.length > 0);

  const handlePrevDialogue = useCallback(() => {
    if (!dialogue || safeDialoguePage <= 0) return;
    audioEngine.playMenuClick('moss');
    setDialoguePage((p) => Math.max(0, p - 1));
  }, [dialogue, safeDialoguePage]);

  const handleAdvanceDialogue = useCallback(() => {
    if (!dialogue) return;
    if (!isLastDialoguePage) {
      audioEngine.playMenuClick('moss');
      setDialoguePage((p) => Math.min(totalDialoguePages - 1, p + 1));
      return;
    }
    if (!hasBlockingChoices) {
      audioEngine.playMenuClick('moss');
      if (dialogue.hasNextNode && onAdvanceDialogue) {
        onAdvanceDialogue();
      } else {
        onCloseDialogue();
      }
    }
  }, [
    dialogue,
    isLastDialoguePage,
    totalDialoguePages,
    hasBlockingChoices,
    onAdvanceDialogue,
    onCloseDialogue,
  ]);

  useEffect(() => {
    if (!dialogue) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      e.preventDefault();
      e.stopPropagation();
      handleAdvanceDialogue();
    };
    const onGamepadA = () => handleAdvanceDialogue();
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('tardigrade-gamepad-a', onGamepadA);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('tardigrade-gamepad-a', onGamepadA);
    };
  }, [dialogue, handleAdvanceDialogue]);

  useEffect(() => {
    if (!dialogue || !dragPos) return;
    const onResize = () => {
      setDragPos((prev) => {
        if (!prev) return null;
        const rect = dialogueCardRef.current?.getBoundingClientRect();
        return clampFloatingWindowPosition(
          prev.x,
          prev.y,
          rect?.width || 300,
          rect?.height || 180,
          window.innerWidth,
          window.innerHeight,
          dragMargin
        );
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && dialogueCardRef.current) {
      ro = new ResizeObserver(onResize);
      ro.observe(dialogueCardRef.current);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      ro?.disconnect();
    };
  }, [hasDialogue, hasDragPos, dragMargin]);

  const startDialogueDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = dialogueCardRef.current;
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = el.getBoundingClientRect();
    const initial = clampFloatingWindowPosition(
      rect.left,
      rect.top,
      rect.width,
      rect.height,
      window.innerWidth,
      window.innerHeight,
      dragMargin
    );
    setDragPos(initial);
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: initial.x,
      origY: initial.y,
      width: rect.width,
      height: rect.height,
    };

    const onMove = (ev: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (!sess || ev.pointerId !== sess.pointerId) return;
      const next = clampFloatingWindowPosition(
        sess.origX + (ev.clientX - sess.startClientX),
        sess.origY + (ev.clientY - sess.startClientY),
        sess.width,
        sess.height,
        window.innerWidth,
        window.innerHeight,
        dragMargin
      );
      setDragPos(next);
    };

    const cleanupDrag = () => {
      dragSessionRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      if (dragCleanupRef.current === cleanupDrag) {
        dragCleanupRef.current = null;
      }
    };

    const onEnd = (ev: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (sess && ev.pointerId !== sess.pointerId) return;
      cleanupDrag();
    };

    dragCleanupRef.current?.();
    dragCleanupRef.current = cleanupDrag;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  }, [dragMargin]);

  const composurePips = hud.moisture > 65 ? 3 : hud.moisture > 30 ? 2 : hud.moisture > 5 ? 1 : 0;
  const isStressed = !settings.reducedEffects && (hud.moisture < 25 || hud.baronGustWarning);
  const showShapeBadge = settings.colorblindMode !== 'none';

  const lowMoistureDanger = hud.moisture < 28 && !hud.isTun;
  const gustDanger = hud.baronGustWarning || hud.baronGustActive;
  const showVignette =
    !settings.reducedEffects &&
    (lowMoistureDanger || gustDanger || hud.microClimate !== 'neutral');

  const vignetteBg = !showVignette
    ? undefined
    : gustDanger || lowMoistureDanger
      ? VIGNETTE_BG_DANGER
      : hud.microClimate === 'dew_oasis'
        ? VIGNETTE_BG_OASIS
        : VIGNETTE_BG_DRAFT;

  const activePromptLabel = hud.nearbyPrompt
    ? formatWorldPromptLabel(hud.nearbyPrompt.labelKey, t)
    : hud.hoveredLabel
      ? formatWorldPromptLabel(hud.hoveredLabel, t)
      : null;

  const isTouch = inputMode === 'touch';
  const isGamepad = inputMode === 'gamepad';

  const advanceHint = isTouch
    ? isRu
      ? 'Коснитесь · Далее'
      : 'Tap · Next'
    : isGamepad
      ? isRu
        ? 'Кнопка A · Далее'
        : 'Button A · Next'
      : isRu
        ? 'Пробел или ЛКМ · Далее'
        : 'Space or Click · Next';

  const nextLabel =
    isLastDialoguePage && !dialogue?.hasNextNode
      ? isRu
        ? 'Понятно'
        : 'Done'
      : isRu
        ? 'Далее'
        : 'Next';

  const targetDistance = hud.targetDistance ?? null;
  const exitDestSubtitle = t[`ch${saveState.chapter}_dest` as keyof TranslationKeys];
  const activeMobileStep = useMemo(() => {
    if (!includeMobileStep) return null;
    const checklist = buildObjectiveChecklist(saveState);
    return checklist.find((it) => !it.done) ?? checklist[checklist.length - 1] ?? null;
  }, [includeMobileStep, saveState.chapter, saveState.puzzles]);

  return {
    lang,
    isRu,
    typedObjective,
    guideMode,
    targetDistance,
    exitDestSubtitle,
    dropletNameInput,
    setDropletNameInput,
    dialoguePages,
    totalDialoguePages,
    safeDialoguePage,
    isLastDialoguePage,
    hasPrevDialoguePage,
    hasBlockingChoices,
    handlePrevDialogue,
    handleAdvanceDialogue,
    dragPos,
    dialogueCardRef,
    startDialogueDrag,
    composurePips,
    isStressed,
    showShapeBadge,
    showVignette,
    vignetteBg,
    activePromptLabel,
    advanceHint,
    nextLabel,
    activeMobileStep,
  };
}

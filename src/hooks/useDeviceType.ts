import { useEffect, useState } from 'react';
import { classifyDeviceType, isPrimaryTouchCapabilities } from '../game/cameraMath';

const MOBILE_UA_RE =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|HarmonyOS|Silk|Kindle/i;

function subscribeMediaQuery(mq: MediaQueryList | undefined, handler: () => void): () => void {
  if (!mq) return () => {};
  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }
  if (typeof mq.addListener === 'function') {
    mq.addListener(handler);
    return () => mq.removeListener(handler);
  }
  return () => {};
}

export function detectHasTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    (navigator.maxTouchPoints ?? 0) > 0 ||
    (window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
    (window.matchMedia?.('(any-pointer: coarse)').matches ?? false) ||
    (window.matchMedia?.('(hover: none)').matches ?? false) ||
    MOBILE_UA_RE.test(navigator.userAgent ?? '')
  );
}

export function detectIsPrimaryTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent ?? '';
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hoverNone = window.matchMedia?.('(hover: none)').matches ?? false;
  const anyFinePointer = window.matchMedia?.('(any-pointer: fine)').matches ?? false;
  const mobileUa =
    MOBILE_UA_RE.test(ua) ||
    Boolean((navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile);
  const ipadDesktopUa = /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
  const hasTouch = detectHasTouch();
  return isPrimaryTouchCapabilities({
    hasTouch,
    coarsePointer,
    hoverNone,
    anyFinePointer,
    mobileUa,
    ipadDesktopUa,
  });
}

export interface DeviceTypeState {
  deviceType: 'mobile' | 'desktop';
  isMobile: boolean;
  isPrimaryTouch: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

function readViewportSize(): { w: number; h: number } {
  if (typeof window === 'undefined') return { w: 1280, h: 720 };
  const w = Math.max(
    1,
    Math.round(window.innerWidth || document.documentElement?.clientWidth || window.visualViewport?.width || 1280)
  );
  const h = Math.max(
    1,
    Math.round(window.innerHeight || document.documentElement?.clientHeight || window.visualViewport?.height || 720)
  );
  return { w, h };
}

export function useDeviceType(): DeviceTypeState {
  const [state, setState] = useState<DeviceTypeState>(() => {
    const { w, h } = readViewportSize();
    const isPrimaryTouch = detectIsPrimaryTouchDevice();
    const isMobile = classifyDeviceType(w, detectHasTouch()) || isPrimaryTouch || w <= 768;
    return {
      deviceType: isMobile ? 'mobile' : 'desktop',
      isMobile,
      isPrimaryTouch,
      viewportWidth: w,
      viewportHeight: h,
    };
  });

  useEffect(() => {
    const mqCoarse = window.matchMedia?.('(pointer: coarse)');
    const mqAnyCoarse = window.matchMedia?.('(any-pointer: coarse)');
    const mqHover = window.matchMedia?.('(hover: none)');
    const mqAnyFine = window.matchMedia?.('(any-pointer: fine)');
    const mqNarrow = window.matchMedia?.('(max-width: 768px)');

    const ua = navigator.userAgent ?? '';
    const mobileUa =
      MOBILE_UA_RE.test(ua) ||
      Boolean((navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile);
    const ipadDesktopUa = /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
    const hasTouchApi = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;

    const onResize = () => {
      const { w, h } = readViewportSize();
      const coarsePointer = mqCoarse?.matches ?? false;
      const hoverNone = mqHover?.matches ?? false;
      const anyFinePointer = mqAnyFine?.matches ?? false;
      const hasTouch =
        hasTouchApi || coarsePointer || (mqAnyCoarse?.matches ?? false) || hoverNone || mobileUa;
      const nextPrimaryTouch = isPrimaryTouchCapabilities({
        hasTouch,
        coarsePointer,
        hoverNone,
        anyFinePointer,
        mobileUa,
        ipadDesktopUa,
      });
      const nextMobile = classifyDeviceType(w, hasTouch) || nextPrimaryTouch || w <= 768;
      setState((prev) => {
        if (
          prev.isMobile === nextMobile &&
          prev.isPrimaryTouch === nextPrimaryTouch &&
          prev.viewportWidth === w &&
          prev.viewportHeight === h
        ) {
          return prev;
        }
        return {
          deviceType: nextMobile ? 'mobile' : 'desktop',
          isMobile: nextMobile,
          isPrimaryTouch: nextPrimaryTouch,
          viewportWidth: w,
          viewportHeight: h,
        };
      });
    };

    onResize();
    const unsubCoarse = subscribeMediaQuery(mqCoarse, onResize);
    const unsubHover = subscribeMediaQuery(mqHover, onResize);
    const unsubNarrow = subscribeMediaQuery(mqNarrow, onResize);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      unsubCoarse();
      unsubHover();
      unsubNarrow();
    };
  }, []);

  return state;
}



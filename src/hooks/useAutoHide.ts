import { useCallback, useEffect, useRef, useState } from 'react';

export interface AutoHideController {
  isVisible: boolean;
  reveal: () => void;
}

/**
 * Auto-hides an overlay bar after `timeoutMs` (default 1500ms) when `enabled` is true.
 * When `enabled` is false, keeps the bar permanently visible without scheduling timers.
 */
export function useAutoHide(enabled: boolean, timeoutMs = 1500): AutoHideController {
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<number | null>(null);

  const reveal = useCallback(() => {
    setVisible(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (enabled) {
      timerRef.current = window.setTimeout(() => {
        setVisible(false);
        timerRef.current = null;
      }, timeoutMs);
    }
  }, [enabled, timeoutMs]);

  useEffect(() => {
    if (!enabled) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setVisible(true);
      return;
    }
    reveal();
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [enabled, reveal]);

  return {
    isVisible: !enabled || visible,
    reveal,
  };
}

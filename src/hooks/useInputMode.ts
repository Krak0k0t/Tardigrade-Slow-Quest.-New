import { useEffect, useRef, useState } from 'react';
import { resolveNextInputMode } from '../game/gameLogic';
import { InputMode } from '../game/types';
import { detectHasTouch, detectIsPrimaryTouchDevice } from './useDeviceType';

const NON_KEYBOARD_MOBILE_CODES = new Set([
  '',
  'Unidentified',
  'VolumeUp',
  'VolumeDown',
  'AudioVolumeUp',
  'AudioVolumeDown',
  'AudioVolumeMute',
  'BrowserBack',
  'GoBack',
  'Power',
]);

function hasAnyConnectedGamepad(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return false;
  }
  try {
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (gp && gp.connected) return true;
    }
    return false;
  } catch {
    return false;
  }
}

function detectInitialInputMode(): InputMode {
  if (hasAnyConnectedGamepad()) return 'gamepad';
  if (detectHasTouch()) return 'touch';
  return 'desktop';
}

export function useInputMode(): InputMode {
  const [inputMode, setInputMode] = useState<InputMode>(detectInitialInputMode);
  const modeRef = useRef<InputMode>(inputMode);
  modeRef.current = inputMode;

  const lastTouchMsRef = useRef<number>(0);
  const lastMouseRef = useRef<{ hasPrev: boolean; x: number; y: number }>({
    hasPrev: false,
    x: 0,
    y: 0,
  });
  const hasGamepadRef = useRef<boolean>(hasAnyConnectedGamepad());

  useEffect(() => {
    let gpPollId: number | null = null;

    const updateMode = (next: InputMode) => {
      if (next !== modeRef.current) {
        modeRef.current = next;
        setInputMode(next);
      }
    };

    const stopGamepadPoll = () => {
      if (gpPollId !== null) {
        window.clearInterval(gpPollId);
        gpPollId = null;
      }
    };

    const pollConnectedGamepads = () => {
      if (!hasAnyConnectedGamepad()) {
        hasGamepadRef.current = false;
        stopGamepadPoll();
        return;
      }
      hasGamepadRef.current = true;
      if (typeof navigator.getGamepads !== 'function') return;
      const pads = navigator.getGamepads();
      for (let p = 0; p < pads.length; p++) {
        const pad = pads[p];
        if (!pad || !pad.connected) continue;
        let active = false;
        for (let a = 0; a < pad.axes.length; a++) {
          if (Math.abs(pad.axes[a]) > 0.28) {
            active = true;
            break;
          }
        }
        if (!active) {
          for (let b = 0; b < pad.buttons.length; b++) {
            const btn = pad.buttons[b];
            if (btn.pressed || btn.value > 0.5) {
              active = true;
              break;
            }
          }
        }
        if (active) {
          updateMode(
            resolveNextInputMode('gamepadactive', {
              currentMode: modeRef.current,
              lastTouchMs: lastTouchMsRef.current,
              nowMs: performance.now(),
            })
          );
          break;
        }
      }
    };

    const startGamepadPoll = () => {
      if (gpPollId !== null) return;
      gpPollId = window.setInterval(pollConnectedGamepads, 160);
    };

    const onTouchActivity = () => {
      lastTouchMsRef.current = performance.now();
      updateMode(
        resolveNextInputMode('touchstart', {
          currentMode: modeRef.current,
          lastTouchMs: lastTouchMsRef.current,
          nowMs: lastTouchMsRef.current,
        })
      );
    };

    const onPointerTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        onTouchActivity();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (NON_KEYBOARD_MOBILE_CODES.has(e.code)) return;
      const nowMs = performance.now();
      updateMode(
        resolveNextInputMode('keydown', {
          currentMode: modeRef.current,
          lastTouchMs: lastTouchMsRef.current,
          nowMs,
        })
      );
    };

    const onMouseMove = (e: MouseEvent) => {
      const prev = lastMouseRef.current;
      const dx = prev.hasPrev ? e.clientX - prev.x : 0;
      const dy = prev.hasPrev ? e.clientY - prev.y : 0;
      prev.x = e.clientX;
      prev.y = e.clientY;
      prev.hasPrev = true;

      if (modeRef.current === 'desktop') return;

      const delta = dx !== 0 || dy !== 0 ? Math.sqrt(dx * dx + dy * dy) : 0;
      const nowMs = performance.now();

      const fromTouchEvent = Boolean(
        (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } })
          .sourceCapabilities?.firesTouchEvents
      );

      updateMode(
        resolveNextInputMode('mousemove', {
          currentMode: modeRef.current,
          lastTouchMs: lastTouchMsRef.current,
          nowMs,
          mouseDeltaPx: delta,
          fromTouchEvent,
          isPrimaryTouchDevice:
            modeRef.current === 'touch' ? detectIsPrimaryTouchDevice() : false,
        })
      );
    };

    const onGamepadConnected = () => {
      hasGamepadRef.current = true;
      startGamepadPoll();
      updateMode(
        resolveNextInputMode('gamepadconnected', {
          currentMode: modeRef.current,
          lastTouchMs: lastTouchMsRef.current,
          nowMs: performance.now(),
        })
      );
    };

    const onGamepadDisconnected = () => {
      const stillConnected = hasAnyConnectedGamepad();
      hasGamepadRef.current = stillConnected;
      if (!stillConnected) {
        stopGamepadPoll();
      }
      updateMode(
        resolveNextInputMode('gamepaddisconnected', {
          currentMode: modeRef.current,
          lastTouchMs: lastTouchMsRef.current,
          nowMs: performance.now(),
          hasConnectedGamepad: stillConnected,
          hasTouchCapability: detectHasTouch(),
        })
      );
    };

    window.addEventListener('touchstart', onTouchActivity, { passive: true, capture: true });
    window.addEventListener('pointerdown', onPointerTouch, { passive: true, capture: true });
    window.addEventListener('pointermove', onPointerTouch, { passive: true, capture: true });
    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('gamepadconnected', onGamepadConnected);
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected);

    if (hasGamepadRef.current) {
      startGamepadPoll();
    }

    return () => {
      window.removeEventListener('touchstart', onTouchActivity, { capture: true });
      window.removeEventListener('pointerdown', onPointerTouch, { capture: true });
      window.removeEventListener('pointermove', onPointerTouch, { capture: true });
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      stopGamepadPoll();
    };
  }, []);

  return inputMode;
}



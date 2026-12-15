import React, { useEffect, useRef, useState } from 'react';

interface FireflyCursorProps {
  disabled: boolean;
}

export const FireflyCursor: React.FC<FireflyCursorProps> = ({ disabled }) => {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const posRef = useRef({ tx: -100, ty: -100, cx: -100, cy: -100 });

  useEffect(() => {
    if (disabled || typeof window === 'undefined') {
      setVisible(false);
      return;
    }
    const fine = window.matchMedia?.('(pointer: fine)').matches ?? false;
    if (!fine) return;

    let rafId = 0;
    let isVisible = false;
    let isInteractive = false;
    let lastCheckedTarget: EventTarget | null = null;
    const pos = posRef.current;

    const tick = () => {
      const dx = pos.tx - pos.cx;
      const dy = pos.ty - pos.cy;
      if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) {
        pos.cx = pos.tx;
        pos.cy = pos.ty;
        if (dotRef.current) {
          dotRef.current.style.transform = `translate3d(${pos.cx}px, ${pos.cy}px, 0)`;
        }
        rafId = 0;
        return;
      }
      pos.cx += dx * 0.28;
      pos.cy += dy * 0.28;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${pos.cx}px, ${pos.cy}px, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    const scheduleTick = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pos.tx = e.clientX;
      pos.ty = e.clientY;
      if (!isVisible) {
        pos.cx = pos.tx;
        pos.cy = pos.ty;
        isVisible = true;
        setVisible(true);
      }
      if (e.target !== lastCheckedTarget) {
        lastCheckedTarget = e.target;
        const target = e.target as HTMLElement | null;
        const nextInteractive = Boolean(
          target?.closest('button, a, select, input, [data-interactive="true"]')
        );
        if (nextInteractive !== isInteractive) {
          isInteractive = nextInteractive;
          setHoverInteractive(nextInteractive);
        }
      }
      scheduleTick();
    };

    const onLeave = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastCheckedTarget = null;
      if (isVisible) {
        isVisible = false;
        setVisible(false);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [disabled]);

  useEffect(() => {
    if (visible && dotRef.current) {
      const { cx, cy } = posRef.current;
      dotRef.current.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    }
  }, [visible]);

  if (disabled || !visible) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className="fixed top-0 left-0 z-[70] pointer-events-none -ml-2.5 -mt-2.5 transition-opacity duration-200"
    >
      <div
        className={`rounded-full transition-all duration-150 ${
          hoverInteractive
            ? 'w-5 h-5 bg-cyan-300/35 border border-cyan-200/80 shadow-[0_0_14px_rgba(103,232,249,0.75)]'
            : 'w-3.5 h-3.5 bg-amber-200/35 border border-emerald-200/50 shadow-[0_0_10px_rgba(253,230,138,0.55)]'
        }`}
      />
    </div>
  );
};

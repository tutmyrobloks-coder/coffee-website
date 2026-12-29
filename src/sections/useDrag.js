import { useEffect, useRef } from 'react';

// Pointer drag with a click fallback. Callbacks get pixel deltas.
export function useDrag({ onStart, onMove, onEnd, onTap }) {
  const ref = useRef(null);
  const cb = useRef({});
  cb.current = { onStart, onMove, onEnd, onTap };
  useEffect(() => {
    const el = ref.current;
    let id = null, x = 0, y = 0, far = 0;
    const down = (e) => {
      if (e.button || id !== null) return;
      id = e.pointerId; x = e.clientX; y = e.clientY; far = 0;
      el.setPointerCapture(id);
      cb.current.onStart?.(e);
    };
    const move = (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x, dy = e.clientY - y;
      x = e.clientX; y = e.clientY; far += Math.abs(dx) + Math.abs(dy);
      cb.current.onMove?.(dx, dy, e);
    };
    const up = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      cb.current.onEnd?.(e, far);
      if (e.type === 'pointerup' && far < 7) cb.current.onTap?.(e);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, []);
  return ref;
}

import { useCallback, useEffect, useRef, type PointerEvent as RPointerEvent, type RefObject } from 'react';

export type Pt = { x: number; y: number };

/** Точка экрана в координатах viewBox этого svg (учитывает масштаб и сдвиг). */
export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): Pt {
  const m = svg.getScreenCTM();
  if (!m) return { x: clientX, y: clientY };
  const inv = m.inverse();
  return { x: inv.a * clientX + inv.c * clientY + inv.e, y: inv.b * clientX + inv.d * clientY + inv.f };
}

export type DragHandlers<C> = {
  /** Касание. Вернуть контекст жеста или false, чтобы не начинать. */
  start?: (p: Pt, e: RPointerEvent) => C | false;
  /** Каждый кадр, пока палец движется (после порога). */
  move?: (p: Pt, ctx: C, from: Pt) => void;
  /** Палец отпущен после движения. */
  end?: (p: Pt, ctx: C) => void;
  /** Палец отпущен без движения. */
  tap?: (p: Pt, ctx: C) => void;
  /** Порог в экранных пикселях, после которого касание становится перетаскиванием. */
  threshold?: number;
  disabled?: boolean;
};

/**
 * Перетаскивание внутри svg. Указатель захватывается элементом, поэтому жест не теряется,
 * если палец ушёл с объекта; движения склеиваются в один вызов на кадр.
 */
export function useDrag<C = true>(svg: RefObject<SVGSVGElement | null>, h: DragHandlers<C>) {
  const hRef = useRef(h);
  hRef.current = h;
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

  return useCallback(
    (e: RPointerEvent) => {
      const H = hRef.current;
      const el = svg.current;
      if (H.disabled || !el || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const from = svgPoint(el, e.clientX, e.clientY);
      const started = H.start ? H.start(from, e) : (true as C);
      if (started === false) return;
      const ctx = started as C;
      e.stopPropagation();
      e.preventDefault();
      const target = e.currentTarget as Element;
      const id = e.pointerId;
      try {
        target.setPointerCapture(id);
      } catch {
        /* элемент уже не в документе */
      }
      const sx = e.clientX;
      const sy = e.clientY;
      const threshold = H.threshold ?? 5;
      let moved = false;
      let raf = 0;
      let last: PointerEvent | null = null;

      const flush = () => {
        raf = 0;
        if (!last || !svg.current) return;
        hRef.current.move?.(svgPoint(svg.current, last.clientX, last.clientY), ctx, from);
      };
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < threshold) return;
        moved = true;
        last = ev;
        if (!raf) raf = requestAnimationFrame(flush);
      };
      const finish = (ev: PointerEvent, cancelled: boolean) => {
        if (ev.pointerId !== id) return;
        stop();
        if (raf) {
          cancelAnimationFrame(raf);
          flush();
        }
        const p = svg.current ? svgPoint(svg.current, ev.clientX, ev.clientY) : from;
        if (moved) hRef.current.end?.(p, ctx);
        else if (!cancelled) hRef.current.tap?.(p, ctx);
      };
      const onUp = (ev: PointerEvent) => finish(ev, false);
      const onCancel = (ev: PointerEvent) => finish(ev, true);
      const stop = () => {
        target.removeEventListener('pointermove', onMove as EventListener);
        target.removeEventListener('pointerup', onUp as EventListener);
        target.removeEventListener('pointercancel', onCancel as EventListener);
        cleanup.current = null;
      };
      cleanup.current?.();
      cleanup.current = stop;
      target.addEventListener('pointermove', onMove as EventListener);
      target.addEventListener('pointerup', onUp as EventListener);
      target.addEventListener('pointercancel', onCancel as EventListener);
    },
    [svg],
  );
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Округление до шага от начала min (шаг 0,1 даёт 0,1 0,2… без хвостов 0,30000000004). */
export function quantize(v: number, step: number, min = 0) {
  const k = Math.round((v - min) / step);
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return Number((min + k * step).toFixed(digits + 2));
}

/**
 * Притягивание к ближайшей цели с гистерезисом: захваченная цель держит в полтора раза дальше,
 * чем притягивает, поэтому объект не дрожит на границе.
 */
export function snap<T extends { x: number; y: number }>(p: Pt, targets: T[], radius: number, current: T | null = null): T | null {
  if (current && Math.hypot(p.x - current.x, p.y - current.y) < radius * 1.5) return current;
  let best: T | null = null;
  let bd = radius;
  for (const t of targets) {
    const d = Math.hypot(p.x - t.x, p.y - t.y);
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}

export const buzz = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* вибрация недоступна */
  }
};

import type { ReactNode } from 'react';
import { Sheet } from '../ui/Sheet';

/**
 * Лупа: крупный вид прибора в нижней шторке. Внутри — тот же компонент прибора с size > 1
 * и viewBox на нужный участок шкалы. Цифры не подсказываем: отсчёт снимает ученик.
 */
export function Zoom({ open, title, viewBox, onClose, children }: { open: boolean; title: string; viewBox: string; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet open={open} onClose={onClose}>
      <h3>{title}</h3>
      {open && (
        <svg className="loupe" viewBox={viewBox} role="img" aria-label={`${title}: крупно`}>
          {children}
        </svg>
      )}
      <button className="btn block" onClick={onClose}>
        Записал
      </button>
    </Sheet>
  );
}

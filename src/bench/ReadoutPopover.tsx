import type { CSSProperties } from 'react';
import type { Scale } from '../data/configs';
import { Icon } from '../ui/Icon';
import { Loupe } from './Loupe';
import { POP_BORDER, POP_PAD_X, type Placement } from './readoutPlacement';

/**
 * Показания прибора: маленькое окошко рядом с самим прибором (со стрелкой на него).
 * Внутри та же крупная шкала, что и раньше; цифр не подсказываем: отсчёт снимает ученик.
 * Положение считает placeReadout(); закрывается по ×, Esc и касанию вне окошка (это делает Bench).
 */
export function ReadoutPopover({
  title,
  placement,
  scaleH,
  angle,
  scale,
  onClose,
  reduced,
}: {
  title: string;
  placement: Placement;
  scaleH: number;
  angle: number;
  scale: Scale;
  onClose: () => void;
  reduced: boolean;
}) {
  const { side, left, top, w, h, arrow, fits } = placement;
  const style: CSSProperties = { left, top, width: w, ...(fits ? { height: h } : { maxHeight: h }) };
  const arrowStyle: CSSProperties = side === 'right' || side === 'left' ? { top: arrow - 6 } : { left: arrow - 6 };
  return (
    <div
      className="readout-pop"
      data-side={side}
      data-testid="readout-pop"
      data-motion={reduced ? 'off' : 'on'}
      role="dialog"
      aria-label={`${title}: показания`}
      style={{ ...style, padding: `8px ${POP_PAD_X}px 10px`, borderWidth: POP_BORDER }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span className="readout-arrow" style={arrowStyle} aria-hidden />
      <div className="readout-head">
        <h3>{title}</h3>
        <button className="readout-close" onClick={onClose} aria-label="Закрыть">
          <Icon name="cross" size={16} />
        </button>
      </div>
      <div className="readout-scale" style={{ height: scaleH }}>
        <Loupe angle={angle} scale={scale} />
      </div>
    </div>
  );
}

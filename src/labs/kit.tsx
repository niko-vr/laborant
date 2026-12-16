import { forwardRef, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { reportLive } from '../class/live';
import { Icon } from '../ui/Icon';

/**
 * Стол лабораторной: svg в своих координатах (viewBox), вписанный в свободное место.
 * На телефоне — над комплектом, на компьютере — слева от боковой панели.
 */
export const LabStage = forwardRef<SVGSVGElement, { viewBox: string; children: ReactNode; label: string; coach?: string | null; readOnly?: boolean }>(
  function LabStage({ viewBox, children, label, coach, readOnly }, ref) {
    useEffect(() => {
      if (!readOnly) reportLive({ coach: coach ?? null });
    }, [coach, readOnly]);
    useEffect(() => () => reportLive({ coach: null, fault: null }), []);
    return (
      <div className={`table-wrap lab-stage${readOnly ? ' read-only' : ''}`} data-testid="table">
        <svg ref={ref} viewBox={viewBox} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label} style={{ touchAction: 'none' }}>
          {children}
        </svg>
      </div>
    );
  },
);

export type KitItem = { id: string; title: string; icon?: ReactNode };

type Ghost = { id: string; x: number; y: number; title: string };
type Drag = { id: string; sx: number; sy: number; moved: boolean; used: boolean };

/** Комплект перетаскивают на стол. Нажатие без движения прибор не ставит; уже стоящий — возвращает в комплект. */
export function KitTray({ items, placed, onToggle, readOnly, children }: { items: KitItem[]; placed: string[]; onToggle: (id: string) => void; readOnly?: boolean; children?: ReactNode }) {
  const count = items.filter((i) => placed.includes(i.id)).length;
  const all = count === items.length;
  const [open, setOpen] = useState(false);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [nudge, setNudge] = useState(false);
  const drag = useRef<Drag | null>(null);
  const folded = all && !open;
  const down = (it: KitItem, used: boolean) => (e: RPointerEvent) => {
    if (readOnly || e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: it.id, sx: e.clientX, sy: e.clientY, moved: false, used };
  };
  const move = (it: KitItem) => (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== it.id) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
    d.moved = true;
    setGhost({ id: it.id, x: e.clientX, y: e.clientY, title: it.title });
  };
  const up = (it: KitItem) => (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== it.id) return;
    drag.current = null;
    setGhost(null);
    if (!d.moved) {
      setNudge(false);
      onToggle(it.id);
      return;
    }
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (!d.used && hit?.closest('.lab-stage')) {
      setNudge(false);
      onToggle(it.id);
    }
  };
  return (
    <div className={`dock lab-dock${folded ? " kit-folded" : ""}`}>
      {children}
      <div className="tray">
        {folded ? (
          <button className="tray-head tray-fold" onClick={() => setOpen(true)} aria-expanded={false}>
            <span>
              <Icon name="check" size={14} /> Всё на столе · {count} из {items.length}
            </span>
            <span>изменить</span>
          </button>
        ) : (
          <div className={`tray-head${nudge ? ' nudge' : ''}`}>
            <span>Комплект</span>
            <span>
              {count === 0 ? 'нажми или перетащи на стол' : `${count} из ${items.length} на столе`}
              {all && (
                <button className="tray-fold-close" onClick={() => setOpen(false)}>
                  свернуть
                </button>
              )}
            </span>
          </div>
        )}
        {!folded && (
          <div className={`tray-items${items.length > 4 ? ' many' : ''}`}>
            {items.map((it) => {
              const used = placed.includes(it.id);
              return (
                <button
                  key={it.id}
                  type="button"
                  className={`tray-item${used ? ' used' : ''}`}
                  data-tray={it.id}
                  disabled={readOnly}
                  aria-pressed={used}
                  aria-label={used ? `${it.title}: на столе, убрать` : `Поставить на стол: ${it.title}`}
                  onPointerDown={down(it, used)}
                  onPointerMove={move(it)}
                  onPointerUp={up(it)}
                  onPointerCancel={up(it)}
                  onKeyDown={(e) => {
                    if (readOnly || (e.key !== 'Enter' && e.key !== ' ')) return;
                    e.preventDefault();
                    onToggle(it.id);
                  }}
                >
                  {used ? <Icon name="check" size={18} /> : (it.icon ?? <span className="tray-plus"><Icon name="plus" size={16} stroke={2.8} /></span>)}
                  <span>{it.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {ghost && (
        <div className="drag-ghost tray-ghost" style={{ left: ghost.x, top: ghost.y }}>
          {ghost.title}
        </div>
      )}
    </div>
  );
}

/** Панель управления опытом под столом: кнопки и переключатели, крупные, в один ряд. */
export function Controls({ children }: { children: ReactNode }) {
  return <div className="lab-controls">{children}</div>;
}

export const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

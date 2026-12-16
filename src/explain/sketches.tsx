import { Arrow, C, Stage, fadeIn } from './kit';
import type { SceneProps } from './types';

/** Короткая живая сцена. Урок выбирает рисунок, движение идёт от времени шага. */
export type Sketch =
  | 'track'
  | 'coast'
  | 'vectors'
  | 'pair'
  | 'gravity'
  | 'lever'
  | 'block'
  | 'piston'
  | 'charges'
  | 'field'
  | 'circuit'
  | 'magnet'
  | 'coil'
  | 'wave'
  | 'mirror'
  | 'nucleus'
  | 'photon'
  | 'scale';

const ground = (
  <>
    <rect x={0} y={248} width={360} height={52} fill={C.table} />
    <line x1={0} y1={248} x2={360} y2={248} stroke={C.ink2} strokeWidth={2.5} />
  </>
);

function Cart({ x, y = 214 }: { x: number; y?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={78} height={26} rx={5} fill={C.paper} stroke={C.ink} strokeWidth={2.4} />
      <circle cx={x + 16} cy={y + 32} r={7} fill={C.ink} />
      <circle cx={x + 60} cy={y + 32} r={7} fill={C.ink} />
    </g>
  );
}

export function bindSketch(sketch: Sketch, label: string) {
  return function SketchScene({ t }: SceneProps) {
    const u = (t % 3.2) / 3.2;
    const op = fadeIn(t, 0.05);
    return (
      <Stage label={label}>
        <rect width={360} height={300} fill={C.paper} />
        {sketch === 'track' && (
          <>
            {ground}
            <Cart x={36 + u * u * 210} />
            <Arrow x1={150} y1={168} x2={150 + 40 + u * 70} y2={168} color={C.spark} width={4} />
          </>
        )}
        {sketch === 'coast' && (
          <>
            {ground}
            <Cart x={30 + u * 220} />
            <Arrow x1={40} y1={170} x2={150} y2={170} color={C.ok} width={4} />
          </>
        )}
        {sketch === 'vectors' && (
          <g opacity={op}>
            <Arrow x1={70} y1={200} x2={190} y2={120} color={C.spark} width={4} />
            <Arrow x1={190} y1={120} x2={280} y2={150} color={C.volt} width={4} />
            <Arrow x1={70} y1={200} x2={280} y2={150} color={C.ok} width={3} />
          </g>
        )}
        {sketch === 'pair' && (
          <>
            {ground}
            <rect x={70} y={200} width={70} height={40} rx={6} fill={C.lamp} stroke={C.ink} strokeWidth={2.4} />
            <rect x={210} y={200} width={70} height={40} rx={6} fill={C.water} stroke={C.ink} strokeWidth={2.4} />
            <Arrow x1={140} y1={220} x2={140 + 50} y2={220} color={C.spark} width={4} />
            <Arrow x1={210} y1={220} x2={210 - 50} y2={220} color={C.volt} width={4} />
          </>
        )}
        {sketch === 'gravity' && (
          <g>
            <circle cx={180} cy={150} r={28} fill={C.lamp} stroke={C.ink} strokeWidth={2.4} />
            <circle cx={180 + Math.cos(u * 6.28) * 90} cy={150 + Math.sin(u * 6.28) * 58} r={10} fill={C.volt} stroke={C.ink} strokeWidth={2} />
          </g>
        )}
        {sketch === 'lever' && (
          <>
            {ground}
            <polygon points="180,248 164,214 196,214" fill={C.ink2} />
            <g transform={`rotate(${Math.sin(u * 6.28) * 8} 180 214)`}>
              <rect x={60} y={206} width={240} height={10} rx={3} fill={C.lamp} stroke={C.ink} strokeWidth={2} />
              <rect x={78} y={178} width={28} height={28} rx={4} fill={C.spark} />
              <rect x={250} y={186} width={20} height={20} rx={4} fill={C.volt} />
            </g>
          </>
        )}
        {sketch === 'block' && (
          <>
            <circle cx={180} cy={70} r={22} fill={C.paper} stroke={C.ink} strokeWidth={2.6} />
            <line x1={158} y1={70} x2={158} y2={210 - u * 40} stroke={C.ink2} strokeWidth={2} />
            <line x1={202} y1={70} x2={202} y2={150 + u * 40} stroke={C.ink2} strokeWidth={2} />
            <rect x={136} y={210 - u * 40} width={44} height={36} rx={4} fill={C.spark} stroke={C.ink} strokeWidth={2} />
            <rect x={180} y={150 + u * 40} width={44} height={28} rx={4} fill={C.volt} stroke={C.ink} strokeWidth={2} />
          </>
        )}
        {sketch === 'piston' && (
          <>
            <rect x={70} y={70} width={200} height={160} rx={8} fill={C.water} stroke={C.ink} strokeWidth={2.4} />
            <rect x={78} y={78 + u * 36} width={184} height={14} rx={3} fill={C.ink2} />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <circle key={i} cx={110 + (i % 3) * 48} cy={150 + ((i * 37 + u * 80) % 60)} r={7} fill={C.volt} opacity={0.85} />
            ))}
          </>
        )}
        {sketch === 'charges' && (
          <g opacity={op}>
            <circle cx={120} cy={150} r={26} fill={C.spark} />
            <circle cx={240} cy={150} r={26} fill={C.volt} />
            <Arrow x1={150} y1={150} x2={200} y2={150} color={C.ink} width={3} />
            <Arrow x1={210} y1={150} x2={160} y2={150} color={C.ink} width={3} />
          </g>
        )}
        {sketch === 'field' && (
          <g opacity={op}>
            <circle cx={180} cy={150} r={18} fill={C.spark} />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const a = (deg * Math.PI) / 180;
              return <Arrow key={deg} x1={180 + Math.cos(a) * 36} y1={150 + Math.sin(a) * 36} x2={180 + Math.cos(a) * 100} y2={150 + Math.sin(a) * 100} color={C.volt} width={2.4} />;
            })}
          </g>
        )}
        {sketch === 'circuit' && (
          <>
            <rect x={70} y={120} width={220} height={90} rx={8} fill="none" stroke={C.ink} strokeWidth={2.6} />
            <rect x={150} y={108} width={28} height={24} fill={C.paper} stroke={C.ink} strokeWidth={2} />
            <line x1={158} y1={114} x2={158} y2={126} stroke={C.spark} strokeWidth={3} />
            <line x1={170} y1={110} x2={170} y2={130} stroke={C.ink} strokeWidth={3} />
            <circle cx={250} cy={165} r={16} fill={C.lamp} opacity={0.45 + 0.55 * Math.abs(Math.sin(u * 6.28))} stroke={C.ink} strokeWidth={2} />
          </>
        )}
        {sketch === 'magnet' && (
          <>
            <path d="M90 80 h40 v90 a20 20 0 0 1 -40 0 z" fill={C.spark} stroke={C.ink} strokeWidth={2} />
            <path d="M150 80 h40 v90 a20 20 0 0 1 -40 0 z" fill={C.volt} stroke={C.ink} strokeWidth={2} />
            <rect x={200} y={140} width={90} height={16} rx={4} fill={C.lamp} stroke={C.ink} strokeWidth={2} />
            <Arrow x1={245} y1={156} x2={245} y2={210} color={C.ok} width={4} />
          </>
        )}
        {sketch === 'coil' && (
          <g opacity={op}>
            {[0, 1, 2, 3, 4].map((i) => (
              <ellipse key={i} cx={120 + i * 28} cy={150} rx={16} ry={36} fill="none" stroke={C.ink} strokeWidth={2.4} />
            ))}
            <Arrow x1={250} y1={150} x2={320} y2={150 - u * 20} color={C.volt} width={4} />
          </g>
        )}
        {sketch === 'wave' && (
          <polyline
            fill="none"
            stroke={C.volt}
            strokeWidth={3}
            points={Array.from({ length: 48 }, (_, i) => {
              const x = 16 + i * 7;
              const y = 150 + Math.sin((i / 4) - u * 6.28) * 36;
              return `${x},${y}`;
            }).join(' ')}
          />
        )}
        {sketch === 'mirror' && (
          <>
            <line x1={200} y1={40} x2={200} y2={260} stroke={C.ink} strokeWidth={4} />
            <Arrow x1={40} y1={70} x2={200} y2={150} color={C.spark} width={3} />
            <Arrow x1={200} y1={150} x2={40} y2={230} color={C.volt} width={3} />
          </>
        )}
        {sketch === 'nucleus' && (
          <g>
            {[[0, 0], [22, 8], [-16, 14], [8, -20], [-8, -12], [18, -14]].map(([dx, dy], i) => (
              <circle key={i} cx={170 + dx} cy={150 + dy} r={12} fill={i % 2 ? C.volt : C.spark} stroke={C.ink} strokeWidth={1.6} />
            ))}
            <circle cx={210 + u * 80} cy={100 - u * 30} r={8} fill={C.lamp} stroke={C.ink} strokeWidth={1.6} />
          </g>
        )}
        {sketch === 'photon' && (
          <>
            <rect x={200} y={90} width={28} height={120} rx={4} fill={C.ink2} />
            <polyline fill="none" stroke={C.violet} strokeWidth={3} points={Array.from({ length: 16 }, (_, i) => `${30 + i * 10},${150 + Math.sin(i + u * 8) * 16}`).join(' ')} />
            <circle cx={230 + u * 40} cy={140} r={7} fill={C.volt} opacity={op} />
          </>
        )}
        {sketch === 'scale' && (
          <>
            {ground}
            <line x1={180} y1={248} x2={180} y2={90} stroke={C.ink2} strokeWidth={4} />
            <line x1={110} y1={120} x2={250} y2={120} stroke={C.ink} strokeWidth={3} />
            <circle cx={110} cy={148} r={18} fill="none" stroke={C.ink} strokeWidth={2} />
            <circle cx={250} cy={148} r={18} fill="none" stroke={C.ink} strokeWidth={2} />
            <rect x={96} y={166} width={28} height={18} rx={3} fill={C.spark} />
            <rect x={238} y={166} width={24} height={14} rx={3} fill={C.volt} />
          </>
        )}
      </Stage>
    );
  };
}

import type { PartKind } from '../circuit/solver';

export const SIZE: Record<PartKind, { w: number; h: number }> = {
  source: { w: 108, h: 74 },
  lamp: { w: 80, h: 100 },
  key: { w: 108, h: 56 },
  ammeter: { w: 116, h: 120 },
  voltmeter: { w: 116, h: 120 },
  rheostat: { w: 156, h: 70 },
  resistor: { w: 112, h: 56 },
  r1: { w: 112, h: 56 },
  r2: { w: 112, h: 56 },
  junctionA: { w: 96, h: 88 },
  junctionB: { w: 96, h: 88 },
};

export const TERMINAL_POS: Record<PartKind, Record<string, [number, number]>> = {
  source: { '+': [-30, -18], '-': [30, -18] },
  lamp: { a: [-22, 32], b: [22, 32] },
  key: { a: [-36, 8], b: [36, 8] },
  ammeter: { '+': [-32, 40], '-': [32, 40] },
  voltmeter: { '+': [-32, 40], '-': [32, 40] },
  rheostat: { a: [-64, 11], b: [66, -18] },
  resistor: { a: [-44, 0], b: [44, 0] },
  r1: { a: [-44, 0], b: [44, 0] },
  r2: { a: [-44, 0], b: [44, 0] },
  junctionA: { '1': [-30, -24], '2': [30, -24], '3': [-30, 24], '4': [30, 24] },
  junctionB: { '1': [-30, -24], '2': [30, -24], '3': [-30, 24], '4': [30, 24] },
};

export const SLIDER = { x0: -46, x1: 40, y: -18 };

export const NAMES: Record<PartKind, string> = {
  source: 'Источник',
  lamp: 'Лампа',
  key: 'Ключ',
  ammeter: 'Амперметр',
  voltmeter: 'Вольтметр',
  rheostat: 'Реостат',
  resistor: 'Резистор',
  r1: 'R₁',
  r2: 'R₂',
  junctionA: 'Колодка A',
  junctionB: 'Колодка B',
};

const INK = '#23211E';
const BODY = '#FFFFFF';
const EDGE = '#E2D9C8';

/** Угол стрелки от вертикали: 0 → −50°, предел шкалы → +50°. */
export const needleAngle = (value: number, max: number) => {
  const v = Number.isFinite(value) ? value : 0;
  return -50 + (v / max) * 100;
};

export function Post({ label, color }: { label?: string; color?: string }) {
  return (
    <g>
      <circle r={11} fill="#F3ECE0" stroke={INK} strokeWidth={2.2} />
      <circle r={4.2} fill={INK} />
      {label && (
        <text y={-16} textAnchor="middle" fontSize={15} fontWeight={900} fill={color ?? INK}>
          {label}
        </text>
      )}
    </g>
  );
}

function Base({ w, h, y = 0 }: { w: number; h: number; y?: number }) {
  return (
    <g>
      <rect x={-w / 2} y={-h / 2 + y + 4} width={w} height={h} rx={16} fill={EDGE} />
      <rect x={-w / 2} y={-h / 2 + y} width={w} height={h} rx={16} fill={BODY} stroke={EDGE} strokeWidth={2} />
    </g>
  );
}

export function SourceBody({ label }: { label: string | null }) {
  return (
    <g>
      <Base w={108} h={74} />
      <text y={22} textAnchor="middle" fontSize={label ? 20 : 15} fontWeight={900} fill={label ? INK : '#9A948A'} letterSpacing={label ? 0 : 0.6}>
        {label ?? 'ИСТОЧНИК'}
      </text>
    </g>
  );
}

export function LampBody({ glow }: { glow: number }) {
  const g = Math.min(1, Math.max(0, glow));
  return (
    <g className="lamp-body" data-lit={g > 0.02 ? 'on' : 'off'}>
      <circle className="lamp-glow" cy={-14} r={70} fill="url(#lamp-glow)" style={{ opacity: g }} pointerEvents="none" />
      <rect x={-34} y={18} width={68} height={28} rx={10} fill={EDGE} transform="translate(0 4)" />
      <rect x={-34} y={18} width={68} height={28} rx={10} fill={BODY} stroke={EDGE} strokeWidth={2} />
      <rect x={-12} y={4} width={24} height={16} rx={3} fill="#D8CFBF" stroke={INK} strokeWidth={2} />
      <path d="M-12 9h24M-12 14h24" stroke={INK} strokeWidth={1.5} />
      <circle cy={-18} r={24} fill="#FFFDF6" stroke={INK} strokeWidth={2.2} />
      <circle className="lamp-bulb-on" cy={-18} r={24} fill="#FFD666" style={{ opacity: g }} pointerEvents="none" />
      <path
        d="M-6 4 L-6 -12 L-3 -20 L0 -12 L3 -20 L6 -12 L6 4"
        fill="none"
        stroke="#8F887C"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        className="lamp-filament-on"
        d="M-6 4 L-6 -12 L-3 -20 L0 -12 L3 -20 L6 -12 L6 4"
        fill="none"
        stroke="#E07A00"
        strokeWidth={2}
        strokeLinejoin="round"
        style={{ opacity: g }}
        pointerEvents="none"
      />
    </g>
  );
}

export function KeyBody({ closed }: { closed: boolean }) {
  return (
    <g>
      <Base w={108} h={56} />
      <g className="key-lever" transform={`translate(-36 8) rotate(${closed ? 0 : -32})`}>
        <rect x={-3} y={-5} width={76} height={10} rx={5} fill="#B9AE9C" stroke={INK} strokeWidth={2} />
        <circle cx={66} cy={-14} r={9} fill="#FF5B3A" stroke={INK} strokeWidth={2} />
        <path d="M66 -5 V0" stroke={INK} strokeWidth={2} />
      </g>
    </g>
  );
}

export function MeterBody({ angle, letter, small }: { angle: number; letter: 'A' | 'V'; small?: boolean }) {
  const ticks = [];
  for (let k = 0; k <= 6; k += 1) {
    const a = ((-50 + k * (100 / 6)) * Math.PI) / 180;
    const r1 = 38;
    const r2 = k % 3 === 0 ? 30 : 33;
    ticks.push(
      <line
        key={k}
        x1={Math.sin(a) * r1}
        y1={8 - Math.cos(a) * r1}
        x2={Math.sin(a) * r2}
        y2={8 - Math.cos(a) * r2}
        stroke={INK}
        strokeWidth={1.6}
      />,
    );
  }
  return (
    <g>
      <Base w={116} h={120} y={-2} />
      <path d="M-46 14 A50 50 0 0 1 46 14 L46 18 L-46 18 Z" fill="#FFFDF6" stroke={INK} strokeWidth={2} />
      {ticks}
      <text y={38} textAnchor="middle" fontSize={small ? 18 : 16} fontWeight={900} fill={INK}>
        {letter}
      </text>
      <g transform="translate(0 8)">
        <g className="meter-needle" style={{ transform: `rotate(${angle}deg)` }}>
          <line y1={4} y2={-40} stroke="#E5484D" strokeWidth={2.2} strokeLinecap="round" />
        </g>
      </g>
      <circle cy={8} r={4} fill={INK} />
    </g>
  );
}

const BAND_COLORS: Record<string, string> = {
  br: '#B87333',
  bk: '#23211E',
  rd: '#E5484D',
  bl: '#2F6BFF',
  gd: '#C9A227',
  gy: '#8F887C',
  or: '#E07A00',
  yl: '#E6C200',
};

export function ResistorBody({ tag, bands }: { tag?: string; bands?: string[] }) {
  const cols = bands ?? ['br', 'bk', 'rd', 'gd', 'gy'];
  return (
    <g>
      <Base w={112} h={56} />
      <rect x={-40} y={-12} width={80} height={24} rx={8} fill="#F3E3C8" stroke={INK} strokeWidth={2} />
      {cols.map((c, i) => (
        <rect key={i} x={-34 + i * 14} y={-8} width={8} height={16} rx={2} fill={BAND_COLORS[c] ?? INK} />
      ))}
      <text y={22} textAnchor="middle" fontSize={tag ? 18 : 15} fontWeight={900} fill={INK}>
        {tag ?? 'R'}
      </text>
    </g>
  );
}

export function JunctionBody({ letter }: { letter: 'A' | 'B' }) {
  return (
    <g>
      <Base w={96} h={88} />
      <rect x={-34} y={-28} width={68} height={56} rx={10} fill="none" stroke="#B88A3E" strokeWidth={6} />
      <text y={9} textAnchor="middle" fontSize={26} fontWeight={900} fill={INK}>
        {letter}
      </text>
    </g>
  );
}

export function RheostatBody({ pos, focus }: { pos: number; focus?: boolean }) {
  const x = SLIDER.x0 + (SLIDER.x1 - SLIDER.x0) * pos;
  const turns = [];
  for (let k = -50; k <= 50; k += 5) turns.push(<line key={k} x1={k} x2={k + 2} y1={0} y2={22} stroke="#B07A3A" strokeWidth={2} />);
  return (
    <g>
      <Base w={156} h={70} />
      <rect x={-54} y={-1} width={108} height={24} rx={6} fill="#F3E3C8" stroke={INK} strokeWidth={2} />
      {turns}
      <line x1={SLIDER.x0 - 6} x2={64} y1={SLIDER.y} y2={SLIDER.y} stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <g transform={`translate(${x} 0)`} data-slider>
        {focus && (
          <rect className="slider-next-ring" x={-19} y={-35} width={38} height={60} rx={15} fill="none" stroke="#FF5B3A" strokeWidth={2.5} strokeDasharray="5 5" />
        )}
        <rect x={-18} y={-34} width={36} height={58} fill="transparent" />
        <rect x={-9} y={-27} width={18} height={18} rx={5} fill="#FF5B3A" stroke={INK} strokeWidth={2} />
        <line x1={0} x2={0} y1={-9} y2={2} stroke={INK} strokeWidth={2.4} />
      </g>
    </g>
  );
}

export function PartIcon({ kind, scale = 0.5 }: { kind: PartKind; scale?: number }) {
  const { w, h } = SIZE[kind];
  const pad = 26;
  return (
    <svg width={(w + pad) * scale} height={(h + pad) * scale} viewBox={`${-(w + pad) / 2} ${-(h + pad) / 2} ${w + pad} ${h + pad}`} aria-hidden>
      <PartDrawing kind={kind} glow={0} closed={false} angle={-50} pos={0.7} sourceLabel={kind === 'source' ? '' : null} />
    </svg>
  );
}

export function PartDrawing({
  kind,
  glow,
  closed,
  angle,
  pos,
  sourceLabel,
}: {
  kind: PartKind;
  glow: number;
  closed: boolean;
  angle: number;
  pos: number;
  sourceLabel: string | null;
}) {
  const body =
    kind === 'source' ? (
      <SourceBody label={sourceLabel || null} />
    ) : kind === 'lamp' ? (
      <LampBody glow={glow} />
    ) : kind === 'key' ? (
      <KeyBody closed={closed} />
    ) : kind === 'rheostat' ? (
      <RheostatBody pos={pos} />
    ) : kind === 'resistor' ? (
      <ResistorBody bands={['br', 'bk', 'bk', 'gd', 'gy']} />
    ) : kind === 'r1' ? (
      <ResistorBody tag="R₁" bands={['yl', 'rd', 'bk', 'gd', 'gy']} />
    ) : kind === 'r2' ? (
      <ResistorBody tag="R₂" bands={['yl', 'bl', 'bk', 'gd', 'gy']} />
    ) : kind === 'junctionA' ? (
      <JunctionBody letter="A" />
    ) : kind === 'junctionB' ? (
      <JunctionBody letter="B" />
    ) : (
      <MeterBody angle={angle} letter={kind === 'ammeter' ? 'A' : 'V'} />
    );
  return (
    <g>
      {body}
      {Object.entries(TERMINAL_POS[kind]).map(([t, [x, y]]) => (
        <g key={t} transform={`translate(${x} ${y})`}>
          <Post label={t === '+' ? '+' : t === '-' ? '−' : undefined} color={t === '+' ? '#E5484D' : '#2F6BFF'} />
        </g>
      ))}
    </g>
  );
}

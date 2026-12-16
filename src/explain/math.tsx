import type { ReactNode } from 'react';

/**
 * Мини-разметка формул в духе TeX:
 *   A_{вых}, v_0, x^2, \frac{a}{b}, \sqrt{l/g}, \bar{v}, \vec{F}, \Delta (или просто Δ), \nu (или ν).
 * Греческие буквы можно писать как есть. Пробелы игнорируются, отступы вокруг = + − · ставятся сами.
 */
export type MathNode =
  | { t: 'text'; s: string }
  | { t: 'sub'; base: MathNode[]; sub: MathNode[] }
  | { t: 'sup'; base: MathNode[]; sup: MathNode[] }
  | { t: 'subsup'; base: MathNode[]; sub: MathNode[]; sup: MathNode[] }
  | { t: 'frac'; num: MathNode[]; den: MathNode[] }
  | { t: 'sqrt'; body: MathNode[] }
  | { t: 'bar'; body: MathNode[] }
  | { t: 'vec'; body: MathNode[] };

const MACROS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', varepsilon: 'ε', eta: 'η', theta: 'θ',
  lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', varphi: 'φ', phi: 'φ', omega: 'ω', Omega: 'Ω',
  Phi: 'Φ', cdot: '·', times: '×', approx: '≈', ne: '≠', le: '≤', ge: '≥', to: '→', Rightarrow: '→', sum: '∑', pm: '±', infty: '∞', deg: '°', circ: '°',
  emf: 'ℰ', hbar: 'ħ', gg: '≫', ll: '≪', perp: '⊥', parallel: '∥', left: '', right: '', ',': '\u2009', ' ': '\u2009', quad: '\u2003', prime: '′',
};

/** Команды, которые парсер разбирает сам, помимо MACROS. */
export const COMMANDS = new Set(['mathcal', 'mathrm', 'mathbf', 'operatorname', 'frac', 'dfrac', 'tfrac', 'sqrt', 'bar', 'overline', 'vec', 'text', ...Object.keys(MACROS)]);

const SCRIPT: Record<string, string> = { E: 'ℰ', F: 'ℱ', B: 'ℬ', H: 'ℋ', L: 'ℒ', P: '𝒫' };

export function parseMath(src: string): MathNode[] {
  let i = 0;
  const peek = () => src[i];

  function group(): MathNode[] {
    if (peek() === '{') {
      i += 1;
      const out = seq('}');
      i += 1;
      return out;
    }
    return atom() ?? [];
  }

  function atom(): MathNode[] | null {
    const c = peek();
    if (c === undefined) return null;
    if (c === '\\') {
      i += 1;
      let name = '';
      while (i < src.length && /[A-Za-z]/.test(src[i])) name += src[i++];
      if (!name) name = src[i++] ?? '';
      if (name === 'mathcal') {
        const body = flat(group());
        return [{ t: 'text', s: SCRIPT[body] ?? body }];
      }
      if (name === 'mathrm' || name === 'mathbf' || name === 'operatorname') return [{ t: 'text', s: flat(group()) }];
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
        const num = group();
        const den = group();
        return [{ t: 'frac', num, den }];
      }
      if (name === 'sqrt') return [{ t: 'sqrt', body: group() }];
      if (name === 'bar' || name === 'overline') return [{ t: 'bar', body: group() }];
      if (name === 'vec') return [{ t: 'vec', body: group() }];
      if (name === 'text') {
        if (peek() !== '{') return [{ t: 'text', s: flat(group()) }];
        let depth = 0;
        let raw = '';
        i += 1;
        while (i < src.length && !(src[i] === '}' && depth === 0)) {
          if (src[i] === '{') depth += 1;
          if (src[i] === '}') depth -= 1;
          raw += src[i++];
        }
        i += 1;
        return [{ t: 'text', s: raw.replace(/ /g, '\u00a0') }];
      }
      return [{ t: 'text', s: MACROS[name] ?? name }];
    }
    if (c === '{') return [{ t: 'text', s: '' }, ...group()];
    i += 1;
    return [{ t: 'text', s: c }];
  }

  function seq(stop?: string): MathNode[] {
    const out: MathNode[] = [];
    let gap = false;
    while (i < src.length && peek() !== stop) {
      if (peek() === ' ') {
        i += 1;
        gap = true;
        continue;
      }
      const a = atom();
      if (!a) break;
      const base = a;
      let sub: MathNode[] | null = null;
      let sup: MathNode[] | null = null;
      while (peek() === '_' || peek() === '^') {
        const k = src[i++];
        if (k === '_') sub = group();
        else sup = group();
      }
      const piece: MathNode[] =
        sub && sup ? [{ t: 'subsup', base, sub, sup }] : sub ? [{ t: 'sub', base, sub }] : sup ? [{ t: 'sup', base, sup }] : base;
      if (gap && out.length && keepSpace(flat(out), flat(piece))) out.push({ t: 'text', s: ' ' });
      gap = false;
      out.push(...piece);
    }
    return mergeText(out);
  }

  return seq();
}

const FUNCS = ['arcsin', 'arccos', 'arctg', 'sin', 'cos', 'tg', 'ctg', 'ln', 'lg', 'log', 'exp'];

function mergeText(nodes: MathNode[]): MathNode[] {
  const out: MathNode[] = [];
  for (const n of nodes) {
    const last = out[out.length - 1];
    if (n.t === 'text' && last?.t === 'text') {
      const letter = (ch: string) => /[A-Za-zΑ-Ωα-ω]/.test(ch);
      const afterFunc = FUNCS.some((w) => last.s.endsWith(w)) && letter(n.s[0] ?? '');
      const beforeFunc = FUNCS.some((w) => n.s === w || n.s.startsWith(w)) && letter(last.s.at(-1) ?? '');
      last.s += (afterFunc || beforeFunc ? ' ' : '') + n.s;
    } else out.push(n.t === 'text' ? { ...n } : n);
  }
  return out;
}

export function flat(nodes: MathNode[]): string {
  return nodes
    .map((n) => {
      switch (n.t) {
        case 'text':
          return n.s;
        case 'sub':
          return flat(n.base) + flat(n.sub);
        case 'sup':
          return flat(n.base) + flat(n.sup);
        case 'subsup':
          return flat(n.base) + flat(n.sub) + flat(n.sup);
        case 'frac':
          return `${flat(n.num)}/${flat(n.den)}`;
        default:
          return flat(n.body);
      }
    })
    .join('');
}

const OPS = new Set(['=', '+', '−', '-', '·', '×', '≈', '≠', '≤', '≥', '<', '>', '→', '±']);

/** Пробел между словами оставляем. Вокруг знаков его съедает отступ самого знака. */
function keepSpace(before: string, after: string): boolean {
  const left = before.trim().at(-1) ?? '';
  const right = after.trim()[0] ?? '';
  if (!left || !right) return false;
  return !OPS.has(left) && !OPS.has(right);
}
const LETTER = /[A-Za-zΑ-Ωα-ωℰħ]/;

/* ---------- символы для легенды ---------- */

const WORDS = ['arcsin', 'arccos', 'arctg', 'operatorname', 'const', 'max', 'min', 'sin', 'cos', 'ctg', 'exp', 'log', 'tg', 'ln', 'lg', 'пр', 'макс'];

/**
 * Обозначения в формуле: буква (латинская или греческая) с её нижним индексом.
 * «A_{вых}» → «A_вых», «v_0» → «v_0», «Δ» отдельно, функции sin/cos и единицы на кириллице пропускаются.
 */
export function symbolsOf(src: string): string[] {
  const found: string[] = [];
  const add = (k: string) => {
    if (!found.includes(k)) found.push(k);
  };
  const walkText = (s: string) => {
    let k = 0;
    while (k < s.length) {
      const word = WORDS.find((w) => s.startsWith(w, k) && !/[A-Za-z]/.test(s[k + w.length] ?? ''));
      if (word) {
        k += word.length;
        continue;
      }
      const ch = s[k];
      if (LETTER.test(ch)) {
        // латиница подряд из нескольких букв без индекса — несколько величин (mv = m·v)
        add(ch);
      }
      k += 1;
    }
  };
  const walk = (nodes: MathNode[]) => {
    for (const n of nodes) {
      if (n.t === 'text') walkText(n.s);
      else if (n.t === 'sub' || n.t === 'subsup') {
        const b = flat(n.base);
        const last = b[b.length - 1];
        if (b.length > 1) walkText(b.slice(0, -1));
        if (last && LETTER.test(last)) add(`${last}_${flat(n.sub)}`);
        else walk(n.base);
        if (n.t === 'subsup') walk(n.sup);
      } else if (n.t === 'sup') {
        walk(n.base);
        walk(n.sup);
      } else if (n.t === 'frac') {
        walk(n.num);
        walk(n.den);
      } else walk(n.body);
    }
  };
  walk(parseMath(src));
  return found;
}

/* ---------- HTML ---------- */

function htmlText(s: string, key: string, hl: Set<string>): ReactNode[] {
  const out: ReactNode[] = [];
  let k = 0;
  for (const ch of s) {
    const id = `${key}-${k++}`;
    if (ch === ' ' || ch === '\u00a0' || ch === '\u2009' || ch === '\u2003') out.push(<span key={id} className="m-gap">{'\u00a0'}</span>);
    else if (OPS.has(ch)) out.push(<span key={id} className="m-op">{ch === '-' ? '−' : ch}</span>);
    else if (LETTER.test(ch)) out.push(<i key={id} className={hl.has(ch) ? 'm-hl' : undefined}>{ch}</i>);
    else out.push(<span key={id}>{ch}</span>);
  }
  return out;
}

function html(nodes: MathNode[], key: string, hl: Set<string>): ReactNode[] {
  return nodes.map((n, idx) => {
    const k = `${key}.${idx}`;
    switch (n.t) {
      case 'text':
        if (/^\s+$/.test(n.s)) return <span key={k} className="m-gap">{'\u00a0'}</span>;
        return <span key={k}>{htmlText(n.s, k, hl)}</span>;
      case 'sub':
      case 'subsup': {
        const b = flat(n.base);
        const sym = `${b[b.length - 1]}_${flat(n.sub)}`;
        const lit = hl.has(sym);
        return (
          <span key={k} className={lit ? 'm-sym m-hl' : 'm-sym'}>
            {html(n.base, k, lit ? new Set() : hl)}
            <span className="m-scripts">
              {n.t === 'subsup' && <sup>{html(n.sup, `${k}u`, hl)}</sup>}
              <sub>{html(n.sub, `${k}d`, new Set())}</sub>
            </span>
          </span>
        );
      }
      case 'sup':
        return (
          <span key={k}>
            {html(n.base, k, hl)}
            <sup>{html(n.sup, `${k}u`, hl)}</sup>
          </span>
        );
      case 'frac':
        return (
          <span key={k} className="m-frac">
            <span>{html(n.num, `${k}n`, hl)}</span>
            <span>{html(n.den, `${k}d`, hl)}</span>
          </span>
        );
      case 'sqrt':
        return (
          <span key={k} className="m-sqrt">
            <span className="m-root">√</span>
            <span className="m-rad">{html(n.body, k, hl)}</span>
          </span>
        );
      case 'bar':
        return (
          <span key={k} className="m-bar">
            {html(n.body, k, hl)}
          </span>
        );
      case 'vec':
        return (
          <span key={k} className="m-vec">
            {html(n.body, k, hl)}
          </span>
        );
    }
  });
}

/** Формула в HTML: настоящие индексы, дроби и корни. `hl` — какие обозначения подсветить. */
export function F({ tex, hl = [], size, className }: { tex: string; hl?: string[]; size?: number; className?: string }) {
  return (
    <span className={`math${className ? ` ${className}` : ''}`} style={size ? { fontSize: size } : undefined} aria-label={flat(parseMath(tex))}>
      {html(parseMath(tex), 'm', new Set(hl))}
    </span>
  );
}

/* ---------- SVG ---------- */

type Seg = { s: string; level: -1 | 0 | 1; italic: boolean };

function segs(nodes: MathNode[], level: -1 | 0 | 1, out: Seg[]) {
  const push = (s: string, lv: -1 | 0 | 1) => {
    for (const ch of s) {
      const italic = LETTER.test(ch) && lv === 0;
      const ch2 = OPS.has(ch) && lv === 0 ? ` ${ch === '-' ? '−' : ch} ` : ch;
      const last = out[out.length - 1];
      if (last && last.level === lv && last.italic === italic) last.s += ch2;
      else out.push({ s: ch2, level: lv, italic });
    }
  };
  for (const n of nodes) {
    switch (n.t) {
      case 'text':
        push(n.s, level);
        break;
      case 'sub':
        segs(n.base, level, out);
        segs(n.sub, -1, out);
        break;
      case 'sup':
        segs(n.base, level, out);
        segs(n.sup, 1, out);
        break;
      case 'subsup':
        segs(n.base, level, out);
        segs(n.sub, -1, out);
        segs(n.sup, 1, out);
        break;
      case 'frac': {
        const wrap = (ns: MathNode[]) => (flat(ns).length > 1 && !/^[\d,]+$/.test(flat(ns)) && !/^\(.*\)$/.test(flat(ns)) ? ['(', ')'] : ['', '']);
        const [a, b] = wrap(n.num);
        const [c, d] = wrap(n.den);
        push(a, level);
        segs(n.num, level, out);
        push(b, level);
        push('/', level);
        push(c, level);
        segs(n.den, level, out);
        push(d, level);
        break;
      }
      case 'sqrt': {
        const long = flat(n.body).length > 1;
        push(long ? '√(' : '√', level);
        segs(n.body, level, out);
        if (long) push(')', level);
        break;
      }
      case 'bar':
        for (const ch of flat(n.body)) push(`${ch}\u0305`, level);
        break;
      case 'vec':
        for (const ch of flat(n.body)) push(`${ch}\u20D7`, level);
        break;
    }
  }
}

/**
 * Формула внутри SVG-сцены: индексы и степени смещаются и уменьшаются,
 * дроби и корни записываются в строку (a/b, √(…)).
 */
/** Латиница и греческие буквы в формулах — математическим шрифтом: так ν не путается с v. */
export const MATH_FONT = "'STIX Two Text', 'Cambria Math', 'Times New Roman', serif";

export function MathText({
  x,
  y,
  tex,
  size = 15,
  color = '#23211E',
  anchor = 'start',
  weight = 800,
  font = 'Nunito, system-ui',
  halo = false,
}: {
  x: number;
  y: number;
  tex: string;
  size?: number;
  color?: string;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
  font?: string;
  /** Светлая обводка: формула читается, даже когда под ней пролетает анимация. */
  halo?: boolean;
}) {
  const out: Seg[] = [];
  segs(parseMath(tex), 0, out);
  let cur = 0;
  return (
    <text x={x} y={y} fill={color} fontSize={size} fontWeight={weight} textAnchor={anchor}
      style={{ fontFamily: font, ...(halo ? { paintOrder: 'stroke', stroke: '#fffdf8', strokeWidth: size * 0.32, strokeLinejoin: 'round' as const } : {}) }}
    >
      {out.map((sg, k) => {
        const target = sg.level === -1 ? size * 0.3 : sg.level === 1 ? -size * 0.38 : 0;
        const dy = target - cur;
        cur = target;
        return (
          <tspan key={k} dy={dy || undefined} fontSize={sg.level === 0 ? undefined : size * 0.68} fontStyle={sg.italic ? 'italic' : undefined} fontFamily={sg.italic && font.startsWith('Nunito') ? MATH_FONT : undefined}>
            {sg.s}
          </tspan>
        );
      })}
    </text>
  );
}

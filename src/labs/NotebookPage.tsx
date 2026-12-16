import { MathText } from '../explain/math';
import { fmt, type Notebook, type Page } from './notebook';

const HAND = "'Caveat', cursive";
const BLUE = '#1f3a8a';

/** Страница тетради, нарисованная по таблице работы: шапка, строки опытов, формулы, итог и вывод. */
export function NotebookPage({ nb, page, title }: { nb: Notebook; page: Page; title: string }) {
  const cols = [
    ...(nb.trial ? [{ key: '__trial', head: nb.trial.label, tex: false, digits: 0 }] : []),
    ...nb.columns.map((c) => ({ key: c.key, head: `${c.label},\\ ${c.unit}`, tex: true, digits: c.digits })),
    ...(nb.derived ?? []).map((d) => ({ key: d.key, head: `${d.label},\\ ${d.unit}`, tex: true, digits: d.digits })),
  ];
  const W = 400;
  const left = 54;
  const right = 382;
  const numW = 30;
  const trialW = nb.trial ? 100 : 0;
  const rest = (right - left - numW - trialW) / Math.max(1, cols.length - (nb.trial ? 1 : 0));
  const xs = [left, left + numW];
  cols.forEach((c) => xs.push(xs[xs.length - 1] + (c.key === '__trial' ? trialW : rest)));
  const formulas = [...new Set((nb.derived ?? []).map((d) => d.formula).concat(nb.result?.formula ? [nb.result.formula] : []))];
  const top = 92 + formulas.length * 34;
  const rowH = 36;
  const headH = 34;
  const tableH = headH + rowH * page.rows.length;
  const after = top + tableH;
  const H = Math.max(500, after + 150);
  const lines = [];
  for (let y = 40; y < H; y += 28) lines.push(<line key={y} x1={0} x2={W} y1={y} y2={y} stroke="#c9d6ee" strokeWidth={1} />);
  const conclusion = wrap(nb.conclusion, 34);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', background: '#fffefa' }} role="img" aria-label="Страница тетради">
      {lines}
      <line x1={46} x2={46} y1={0} y2={H} stroke="#f2b8b8" strokeWidth={1.5} />
      <text x={64} y={62} fontSize={26} fill={BLUE} style={{ fontFamily: HAND }}>
        {title}
      </text>
      {formulas.map((f, k) => (
        <MathText key={f} x={64} y={104 + k * 34} tex={f} size={22} color={BLUE} weight={500} font={HAND} />
      ))}
      <g stroke={BLUE} strokeWidth={1.5} fill="none">
        <rect x={left} y={top} width={right - left} height={tableH} />
        <line x1={left} x2={right} y1={top + headH} y2={top + headH} />
        {page.rows.slice(1).map((_, k) => (
          <line key={k} x1={left} x2={right} y1={top + headH + rowH * (k + 1)} y2={top + headH + rowH * (k + 1)} />
        ))}
        {xs.slice(1, -1).map((x) => (
          <line key={x} x1={x} x2={x} y1={top} y2={top + tableH} />
        ))}
      </g>
      <text x={left + numW / 2} y={top + 23} fontSize={19} fill={BLUE} textAnchor="middle" style={{ fontFamily: HAND }}>
        №
      </text>
      {cols.map((c, k) =>
        c.tex ? (
          <MathText key={c.key} x={(xs[k + 1] + xs[k + 2]) / 2} y={top + 23} tex={c.head} size={17} color={BLUE} weight={500} font={HAND} anchor="middle" />
        ) : (
          <text key={c.key} x={(xs[k + 1] + xs[k + 2]) / 2} y={top + 23} fontSize={18} fill={BLUE} textAnchor="middle" style={{ fontFamily: HAND }}>
            {c.head}
          </text>
        ),
      )}
      {page.rows.map((row, r) => (
        <g key={r} fontSize={23} fill={BLUE} style={{ fontFamily: HAND }}>
          <text x={left + numW / 2} y={top + headH + rowH * r + 25} textAnchor="middle">
            {r + 1}
          </text>
          {cols.map((c, k) => {
            const v = c.key === '__trial' ? row.trial ?? '' : row.values[c.key] === undefined ? '' : fmt(row.values[c.key], c.digits);
            return (
              <text key={c.key} x={(xs[k + 1] + xs[k + 2]) / 2} y={top + headH + rowH * r + 25} textAnchor="middle" fontSize={c.key === '__trial' ? 18 : 23}>
                {v}
              </text>
            );
          })}
        </g>
      ))}
      {nb.result && page.result !== undefined && (
        <MathText x={64} y={after + 44} tex={`${nb.result.label} = ${fmt(page.result, nb.result.digits).replace(',', '{,}')}\\ ${nb.result.unit}`} size={24} color={BLUE} weight={500} font={HAND} />
      )}
      {conclusion.map((l, k) => (
        <text key={k} x={64} y={after + (nb.result ? 84 : 48) + k * 28} fontSize={21} fill={BLUE} style={{ fontFamily: HAND }}>
          {k === 0 ? `Вывод: ${l}` : l}
        </text>
      ))}
    </svg>
  );
}

function wrap(s: string, n: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of s.split(' ')) {
    if ((cur + ' ' + w).trim().length > n && cur) {
      out.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  return out.slice(0, 4);
}

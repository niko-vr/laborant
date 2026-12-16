import { fmt } from './compare';
import type { Page } from './emf';

export const SAMPLE_VALUES = [0.24, 0.3, 0.24];
const PLACES = ['перед лампой', 'после лампы', 'после ключа'];
const hand = { fontFamily: "'Caveat', cursive", fill: '#1f3a8a' } as const;

function ruled() {
  const lines = [];
  for (let y = 40; y < 520; y += 28) lines.push(<line key={y} x1={0} x2={400} y1={y} y2={y} stroke="#c9d6ee" strokeWidth={1} />);
  return lines;
}

/** Страница X № 4, собранная из показаний ученика. */
export function EmfNotebook({ page }: { page: Page }) {
  const cols = [58, 112, 196, 280, 374];
  const top = 220;
  const rowH = 38;
  const height = 30 + rowH * page.rows.length;
  return (
    <svg viewBox="0 0 400 500" width="100%" style={{ display: 'block', background: '#fffefa' }} role="img" aria-label="Пример страницы тетради">
      {ruled()}
      <line x1={46} x2={46} y1={0} y2={500} stroke="#f2b8b8" strokeWidth={1.5} />
      <text x={70} y={62} fontSize={27} {...hand}>
        Лабораторная работа № 4
      </text>
      <text x={60} y={116} fontSize={22} {...hand}>
        Ключ разомкнут: E = {fmt(page.e, 1)} В
      </text>
      <text x={60} y={176} fontSize={22} {...hand}>
        r = (E − U) / I
      </text>
      <g stroke="#1f3a8a" strokeWidth={1.6} fill="none">
        <rect x={cols[0]} y={top} width={cols[4] - cols[0]} height={height} />
        <line x1={cols[0]} x2={cols[4]} y1={top + 30} y2={top + 30} />
        {page.rows.slice(1).map((_, k) => (
          <line key={k} x1={cols[0]} x2={cols[4]} y1={top + 30 + rowH * (k + 1)} y2={top + 30 + rowH * (k + 1)} />
        ))}
        {cols.slice(1, 4).map((x) => (
          <line key={x} x1={x} x2={x} y1={top} y2={top + height} />
        ))}
      </g>
      {['№', 'I, А', 'U, В', 'r, Ом'].map((h, k) => (
        <text key={h} x={cols[k] + 12} y={top + 23} fontSize={20} {...hand}>
          {h}
        </text>
      ))}
      {page.rows.map((row, k) => (
        <g key={k}>
          {[String(k + 1), fmt(row.I), fmt(row.U, 1), fmt(row.r)].map((v, c) => (
            <text key={c} x={cols[c] + 14} y={top + 58 + rowH * k} fontSize={25} {...hand}>
              {v}
            </text>
          ))}
        </g>
      ))}
      <text x={60} y={top + height + 60} fontSize={22} {...hand}>
        Вывод: внутреннее сопротивление
      </text>
      <text x={60} y={top + height + 88} fontSize={22} {...hand}>
        источника около {fmt(page.rows[0].r)} Ом.
      </text>
    </svg>
  );
}

/** Нарисованная страница тетради — пример, на котором показан разбор. */
export function SampleNotebook() {
  return (
    <svg viewBox="0 0 400 500" width="100%" style={{ display: 'block', background: '#fffefa' }} role="img" aria-label="Пример страницы тетради">
      {ruled()}
      <line x1={46} x2={46} y1={0} y2={500} stroke="#f2b8b8" strokeWidth={1.5} />
      <text x={70} y={62} fontSize={27} {...hand}>
        Лабораторная работа № 3
      </text>
      <text x={60} y={116} fontSize={22} {...hand}>
        Цель: собрать цепь и измерить силу тока
      </text>
      <text x={60} y={144} fontSize={22} {...hand}>
        в разных участках цепи.
      </text>
      <g stroke="#1f3a8a" strokeWidth={1.6} fill="none">
        <rect x={58} y={178} width={316} height={140} />
        <line x1={58} x2={374} y1={206} y2={206} />
        <line x1={58} x2={374} y1={242} y2={242} />
        <line x1={58} x2={374} y1={280} y2={280} />
        <line x1={102} x2={102} y1={178} y2={318} />
        <line x1={300} x2={300} y1={178} y2={318} />
      </g>
      <text x={70} y={200} fontSize={20} {...hand}>
        №
      </text>
      <text x={130} y={200} fontSize={20} {...hand}>
        Где амперметр
      </text>
      <text x={318} y={200} fontSize={20} {...hand}>
        I, А
      </text>
      {SAMPLE_VALUES.map((v, i) => (
        <g key={i}>
          <text x={74} y={232 + i * 37} fontSize={24} {...hand}>
            {i + 1}
          </text>
          <text x={112} y={232 + i * 37} fontSize={22} {...hand}>
            {PLACES[i]}
          </text>
          <text x={314} y={232 + i * 37} fontSize={26} {...hand}>
            {String(v).replace('.', ',')}
          </text>
        </g>
      ))}
      <text x={60} y={368} fontSize={22} {...hand}>
        Вывод: сила тока во всех участках
      </text>
      <text x={60} y={396} fontSize={22} {...hand}>
        последовательной цепи одинакова.
      </text>
    </svg>
  );
}

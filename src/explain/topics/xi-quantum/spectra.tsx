import { C, fadeIn, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { wavelengthColor } from './util';

const X0 = 20;
const X1 = 340;
const NM0 = 380;
const NM1 = 740;
const STRIP_H = 36;
const Y_CONT = 36;
const Y_EMIT = 108;
const Y_ABS = 180;
const xOf = (nm: number) => X0 + ((nm - NM0) / (NM1 - NM0)) * (X1 - X0);

/** Видимые линии серии Бальмера (переходы n → 2), нм в воздухе. */
const BALMER = [
  { n: 3, nm: 656.3 },
  { n: 4, nm: 486.1 },
  { n: 5, nm: 434.0 },
  { n: 6, nm: 410.2 },
  { n: 7, nm: 397.0 },
];

function StripTitle({ x, y, children, color = C.ink }: { x: number; y: number; children: string; color?: string }) {
  return (
    <text x={x} y={y} fill={color} fontSize={13} fontWeight={800} stroke={C.paper} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke" style={{ fontFamily: 'Nunito, system-ui' }}>
      {children}
    </text>
  );
}

const stops = Array.from({ length: 37 }, (_, i) => NM0 + i * 10);

function Scene({ params, t, beat }: SceneProps) {
  const { nmax, cont, emit, abs, links, note } = params;
  const free = beat === null;
  const lines = BALMER.filter((l) => l.n <= nmax);
  const show = (flag: number) => free || flag > 0;
  const appear = (flag: number) => (free ? 1 : flag > 0 ? fadeIn(t, 0.05, 0.45) : 0);
  const glide = X0 + ((t * 36) % (X1 - X0 + 40)) - 20;

  return (
    <Stage label="Спектры: сплошной, испускания и поглощения">
      <defs>
        <linearGradient id="xi-spec-grad" x1="0" x2="1" y1="0" y2="0">
          {stops.map((nm) => (
            <stop key={nm} offset={(nm - NM0) / (NM1 - NM0)} stopColor={wavelengthColor(nm)} />
          ))}
        </linearGradient>
        <clipPath id="xi-spec-clip">
          <rect x={X0} y={Y_CONT} width={X1 - X0} height={STRIP_H} rx={5} />
        </clipPath>
      </defs>

      {show(links) && show(emit) && show(abs) && (
        <g opacity={appear(links)}>
          {lines.map((l) => (
            <line key={l.n} x1={xOf(l.nm)} x2={xOf(l.nm)} y1={Y_EMIT + STRIP_H + 2} y2={Y_ABS - 16} stroke={C.spark} strokeWidth={2} strokeDasharray="3 4" strokeLinecap="round" />
          ))}
        </g>
      )}

      {show(cont) && (
        <g opacity={appear(cont)}>
          <StripTitle x={X0} y={Y_CONT - 8}>
            Сплошной
          </StripTitle>
          <rect x={X0} y={Y_CONT} width={X1 - X0} height={STRIP_H} rx={5} fill="url(#xi-spec-grad)" stroke={C.ink} strokeWidth={2.5} />
          <rect x={glide} y={Y_CONT} width={16} height={STRIP_H} fill="#fff" opacity={0.22} clipPath="url(#xi-spec-clip)" />
        </g>
      )}

      {show(emit) && (
        <g opacity={appear(emit)}>
          <StripTitle x={X0} y={Y_EMIT - 8}>
            Испускание
          </StripTitle>
          <rect x={X0} y={Y_EMIT} width={X1 - X0} height={STRIP_H} rx={5} fill={C.ink} stroke={C.ink} strokeWidth={2.5} />
          {lines.map((l, i) => {
            const col = wavelengthColor(l.nm);
            const glow = 0.82 + 0.18 * Math.sin(t * 2.2 + i);
            return (
              <g key={l.n} opacity={glow}>
                <rect x={xOf(l.nm) - 5} y={Y_EMIT + 2} width={10} height={STRIP_H - 4} fill={col} opacity={0.28} />
                <line x1={xOf(l.nm)} x2={xOf(l.nm)} y1={Y_EMIT + 2} y2={Y_EMIT + STRIP_H - 2} stroke={col} strokeWidth={4} />
              </g>
            );
          })}
        </g>
      )}

      {show(abs) && (
        <g opacity={appear(abs)}>
          <StripTitle x={X0} y={Y_ABS - 8}>
            Поглощение
          </StripTitle>
          <rect x={X0} y={Y_ABS} width={X1 - X0} height={STRIP_H} rx={5} fill="url(#xi-spec-grad)" stroke={C.ink} strokeWidth={2.5} />
          {lines.map((l) => (
            <line key={l.n} x1={xOf(l.nm)} x2={xOf(l.nm)} y1={Y_ABS + 1.5} y2={Y_ABS + STRIP_H - 1.5} stroke={C.ink} strokeWidth={4} />
          ))}
        </g>
      )}

      <line x1={X0} x2={X1 + 6} y1={Y_ABS + STRIP_H + 16} y2={Y_ABS + STRIP_H + 16} stroke={C.ink2} strokeWidth={1.5} />
      {[400, 500, 600, 700].map((nm) => (
        <g key={nm}>
          <line x1={xOf(nm)} x2={xOf(nm)} y1={Y_ABS + STRIP_H + 12} y2={Y_ABS + STRIP_H + 20} stroke={C.ink2} strokeWidth={1.5} />
          <MathText x={xOf(nm)} y={Y_ABS + STRIP_H + 36} size={12} anchor="middle" color={C.ink2} tex={nm === 700 ? '700\\ \\text{нм}' : `${nm}`} />
        </g>
      ))}
      <MathText x={348} y={Y_ABS + STRIP_H + 18} size={12} color={C.ink2} tex={"\\lambda"} />

      {show(note) && (
        <g opacity={appear(note)}>
          <MathText
            x={X0}
            y={286}
            size={14}
            color={C.ink2}
            tex={free ? `n \\to 2,\\ n = 3…${Math.round(nmax)}` : 'n \\to 2:\\ \\text{серия}\\ \\text{Бальмера}'}
          />
        </g>
      )}
    </Stage>
  );
}

const ON = { cont: 1, emit: 1, abs: 1, links: 1, note: 1 };

export const spectra: Explainer = {
  id: 'xi-spectra',
  grade: 'XI',
  theme: 6,
  title: 'Спектры испускания и поглощения',
  initial: { nmax: 4, ...ON },
  glossary: {
    n: { name: 'номер верхнего уровня в серии Бальмера, n > 2' },
    R: { name: 'постоянная Ридберга ≈ 1,097·10⁷', unit: 'м⁻¹' },
    λ: { name: 'длина волны спектральной линии', unit: 'м' },
    E: { name: 'энергия фотона этой линии', unit: 'Дж (эВ)' },
    h: { name: 'постоянная Планка ≈ 4,14·10⁻¹⁵ эВ·с' },
    c: { name: 'скорость света ≈ 3·10⁸', unit: 'м/с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Раскалённое твёрдое тело светит всеми цветами сразу. Такой спектр называют сплошным.',
      params: { nmax: 4, cont: 1, emit: 0, abs: 0, links: 0, note: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Разреженный газ светится только отдельными яркими линиями. Это спектр испускания.',
      params: { nmax: 4, cont: 1, emit: 1, abs: 0, links: 0, note: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Каждая линия — как нота: атом отдаёт фотон только своих прыжков. У водорода это серия Бальмера.',
      params: { nmax: 4, cont: 1, emit: 1, abs: 0, links: 0, note: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Холодный газ на пути белого света как набор фильтров: вырезает те же самые цвета.',
      params: { nmax: 4, cont: 1, emit: 1, abs: 1, links: 0, note: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Тёмные и яркие линии стоят в одних местах, как ключ и замок: энергия одна и та же.',
      params: { nmax: 4, cont: 1, emit: 1, abs: 1, links: 1, note: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Длину волны линии водорода, когда электрон падает на второй уровень, даёт формула Ридберга.',
      formula: '\\frac{1}{\\lambda} = R(\\frac{1}{2^2} - \\frac{1}{n^2})',
      hl: ['λ', 'R', 'n'],
      params: { nmax: 4, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Короче волна — больше энергия фотона. Красная линия несёт меньше энергии, чем фиолетовая.',
      formula: 'E = \\frac{hc}{\\lambda}',
      hl: ['E', 'h', 'c'],
      params: { nmax: 4, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Найдём красную линию водорода: электрон падает с третьего уровня на второй.',
      given: ['n = 3', 'R = 1{,}097 \\cdot 10^{7}\\ \\text{м}^{-1}'],
      steps: [
        '\\frac{1}{\\lambda} = R(\\frac{1}{2^2} - \\frac{1}{3^2}) = R(\\frac{1}{4} - \\frac{1}{9})',
        '\\frac{1}{4} - \\frac{1}{9} = \\frac{5}{36}',
        '\\frac{1}{\\lambda} = 1{,}097 \\cdot 10^{7} \\cdot \\frac{5}{36} = 1{,}524 \\cdot 10^{6}\\ \\text{м}^{-1}',
        '\\lambda = \\frac{1}{1{,}524 \\cdot 10^{6}} = 6{,}56 \\cdot 10^{-7}\\ \\text{м} = 656\\ \\text{нм}',
        'E = \\frac{hc}{\\lambda} = \\frac{1240\\ \\text{эВ}\\cdot\\text{нм}}{656\\ \\text{нм}} = 1{,}89\\ \\text{эВ}',
      ],
      params: { nmax: 3, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, чем спектры испускания и поглощения отличаются от сплошного.',
      points: [
        'Сплошной спектр — все цвета подряд. Его даёт нагретое твёрдое тело.',
        'Спектр испускания газа — яркие линии, спектр поглощения — тёмные на тех же местах.',
        'Линия — это прыжок электрона. Энергия фотона $E = hc/\\lambda$.',
        'У водорода на второй уровень: $\\frac{1}{\\lambda} = R(\\frac{1}{4} - \\frac{1}{n^2})$. Больше уровней — больше линий.',
      ],
      params: { nmax: 7, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Чем спектр испускания разреженного газа отличается от сплошного спектра?',
      options: ['У газа только отдельные яркие линии, у твёрдого тела — вся радуга', 'У газа радуга шире', 'Они выглядят одинаково'],
      correct: 0,
      why: 'Нагретое твёрдое тело излучает все длины волн подряд. Газ отдаёт фотоны только своих переходов, поэтому на экране линии.',
    },
    {
      q: 'Белый свет проходит сквозь холодный водород. Что появится в спектре?',
      options: ['Тёмные линии там же, где у водорода линии испускания', 'Свет станет ярче во всех цветах', 'Пропадёт только красный, а тёмные линии встанут в других местах'],
      correct: 0,
      why: 'Газ поглощает фотоны тех же энергий, которые сам умеет излучать. Поэтому тёмные линии совпадают со светлыми.',
    },
    {
      q: 'В серии Бальмера $n$ увеличили с 3 до 6. Что станет с длиной волны новой линии?',
      options: ['Она меньше: скачок энергии больше', 'Она больше', 'Длина волны не изменится, линия станет ярче'],
      correct: 0,
      why: 'В $\\frac{1}{\\lambda} = R(\\frac{1}{4} - \\frac{1}{n^2})$ больший $n$ увеличивает скобку. Значит, $\\lambda$ меньше, линия синее.',
    },
  ],
  controls: [{ key: 'nmax', label: 'Верхний уровень $n$', min: 3, max: 7, step: 1, digits: 0 }],
  Scene,
};
